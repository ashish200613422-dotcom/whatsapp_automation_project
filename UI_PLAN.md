# WhatsApp Automation UI Plan

## 1. Goal

Plan the frontend experience for a WhatsApp automation dashboard based on the supplied product brief. This plan covers screens, navigation, visual states, and client-side interactions only. It does not implement or specify backend services.

## 2. Scope

### Included

- Responsive web dashboard UI for desktop and mobile.
- Authentication screens and client-side form states.
- Navigation, dashboard overview, settings, and profile surfaces.
- WhatsApp API connection/status presentation.
- Live chat, conversation history, contacts, campaigns, AI Agent, and Ads Manager screens.
- Supporting workspace tools for live-chat rules, contact/form attributes, canned messages, team members, tags, analytics, and usage.
- Frontend-only interactions using realistic mock data and local component state.
- Loading, empty, error, disabled, confirmation, and success states where appropriate.

### Explicitly excluded

- Authentication providers, credential verification, Google OAuth implementation, sessions, or authorization.
- WhatsApp Business Platform, Twilio, Meta, Facebook, payment, or other API integrations.
- Message delivery, webhooks, scheduling, campaign execution, or live status synchronization.
- AI model calls, website crawling, document parsing, agent training, or response generation services.
- Database, file storage, CSV processing/import persistence, CRM, or analytics computation.
- Billing, subscription enforcement, payment processing, or real plan purchases.
- Security and compliance enforcement on the server.

For excluded capabilities, the UI should clearly present a representative state or a disabled/demo action rather than imply a live connection or completed operation.
The PDF also mentions Python/FastAPI, Meta or Twilio messaging, AI models, and MongoDB as possible implementation resources. Treat these as future backend/integration context only; do not add them to the frontend scope or imply that any provider has been selected.

## 3. Information Architecture

### Global header

- Brand and workspace selector (if needed for the visual model).
- Buy Plans / pricing entry point.
- Free Trial entry point or trial status.
- Features entry point.
- WhatsApp Business API connection status: Not connected, Pending, or Connected.
- Profile menu with name/photo placeholder, subscription details, and sign out action.

### Primary sidebar

1. Dashboard
2. Live Chat
3. History
4. AI Agent
5. Contacts
6. Campaigns
7. Ads Manager

Keep secondary pages, such as pricing, profile, WhatsApp setup, and account preferences, accessible through the header or contextual navigation.

## 4. Screens and UI Requirements

### Authentication

- Login: username, email, and password fields, validation feedback, submit/loading state, and Google sign-in button.
- Sign up: username, email, and password fields, validation feedback, and Google sign-up button.
- Provide links between login and sign-up screens.
- Show separate login and sign-up paths; account-existence checks and Google OAuth are not available in the frontend-only build.
- Use demo-only submission outcomes; do not authenticate or persist accounts.

### Dashboard

- Summary of campaign performance, customer engagement, and messaging statistics.
- Recent activity and automation-related status.
- WhatsApp API setup/status panel with Pending and Connected display states.
- Clear empty state when there is no activity or no WhatsApp number connected.
- Use sample data labeled as demo data; avoid implying metrics are live.

### Live Chat

- Conversation list with search/filter controls and unread/assignment indicators.
- Selected conversation view with message history, customer details, and a composer.
- Frontend-only send/reply interaction, with an explicit demo indication.
- Controls or labels for handling sales enquiries, support, complaints, and human handoff.
- Empty state when no conversation is selected or available.
- Include a live-chat settings surface for auto-resolving chats, welcome and off-hours messages, and working hours. Working hours should include timezone selection, weekday toggles, and opening/closing time controls for enabled days.

### History

- Searchable/filterable records of previous interactions.
- Conversation detail showing the customer's initial message, replies, and interaction record.
- Display timestamp and status placeholders using sample data.

### AI Agent

Provide a section navigation pattern for the following configuration areas:

