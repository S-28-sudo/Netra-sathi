import express from 'express';
import path from 'path';
import { existsSync } from 'node:fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  CURRENCY_CLASSES,
  evaluateCurrencyProbabilities,
  extractMedicineHints,
  matchCurrencyOcrFallback,
  splitReadableLines,
} from './src/lib/scanRules.ts';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });
const DEFAULT_MODEL = 'gemini-helium';
const VALID_GEMINI_MODEL_RE = /^gemini-[a-z0-9][a-z0-9.-]*$/;

function resolveGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && VALID_GEMINI_MODEL_RE.test(configured)) {
    return configured;
  }
  return DEFAULT_MODEL;
}

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  return raw
    .replace(/AQ\.[A-Za-z0-9._-]+/g, '[redacted]')
    .replace(/AIza[A-Za-z0-9._-]+/g, '[redacted]')
    .replace(/__AI[A-Za-z0-9._-]+/g, '[redacted]');
}

function mapScanError(err: unknown, contextLabel: string): { status: number; message: string } {
  const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : undefined;
  const rawMessage = sanitizeErrorMessage(err, `${contextLabel} failed.`);
  if (status === 429 || /rate limit|resource_exhausted|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: `${contextLabel} is temporarily unavailable because the Gemini API quota has been reached. You can use the Practice Sample now, or select a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (status === 401 || status === 403 || /permission_denied|api_key_invalid|api key not valid/i.test(rawMessage)) {
    return {
      status: 403,
      message: `${contextLabel} could not authenticate with the Gemini API. Please check GEMINI_API_KEY in Settings > Secrets.`,
    };
  }
  if (status === 404 || /not_found|model .* not found/i.test(rawMessage)) {
    return {
      status: 502,
      message: `${contextLabel} failed because the configured Gemini model was not found.`,
    };
  }
  if (status === 408 || /timeout|timed out|abort/i.test(rawMessage)) {
    return {
      status: 504,
      message: `${contextLabel} timed out. Please check your connection and try again.`,
    };
  }
  return {
    status: 502,
    message: `${contextLabel} failed. Please try again or use the Practice Sample.`,
  };
}

const MODEL = resolveGeminiModel();
const apiOnly = process.argv.includes('--api-only');
const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production';

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/gif']);
const MAX_IMAGE_BASE64_LENGTH = 8_500_000; // ~6MB binary image cap

function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseImagePayload(body: unknown): { mimeType: string; data: string } | { status: number; error: string } {
  if (!body || typeof body !== 'object') {
    return { status: 400, error: 'Invalid request payload.' };
  }
  const { imageDataUrl, mimeType: rawMime, base64 } = body as {
    imageDataUrl?: unknown;
    mimeType?: unknown;
    base64?: unknown;
  };

  let mimeType = '';
  let data = '';

  if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:')) {
    const match = imageDataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
    if (!match) {
      return { status: 400, error: 'Image must be a valid base64 data URL.' };
    }
    mimeType = match[1].toLowerCase();
    data = match[2].replace(/\s+/g, '');
  } else if (typeof rawMime === 'string' && typeof base64 === 'string') {
    mimeType = rawMime.toLowerCase().trim();
    data = base64.replace(/\s+/g, '');
  } else {
    return { status: 400, error: 'Missing image data.' };
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { status: 400, error: 'Unsupported image type. Use JPEG, PNG, WebP, BMP, or GIF.' };
  }
  if (!data) {
    return { status: 400, error: 'Image data is empty.' };
  }
  if (data.length > MAX_IMAGE_BASE64_LENGTH) {
    return { status: 413, error: 'Image exceeds the maximum allowed size.' };
  }
  if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || Buffer.from(data, 'base64').toString('base64') !== data) {
    return { status: 400, error: 'Image data is malformed.' };
  }

  return { mimeType, data };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'netra-saathi',
      scanAvailable: hasGeminiKey(),
      model: MODEL,
    });
  });

  app.post('/api/scan/read', async (req, res) => {
    const parsedImage = parseImagePayload(req.body);
    if ('error' in parsedImage) {
      res.status(parsedImage.status).json({ error: parsedImage.error });
      return;
    }

    const mode = req.body?.mode === 'medicine' ? 'medicine' : 'text';
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Document scanning service is not configured on this server. You can use the Practice Sample to test reading.',
      });
      return;
    }

    try {
      const prompt =
        mode === 'medicine'
          ? 'Transcribe all clearly visible printed text from this medicine box, strip, or label line by line in its original script (English, Hindi, or Odia). Do NOT guess obscured words, do NOT recommend dosages, and do NOT claim safety.'
          : 'Transcribe all clearly visible printed text from this image line by line in its original script (English, Hindi, or Odia). Preserve numbers and punctuation accurately without inventing text.';

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: [
          {
            type: 'image',
            mime_type: parsedImage.mimeType,
            data: parsedImage.data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        system_instruction:
          'You are a careful optical character recognition engine for visually impaired users. Return strictly JSON matching the schema. Only transcribe text that is visibly printed.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              rawText: {
                type: 'string',
                description: 'Full visible text separated by newlines.',
              },
              lines: {
                type: 'array',
                items: { type: 'string' },
                description: 'Individual readable lines in top-to-bottom order.',
              },
            },
            required: ['rawText', 'lines'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      }, { maxRetries: 0, timeout: 25_000 });

      const output = interaction.output_text?.trim();
      if (!output) {
        res.status(502).json({ error: 'Unable to read text from this image. Try better lighting and hold steady.' });
        return;
      }

      const parsed = JSON.parse(output) as { rawText?: unknown; lines?: unknown };
      if (!parsed || typeof parsed !== 'object' || typeof parsed.rawText !== 'string' || !Array.isArray(parsed.lines) || !parsed.lines.every((l) => typeof l === 'string')) {
        throw new Error('Invalid OCR response format.');
      }
      const rawText = parsed.rawText.trim();
      const lines = parsed.lines.length > 0
        ? parsed.lines.map((l) => l.trim()).filter(Boolean)
        : splitReadableLines(rawText);

      const medicine = mode === 'medicine' ? extractMedicineHints(rawText || lines.join('\n')) : undefined;

      res.json({
        mode,
        source: req.body?.source === 'camera' ? 'camera' : 'upload',
        rawText: rawText || lines.join('\n'),
        lines,
        medicine,
        scannedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Reading scan failed:', sanitizeErrorMessage(err, 'Scan failed.'));
      const mapped = mapScanError(err, 'Reading scan');
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/scan/cash', async (req, res) => {
    const parsedImage = parseImagePayload(req.body);
    if ('error' in parsedImage) {
      res.status(parsedImage.status).json({ error: parsedImage.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Cash scanning service is not configured on this server. You can use the Practice ₹100 Sample to test.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: [
          {
            type: 'image',
            mime_type: parsedImage.mimeType,
            data: parsedImage.data,
          },
          {
            type: 'text',
            text:
              'Classify this image into the seven Indian banknote classes: ["10","20","50","100","200","500","other"]. ' +
              'Return probabilities that sum to 1.0 in that exact class order. Use "other" if it is not a clearly visible Indian banknote of those denominations, is severely obscured, blurry, or is another currency. ' +
              'Also transcribe visible note text if readable. Never claim whether a note is genuine or counterfeit.',
          },
        ],
        system_instruction:
          'You are a conservative Indian banknote denomination classifier for visually impaired users. Be strict about uncertainty. If unsure, distribute probability mass or assign "other".',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              probabilities: {
                type: 'array',
                items: { type: 'number' },
                description: '7 probabilities summing to 1.0 in order [10, 20, 50, 100, 200, 500, other].',
              },
              visibleText: {
                type: 'string',
                description: 'Visible printed text on the note, if any.',
              },
            },
            required: ['probabilities', 'visibleText'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      }, { maxRetries: 0, timeout: 25_000 });

      const output = interaction.output_text?.trim();
      if (!output) {
        res.status(502).json({ error: 'Unable to inspect this image. Try better lighting and hold steady.' });
        return;
      }

      const parsed = JSON.parse(output) as { probabilities?: unknown; visibleText?: unknown };
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.probabilities) ||
        !parsed.probabilities.every((p) => typeof p === 'number' && Number.isFinite(p)) ||
        typeof parsed.visibleText !== 'string'
      ) {
        throw new Error('Invalid currency response format.');
      }
      const rawText = parsed.visibleText.trim();
      const rawProbs = parsed.probabilities as number[];

      const decision = evaluateCurrencyProbabilities(rawProbs);
      if (decision.accepted && decision.denomination && decision.denomination !== 'other') {
        res.json({
          source: req.body?.source === 'camera' ? 'camera' : 'upload',
          method: 'model',
          accepted: true,
          denomination: decision.denomination,
          topProbability: decision.topProbability,
          margin: decision.margin,
          reason: `Estimated ₹${decision.denomination} against ${CURRENCY_CLASSES.length}-class threshold. Verify independently; does not verify authenticity.`,
          rawText,
          scannedAt: new Date().toISOString(),
        });
        return;
      }

      // Conservative OCR fallback matching README contract
      const ocrFallback = matchCurrencyOcrFallback(rawText);
      if (
        (decision.reason === 'low_confidence' || decision.reason === 'low_margin') &&
        decision.topProbability >= 0.85 &&
        decision.margin >= 0.20 &&
        ocrFallback.matched &&
        ocrFallback.denomination === decision.topClass
      ) {
        res.json({
          source: req.body?.source === 'camera' ? 'camera' : 'upload',
          method: 'ocr-fallback',
          accepted: true,
          denomination: ocrFallback.denomination,
          topProbability: decision.topProbability,
          margin: decision.margin,
          reason: 'Model prediction and printed text agree. Verify independently; does not verify authenticity.',
          rawText,
          scannedAt: new Date().toISOString(),
        });
        return;
      }

      res.json({
        source: req.body?.source === 'camera' ? 'camera' : 'upload',
        method: 'model',
        accepted: false,
        denomination: decision.denomination,
        topProbability: decision.topProbability,
        margin: decision.margin,
        reason:
          decision.reason === 'classified_other'
            ? 'No supported Indian banknote (₹10–₹500) was clearly recognized.'
            : 'Image was too uncertain to announce a denomination safely. Flatten the note in good light and try again.',
        rawText,
        scannedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Cash scan failed:', sanitizeErrorMessage(err, 'Cash scan failed.'));
      const mapped = mapScanError(err, 'Cash scan');
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API endpoint.' }));
  if (apiOnly || (!production && !existsSync(path.resolve('src/main.tsx'))) || (production && !existsSync(path.resolve('dist/index.html')))) {
    console.warn('Frontend not available or API-only mode selected. API endpoints remain available.');
    app.get('/', (_req, res) => res.status(503).json({ error: 'React frontend unavailable. Restore src/main.tsx and run npm run build, or use /api/health.' }));
  } else if (production) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const e = err as { status?: number; type?: string };
    if (e?.type === 'entity.too.large' || e?.status === 413) {
      res.status(413).json({ error: 'Image payload too large.' });
      return;
    }
    if (err instanceof SyntaxError && (e?.type === 'entity.parse.failed' || e?.status === 400)) {
      res.status(400).json({ error: 'Malformed JSON request.' });
      return;
    }
    console.error('Unexpected server error:', sanitizeErrorMessage(err, 'Unknown error'));
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Netra Saathi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

