# MOZY in the main form — owned-card local trial

Start Appium, then run the website with:

```
ANDROID_HOME=/Users/agushidayatullah/Library/Android/sdk MOZY_LOCAL_WORKER=/Users/agushidayatullah/Documents/Codex/jejak-tol-worker node server.mjs
```

Open http://127.0.0.1:4173/. The existing operator dropdown gains MOZY only when the explicit local adapter is enabled. Enter the authorized TapCash Repsol number, dates and transaction-day filters, then submit the normal form. Results use the existing table/cards, summary, filters and CSV/Excel export. One Lihat struk button opens original MOZY JPGs in shared A4 sheets, up to nine originals per page. The existing PDF exporter renders these same sheets; it does not recreate transaction text. CSV/Excel remain available.

The adapter checks the card against the private worker HMAC before collection. It is not a Vercel function and is bound to the development server's loopback address. Host/origin checks prevent cross-site calls. Original links are random, expire after 24 hours, and disappear on server restart. Local artifact files are retained separately. Do not expose this server through a tunnel or bind it to a public address.

Current automatic path uses the already registered owner favorite. Temporary add/export/delete was verified separately under supervision; that lifecycle is not yet automated by this adapter. The shared UI is implemented, not production deployed. The MOZY end-date display discrepancy needs a boundary-date test. No arbitrary-card access is enabled.

Browser verification: submitted the main form for the authorized card and 2026-01-01 through 2026-12-03. Eight live receipts appeared in the shared results table, totaling Rp136,000. Selecting weekend reduced the shared result to one receipt/Rp17,000; restoring all days returned eight. `Lihat struk` opened the original 900-pixel JPG in the existing modal. All 119 tests and production build pass. Foreign origins and non-authorized card numbers receive 403 before collection. Local test server may remain running for user review; restart it after changing the server adapter.

Review changes: MOZY rows now expose only Lihat struk. Shared receiptPages generates A4 sheets with up to nine original images, reused by preview and savePDF. Live browser verification with eight owner receipts: one page, three columns, eight decoded JPGs, no image exceeds page bounds, and no duplicate original-link buttons. Selecting all and downloading PDF produced a valid 1,291,022-byte PDF with one page (the combined page is rasterized by the existing exporter). Pagination/escaping/missing-image tests added; all 121 tests pass. Production remains unchanged.