- **Business Profile:** business description and specific-answer guidance.
- **Test Your Agent:** sample conversation prompt and mock response preview; no real model call.
- **Tone:** selectable tone options with a visible selected state.
- **Knowledge:** source choices for website/page URL, uploaded PDF/docs, and pasted text. Show upload/source UI only; do not crawl or parse content.
- **FAQs:** editable question-and-answer entries.
- **Media:** image and PDF selection/list UI for assets the agent may send.
- **Skills:** enable/disable prebuilt skills and present a custom-skill editor surface.
- **Products:** catalog item list and recommendation-eligibility controls.
- **Payments:** payment-link/product-URL and cash-on-delivery settings, presented as configuration UI only.
- **Ads:** entry point or configuration placeholder related to AI-generated ads.
- **Actions:** connected-tool/API action list and a custom API form surface. Clearly indicate that actions are not connected in this UI-only build.
- **Settings:** fallback/feedback messages, post-payment message, up to three quick replies, and human handoff controls.
- **Test Numbers:** manage up to three test-number rows in the UI; do not validate or message real numbers.

### Contacts

- Contact table/list with search and filters.
- Add-contact form and CSV import affordance.
- Use mock contacts and a frontend-only import preview; do not process or save a real import.
- Include empty, validation, and confirmation states.
- Make consent/opt-in status visible in contact details and campaign selection UI.
- Include contact-attribute management, and form-attribute management where relevant, with tabs, search, All/Active/Inactive filters, status toggles, save and delete affordances.
- Represent the stated attribute limits as demo plan entitlements: up to 5 for the free plan and 20 for a paid plan. Do not enforce real account limits.

### Campaigns

- Campaign list with type, audience, status, and schedule columns or equivalent compact layout.
- Provide a campaign workspace with an inner navigation for **Template message**, **Opt-in management**, **Live chat settings**, **Contact and campaign settings**, **User attributes**, **Canned messages**, **Team**, **Tags**, **Analytics**, and **Billing and usage**. These are campaign/workspace sections, not additional primary sidebar destinations.
- Keep campaign types distinct and explain their intended use with a short example:
  - **Broadcast:** send a message to a selected opted-in audience, such as a sale announcement.
  - **API campaign:** represent an event-triggered template, such as an order confirmation. Show configuration/preview only; no API integration or automated trigger.
  - **QR campaign:** preview a QR entry point that would start a WhatsApp conversation; do not create a live QR code.
  - **Campaign Agent:** represent an AI-assisted, multi-step campaign plan, such as an announcement followed by reminders. Do not call an AI model or schedule steps.
- Include campaign goals/actions for creating an AI Agent, generating an AI template, launching WhatsApp Status, and launching leads from ads. Show these as local preview/unavailable demo actions; do not publish a status, transfer leads, or launch an ad.
- Include audience selection, message/template review, campaign summary, and a confirmation step before saving a local draft. Show campaign type, audience, status, and schedule/date in the list.
- Show WhatsApp consent/opt-in and template-rule reminders before a campaign draft can be reviewed. Distinguish opted-in contacts from contacts without confirmed consent.
- Never send or schedule messages, execute API triggers, create a live QR code, publish an ad/status, or claim template approval or campaign completion.

#### AI template creation

- Put **Template message** in the campaign inner navigation. The editor should pair template controls with a WhatsApp-style preview on the right, about one quarter of the desktop editing width; stack the preview above or below the editor on narrow screens.
- Include the template category choices **Marketing**, **Utility**, and **Authentication**, plus a language selector with representative international-language options.
- Include a prompt editor, a selectable history of previous prompts, style choices (**Normal**, **Poetic**, **Exciting**, **Funny**), and an optimization goal (**Click rate** or **Reply rate**).
- Show a **three free AI-template generation** allowance with remaining/used count and a plan route when exhausted. Generated copy must be sample/local output; do not call an AI model.
- Include a **Time to live (TTL)** toggle and delivery-window selector. If the demo user has no paid-plan entitlement, toggling TTL should route/show the plan screen. Clearly label the entitlement and timing as simulated; do not suggest that Meta delivery or expiry behavior is active or guaranteed.
- Include an editable template name; message type choices **Text**, **Image**, **Video**, **Document**, **Location**, and **Carousel**; and an optional limited-time-offer setting.
- Provide message-content formatting guidance for **bold**, *italic*, and ~~strikethrough~~, plus numbered placeholders such as `{{1}}`. Enforce/display a maximum of **1,024 characters** for the message and **60 characters** for the optional footer.
- Include an interactive-action selector with **None**, **Call to action**, **Quick replies**, and **All**. Reveal the relevant controls for the selected action; cap a CTA title and each quick-reply title at **25 characters**.
- Provide an explicit submit/review action and clear draft/approval states. Submitting only saves or previews local UI state; never submit a template to Meta or claim approval.

