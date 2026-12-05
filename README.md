# Bhavani Prasad Kola — Portfolio

A React + Vite portfolio with an Express/Node.js contact API. The client is written in JavaScript/JSX (not Angular or TypeScript).

## Run locally

```powershell
npm run install:all
if (!(Test-Path server/.env)) { throw 'Create server/.env and configure the required values listed below.' }
npm run dev
```

Open `http://localhost:5173`. The Vite development server proxies `/api/contact` to the Express API at port 5000.

## Production build

```bash
npm run build
npm run start
```

The client build is created in `client/dist`. Serve it from a static host and deploy `server/` as a Node service. Set `CLIENT_URL` on the API to the allowed frontend origin(s), comma-separated if needed. Set the client build variable `APP_API_URL` to the API base URL; leave it empty when the API is served from the same origin.

## Contact form configuration

The local backend reads configuration from the ignored `server/.env` file. It requires `MONGO_URI` for the `Portfolio` database, plus `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `RECEIVE_EMAIL`, `CONTACT_RETRY_TOKEN`, and `CLIENT_URL`. If Node.js cannot resolve Atlas SRV records through the machine's default DNS resolver, set the optional backend-only `MONGO_DNS_SERVERS` to a trusted comma-separated DNS server list (for example, `8.8.8.8`); omit it when the system resolver works. For Gmail, use an app password with two-step verification enabled. MongoDB storage is required, and a message is only acknowledged as delivered after MongoDB saves it and Gmail accepts the email.

For local development, `npm run dev` starts both Vite (`http://localhost:5173`) and Express (`http://localhost:5000`). Vite proxies `/api` to port 5000. Development rate limiting allows 30 failed attempts per minute and does not count successful requests; production allows five requests per IP every 15 minutes.

On Render, set `NODE_ENV=production`, `PORT` (Render supplies this), `CLIENT_URL=https://portfolio-hazel-ten-ln84rmx6u3.vercel.app`, `MONGO_URI`, all SMTP variables above, and a random `CONTACT_RETRY_TOKEN`. `CLIENT_URL` can contain additional comma-separated HTTP(S) origins; trailing slashes are normalized, but paths and credentials are rejected. The deployed Vercel origin and `http://localhost:5173` are also explicitly allowed. On Vercel, set the build-time variable `APP_API_URL=https://portfolio-backend-p1a6.onrender.com` (no `/api` suffix); it is intentionally public and contains no secret. The contact request uses JSON and does not send cookies, so CORS credentials are not enabled. Never put MongoDB, SMTP, or retry-token secrets in Vercel settings. To retry an existing failed delivery without creating another contact record, POST `/api/contact/retry/<contact-id>` with `Authorization: Bearer <CONTACT_RETRY_TOKEN>`.

To check the deployed CORS preflight from Windows PowerShell after redeploying, run:

```powershell
curl.exe -i -X OPTIONS "https://portfolio-backend-p1a6.onrender.com/api/contact" `
  -H "Origin: https://portfolio-hazel-ten-ln84rmx6u3.vercel.app" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type"
```

Expect HTTP `204`, `Access-Control-Allow-Origin: https://portfolio-hazel-ten-ln84rmx6u3.vercel.app`, and the requested method/header in the allow headers. To check a POST without storing a contact, send an empty JSON object; expect HTTP `400` with the same allow-origin header. Then verify a valid submission through the live form (that request is intentionally not run as a deployment probe because it stores and emails a real message).

```powershell
curl.exe -i -X POST "https://portfolio-backend-p1a6.onrender.com/api/contact" `
  -H "Origin: https://portfolio-hazel-ten-ln84rmx6u3.vercel.app" `
  -H "Content-Type: application/json" `
  --data "{}"
```

## Verify the contact form

1. Start the local app with `npm run dev` and open the Contact section.
2. Open `http://localhost:5000/api/health`. Confirm `database.connected` is `true` and `database.name` is `Portfolio`. If it is `false`, inspect the backend log's safe MongoDB error code before checking Atlas/network settings.
3. Submit a valid name, email, and message (10–3000 characters). Empty fields and malformed email addresses should be rejected; while sending, the button is disabled and reads “Sending…”.
4. On success, the form clears and the API returns HTTP 201 after the MongoDB record is saved. In MongoDB Atlas, confirm the record appears in `Portfolio.contacts` with the name, email, message, and timestamps. SMTP delivery is optional for acknowledgement and does not replace MongoDB persistence.
5. To verify failure handling, use a temporary invalid SMTP credential in a non-production environment. The API should report that storage succeeded but delivery failed, keep the form values, and retain the record with `emailStatus: failed`. Restore the valid credential afterward.
6. For deployment, set the Render `CLIENT_URL` allowlist and the Vercel `APP_API_URL`, redeploy both services, then repeat the successful submission. Do not place MongoDB or SMTP credentials in Vercel settings.

## Public assets to check before deployment

- `client/public/resume.pdf` contains the supplied resume.
- Replace the CSS profile placeholder with a profile photograph if desired.
- Add verified project repository/demo URLs in `client/src/data/portfolio.js`; unknown links are deliberately `#`.
- Replace the canonical placeholder (`your-domain.example`) and add an Open Graph image once a domain is available.
- Confirm the patent publication/registration status and number before public release.
