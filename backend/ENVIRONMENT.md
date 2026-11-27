# Backend environment

The server validates its core configuration before listening. Set these values in the deployment environment (never commit real secrets):

Browser mutations are protected by an exact `Origin` match against the comma-separated `FRONTEND_URL` allow-list; configure only browser-facing origins, without paths. Cross-site origins are accepted only when explicitly listed (needed with `COOKIE_SAME_SITE=none`), and unsafe requests without an allowed Origin remain rejected. Provider webhooks and versioned API-key integration ingestion endpoints are exempt because they authenticate through provider signatures or scoped API keys.

| Variable | Purpose |
|---|---|
| `MONGO_URL` | MongoDB connection string |
| `MONGO_SERVER_SELECTION_TIMEOUT_MS` | MongoDB server selection timeout in milliseconds; defaults to `10000` |
| `JWT_SECRET` | Auth cookie signing key |
| `FRONTEND_URL` | Comma-separated allowed browser origins, without paths. Put the canonical/public frontend first; it is used for OAuth return redirects and generated links |
| `BIND_HOST` | Interface for the API listener; defaults to `127.0.0.1` for local development and ngrok on the same machine; use `0.0.0.0` only when a remote/container network must reach it |
| `TRUST_PROXY` | `false` by default; set to the trusted proxy hop count (commonly `1`) only when deployed behind one known reverse proxy |
| `COOKIE_SAME_SITE` | `lax` by default; set `none` only for genuinely cross-site frontend/API origins |
| `COOKIE_SECURE` | Defaults to true in production and false otherwise; `none` requires true |
| `ENABLE_WORKERS` | Defaults to true; set false for isolated local verification to prevent background jobs |
| `GOOGLE_CALLBACK_URL` | Exact backend callback URL registered with Google; defaults to `http://localhost:5000/api/auth/google/callback` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional Google OAuth credentials; server-only. Legacy lowercase names remain accepted |
| `META_APP_ID` | Meta application ID |
| `META_APP_SECRET` | Meta app secret and webhook signature key |
| `META_API_VERSION` | Graph API version used by WhatsApp, general Meta Graph calls, and the frontend SDK; defaults to `v26.0` |
| `META_MARKETING_API_VERSION` | Marketing API version used by Ads-specific endpoints; defaults to `v25.0` because Meta versions this API separately |
| `META_ADS_REDIRECT_URI` | Exact public backend OAuth callback URL, for example `https://api.example.com/api/ads/callback`; register the same URL in Meta Login settings |
| `WEBHOOK_VERIFY_TOKEN` | Secret chosen in Meta's Webhooks settings for verification. This is the variable name used by the backend (it is not named `META_WEBHOOK_VERIFY_TOKEN`). |
| `META_TOKEN_ENCRYPTION_KEY` | Base64 encoding of exactly 32 random bytes; AES-256-GCM key for stored WhatsApp access tokens |
| `SMTP_HOST` | Optional SMTP server hostname; enables email notifications when the full SMTP configuration is provided |
| `SMTP_PORT` | Optional SMTP port; defaults to `587` |
| `SMTP_SECURE` | Optional `true` for implicit TLS (commonly port 465); otherwise STARTTLS is negotiated by the SMTP server |
| `SMTP_USER` | SMTP authentication username |
| `SMTP_PASSWORD` | SMTP authentication password or app password |
| `SMTP_FROM` | Sender address, optionally with a display name |
| `RAZORPAY_KEY_ID` | Optional Razorpay API key ID; set all Razorpay values to enable payment links |
| `RAZORPAY_KEY_SECRET` | Razorpay API secret; never returned to clients |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signing secret for raw-body HMAC validation |

Generate a fresh encryption key with Node.js: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Keep it in the deployment secret store and back it up securely. Losing or rotating this key without first re-encrypting stored tokens makes existing WhatsApp connections unusable. On startup, existing plaintext account tokens are encrypted in place; retain database backups and set the key before starting the upgraded server.

