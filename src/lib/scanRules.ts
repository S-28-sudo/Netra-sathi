import type { LanguageCode, MedicineHints, TrustedContact, VoiceAction, GeoCoords } from './types';

/**
 * Exact 7-class label order exported by tools/train_currency.py.
 */
export const CURRENCY_CLASSES = ['10', '20', '50', '100', '200', '500', 'other'] as const;
export type CurrencyClass = (typeof CURRENCY_CLASSES)[number];

export const CURRENCY_ACCEPT_MIN_PROBABILITY = 0.90;
export const CURRENCY_ACCEPT_MIN_MARGIN = 0.20;
export const MAX_TRUSTED_CONTACTS = 3;

export interface CurrencyDecision {
  accepted: boolean;
  denomination: CurrencyClass | null;
  topClass: CurrencyClass;
  topProbability: number;
  secondProbability: number;
  margin: number;
  reason: 'accepted' | 'classified_other' | 'low_confidence' | 'low_margin' | 'invalid_vector';
}

/**
 * Evaluates a 7-class probability vector using the exact acceptance gate
 * defined in tools/train_currency.py:
 *   (prediction < 6) && (top1 >= 0.90) && ((top1 - top2) >= 0.20)
 */
export function evaluateCurrencyProbabilities(probabilities: number[]): CurrencyDecision {
  if (!Array.isArray(probabilities) || probabilities.length !== CURRENCY_CLASSES.length) {
    return {
      accepted: false,
      denomination: null,
      topClass: 'other',
      topProbability: 0,
      secondProbability: 0,
      margin: 0,
      reason: 'invalid_vector',
    };
  }

  for (const p of probabilities) {
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1) {
      return {
        accepted: false,
        denomination: null,
        topClass: 'other',
        topProbability: 0,
        secondProbability: 0,
        margin: 0,
        reason: 'invalid_vector',
      };
    }
  }

  const indexed = probabilities.map((prob, idx) => ({ prob, idx }));
  indexed.sort((a, b) => b.prob - a.prob);

  const top = indexed[0];
  const second = indexed[1];
  const topClass = CURRENCY_CLASSES[top.idx];
  const margin = Number((top.prob - second.prob).toFixed(6));

  if (top.idx === 6) {
    return {
      accepted: false,
      denomination: 'other',
      topClass,
      topProbability: top.prob,
      secondProbability: second.prob,
      margin,
      reason: 'classified_other',
    };
  }

  if (top.prob < CURRENCY_ACCEPT_MIN_PROBABILITY) {
    return {
      accepted: false,
      denomination: null,
      topClass,
      topProbability: top.prob,
      secondProbability: second.prob,
      margin,
      reason: 'low_confidence',
    };
  }

  if (margin < CURRENCY_ACCEPT_MIN_MARGIN) {
    return {
      accepted: false,
      denomination: null,
      topClass,
      topProbability: top.prob,
      secondProbability: second.prob,
      margin,
      reason: 'low_margin',
    };
  }

  return {
    accepted: true,
    denomination: topClass,
    topClass,
    topProbability: top.prob,
    secondProbability: second.prob,
    margin,
    reason: 'accepted',
  };
}

const DENOMINATION_WORDS: Record<Exclude<CurrencyClass, 'other'>, RegExp[]> = {
  '10': [/\bten\s+rupees\b/i, /\bदस\s*रुपय[ेए]\b/u],
  '20': [/\btwenty\s+rupees\b/i, /\bबीस\s*रुपय[ेए]\b/u],
  '50': [/\bfifty\s+rupees\b/i, /\bपचास\s*रुपय[ेए]\b/u],
  '100': [/\b(?:one\s+)?hundred\s+rupees\b/i, /\b(?:एक\s+)?सौ\s*रुपय[ेए]\b/u],
  '200': [/\btwo\s+hundred\s+rupees\b/i, /\bदो\s+सौ\s*रुपय[ेए]\b/u],
  '500': [/\bfive\s+hundred\s+rupees\b/i, /\bपा[ंँ]च\s+सौ\s*रुपय[ेए]\b/u],
};

const RESERVE_BANK_MARKER = /(reserve\s+bank\s+of\s+india|भारतीय\s+रि[जज़]र्व\s+बैंक|guaranteed\s+by\s+the\s+central\s+government|i\s+promise\s+to\s+pay)/i;

export interface OcrCurrencyMatch {
  matched: boolean;
  denomination: Exclude<CurrencyClass, 'other'> | null;
  hasBankMarker: boolean;
  reason: 'matched' | 'missing_bank_marker' | 'ambiguous' | 'no_match';
}

/**
 * Conservative experimental OCR fallback matching described in README:
 * requires matching denomination digits, denomination words, AND a reserve-bank marker.
 * Never claims counterfeit verification.
 */
