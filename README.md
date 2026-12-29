# Al Toque Fútbol

**Collect payments for amateur football matches via Yape or Plin, without chasing anyone.**

🔗 **Live:** [altoque-futbol.amplify.app](https://altoque-futbol.amplify.app)

Al Toque is a web platform for organizers of amateur football matches ("pichangas") and tournaments in Peru. Organizers publish a match and share one link. Players join, pay with Yape or Plin (Peru's most used mobile wallets) and upload their payment screenshot. The organizer approves each payment and sees who is in, who still owes, and how much was collected.

## Features

- **Public match pages:** place, time, map, pitch photo, available spots and the list of confirmed players.
- **Payments:** players pay via Yape/Plin and upload a screenshot; a spot is only taken once the payment is submitted.
- **Tournaments:** round-robin fixtures, standings table, team logos and live scoring with an auto-refreshing public scoreboard.
- **Organizer dashboard:** create, reuse and close matches, approve payments, split teams (one goalkeeper per team) and track income by day, week or month.
- **Notifications:** email alerts for new, approved and rejected payments, plus a WhatsApp-ready announcement and player list.
- **Subscriptions:** free trial, then monthly plan or per-event pass, with an admin panel to review plan payments.

## Payment verification

Screenshots can be edited, reused or mismatched, so every payment goes through several checks:

1. **Screenshot reading:** an AI vision model (Gemma, Qwen, with fallbacks) extracts the transaction ID and amount. If the AI is unavailable, an OCR pass runs in the browser (Tesseract.js).
2. **Signed results:** the AI reading is signed and bound to that image, so the server uses its own values, not whatever the browser sends.
3. **Amount check:** the amount must equal price × spots, and the server re-validates it.
4. **Duplicate detection:** a transaction ID cannot be reused with the same organizer, even with changes in formatting, leading zeros or wallet.
5. **Human confirmation:** the organizer still confirms each payment in their wallet app, since there is no bank integration.

## Security

- `HttpOnly` signed session cookies, with server-side invalidation.
- CSRF protection on every mutation (custom header and origin check).
- Data ownership always derived from the session, never from the client.
- Row-Level Security enabled on all tables.
- Uploaded images validated by their bytes; public pages never expose emails or screenshots.
- Secrets only in environment variables; `/api/health` reports what is missing without revealing values.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS |
| Backend | Next.js API routes, Node.js 24 |
| Database | PostgreSQL 17, SQL migrations |
| Auth | Google OAuth, email and password |
| AI / OCR | Vision LLMs (Gemma, Qwen), Tesseract.js |
| Infra | AWS Amplify (hosting, database, CI/CD per branch), Docker for local development |
| Testing | Vitest (unit and integration tests) |

## Project structure

```
src/app/         pages and API routes (Next.js App Router)
src/server/      server-only logic: database, sessions, payments, email
src/components/  UI components
src/lib/         shared code: validation, formatting, screenshot reading
migrations/      SQL migrations applied on every deploy
tests/           unit and integration tests
```

## Running locally

Requires Node.js 24 and a PostgreSQL 17 database.

```bash
cp .env.example .env   # set DATABASE_URL and AUTH_SECRET
npm install
npm run db:migrate && npm run db:seed
npm run dev        # http://localhost:3000
```

```bash
npm run lint && npm run typecheck
npm test
```

Environment variables are documented in [.env.example](.env.example). The full development and deployment guide (in Spanish) is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Author

**Roly Luna**: [GitHub](https://github.com/Roly-Luna) · [LinkedIn](https://www.linkedin.com/in/roly-lunat)
