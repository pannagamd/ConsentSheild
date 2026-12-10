# ConsentShield — Pre-Demo Checklist

Run through every item before stepping up to present:

- [ ] **3 demo photos ready** — verified to flip ResNet-18 predictions cleanly in under 15 seconds each (stored on both laptop and Android phone).
- [ ] **Contract address set** — `ConsentRegistry.sol` deployed, contract address and RPC URL configured in `web/.env.local` (and `.env.local` is not committed).
- [ ] **One example already registered** — pre-registered cloaked PNG ready on disk so `/verify` works immediately without waiting on a live testnet transaction.
- [ ] **Backup video recorded** — full end-to-end screen recording (web + Android flow) saved locally in case Wi-Fi or RPC stalls.
- [ ] **Laptop and phone on the same Wi-Fi** — Android `Config.BASE_URL` updated to the backend laptop's LAN IP (`http://<LAN_IP>:3000`) and `ApiClient.mockMode = false`.
- [ ] **Charger and hotspot ready** — laptop and phone charged, mobile hotspot ready as Wi-Fi fallback, browser wallet unlocked and funded.