export function matchCurrencyOcrFallback(text: string): OcrCurrencyMatch {
  const normalized = (text || '').trim();
  if (!normalized) {
    return { matched: false, denomination: null, hasBankMarker: false, reason: 'no_match' };
  }

  const hasBankMarker = RESERVE_BANK_MARKER.test(normalized);
  const candidates: Array<Exclude<CurrencyClass, 'other'>> = [];

  for (const denom of ['500', '200', '100', '50', '20', '10'] as const) {
    const digitPattern = new RegExp(`(?:₹|rs\\.?|inr)?\\s*\\b${denom}\\b`, 'i');
    const hasDigit = digitPattern.test(normalized);
    const hasWord = DENOMINATION_WORDS[denom].some((rx) => rx.test(normalized));
    if (hasDigit && hasWord) {
      candidates.push(denom);
    }
  }

  if (candidates.length === 0) {
    return { matched: false, denomination: null, hasBankMarker, reason: 'no_match' };
  }

  if (candidates.length > 1) {
    return { matched: false, denomination: null, hasBankMarker, reason: 'ambiguous' };
  }

  if (!hasBankMarker) {
    return { matched: false, denomination: null, hasBankMarker: false, reason: 'missing_bank_marker' };
  }

  return {
    matched: true,
    denomination: candidates[0],
    hasBankMarker: true,
    reason: 'matched',
  };
}

const STRENGTH_PATTERN = /\b(\d{1,4}(?:\.\d{1,2})?\s?(?:mg|mcg|g|ml|iu))\b/gi;
const EXPIRY_PATTERN = /(?:exp(?:iry)?(?:\s*date)?|use\s*before|best\s*before)[:.\s-]*([0-3]?\d[\/.\-][01]?\d[\/.\-](?:20)?\d{2}|[01]?\d[\/.\-](?:20)?\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-\/]+(?:20)?\d{2})/i;

const MONTH_MAP: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Parses a candidate expiry token (MM/YYYY, DD/MM/YYYY, or MON YYYY) to a Date at end of that period.
 * Returns null if ambiguous or invalid.
 */
export function parseExpiryDate(rawToken: string): Date | null {
  const token = rawToken.trim().toLowerCase();

  // DD/MM/YYYY or DD/MM/YY
  const dmy = token.match(/^([0-3]?\d)[\/.\-]([01]?\d)[\/.\-]((?:20)?\d{2})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month - 1, day, 23, 59, 59));
    }
    return null;
  }

  // MM/YYYY or MM/YY
  const my = token.match(/^([01]?\d)[\/.\-]((?:20)?\d{2})$/);
  if (my) {
    const month = Number(my[1]);
    const year = my[2].length === 2 ? 2000 + Number(my[2]) : Number(my[2]);
    if (month >= 1 && month <= 12) {
      // Last day of that month
      return new Date(Date.UTC(year, month, 0, 23, 59, 59));
    }
    return null;
  }

  // MON YYYY or MON YY
  const monY = token.match(/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-\/]+((?:20)?\d{2})$/);
  if (monY) {
    const month = MONTH_MAP[monY[1]];
    const year = monY[2].length === 2 ? 2000 + Number(monY[2]) : Number(monY[2]);
    if (month) {
      return new Date(Date.UTC(year, month, 0, 23, 59, 59));
    }
  }

  return null;
}

/**
 * Extracts uncertain printed strength and explicitly labelled possible expiry date.
 * Never recommends dosing or confirms safety.
 */
export function extractMedicineHints(text: string, referenceDate: Date = new Date()): MedicineHints {
  const source = (text || '').trim();
  const seen = new Set<string>();
  const strengths: string[] = [];

  for (const match of source.matchAll(STRENGTH_PATTERN)) {
    const formatted = match[1].replace(/\s+/g, ' ').trim();
    const key = formatted.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      strengths.push(formatted);
    }
  }

  const expiryMatch = source.match(EXPIRY_PATTERN);
  const possibleExpiry = expiryMatch ? expiryMatch[1].trim() : null;
  let expiryIsPast: boolean | null = null;

  if (possibleExpiry) {
    const parsed = parseExpiryDate(possibleExpiry);
    if (parsed) {
      expiryIsPast = parsed.getTime() < referenceDate.getTime();
    }
  }

  return {
    strengths,
    possibleExpiry,
    expiryIsPast,
    confirmationRequired: true,
  };
}

/**
 * Splits OCR text into clean spoken lines, skipping empty whitespace lines.
 */
export function splitReadableLines(rawText: string): string[] {
  return (rawText || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
}

/**
 * Structural validation matching README: 7 to 15 digits (optional leading + and separators).
 */
export function normalizePhoneDigits(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

export function validatePhoneNumber(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'empty' };
  }
  if (!/^[\d\s+\-()]+$/.test(trimmed)) {
    return { valid: false, normalized: '', error: 'characters' };
  }
  const digits = normalizePhoneDigits(trimmed);
  if (digits.length < 7 || digits.length > 15) {
    return { valid: false, normalized: digits, error: 'length' };
  }
  const normalized = trimmed.startsWith('+') ? `+${digits}` : digits;
  return { valid: true, normalized };
}

