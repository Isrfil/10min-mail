# 10Min Mail

A starter temporary-email app using Cloudflare Workers, D1, Email Workers and PostalMime.

## Important: domain requirement

The website can be hosted free on Cloudflare, but real incoming email requires a domain that you control and have configured with Cloudflare DNS. A `pages.dev` or `workers.dev` address is a website address, not an email domain. Do not advertise this as a working mail service until the email route is configured and tested.

## 1. Requirements

- A Cloudflare account
- A domain you own, added to Cloudflare DNS
- Node.js installed on your computer

Cloudflare Workers and Pages have free tiers, subject to their quotas and acceptable-use policies. Domain registration may cost money.

## 2. Install dependencies

```bash
npm install
npx wrangler login
```

## 3. Create the D1 database

```bash
npx wrangler d1 create tenminmail
```

Copy the returned database ID into `wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.

Create the tables:

```bash
npx wrangler d1 execute tenminmail --remote --file=./schema.sql
```

For local development, also run:

```bash
npx wrangler d1 execute tenminmail --local --file=./schema.sql
```

## 4. Configure your mail domain

1. Add your domain to Cloudflare and use the Cloudflare nameservers at your registrar.
2. Wait until Cloudflare shows the domain as Active.
3. In `wrangler.toml`, change `MAIL_DOMAIN = "example.com"` to your real domain.
4. In Cloudflare Email Routing / Email Service, enable incoming email for that domain and create an Email Worker route for all addresses (`*@yourdomain.com`) pointing to this Worker.
5. Ensure MX records are the ones Cloudflare provides. Do not guess or manually copy MX values from another domain.
6. Deploy the Worker and associate the Email Worker route with it.

The exact dashboard labels can change. Follow the current Cloudflare Email Service documentation.

## 5. Deploy

```bash
npm run deploy
```

The site will be available at the `workers.dev` URL shown by Wrangler. For a Pages deployment instead, adapt the static assets setup and Worker routing.

## 6. Test

1. Open the deployed URL.
2. Click **Generate email**.
3. Send a test message from an external mailbox to the generated address.
4. Wait up to 5 seconds for polling to refresh the inbox.
5. Confirm the message appears and the timer counts down.

## Security and production notes

- This is a learning/MVP starter, not a hardened public production service.
- Temporary mailboxes are public by nature to anyone who knows the address; avoid confidential or sensitive messages.
- The app stores only plain-text display in the reader. Incoming HTML is stored but intentionally not rendered, to reduce script/phishing risk.
- Add rate limiting, abuse controls, message-size limits, monitoring, and automated scheduled cleanup before public launch.
- The 10-minute expiry is enforced when the API and email handler run; schedule periodic cleanup if you want old database rows removed promptly.
- Some websites block disposable email domains. Do not use this service to bypass account protections or platform rules.
- Review current Cloudflare quotas, Email Service availability, and terms before launch.

## Documentation

- Cloudflare Email Service: https://developers.cloudflare.com/email-service/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare D1: https://developers.cloudflare.com/d1/
