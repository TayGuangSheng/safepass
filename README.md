# SafePass+

SafePass+ is a focused XRPL prototype for identity, aid, and payments. This repo wires XRPL devnet/testnet flows with a Node/TypeScript backend and a lightweight React Native + Next.js demo UI.

## What is implemented

- XRPL wallet creation + funding (devnet/testnet faucet)
- RLUSD-style issued token flow (trustline + issued payments)
- "Good enough" identity metadata stored on XRPL account (AccountSet Domain pointer)
- Time-based escrow flow (XRP-only on XRPL; used here as the aid schedule primitive)
- Mock credential storage (local JSON)
- Family circle linking (off-chain registry + join code)
- Offline payment queue (QR creation + sync when online)
- Identity recovery desk (challenge + biometric demo, reissues identity pointer)
- Registration desk (create wallet + identity before disbursement)
- Family balance + transfers (summary + in-family RLUSD transfers)

## Project layout

- `backend/` Node/TypeScript API that talks to XRPL
- `apps/mobile/` React Native demo app (simple action buttons)
- `apps/dashboard/` Next.js NGO dashboard demo

## Backend setup

```bash
cd backend
npm install
npm run dev
```

Env vars (optional):

```bash
# XRPL devnet by default
XRPL_WS_URL=wss://s.devnet.rippletest.net:51233
PORT=4000
```

## Quick demo flow

1) Create issuer + recipient wallets
2) Add trustline from recipient to issuer
3) Issue RLUSD test tokens
4) Create escrow for scheduled aid
5) Finish escrow after time lock
6) Issue identity metadata to XRPL account

Sample requests:

```bash
# Run a full guided demo (creates wallets, trustline, RLUSD, escrow, identity)
curl -X POST http://localhost:4000/demo/setup \
  -H "Content-Type: application/json" \
  -d '{}'

# Create and fund a wallet
curl -X POST http://localhost:4000/wallets

# Trustline to issuer
curl -X POST http://localhost:4000/wallets/trustline \
  -H "Content-Type: application/json" \
  -d '{"seed":"s...","issuer":"r...","currency":"RLUSD","limit":"100000"}'

# Issue RLUSD
curl -X POST http://localhost:4000/rlusd/issue \
  -H "Content-Type: application/json" \
  -d '{"issuerSeed":"s...","destination":"r...","amount":"50","currency":"RLUSD"}'

# Create escrow (XRP only)
curl -X POST http://localhost:4000/escrow/create \
  -H "Content-Type: application/json" \
  -d '{"seed":"s...","destination":"r...","amountXrp":"1","finishAfterSeconds":3600}'

# Finish escrow (after time lock)
curl -X POST http://localhost:4000/escrow/finish \
  -H "Content-Type: application/json" \
  -d '{"seed":"s...","owner":"r...","offerSequence":123}'

# Issue identity metadata
curl -X POST http://localhost:4000/identity/issue \
  -H "Content-Type: application/json" \
  -d '{"subjectSeed":"s...","refugeeId":"family-4-aminah","credential":{"type":"RefugeeFamily","size":4}}'

# Get balances (XRP + issued tokens)
curl http://localhost:4000/accounts/r.../balances

# Create a family circle
curl -X POST http://localhost:4000/families/create \
  -H "Content-Type: application/json" \
  -d '{"name":"Family Circle","members":[{"address":"r...","label":"Caregiver"}]}'

# Join a family circle by code
curl -X POST http://localhost:4000/families/add-member \
  -H "Content-Type: application/json" \
  -d '{"familyIdOrCode":"FAM-XXXXXX","address":"r...","label":"Sibling"}'

# Family balance summary (RLUSD)
curl "http://localhost:4000/families/summary/FAM-XXXXXX?currency=RLUSD&issuer=r..."

# Transfer within family only
curl -X POST http://localhost:4000/families/transfer \
  -H "Content-Type: application/json" \
  -d '{"familyIdOrCode":"FAM-XXXXXX","seed":"s...","toAddress":"r...","amount":"5","currency":"RLUSD","issuer":"r..."}'

# Sync offline payments (when back online)
curl -X POST http://localhost:4000/offline/payments \
  -H "Content-Type: application/json" \
  -d '{"seed":"s...","payments":[{"destination":"r...","amount":"5","currency":"RLUSD","issuer":"rISSUER"}]}'

# Start identity recovery (demo)
curl -X POST http://localhost:4000/recovery/start \
  -H "Content-Type: application/json" \
  -d '{"recoveryId":"family-4-aminah"}'

# Complete identity recovery (demo passcode: SAFE)
curl -X POST http://localhost:4000/recovery/complete \
  -H "Content-Type: application/json" \
  -d '{"challengeId":"...","biometricCode":"SAFE"}'

# Register a new community member (onboarding)
curl -X POST http://localhost:4000/onboarding/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Amina","familyName":"Amina Family","familySize":4,"issuerAddress":"r..."}'
```

## Notes

- XRPL Escrow only supports XRP. For RLUSD-style aid, this MVP uses XRP escrows for time locks and issued-token payments for the stable value leg.
- Identity metadata uses AccountSet `Domain` as a simple, on-ledger pointer to off-chain credentials.
- Issued currencies longer than 3 characters (like `RLUSD`) are encoded to 160-bit hex for XRPL transactions.
- Family groups and offline queues are demo-only, stored locally or in backend JSON for clarity.

## Next steps

- Replace mock credential storage with IPFS
- Add biometric auth in the mobile app
- Add geofencing checks via a backend oracle
