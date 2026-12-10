# ConsentShield Frontend (`web/`)

Next.js (App Router) + TypeScript + plain CSS Modules frontend for ConsentShield.

## How to Run

```bash
cd web
npm install
npm run dev
```

For a production build and local server check:

```bash
cd web
npx tsc --noEmit
npm run build
npm run start
```

Open `http://localhost:3000`.

## Pages

- `/` (`web/app/page.tsx`): Landing page with the ConsentShield pitch, example cloak/hash preview card, 3-step workflow (`Protect`, `Prove`, `Verify`), honest scope/limits, and CTAs to `/protect`, `/verify`, and `/demo`.
- `/protect` (`web/app/protect/page.tsx`): Photo upload via `ImageDropzone`, `POST /api/cloak` with multi-step progress and cancel support, before/after ResNet-18 prediction bars, downloadable lossless cloaked PNG, copyable SHA-256 hash, and `POST /api/register` consent receipt (`txHash`, `owner`, `timestamp`).
- `/verify` (`web/app/verify/page.tsx`): Public verification lookup calling `POST /api/verify` with distinct **Consent record registered** (`owner`, formatted `timestamp`), **No consent record found**, and **Error** states.
- `/demo` (`web/app/demo/page.tsx`): Judge-facing comparison stage with three sample tabs, keyboard- and pointer-accessible `BeforeAfterSlider`, high-contrast ResNet-18 prediction delta cards, and a **Run live cloak on sample** trigger.

## Components (`web/components/`)

- `SiteHeader.tsx` / `SiteFooter.tsx`: Shared navigation (`Protect`, `Verify`, `Demo`) and proof-of-concept footer.
- `Button.tsx`: `primary`, `secondary`, and `ghost` buttons/links with loading spinner support.
- `Card.tsx`: Surface container (`surface`, `subtle`, `verified`, `warn` tones).
- `StatusBadge.tsx`: Compact status indicator (`neutral`, `verified`, `warning`, `error`).
- `Spinner.tsx`: Accessible loading indicator respecting `prefers-reduced-motion`.
- `ErrorMessage.tsx`: Error alert banner with optional retry action.
- `ImageDropzone.tsx`: Drag-and-drop + file picker with image validation, preview frame, and `:focus-visible` keyboard ring.
- `BeforeAfterSlider.tsx`: Clipped pixel comparison slider with range keyboard support and missing-sample fallback rendering.
- `api-client.ts`: Typed client for `/api/cloak`, `/api/register`, and `/api/verify`, plus `ApiError` and mock fallback handling.
- `wallet.ts`: Raw EIP-1193 (`window.ethereum`) helpers (`connectWallet`, `ensureChain` for Ganache `0x7a69` / `31337` at `http://127.0.0.1:8545`, `sendTransaction`, `waitForReceipt`, `getBlockTimestamp`) and typed `WalletError` handling.
- `format.ts`: Confidence percentage, timestamp (`number | string`), and cloaked PNG filename formatters.

## Notes for Backend Integration (Person A)

1. **API Contract:**
   - `POST /api/cloak` (`multipart/form-data`, field `"image"`) -> `{ image` (or `imageUrl`), `before` (or `original`): `{ label, confidence }`, `after` (or `cloaked`): `{ label, confidence }`, `hash }`
   - `POST /api/register` (`application/json`, `{ hash }`) -> `{ hash, chainId, tx: { to, data } }` (unsigned transaction signed & sent by the user's browser wallet)
   - `POST /api/verify` (`multipart/form-data`, field `"image"`) -> `{ hash, registered, owner, timestamp }`
2. **Automatic Mock Fallback:** While `web/app/api/*` routes return `404`/`405`/`502`/`503` (or cannot be reached), `api-client.ts` falls back to clearly labelled simulated responses (`Simulated response (backend offline)`). As soon as real Next.js API routes are placed in `web/app/api/**`, the frontend switches to real responses automatically with zero edits required.
3. **Sample Images for `/demo`:** Add `sample-1.jpg`, `sample-2.jpg`, and `sample-3.jpg` under `web/public/samples/`. If any file is missing, `/demo` renders a labeled specimen fallback in the slider without crashing.
4. **Confidence & Timestamps:** Confidences in `0..1` (or `0..100`) and timestamps as Unix seconds, Unix milliseconds, or ISO strings are normalized automatically.
5. **Timeouts:** `/api/cloak` waits up to 90s; `/api/register` and `/api/verify` wait up to 45s.

## Known Notes & Credits

- **Backend routes not yet in repo:** End-to-end integration against live Python/Solidity routes could not run yet because `web/app/api/` is not present on this branch.
- **Design & Polish Credits:** Built following Hallmark (`nutlope/hallmark`) layout/floor rules and polished with Unslop (`heydamir/unslop`, Damir Sokolovsky, CC BY 4.0).