export function canAddTrustedContact(existing: TrustedContact[], candidatePhone: string): { ok: boolean; error?: 'limit' | 'duplicate' | 'invalid_phone' } {
  if (existing.length >= MAX_TRUSTED_CONTACTS) {
    return { ok: false, error: 'limit' };
  }
  const phoneCheck = validatePhoneNumber(candidatePhone);
  if (!phoneCheck.valid) {
    return { ok: false, error: 'invalid_phone' };
  }
  const candidateDigits = normalizePhoneDigits(candidatePhone);
  if (existing.some((c) => normalizePhoneDigits(c.phone) === candidateDigits)) {
    return { ok: false, error: 'duplicate' };
  }
  return { ok: true };
}

export function formatEmergencySms(contactName: string, coords: GeoCoords | null, isDemo: boolean): string {
  const prefix = isDemo ? '[DEMO - NOT SENT] ' : '';
  const locationPart = coords
    ? ` Location: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)} (https://maps.google.com/?q=${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)})`
    : ' Location unavailable.';
  return `${prefix}Netra Saathi emergency alert for ${contactName}: I need assistance right away. Please call or check on me.${locationPart}`;
}

/**
 * Fixed vocabulary voice command parser (English, Hindi, Odia).
 * Deliberately rejects arbitrary text so recognition mistakes never execute unintended actions.
 */
export function parseVoiceCommand(transcript: string, _lang?: LanguageCode): VoiceAction {
  const t = (transcript || '').trim().toLowerCase();
  if (!t) return { type: 'unknown', transcript };

  if (/\b(stop|quiet|cancel|ruk|ruko|band)\b/i.test(t) || /(रुको|बंद|ଥମ୍|ବନ୍ଦ)/.test(t)) {
    return { type: 'stop' };
  }
  if (/\b(pause)\b/i.test(t) || /(रोको|ବିରାମ)/.test(t)) {
    return { type: 'pause' };
  }
  if (/\b(resume|continue)\b/i.test(t) || /(जारी|ଆଗକୁ)/.test(t)) {
    return { type: 'resume' };
  }
  if (/\b(repeat|again|dobara|phir)\b/i.test(t) || /(दोबारा|फिर|ପୁଣି)/.test(t)) {
    return { type: 'repeat' };
  }
  if (/\b(emergency|help|sos|bachao|madad)\b/i.test(t) || /(आपात|मदद|बचाओ|ଜରୁରୀ|ସାହାଯ୍ୟ)/.test(t)) {
    return { type: 'navigate', tab: 'emergency' };
  }
  if (/\b(medicine|label|tablet|dawai|dawa)\b/i.test(t) || /(दवाई|दवा|ଔଷଧ)/.test(t)) {
    return { type: 'read_mode', mode: 'medicine' };
  }
  if (/\b(read|text|padho|scan)\b/i.test(t) || /(पढ़|पढ़ो|ପଢ଼|ପଢ଼ନ୍ତୁ)/.test(t)) {
    return { type: 'navigate', tab: 'read' };
  }
  if (/\b(cash|money|note|rupee|rupees|paisa)\b/i.test(t) || /(पैसा|नोट|रुपया|টକା|ଟଙ୍କା|ନୋଟ)/.test(t)) {
    return { type: 'navigate', tab: 'cash' };
  }
  if (/\b(remember|reminder|note|record|voice|yaad)\b/i.test(t) || /(याद|रिमाइंडर|ମନେ|ସ୍ମରଣ)/.test(t)) {
    return { type: 'navigate', tab: 'remember' };
  }
  if (/\b(settings|language|bhasha)\b/i.test(t) || /(सेटिंग|भाषा|ସେଟିଂ|ଭାଷା)/.test(t)) {
    return { type: 'navigate', tab: 'settings' };
  }
  if (/\b(home|start|back|mukhya)\b/i.test(t) || /(होम|घर|ମୁଖ୍ୟ|ଘର)/.test(t)) {
    return { type: 'navigate', tab: 'home' };
  }

  return { type: 'unknown', transcript };
}

export const PRACTICE_MEDICINE_SAMPLE_TEXT = `FICTIONAL PRACTICE SAMPLE — NOT REAL MEDICINE
Paracetamol Tablets IP
Strength: 500 mg
Batch No: DEMO-0412
MFG: 04/2022
EXP: 03/2024
Store in a cool, dry place.
Keep out of reach of children.`;

export const PRACTICE_CASH_SAMPLE_RESULT = {
  denomination: '100' as const,
  rawText: 'PRACTICE SAMPLE — SIMULATED ₹100 NOTE (NOT REAL CURRENCY)',
};
