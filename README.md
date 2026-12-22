# Netra Saathi — debugged backend recovery

This is a corrected copy of the nine supplied files with a provisional replacement for the missing `src/lib/scanRules.ts`. The original React frontend (`src/main.tsx`, components, assets and styles) was not supplied. This package can run its API independently; it is not a complete website. Original uploads were not overwritten.

## Windows / VS Code setup

1. Extract the ZIP. In VS Code open the extracted `NetraSaathi-Debugged` directory.
2. Install Node.js 24 LTS. Open a terminal in that directory.
3. Run `npm ci` if the included package-lock.json is present, otherwise `npm install`.
4. Run `Copy-Item .env.example .env.local` in PowerShell, or `cp .env.example .env.local` in Bash. Edit `.env.local` and add your Gemini API key. Keep the key server-side. Set `GEMINI_MODEL` to an image-capable model your Gemini API key can access; the example uses `gemini-3.8-flash` based on published Google documentation.
5. Run `npm run api`. Open `http://localhost:3000/api/health`. The `scanAvailable` flag indicates API key configuration only, not a verified connection. Without a key, valid image scan requests return 503.
6. Run `npm test` and `npm run lint` for helper and TypeScript checks. No API key is needed for these checks.

## API endpoints

- GET `/api/health`: server and configuration status.
- POST `/api/scan/read`: JSON `{ "imageDataUrl": "data:image/png;base64,...", "mode": "text", "source": "upload" }`. Mode can also be `medicine`.
- POST `/api/scan/cash`: JSON `{ "imageDataUrl": "data:image/png;base64,...", "source": "camera" }`.
- Both POST endpoints also accept `mimeType` / `base64` instead of `imageDataUrl`.
- Invalid payload: 400; excessive payload: 413; API key not configured: 503; Gemini failure: 502.

## Restore frontend and deploy

Export the entire project from Google AI Studio, including `src`, `public` (if present) and assets. Merge fixes carefully; compare the recovered original `scanRules.ts` to the provisional one before replacement because the medicine response shape and confidence thresholds may differ. Keep the original frontend, CSS and assets. Do not overwrite your complete `src` folder with this partial folder.

Once the frontend is restored, `npm run dev` serves Vite and the API on the same port. Run `npm run build` and then `npm start` to serve `dist` using Express. A static-only hosting service cannot execute this Express backend without an appropriate server runtime. On Render or an equivalent Node host, set `PORT` (if needed), `GEMINI_API_KEY`, and `GEMINI_MODEL` as environment variables, build with `npm ci && npm run build` and start with `npm start`. Do not deploy until the frontend is restored and tested.

## Known limitations

- The original helper module was unavailable. Its replacement extracts visible medicine lines only and uses conservative illustrative thresholds for currency and supporting OCR. Its output structure is provisional; the original frontend may expect a different medicine schema. Gemini scores are generated estimates, not calibrated probabilities. Never rely on these predictions to determine note authenticity, make payment decisions, or identify/take medication. Verify against the original independently.
- Text and currency scans use a remote Gemini API, require network connectivity and send the uploaded image to Google. This upload does not implement offline OCR, reminders, voice output, emergency alerts, camera UI, a database, or authentication. Do not use the unauthenticated scan endpoints for public production traffic without access controls, rate limits and a review of privacy and costs.
- No actual Gemini key was provided. Live inference has not been verified.
- A full frontend build is impossible until `src/main.tsx` and the original UI sources are supplied.

## Verification performed

- Original `npm install`: failed with ERESOLVE (esbuild 0.25 vs Vite 8.4.5 requiring 0.27 or 0.28 if installed). Removed the unused direct esbuild dependency; regenerated dependency lockfile. Corrected install succeeded (174 packages).
- `npm run lint`: passed.
- `npm test`: 5/5 helper tests passed.
- API-only server startup and HTTP checks: health 200; missing/malformed image 400 for both scan endpoints; valid base64 image with no API key 503 for both scan endpoints; unknown API 404; malformed JSON 400. All expected results observed.
- Original frontend build (with compatible dependencies): failed because `/src/main.tsx` is missing. This is expected and is not resolved by this package.
- Live Gemini OCR and banknote predictions: not tested (no API key supplied).
