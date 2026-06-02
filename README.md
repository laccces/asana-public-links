# Asana Public Links

## Setup

1. Clone the repository:
   ```
   git clone <repo-url>
   cd asana-public-links
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Copy the example environment file and fill in the values:
   ```
   cp .env.example .env
   ```

4. Edit `.env` and set all required variables:
   - `ASANA_CLIENT_ID` and `ASANA_CLIENT_SECRET` — from your Asana OAuth app
   - `TOKEN_ENCRYPTION_KEY` — 32-byte hex string (generate with `openssl rand -hex 32`)
   - `SESSION_SECRET` — random secret string
   - `ADMIN_EMAILS` — comma-separated list of admin email addresses

5. Start the development server:
   ```
   npm run dev
   ```

To build for production:
```
npm run build
npm start
```