#### Opt-in and campaign behavior

- **Opt-in management:** include an API-campaign opt-out toggle; independently editable opt-out and opt-in keyword lists with add/remove controls and save actions; and independent toggles for their respective response messages.
- **Contact and campaign settings:** include independent preferences to auto-pause campaigns when a template category changes from Utility to Marketing and auto-resume them when it changes back.
- Keep keywords, responses, pause/resume preferences, and save feedback in local demo state. Do not claim to receive keyword replies, change campaign status, or affect message delivery.

#### Campaign workspace tools

- **Live chat settings:** include auto-resolve, configurable welcome and off-hours messages, a timezone selector, weekday open/closed toggles, and opening/closing times for each enabled day.
- **User attributes:** provide Contact attributes and Form attributes tabs, name search, All/Active/Inactive filtering, add/save/status/delete controls, and plan examples of up to 5 attributes on Free and 20 on Paid.
- **Canned messages:** provide name search and create/edit controls for name, Text/Image/Video type, message content, creator, favorite, and delete.
- **Team:** provide member-name search and an add-team-member-by-email form; do not send invitations.
- **Tags:** provide search by tag name/category, All/Active/Inactive filtering, create/submit controls, tag name/category, custom-journey toggle, and first-message toggle with an optional message field.
- **Analytics:** show sample per-day charts for user, chatbox/assistant, and business messages, plus agent activity (closed vs. intervened). Label the data as sample; do not present it as live analytics.
- **Billing and usage:** show the demo plan and usage summary and provide a route to plan comparison. Include **Launch WhatsApp Status** and **Launch leads from ads** as visible demo actions in this section; neither action publishes, launches, or transfers anything.
- These controls are campaign/workspace UI only. Keep settings, sample rows, charts, usage, plan limits, and action outcomes local; do not implement messaging, team invites, CRM, analytics computation, billing, or integrations.

### Additional workspace tools

Expose these through the Campaigns inner navigation or a clearly linked secondary Workspace tools section rather than adding each item to the primary sidebar:

- **Canned messages:** searchable list and create/edit surface with name, Text/Image/Video type, content, creator, favorite, and delete controls.
- **Team:** searchable member list and an add-member-by-email form. Show a demo confirmation only; do not invite real users.
- **Tags:** searchable and filterable All/Active/Inactive list, with create/edit fields for tag name, category, custom-journey toggle, and optional first-message toggle/content.
- **Analytics:** sample daily charts for user, bot/chatbox, and business messages, plus agent activity split into closed and intervened conversations.
- **Billing and usage:** plan and usage overview linked to pricing, including demo-only Launch WhatsApp Status and Launch leads from ads actions. Present sample values only; do not charge, meter actual usage, or enforce entitlements.
- Support both contact and form attributes as described under Contacts, including the free/paid demo limits.

### Ads Manager

- Section navigation for AI Agent, Leads, Forms, Audience, Events, and Setup.
- AI ad creation form for business name, business URL, and target audience, with a mock preview only.
- Leads list and lead detail representation.
- Form list/preview for lead collection.
- Audience and event overview using sample data.
- Setup checklist for connecting a Facebook account, choosing a Facebook page, accepting Lead Form Terms, linking a WhatsApp number, and creating an advertisement.
- Show setup progress as local demo state; do not launch OAuth, read Facebook data, or create ads.

### Pricing and profile

- Pricing screen reached from Buy Plans, with plan comparison and a frontend-only selection/confirmation state.
- Free-trial entry/status UI, including the three-free-template and attribute-limit examples as clearly labeled demo entitlements.
- Profile view/menu with name, photo placeholder, login/logout action, and subscription-plan details.
- Do not charge, activate subscriptions, or change account state on a server.

## 5. Interaction and State Model

- Use realistic seeded demo data for lists, metrics, conversations, campaigns, and settings.
- Keep edits and toggles in in-memory frontend state only; refresh may reset them.
- Provide consistent feedback for forms: required fields, invalid values, submitting, success, and failure examples.
- Make all visible controls keyboard accessible, labeled, and operable without a mouse.
- Use confirmation dialogs for destructive or consequential demo actions.
- Distinguish clearly between connected, pending, disconnected, and demo-only states.
- Keep template-character counters, generation allowance, plan-gated TTL, attribute limits, working-hour controls, opt-in/out settings, and campaign pause/resume preferences consistent across their related surfaces.
- Do not display fake real-time activity or claim a message, payment, import, integration, or campaign was actually completed.

