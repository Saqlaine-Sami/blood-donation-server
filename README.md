# Blood Donation Application - Server
Connects blood donors with people who need blood.

Live URL: (add after deployment)

## Features
JWT verification (BetterAuth JWKS), admin/donor/volunteer roles, donation requests, donor search, SSLCommerz funding, AI chatbot, contact messages.

## Packages
express, cors, dotenv, mongodb, jose, @google/genai, typescript, tsx

## Run
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in
3. `npm run dev` (production: `npm run build && npm start`)

## API
`/api/users`, `/api/donors`, `/api/requests`, `/api/stats`, `/api/funds`, `/api/chat`, `/api/contact`
