# OSINT BreachShield Architecture

This document is the canonical map of the current repository. Older design notes may
refer to `apps/` and `services/`; those paths are historical and are not the active
implementation.

## Runtime services

| Service | Location | Port | Responsibility |
|---|---|---:|---|
| Web dashboard | `frontend/` | 3000 | React UI, authentication flow, search results and admin views |
| API backend | `backend/` | 5000 | Express API, OTP/JWT auth, breach search, admin APIs and gateway relay |
| AI/OSINT service | `scraper/` | 8001 | FastAPI service for Telegram/OSINT collection and ML analysis |
| Audit chain | `contracts/` | 8545 | Local Hardhat node and audit anchoring contract |
| Android relay | `android-gateway/` | — | Optional Android SMS gateway client |

## Request flow

1. The browser starts the OTP flow through the Node backend.
2. A verified session may submit a breach search.
3. The backend performs privacy-preserving lookup and risk scoring, optionally
   calling the Python service for AI enrichment.
4. Search and administrative actions are recorded through the audit service.
5. Audit hashes are queued for Merkle batching and later blockchain anchoring.

## Rework rules

- Keep HTTP route handlers thin; business logic belongs in services.
- Keep external integrations behind adapters (`db`, HIBP, Telegram, blockchain).
- Do not perform model loading, blockchain RPC, or long scraper work on the request
  path without a timeout and a fallback.
- Runtime files belong under `data/` or `instance/` and must not be committed.
- New behavior requires a focused backend or frontend test.
- Short-lived timers must be `unref()`'d or explicitly closed during shutdown.

## Local commands

```text
python run_servers.py       # start all services
npm test                     # backend + frontend tests from the repository root
npm run build                # production frontend build
```
