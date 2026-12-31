# Production audit — 2026-12-30/31 WIB

## Verified production behavior

- Frontend branch began at `427cadad56b648e9dd5ad3d90066421b28fd0e6e`, matching remote main. No deployment performed during this audit. Production asset equivalence remains unchecked.
- MOZY EC2 instance and system checks OK; worker, emulator and Appium services active. Approximately 13 days host uptime; root filesystem 38% used.
- Local and server hashes match for `mozy.mjs`, `queue-worker.mjs`, and `worker-preflight.mjs`. This is a targeted comparison, not full filesystem parity.
- Emulator timezone Asia/Jakarta. With explicit permission, replaced the administrator's obsolete SSH /32 with the current /32; no restart.
- Authorized Repsol search for 2026-01-01 through 2026-12-30 completed: 12 receipts uploaded; temporary-card cleanup journal absent. Authenticated API returned completed and 12 JPEGs, each downloaded and checked against its server SHA-256. Browser preview/PDF not exercised in this audit.
- `/api/trip` place and route requests both returned the application's TomTom access-denied error. Upstream credentials/permissions require inspection; no evidence yet identifying the precise account setting. No key was exposed or changed.
- BPJT tariff source parsed. Current CTP source returned HTTP 200 but the old parser rejected it. After the local fix, live source audit successfully parsed 28 CTP directed pairs.

## Local fixes, not deployed

1. Bind MOZY reuse and creation to the verified cardRef. Previously only dates were matched and the verified reference was discarded. Backend already returns/accepts cardRef. Missing verification identity fails closed. No new cards authorized.
2. Resolve explicit inert React stream fragments in the CTP tariff page and omit crossed-out historical prices. Scripts are not evaluated. Existing table, pair, price and vehicle-class validations remain; incomplete fragments and ambiguous prices fail closed.

## Validation

- Before changes: 131 frontend, 24 backend and 14 worker tests passed.
- After changes: 135 frontend tests passed; build and diff whitespace check passed.
- Added regression cases: separate authorized cards with identical dates; missing verification identity; current streamed CTP markup and discounted prices; incomplete fragments and ambiguous active prices.
- Sanitized public CTP response fixture captured 2026-12-30; not a tariff fallback.

## Outstanding

- Inspect TomTom/Vercel account settings, restore Search and Routing authorization, then retest live journeys. Dashboard access requested; no answer yet.
- Review/approve deployment of local fixes, then verify browser search, preview and PDF.
- Full backend source parity not established: read-only SSM lookup under /home/ubuntu found no matching file; broader lookup was blocked by expired AWS session.
- Nationwide tariff/ramp coverage and actual debits remain outside the evidence of passing unit tests. Unknown prices remain unknown; no reverse-direction prices fabricated.
