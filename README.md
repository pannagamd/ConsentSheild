# ConsentShield

> *Everyone else detects AI. We protect people from it, and we prove they said no.*

ConsentShield lets anyone protect their photos from AI scrapers and establish verifiable, tamper-proof non-consent on-chain:

1. **Protect (`/protect`):** Upload a photo; the server applies an imperceptible Fast Gradient Sign Method (FGSM) perturbation against pretrained ResNet-18, returns a lossless PNG that looks unchanged to humans while flipping model predictions, and computes its SHA-256 hash.
2. **Prove:** Anchor the cloaked PNG's SHA-256 hash in `ConsentRegistry.sol` via your browser wallet (`window.ethereum`) with owner address and block timestamp.
3. **Verify (`/verify`):** Anyone can upload an image to recompute its SHA-256 bytes and check whether a consent record is registered on-chain.
4. **Demo (`/demo`):** Side-by-side before/after comparison slider and ResNet-18 prediction readout.

## Tech Stack

- **Web & API (`web/`):** Next.js (App Router), TypeScript, plain CSS Modules, `ethers` (backend contract encoding/lookup), and raw EIP-1193 `window.ethereum` (browser wallet signing).
- **ML Cloaking (`ml/`):** Python, PyTorch, `torchvision` (pretrained ResNet-18), Pillow.
- **Smart Contract (`contracts/`):** Solidity (`^0.8.20`) `ConsentRegistry.sol`.
- **Android Client (`android/`):** Kotlin + Jetpack Compose single-screen client (see [android/README-android.md](android/README-android.md)).

## Project Structure

```text
ConsentSheild/
├── web/
│   ├── app/
│   │   ├── page.tsx               # Landing page
│   │   ├── protect/page.tsx       # Upload, cloak, and register consent
│   │   ├── verify/page.tsx        # Public consent verifier
│   │   ├── demo/page.tsx          # Before/after comparison slider
│   │   └── api/
│   │       ├── cloak/route.ts     # Runs ml/cloak.py and hashes PNG output
│   │       ├── register/route.ts  # Encodes unsigned register(bytes32) tx
│   │       └── verify/route.ts    # Hashes image and queries ConsentRegistry
│   ├── components/                # Shared UI components, API client, EIP-1193 wallet helpers
│   ├── lib/                       # Server-side SHA-256 & ethers contract helpers
│   └── .env.local.example         # RPC_URL, CHAIN_ID, CONTRACT_ADDRESS template
├── ml/
│   ├── cloak.py                   # FGSM perturbation script using ResNet-18
│   └── requirements.txt
├── contracts/
│   └── ConsentRegistry.sol        # On-chain hash -> (owner, timestamp) registry
├── android/                       # Kotlin Jetpack Compose Android app
└── assets/                        # Pitch script, slide outline, pre-demo checklist
```

## Getting Started

### 1. Python / ML Setup
```bash
pip install -r ml/requirements.txt
```

### 2. Deploy the Smart Contract
1. Start a local EVM node (e.g. Ganache at `http://127.0.0.1:8545`, Chain ID `31337` / `0x7a69`).
2. Deploy `contracts/ConsentRegistry.sol` (e.g. via [Remix IDE](https://remix.ethereum.org)).
3. Copy `web/.env.local.example` to `web/.env.local` and set `CONTRACT_ADDRESS`:
   ```env
   RPC_URL=http://127.0.0.1:8545
   CHAIN_ID=0x7a69
   CONTRACT_ADDRESS=0x...
   PYTHON_BIN=python
   ```

### 3. Run the Web App
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:3000`.

### 4. Run the Android App (Optional)
See [android/README-android.md](android/README-android.md) for configuring `Config.BASE_URL` and building the debug APK.

### 5. Demo Samples
Place `sample-1.jpg`, `sample-2.jpg`, and `sample-3.jpg` in `web/public/samples/` for the `/demo` slider (the UI falls back cleanly if files are absent).

## Honest Scope & Limits

- **Model specificity:** The FGSM cloak is a proof of concept strongest against the known model class (ResNet-18) it was crafted on.
- **Byte-exact verification:** Verification hashes the exact cloaked PNG bytes; JPEG recompression, cropping, or resizing changes the SHA-256 hash.

## Credits

- Built with design guidelines from [Hallmark](https://github.com/nutlope/hallmark) and polished following [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0).
