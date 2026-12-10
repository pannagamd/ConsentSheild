# ConsentShield — Slide Outline

1. **Title:** ConsentShield — Everyone else detects AI; we protect people from it, and we prove they said no.
2. **Problem:** Personal photos are scraped for AI training without consent, and creators have no way to prove they objected.
3. **How It Works:** Upload a photo, apply an invisible FGSM cloak (PyTorch + ResNet-18), and register its SHA-256 hash on-chain (Solidity).
4. **Live Demo:** Web + Kotlin Android app showing before/after prediction flip, on-chain receipt, and public `/verify` lookup.
5. **Architecture:** Four focused technologies—Next.js, PyTorch, Solidity, and Kotlin—with zero extra databases or mobile third-party libraries.
6. **Limits & Next:** Proof of concept strongest against the crafted model; next up are multi-model ensemble cloaks and an open scraping-consent standard.
