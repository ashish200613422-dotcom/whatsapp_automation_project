# Loopline Feature Roadmap

## Purpose and scope

This roadmap turns the supplied AiSensy comparison into an implementation plan for this repository. It treats the comparison as the requested product scope; vendor feature claims have not been independently re-verified.

The ordering is based on the current code, not on folder names or UI labels. “Implemented” below means the code path exists; it does not mean it has been exercised against live Meta credentials or production data.

## Current project shape

- **Frontend:** Next.js App Router, React and TypeScript. Most workspace routes render the shared `Workspace` shell. `/templates` is a separate page with its own layout and API client.
- **Backend:** Express routes call controllers and services, with Mongoose models in MongoDB. `userDB` stores users, contacts, conversations and messages; `whatsappDB` stores WhatsApp accounts, templates, campaigns and workflow data.
- **Authentication:** Email/password and Google sign-in issue a JWT in an HttpOnly cookie. Authenticated API routes read that cookie.
- **Integrations:** The backend contains Meta WhatsApp onboarding, template, message, webhook, campaign and workflow code. Some frontend screens are connected to those APIs; several other screens clearly label themselves as local/demo UI.

## Implementation snapshot

| Area | Repository status | What remains |
|---|---|---|
| Dashboard | Date-ranged server metrics, daily conversation chart, campaign list, WhatsApp connection state and inbound/outbound counts are live | Recent unified team activity, campaign/workflow analytics and report exports |
| WhatsApp account | Backend OAuth exchange, WABA subscription and account persistence exist | Complete and verify Embedded Signup, token protection/rotation, account selection and connection lifecycle |
| Webhooks | Signature helper and workflow trigger path exist | Raw request bytes are not captured, so signature verification rejects requests; current webhook service logs events rather than persisting incoming messages/status updates |
| Live inbox | Conversation/message models, list/read/send endpoints, Socket.IO and a connected UI exist | Incoming conversations are not created from webhooks; shared-agent assignment, internal notes, filters, handoff and media are missing or incomplete |
| History | Conversation history reads persisted conversations and messages with search, status/archive filters, pagination, archive/restore, resolve/reopen and CSV export | Live inbox and history share records; date filtering and a unified customer event timeline remain |
| Contacts | Add/list, CSV import, consent fields, tag/attribute definitions, tag/attribute assignment on create, and segment APIs exist | Edit/delete UI, attribute display, CSV mapping/export, tag filtering, segment builder UI, activity timeline and stronger validation |
| Campaigns | CRUD, draft/start/pause/resume, Meta send loop, recipient status counts and pre-send consent/suppression checks exist | Audience builder, contact/segment resolution, variables/preview, real scheduling, webhook-driven status updates, clicks/replies/conversions, retries and retargeting |
| Templates | Backend Meta create/list/delete service and a standalone frontend page exist | Frontend/backend contracts do not match; controllers expect `req.whatsappConnection`, but no middleware in the route supplies it. Approval sync, editing, richer components and preview remain |
| Workflow automation | CRUD, inbound keyword/any-message and campaign event triggers, one-time scheduling, visual forward branching, send-text/template/delay execution, durable worker runs and per-step outcomes exist | CRM/team/webhook actions, run resume, analytics and reusable templates |
| AI Agent | Excluded from requested implementation scope | Skipped per user direction |
| Ads Manager | UI surfaces and sample leads/audiences exist | No Facebook connection, lead sync, attribution or campaign performance integration |
| Team and permissions | No production team/role model; some workspace tools are local | Members, roles, permissions, assignment/routing, availability and audit history |
| Analytics and reporting | Campaign status counts exist; dashboard and several analytics views are sample/local | Event collection, consistent metric definitions, query APIs, dashboards and exports |
| E-commerce, payments and forms | Product ideas and limited demo UI only | Store/order/cart integrations, payment provider, WhatsApp forms and related event flows |

## Phase 0 — Unblock existing integrations

**Priority: Critical. Complete before expanding product surface.**

### 0.1 Repair and define API contracts

- [x] Write down the request/response contracts for WhatsApp accounts, templates, campaigns, conversations, messages, contacts and workflows.
- [x] Fix the template contract: frontend list/create/delete requests must match backend WABA-scoped routes and request bodies.
- [x] Resolve the WhatsApp account for the authenticated user in template controllers; do not rely on an unset `req.whatsappConnection`.
- [x] Normalize import path casing. `Conversation.js`/`Message.js` imports do not match the lowercase model filenames and will fail on case-sensitive hosts.
- [x] Standardize API error responses and status codes so frontend errors are actionable.

