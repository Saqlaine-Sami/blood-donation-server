# LifeThread - Blood Donation Application (Server)

REST API for the LifeThread blood donation platform. It verifies BetterAuth JWT tokens, enforces role permissions and stores users, donation requests, funds and contact messages in MongoDB.

- **Live API:** https://blood-donation-server-orcin.vercel.app
- **Live site:** https://blood-donation-client-dun.vercel.app
- **Client repository:** https://github.com/Saqlaine-Sami/blood-donation-client

## Key features
- JWT verification for protected routes (BetterAuth JWKS)
- Role-based authorization (admin, donor, volunteer) and ownership checks
- Blocked users cannot create requests or donate
- Donation request CRUD, status workflow, filtering and pagination
- Public donor search and pending requests
- Admin statistics and user management
- Stripe test payments for funding
- AI chatbot endpoint (Gemini) with streaming responses
- Contact messages saved to MongoDB
- Daily, weekly and monthly request statistics for the dashboard chart

## Technologies
Node.js, Express 5, TypeScript, MongoDB, Stripe, Google Gemini

## NPM packages
express, cors, dotenv, mongodb, jose, stripe, @google/genai, @vercel/functions, typescript, tsx

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values below
3. `npm run dev` (production: `npm run build` then `npm start`)

## Environment variables
| Name | Purpose |
|---|---|
| PORT | Local port (optional) |
| SERVER_URL | Public URL of this server |
| CLIENT_URL | Public URL of the client |
| MONGODB_URI | MongoDB connection string |
| DB_NAME | Database name |
| STRIPE_SECRET_KEY | Stripe secret key (test mode) |
| GEMINI_API_KEY | Google Gemini API key |
| GEMINI_MODEL | Gemini model name |

## API overview
`/api/users`, `/api/donors`, `/api/requests`, `/api/stats`, `/api/stats/trend`, `/api/funds`, `/api/chat`, `/api/contact`

## Demo data
`node scripts/seed-demo.mjs` adds sample donors and donation requests (register `admin@bloodapp.com` first).