# ConsentShield — 3-Minute Pitch Script

**One-line pitch:** *Everyone else detects AI. We protect people from it, and we prove they said no.*

---

## 1. Problem (0:00 – 0:20 | 20s)

- **On screen:** Landing page (`/`), headline and problem statement.
- **Speaker:**
  > "Every day, people's personal photos are scraped to train AI models without their permission. Existing tools try to detect AI after the fact—none of them protect your photos beforehand or give you proof that you objected. *Everyone else detects AI. We protect people from it, and we prove they said no.*"

## 2. Protect (0:20 – 1:20 | 60s)

- **On screen:** `/protect` page (or Android app). Upload one of the 3 demo photos (e.g., golden retriever). Show the before/after slider and the model prediction flip.
- **Speaker:**
  > "With ConsentShield, you pick a photo and our server runs an FGSM adversarial perturbation using PyTorch and ResNet-18. To human eyes, the before and after images look identical. To a vision model, the original 'golden retriever' at high confidence now reads as a completely different class. You get protection without ruining your photo."

## 3. Prove (1:20 – 2:05 | 45s)

- **On screen:** Click **Register consent** -> confirm/complete registration -> show the SHA-256 hash, owner address, transaction hash, and timestamp.
- **Speaker:**
  > "Next, we take the SHA-256 hash of that exact cloaked PNG and register it on our Solidity `ConsentRegistry` smart contract. No database, no central gatekeeper—just an immutable, timestamped 'do not train on this' consent record tied to the owner's address."

## 4. Verify (2:05 – 2:35 | 30s)

- **On screen:** Switch to `/verify` and drop the pre-registered cloaked PNG to show the live on-chain record. Then hold up or mirror the Kotlin Android app showing the same protect-and-register flow.
- **Speaker:**
  > "Anyone—a creator, a dataset auditor, or an AI company—can drop an image into our public verifier to check its owner and timestamp. And because creators shoot on their phones, we built a lightweight Kotlin Jetpack Compose Android app that runs the exact same flow from mobile."

## 5. Close (2:35 – 3:00 | 25s)

- **On screen:** Final summary / architecture slide (Next.js, PyTorch, Solidity, Kotlin).
- **Speaker:**
  > "To be transparent about limits: this cloak is a proof of concept that is strongest against the model class it was crafted on. Next, we'd expand to multi-model ensemble cloaks and an open consent standard that AI trainers check before scraping. We built the whole stack with just four focused tools—Next.js, PyTorch, Solidity, and Kotlin—and it's live today. Thank you."

---

## 5 Likely Judge Questions & Honest Answers

1. **Q: Doesn't JPEG compression or resizing break both the cloak and the SHA-256 hash?**
   **A:** Yes. We save cloaked outputs as lossless PNGs so the exact bytes match the on-chain SHA-256 hash. In production, perceptual hashing (pHash) would complement exact-byte SHA-256 for re-encoded copies, and stronger iterative perturbations survive light resizing.

2. **Q: Can't an attacker just train on a different model architecture than ResNet-18?**
   **A:** That's our main known limit—an FGSM cloak is strongest against the model it was crafted on. The next step is crafting perturbations against an ensemble of vision models (ViT, CLIP, ConvNeXt) for transferability.

3. **Q: Why use a blockchain instead of a regular database?**
   **A:** A consent registry only works if no single company can edit or delete your objection later. Storing a `bytes32` hash, owner address, and timestamp in a minimal Solidity mapping gives public, tamper-proof verification with zero database infrastructure.

4. **Q: Why not run PyTorch directly on the Android phone?**
   **A:** Running gradient backprop on mobile is slow and heavy for a thin client. Keeping PyTorch on the Next.js server lets the Kotlin app stay tiny, fast, and dependency-free while sharing the exact same API as the web app.

5. **Q: What stops someone else from registering my photo before I do?**
   **A:** Right now it's first-to-register on-chain. Adding a signed upload challenge or linking the hash to a verified creator identity would establish prior ownership before registration.