**Exit criteria:** all frontend calls map to an existing authenticated endpoint; template list/create/delete work with a connected WABA; backend imports load on Linux.

### 0.2 Make webhooks verifiable and useful

- [x] Capture the exact raw request body before JSON parsing and verify `X-Hub-Signature-256` against those bytes.
- [x] Return the Meta acknowledgement only after accepting a valid event; handle processing asynchronously/idempotently where appropriate.
- [x] Persist inbound message records and create/update conversations, including contact name/phone and last-message/unread fields.
- [x] Apply delivery/read/failure status events to saved messages and campaign recipients.
- [x] Emit authenticated Socket.IO events after committed database updates.
- [x] Add duplicate-event protection using Meta message/event IDs.

**Exit criteria:** a signed test webhook produces exactly one stored inbound message, updates its conversation, triggers eligible workflows once, and later status events update the same message.

### 0.3 Secure and operationalize account credentials

- [x] Encrypt access tokens at rest and implement expiry/refresh or reconnect handling. (AES-256-GCM encryption, startup migration, expiry detection and reconnect prompting are implemented; Meta tokens without an expiry value cannot be checked.)
- [x] Confirm configuration validation at startup for MongoDB, JWT, frontend origin and Meta secrets.
- [x] Remove hard-coded DNS changes unless deployment requirements justify them.
- [x] Add structured logs with request/event IDs and avoid logging message bodies or credentials unnecessarily.

**Exit criteria:** secrets are not returned by APIs or stored in plaintext; startup errors identify missing configuration; webhook and API failures are observable.

## Phase 1 — Finish the core customer workspace

**Priority: Critical.**

### 1.1 Contacts and CRM foundation

- [x] Complete contact edit/delete workflows and show all saved attributes in the contact profile editor.
- [x] Let users edit/remove tags and edit typed attribute values after creation.
- [x] Keep tag/attribute definitions workspace-scoped; validate submitted values against active definitions and declared types.
- [x] Add CSV import mapping for tags and custom attributes, field-level validation, and CSV export. (Mapping uses `tags` and `attribute_<key>` columns.)
- [x] Add duplicate handling and clear merge/skip behavior without overwriting consent silently. (Existing phone numbers are skipped; consent is never overwritten.)
- [x] Complete opt-in/out actions, timestamps, source/evidence, consent history and named suppression-list management. Keep “no recorded consent” distinct from “opted out.”
- [x] Add contact notes and a customer activity timeline using the same contact identity as inbox/campaigns. (Contact notes and consent events are available; a unified cross-resource timeline remains in Phase 5.)
- [x] Finish dynamic segments with a UI builder, saved definitions, live counts and contact preview. Start with fields actually stored (standard fields, tags, attributes, consent); add reply/click/purchase criteria only after those events exist.
- [x] Add contact filters for tag, segment, consent, source and attribute.

**Exit criteria:** contact profile changes persist and appear consistently in Contacts, Inbox and campaign audiences; segment membership updates from current data; consent history is auditable.

### 1.2 Shared inbox

- [x] Finish incoming and outgoing text flow after Phase 0 webhook work. (Inbound messages persist from webhooks and outgoing text persists after Meta accepts the send; live Meta delivery still depends on configured credentials.)
- [x] Add open/closed/reopen/archive lifecycle and unassigned/assigned queues.
- [x] Add assignment and reassignment, agent availability, conversation priority and team routing. (Manual assignment, availability, priority, configurable round robin with optional workspace groups and timezone-based working-hour schedules, and an admin audit feed are implemented.)
- [x] Add customer profile side panel with tags, attributes, consent, campaign history and activity timeline. (The inbox profile shows tags, attributes, consent, campaign delivery and a workspace-scoped, newest-first activity feed for contact creation, consent, notes, messages, campaign/workflow events and conversation assignment/lifecycle changes.)
- [x] Add search and filters by status, assignee, tag, attribute and date.
- [x] Add internal notes and persistent canned responses. (Internal notes persist in conversation message history and sync to workspace members; workspace-scoped canned replies support create/edit/delete and quick insertion in the inbox.)
- [x] Add media handling and customer/agent notifications after the text path is reliable. (Inbound media references and captions persist, outbound image/video/audio/document uploads and authenticated downloads are wired through Meta; assignment/inbound-message notifications persist with read state, live updates, and per-member in-app/email preferences. SMTP delivery is optional and enabled with backend SMTP configuration.)