Google OAuth and the Meta Embedded Signup browser configuration also require their respective project variables; they are validated by the feature when used. For WhatsApp Embedded Signup, set `NEXT_PUBLIC_META_APP_ID`, `NEXT_PUBLIC_META_CONFIG_ID`, `NEXT_PUBLIC_META_GRAPH_VERSION`, `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_VERSION` (`v4` or `v5`, matching the Meta Login for Business configuration), and `NEXT_PUBLIC_API_URL` in the frontend build environment. The app ID and config ID are public identifiers; keep `META_APP_SECRET`, OAuth codes after exchange, and access tokens on the backend. There is no backend `META_CONFIG_ID` requirement. `APP_ENCRYPTION_KEY` is accepted only as a legacy alias; use `META_TOKEN_ENCRYPTION_KEY` for new deployments.

For a Meta test app, add the frontend origin (for example `http://localhost:3000`) to the app's allowed domains / OAuth settings and configure the WhatsApp Embedded Signup configuration with the required WhatsApp permissions and test business assets. Configure the app-level WhatsApp Business Account webhook callback as `https://<public-backend-origin>/api/whatsapp/webhook`, select the `messages` field, and set its verify token to the same value as `WEBHOOK_VERIFY_TOKEN`. The webhook verification GET is unauthenticated by design; POST events must include a valid `X-Hub-Signature-256` generated with `META_APP_SECRET`. During onboarding, Loopline subscribes the selected WABA to the app with `/{waba-id}/subscribed_apps`.

The WhatsApp Embedded Signup flow does not use a backend OAuth redirect callback: the SDK returns an authorization code to the signed-in browser, which posts that code and the WABA / phone IDs to the authenticated `/api/whatsapp/onboard` endpoint. The backend exchanges the code, verifies the selected phone against the selected WABA, encrypts the resulting token, and returns account metadata without the token. The separate `META_ADS_REDIRECT_URI` is only for Meta Ads OAuth. The frontend can opt into v5 only after its corresponding Dashboard configuration is selected; v5 has a different finish payload, which the frontend supports.

Before testing inbound events or sending any live message, use a dedicated Meta test business/WABA and a test recipient added in Meta's WhatsApp API setup. Confirm that the public HTTPS tunnel is currently active and points to this backend; tunnel hostnames can rotate. A user message opens the customer-service window for 24 hours. Loopline blocks free-form inbox, media, and workflow text sends when that window is closed; an approved template is required to initiate or resume a conversation outside it. Never test with customer numbers or production assets.

Set `NEXT_PUBLIC_META_GRAPH_VERSION` in the frontend build environment to the same value as `META_API_VERSION`. Both frontend Facebook SDK initialization entry points share the same fallback (`v26.0`).

Meta lead attribution uses the Meta app's Facebook Login product with `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `leads_retrieval`, `ads_read` and `ads_management` permissions. Configure the app's Page Webhooks object for `leadgen`; the callback is `https://<backend-origin>/api/ads/webhook` and the verification token must match `WEBHOOK_VERIFY_TOKEN`. Page lead delivery also requires the connected account to have the appropriate Page task. Meta access tokens are encrypted using `META_TOKEN_ENCRYPTION_KEY`.

Razorpay is optional. If any Razorpay environment value is set, configure all three. Create a Dashboard webhook for `payment_link.paid`, `payment_link.cancelled` and `payment_link.expired` at `https://<backend-origin>/api/payments/razorpay/webhook`, then set the same webhook signing secret in `RAZORPAY_WEBHOOK_SECRET`. Payment links currently support INR and amounts are entered in rupees. The customer completes checkout on Razorpay; Loopline stores payment-link state and normalized payment events only.

Campaign click tracking uses the public frontend origin at `FRONTEND_URL`: dynamic Meta URL buttons must use `<FRONTEND_URL>/r/{{1}}`, and the Next.js `/r/[token]` route proxies to the backend. Set the frontend's `NEXT_PUBLIC_API_URL` to the backend origin so the redirect route can record and resolve tokens.

SMTP is optional. If one SMTP setting is provided, the server requires host, username, password and sender address together. Each workspace member can separately enable email alerts for inbound messages and conversation assignments. SMTP credentials are server-only and are never returned from APIs.
