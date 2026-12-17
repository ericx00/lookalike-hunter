# Look-alike Hunter

Find the fake domains copying a brand before its customers do.

Type a domain such as `safaricom.co.ke`. The hunter builds up to 3,000 look-alikes, checks the 350 most likely in public DNS, reads Certificate Transparency logs for fresh HTTPS certificates, and ranks what it finds by risk. A daily GitHub Action runs the same engine over ten Kenyan brands that scammers copy most and publishes a watchlist.

**Live site:** https://lookalike-hunter.vercel.app

## Why it exists

Fake M-PESA promotions, KRA refund messages and eCitizen payment pages are among the most common scams in Kenya. Tools such as dnstwist are excellent, but they are command-line only, global by default, and know nothing about `.co.ke`, `.go.ke` or words like "mpesa". This project is a dnstwist-style engine rebuilt for the web, with an East African lens and an honest risk score.

## What it does

1. **Builds look-alikes with 13 tricks:** missing, doubled and swapped letters, neighbouring QWERTY keys, ASCII look-alikes (`rn` for `m`, `0` for `o`), Cyrillic and Greek twins stored as punycode, hyphens, one-bit memory errors, vowel swaps, a letter added at the end, scam keywords (`-login`, `-mpesa`, `-bonus`) and 27 other endings including `.co.ke`, `.ke`, `.africa`, `.co.ug` and `.co.tz`.
2. **Checks public DNS only.** One NS query over HTTPS (Cloudflare, falling back to Google) decides whether a name is registered. Only registered names get A and MX follow-ups. A null MX (`0 .`, RFC 7505) counts as no mail. The tool never connects to a look-alike site.
3. **Reads Certificate Transparency** through crt.sh. A new certificate on a look-alike is often the first sign of a phishing kit going live, and names found there that the generator missed (for example `brand-rewards.com`) are checked too. Hosting platforms that only carry the brand in a subdomain, such as `brand.github.io`, are ignored.
4. **Scores risk from 0 to 100** with signals a defender can verify: website, mail server, certificate age, scam keyword, foreign letters, and three discounts for names that are parked or point back at the real brand (defensive registrations).

| Signal | Points |
| --- | --- |
| Registered | +25 |
| Website address (A) | +15 |
| Mail server (MX) | +20 |
| HTTPS certificate in the last 30 days | +20 |
| Older HTTPS certificate | +8 |
| Scam keyword added | +10 |
| Cyrillic or Greek look-alike letters | +10 |
| Parked or for sale | −10 |
| Same nameservers as the real site | −20 |
| Same IP addresses as the real site | −35 |

High is 60 or more, medium 35 to 59.

## Architecture

```
app/page.tsx            form and results (client component, CSV export)
app/api/scan/route.ts   same-origin check, input validation, rate limit, 1 h cache
lib/permute.ts          look-alike generator (pure, deterministic)
lib/dns.ts              DNS over HTTPS with resolver fallback
lib/ct.ts               crt.sh certificate search
lib/score.ts            risk scoring
lib/scan.ts             orchestration with a bounded worker pool
scripts/watch.ts        daily Kenya watchlist, run by .github/workflows/watch.yml
data/watchlist.json     the watchlist the site renders, committed by the Action
```

The watchlist needs no database: the Action commits the JSON, and the commit redeploys the site.

## Security and abuse controls

- Passive only. No HTTP requests, port scans or screenshots of suspect sites.
- The scan API answers only requests from the site's own origin, caps request size, rejects names under three letters, limits each visitor to 5 checks in 10 minutes and each server instance to 60, and caches results for an hour.
- Strict Content Security Policy with a per-request nonce, HSTS, `frame-ancestors 'none'` and a deny-all policy on API responses.
- CSV export neutralises spreadsheet formulas.
- Nothing you check is stored.

## Limits

A registered look-alike is not proof of phishing. Brands buy defensive names, and many are parked. Only the 350 most likely candidates are checked per web request, to stay inside free-tier time limits. Run the engine locally for a full sweep.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # unit tests with an in-memory fake DNS server
npm run watch:scan   # rebuild data/watchlist.json
```

## Deploy

Vercel Hobby with no environment variables. The watchlist Action needs no secrets: it commits with the built-in `GITHUB_TOKEN`.

## Licence

MIT. Built by Erick Muteti.