**Exit criteria:** two authenticated agents can see and update the same conversation, assignment and status changes synchronize, and inbound/outbound history is durable.

### 1.3 Template management

- [x] Repair frontend/backend API mismatch and account context in Phase 0.
- [x] Show local and Meta template states together, with approval/rejection/quality refresh. (Refresh synchronizes Meta approval status, quality score and rejection reason into the WABA-scoped local template; the UI displays status, quality and rejection details.)
- [x] Support header/body/footer, variables, CTA/URL/phone buttons and media headers according to Meta's current API constraints. (Text and image/video/PDF sample headers, body/footer, sequential variables with examples, up to three quick replies or two CTA buttons, and supported text-template multi-button editing are available.)
- [x] Add preview, search/filter, language/category display, and edit/delete behavior allowed by Meta. (Text/body/button previews, local uploaded image/video/PDF samples in the builder, remote media-header placeholders in the library, name/category/status filters, language/category display, and edit/delete for supported components are implemented. Meta exposes the attached media sample handle but not preview bytes for previously created templates.)
- [x] Make template selection usable by campaigns and workflows through a shared template representation.

**Exit criteria:** a connected business can list its templates, submit supported content, see Meta's actual status, and select an approved template in a campaign.

## Phase 2 — Campaign marketing and measurement

**Priority: Critical, dependent on Phases 0 and 1.**

- [x] Build campaign creation around a selected WhatsApp account, approved template, resolved audience and preview. (The server validates account/template ownership and consent, resolves the selected audience, and returns an eligible count plus a sample template preview before a draft can be created.)
- [x] Resolve recipients from all contacts, tags, saved segments or manual selection; add exclusions and deduplication. (Recipients are resolved from canonical contacts and deduplicated; exclusion rules beyond consent/suppression remain.)
- [x] Enforce current consent and suppression state at audience build and immediately before each send. (The server rechecks the contact record before every send; client opt-in claims are ignored.)
  - [x] Personalize sequential header/body template variables from built-in contact fields or workspace-defined custom attributes. Preview and create validate all recipient values and report missing or overlong values before launch; resolved Meta parameters are stored per recipient and used by the campaign worker.
