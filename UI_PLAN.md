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

- Login: email/username and password fields, validation feedback, submit/loading state, and Google sign-in button.
- Sign up: username, email, and password fields, validation feedback, and Google sign-up button.
- Provide links between login and sign-up screens.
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

### Campaigns

- Campaign list with type, audience, status, and schedule columns or equivalent compact layout.
- Creation flow for:
  - Broadcast campaign.
  - API/template campaign.
  - QR campaign.
  - AI Campaign Agent / multi-step campaign.
- Campaign brief also mentions creating an AI agent, generating an AI template, launching WhatsApp Status, and launching leads from ads; represent these as selectable campaign goals or clearly marked unavailable/demo options.
- UI for choosing an audience, reviewing a message/template, and seeing a confirmation preview.
- Show WhatsApp consent and template-rule reminders in relevant campaign flows.
- Do not send messages, schedule jobs, or claim template approval.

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
- Free-trial entry/status UI.
- Profile view/menu with name, photo placeholder, login/logout action, and subscription-plan details.
- Do not charge, activate subscriptions, or change account state on a server.

## 5. Interaction and State Model

- Use realistic seeded demo data for lists, metrics, conversations, campaigns, and settings.
- Keep edits and toggles in in-memory frontend state only; refresh may reset them.
- Provide consistent feedback for forms: required fields, invalid values, submitting, success, and failure examples.
- Make all visible controls keyboard accessible, labeled, and operable without a mouse.
- Use confirmation dialogs for destructive or consequential demo actions.
- Distinguish clearly between connected, pending, disconnected, and demo-only states.
- Do not display fake real-time activity or claim a message, payment, import, integration, or campaign was actually completed.

## 6. Suggested Build Phases

### Phase 1: App shell and access screens

- Establish responsive layout, header, sidebar, page title/breadcrumb pattern, and profile menu.
- Build login and sign-up screens with client-side validation.
- Add route/page state for all top-level navigation destinations.

### Phase 2: Core operational views

- Build Dashboard, Live Chat, History, and Contacts with seeded demo data.
- Add responsive table/list layouts, search/filter UI, empty states, and mock interactions.

### Phase 3: AI Agent configuration

- Build section navigation and all AI Agent configuration panels.
- Add editable local forms, toggles, upload/source affordances, and mock test conversation.

### Phase 4: Campaign and Ads Manager flows

- Build campaign list and campaign creation/review UI for the specified campaign types.
- Build Ads Manager sections and Facebook setup checklist.
- Add explicit consent, template, and integration status cues.

### Phase 5: Plans, polish, and responsive QA

- Build pricing, free trial, profile/subscription UI, and connection status variants.
- Verify key flows at desktop and mobile widths, keyboard navigation, form feedback, and empty/error states.
- Check that no demo interaction is presented as a real backend operation.

## 7. UI Acceptance Criteria

- Every screen and capability listed in the scope has a reachable UI entry point or is explicitly labeled as unavailable/demo-only.
- The primary navigation remains usable at desktop and mobile sizes.
- Login, sign-up, forms, filters, tabs, toggles, dialogs, and mock conversation controls have visible interaction states.
- Lists and dashboards have useful empty states and sample-data states.
- WhatsApp/Facebook/API/payment/AI features are visually represented without making real network calls.
- Consent and WhatsApp template-rule reminders appear in campaign-related workflows.
- No backend, database, API integration, or real message-sending work is required to complete the UI plan.

## 8. Assumptions and Open Product Decisions

- The brief does not identify a frontend framework, design system, brand assets, or exact roles/permissions; select these during implementation based on the repository setup or product direction.
- The PDF names features but does not define detailed behavior for all flows; use conventional dashboard patterns and label uncertain actions as demo states.
- The exact meaning of “WhatsApp Status” campaign and “launch lead from ads” needs product clarification before implementing detailed workflows.
- Decide whether “Features” is a public marketing page or an in-app feature overview; keep either choice UI-only.