## 6. Suggested Build Phases

### Phase 1: App shell and access screens

- Establish responsive layout, header, sidebar, page title/breadcrumb pattern, and profile menu.
- Build login and sign-up screens with client-side validation.
- Add route/page state for all top-level navigation destinations.

### Phase 2: Core operational views

- Build Dashboard, Live Chat, History, and Contacts with seeded demo data.
- Add responsive table/list layouts, search/filter UI, empty states, and mock interactions.
- Add live-chat working-hours and welcome/off-hours settings, plus contact and form attribute management with visible demo plan limits.

### Phase 3: AI Agent configuration

- Build section navigation and all AI Agent configuration panels.
- Add editable local forms, toggles, upload/source affordances, and mock test conversation.

### Phase 4: Campaign and Ads Manager flows

- Build campaign list and campaign creation/review UI for the specified campaign types, including the detailed AI template generation/editor flow, preview, field limits, and demo plan gating.
- Add a campaign inner navigation for template message, opt-in management, live-chat settings, contact/campaign settings, attributes, canned messages, team, tags, analytics, and billing/usage.
- Add opt-in/out keyword and response settings, local template-category auto-pause/resume preferences, and demo-only WhatsApp Status/ad-lead launch actions.
- Build Ads Manager sections and Facebook setup checklist.
- Add explicit consent, template, and integration status cues.

### Phase 5: Workspace tools, plans, and responsive QA

- Build canned messages, team, tags, analytics, billing/usage, pricing, free trial, profile/subscription UI, and connection status variants.
- Verify key flows at desktop and mobile widths, keyboard navigation, form feedback, and empty/error states.
- Check that no demo interaction is presented as a real backend operation.

## 7. UI Acceptance Criteria

- Every screen and capability listed in the scope has a reachable UI entry point or is explicitly labeled as unavailable/demo-only.
- The primary navigation remains usable at desktop and mobile sizes.
- Login, sign-up, forms, filters, tabs, toggles, dialogs, and mock conversation controls have visible interaction states.
- Lists and dashboards have useful empty states and sample-data states.
- WhatsApp/Facebook/API/payment/AI features are visually represented without making real network calls.
- Consent and WhatsApp template-rule reminders appear in campaign-related workflows.
- Campaign types distinguish Broadcast, API, QR, and Campaign Agent and show a relevant use example without triggering a real action.
- AI template creation exposes the specified categories, language, prompt history/style/optimization choices, three-template demo allowance, TTL plan route, message types, limited-time offer, formatting/placeholders, 1,024/60/25-character limits, interactive-action choices, and responsive preview.
- The Campaigns inner navigation reaches opt-in management, live-chat settings, contact/campaign preferences, attributes, canned messages, team, tags, analytics, and billing/usage.
- WhatsApp Status and ad-lead launch actions are visible demo affordances only; no status is published and no leads or ads are launched.
- Opt-in/out, live-chat working-hours, category-change campaign rules, attributes, canned messages, team, tags, analytics, and billing/usage each have a reachable contextual UI surface.
- Plan quotas and analytics are labeled as sample/demo state and do not imply real enforcement or live reporting.
- No backend, database, API integration, or real message-sending work is required to complete the UI plan.

## 8. Assumptions and Open Product Decisions

- The brief does not identify a frontend framework, design system, brand assets, or exact roles/permissions; select these during implementation based on the repository setup or product direction.
- The PDF describes possible backend resources but does not define provider selection, exact service contracts, or detailed behavior for all flows; keep integrations out of frontend scope and label uncertain actions as demo states.
- Confirm product rules before connecting real services, especially the three-template allowance reset, TTL availability/limits, template submission/approval, API-campaign behavior, category-change handling, and how WhatsApp Status and ad-lead launch should work.
- The exact meaning of “WhatsApp Status” campaign and “launch lead from ads” needs product clarification before implementing detailed workflows.
- Decide whether “Features” is a public marketing page or an in-app feature overview; keep either choice UI-only.