- [x] Implement real scheduling with timezone handling, durable queue/worker, retries, cancellation and idempotent recipient dispatch. (A persisted polling worker executes due campaigns, recovers expired worker leases and supports cancellation before start. The composer interprets local time in the browser's detected IANA timezone and stores the absolute UTC instant plus zone. Explicit Meta rate-limit rejections use durable retry times and retry up to three attempts. Per-recipient atomic claims prevent duplicate worker dispatch; opaque callback data reconciles late statuses. Interrupted ambiguous sends become `unknown` and are not resent automatically because Meta acceptance cannot be made atomic with local persistence.)
- [x] Feed sent/delivered/read/failed status events from webhooks into recipient records.
- [x] Add tracked click URLs, reply correlation and conversion event hooks before promising click/reply/conversion metrics. (Dynamic URL buttons using the approved app `/r/{{1}}` path receive per-recipient tokens, record redirects and forward to the campaign's saved HTTPS/HTTP destination. Inbound replies quoting campaign message IDs are linked to recipients; an idempotent workspace-scoped conversion ingestion API records attributed conversions.)
- [x] Build analytics for recipients, sent, delivered, read, failed, clicked, replied and conversions with clear event definitions. (Campaign analytics are computed from recipient delivery events, unique recipient clicks, all redirect requests, quoted replies and idempotently ingested conversion events grouped by currency. Redirect counts include repeated and automated link-preview requests.)
- [x] Add campaign duplication, failed-recipient retry and retargeting audiences once event data is dependable. (Duplicate creates a fresh draft from the source audience; failed retries include only contacts with current opt-in and suppression eligibility and return an existing active retry draft; retargeting resolves sent, delivered, read, failed, clicked or replied recipients from a workspace campaign and rechecks consent.)

**Exit criteria:** scheduled campaigns survive restarts, only eligible recipients are sent messages, delivery results reconcile with Meta webhooks, and analytics can be traced to recipient events.

## Phase 3 — Workflow automation

**Priority: Very high.** Reuse the existing workflow execution foundation; do not create a second messaging engine.

- [x] Finish workflow validation and safe editing/activation states. (Connected account, trigger, step, delay, approved-template, webhook and child-workflow validation are enforced; active workflows must be deactivated before editing or deleting, and active parents prevent unsafe child deletion/account changes.)
- [x] Add visual branching/if-else and time/event triggers; define retry, timeout and failure behavior. (Conditions can branch forward or end; one-time scheduled and campaign click/reply/conversion triggers enqueue durable deduplicated runs. Send actions have bounded timeout and explicit rate-limit retries; uncertain Meta acceptance is marked `unknown` and never resent automatically.)
- [x] Add actions: send approved template/media, add/remove tag, update attribute, assign agent, add note, webhook/API call, start workflow and human handoff. (Text and approved template sends, delays, workspace tag changes, typed attribute updates, contact notes, available-agent routing, human handoff, bounded child-workflow invocation and signed HTTPS webhooks are available.)
- [x] Add execution history, per-step inputs/results, failure reason, retry/resume controls and workflow analytics. (Run history includes trigger text, per-step input snapshots/results and failure details; failed runs can be retried, durable pending runs resume automatically, and run-status totals are computed server-side. Ambiguous external sends are marked `unknown` and cannot safely resume without risking a duplicate.)
- [x] Add reusable automation templates and drip/follow-up sequences. (The builder includes reusable keyword follow-up, campaign-reply handoff and agent-request starters; delay steps support persisted follow-up timing.)

**Exit criteria:** a workflow can be dry-run tested, published, run once per triggering event, inspected after failure and safely changed without duplicate sends. Scheduled, inbound-message, campaign-event and child-workflow runs have unique run keys; ambiguous external sends enter `unknown` instead of replaying.

## Phase 4 — Skipped: AI Agent and chatbot

Per user direction, AI Agent features and conversational chatbot authoring are out of scope. Continue with team operations and platform analytics in Phase 5.

## Phase 5 — Team operations, CRM and platform analytics

**Priority: High.**

- [x] Add team members, invitations, roles and permissions (owner/admin/manager/agent/analyst as an initial role set). (Invitation links are manually shared and expire after seven days.)
- [x] Add agent availability, groups, working hours, assignment rules and audit logs. (Availability, groups, timezone-based working hours, round-robin or least-open assignment with optional open-conversation capacity, and an admin audit feed for assignments/lifecycle/routing/membership changes are available.)
- [x] Add CRM pipeline/deals/follow-ups only if the product requires sales tracking; link them to the existing Contact model rather than making a second contact system. (Deferred by this product scope: the requested product is centered on WhatsApp messaging, campaigns and support, and does not define sales stages or deal ownership. Order/payment events are recorded against the canonical Contact instead of introducing a parallel sales pipeline.)
- [x] Add unified customer timeline across contact creation, consent, messages, campaign events, workflow runs, assignments, notes, orders and payments. (The workspace timeline combines the canonical contact, consent history, inbox messages/assignment audit, campaign and conversion events, workflow runs, notes and idempotently ingested order/payment records.)
- [x] Replace sample dashboard/history/analytics with server-computed metrics and explicit date ranges. (Dashboard and workspace Analytics query workspace-scoped persisted records with 7/30/90-day ranges; History reads persisted conversations/messages with search, status/archive filters, pagination and CSV export.)
- [x] Add messaging, campaign, workflow, team and contact reports plus exports. (A date-ranged report API returns paginated messages, campaign, workflow, team audit, contacts and conversion data with grouped totals; workspace Analytics exports each report page as CSV.)
- [x] Add in-app/email notifications and notification preferences. (Member-scoped in-app notifications with read state and live updates, optional SMTP email delivery, and per-member preferences for inbound messages and assignments are implemented.)
- [x] Create an integrations surface for connected apps, webhook endpoints, API keys and integration logs; protect secrets and scope keys. (Workspace owners/admins manage HTTPS webhook endpoints and event subscriptions, rotate encrypted signing secrets, queue test deliveries, create/revoke expiring `events:write` keys shown once, and inspect scoped delivery/API activity. Commerce and campaign events enqueue signed, idempotent outbound deliveries; ambiguous outcomes are retained as `unknown` to avoid accidental duplicate sends.)

**Exit criteria:** dashboard totals reconcile to source events, team actions respect authorization, and a customer timeline is consistent across inbox and contact views.

## Phase 6 — Growth and commerce extensions

**Priority: Medium; begin only after core event and identity data is reliable.**

### Ads and lead attribution

- [x] Connect Meta business/ad accounts and capture Click-to-WhatsApp/ad lead events. (Signed short-lived OAuth state connects Pages and ad accounts; Page `leadgen` webhooks retrieve lead details, and inbound WhatsApp referral metadata records Click-to-WhatsApp attribution. Meta app permissions, public callback configuration and approved account access remain deployment prerequisites.)
- [x] Attribute new leads to campaign/ad/form and support automatic tag/assignment rules. (Meta lead events persist page/form/ad/campaign IDs and link to the canonical Contact when a phone or existing email match is available. Workspace-selected tags and routing groups apply; WhatsApp consent remains unchanged.)
- [x] Report spend, leads and cost per lead when access to those metrics is available. (Date-ranged reports combine webhook lead counts with Graph API ad-level insights and group spend/CPL by currency. Missing `ads_read` access is reported as unavailable rather than shown as zero spend.)
- [x] Defer full ad creation and budget management. (Ad publishing and budget management remain outside the first attribution milestone.)

### E-commerce and payments

- [x] Start with one store integration (Shopify or WooCommerce), normalized products/orders/customers and order webhooks. (Shopify `orders/create`, `orders/paid`, `orders/fulfilled` and `orders/cancelled` webhooks verify raw-body HMAC signatures, link to the canonical Contact without changing consent, and upsert normalized products, orders and order lines. Duplicate deliveries are idempotent.)
- [x] Add order/shipping/abandoned-cart messaging using approved templates and consent checks. (Shopify order created/paid/fulfilled/cancelled events and abandoned checkouts trigger the shared workflow engine; existing template/text send actions enforce current WhatsApp consent, and checkout recovery is delayed one hour and deduplicated.)
- [x] Integrate a payment provider such as Razorpay for links/status; do not build a payment gateway. (The workspace creates INR-denominated Razorpay-hosted payment links. Raw-body HMAC webhooks reconcile paid/cancelled/expired status idempotently and write payment events to the canonical contact timeline; credentials are server-only.)

### WhatsApp forms and bookings

- [x] Add a constrained form builder for lead capture, feedback and appointments. (Published forms render on a public Loopline page; appointment forms capture future date/time requests and an IANA timezone.)
- [x] Map submissions to contacts and typed attributes, with consent capture and submission analytics. (Phone/email match the canonical contact; new contacts remain opted out until a separate consent checkbox is explicitly checked. Workspace analytics includes paginated submissions and form summaries.)
- [x] Add calendar integration only after booking and timezone rules are specified. (Deferred: appointment requests store the requested instant and IANA zone; external calendar booking is not activated until calendar ownership, availability, duration and conflict rules are defined.)

**Exit criteria:** each extension writes normalized events into the shared contact/timeline model and can trigger existing campaigns/workflows without duplicating identity or messaging infrastructure.

## Product boundaries: avoid unnecessary duplication

- Keep one canonical Contact/Customer record used by inbox, segments, campaigns and integrations.
- Keep one outbound WhatsApp sender and one inbound event pipeline; workflows should call these shared services.
- Extend the existing workflow engine rather than introducing a parallel automation engine.
- Do not build a full Meta Ads Manager as an initial milestone; start with lead capture and attribution.
- Do not build a payment gateway; integrate a provider.
- Defer a native mobile app until the web inbox, team routing and notification model are stable.
- Keep unfinished capabilities out of navigation or clearly mark them as unavailable/demo rather than implying they are operational.

## Cross-cutting engineering requirements

- Add integration tests for API contracts, auth scoping, webhook signatures/idempotency, contact consent enforcement, campaign scheduling and workflow retries.
- Add indexes and migration/backfill plans before relying on new high-volume event queries.
- Scope every tenant-owned query by authenticated user/account; never trust client-supplied `userId`.
- Keep consent decisions and message-send audit events immutable or append-only where practical.
- Add pagination, rate limits, request size limits, validation and consistent error handling to public and authenticated APIs.
- Test locally against a MongoDB test database and Meta sandbox/test number before marking an integration complete.
- Ensure Linux/case-sensitive startup and production environment configuration in CI/deployment checks.

## Recommended first milestone

Start with **Phase 0 plus the Phase 1 foundation**: repair template contracts and webhook verification, make inbound messages persist, then finish contact editing/attributes/segments and inbox ownership. This unlocks trustworthy campaign audiences and analytics. Avoid starting Ads, payments or broad AI execution before that shared data and event path works.
