# Frontend

The frontend is a Next.js App Router application. Route files stay in `src/app`; product UI and behavior live in feature modules.

## Architecture

```text
src/
  app/
    (auth)/                 Login and registration routes
      login/page.tsx
      register/page.tsx
    (workspace)/            Dashboard, campaigns, templates, settings, and other workspace routes
      dashboard/page.tsx
      campaigns/page.tsx
      templates/page.tsx
      templates/create/page.tsx
      templates/[id]/page.tsx
      settings/page.tsx
    layout.tsx               Root layout and global styles
  components/
    ui/                     Shared UI primitives
    layout/                 Shared layout components (add when shared chrome is extracted)
  features/
    <feature>/
      components/           Feature-owned screens and components
      types.ts              Feature-owned domain types, when needed
```

The root route redirects to `/dashboard`. Authentication pages are available at `/login` and `/register`; workspace screens have dedicated routes such as `/campaigns`, `/templates`, `/templates/create`, `/templates/[id]`, and `/settings`. Route groups organize pages without adding URL segments. The workspace feature composes the existing demo screens, while reusable UI primitives live in `src/components/ui`.

Campaign planning and template management have separate feature folders. Workspace settings and reusable settings controls live in `features/workspace`. Keep API clients in a feature's `services/` folder when real feature-specific API calls are introduced; the current frontend uses local demo state, so it does not need placeholder services. Login and registration call the backend: registration collects a name, username, email, and password, while login requires the registered username, email, and password. Google sign-in starts the backend OAuth flow.

The current visual system is loaded globally from `src/app/layout.tsx`. Keep shared/global styles there and avoid adding styles to a feature unless they can be safely scoped to that feature.

## Development

Run commands from this directory:

```bash
npm run dev
npm run lint
npm run build
```
