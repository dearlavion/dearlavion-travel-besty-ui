# dearlavion-travel-besty-ui

"Travel Besty" 🌷 — a travel-essentials shop with a quiz-style "build your kit" onboarding flow.
Angular 20, standalone components, zoneless change detection — mirrors this workspace's
`dearlavion-web-ui` / `dearlavion-salon-ui` conventions.

Ported from the static mockups in `../travel-kit/` (`travel-kit-homepage.html`, `travel-page.html`,
`travel-shop-page.html`).

## Backends

Which backends the app calls depends on the build configuration (`src/environments/`):

| How you run it | Environment file | Backends |
|---|---|---|
| `yarn start` | `environment.ts` | None: mock data, stored in the browser |
| `yarn start:dev` | `environment.dev.ts` | Local services: store API on `:4000`, auth on `:9081` |
| `yarn build` (production, the Dockerfile default) | `environment.prod.ts` | `*.dearlavion.site` |
| `yarn build --configuration homelab` | `environment.homelab.ts` | Same-origin `/api/store` (including the master data lists) and `/api/auth` |

The Spring store engine (`dearlavion-spring-store-engine-service`) listens on `:4010`. To use it
with `yarn start:dev`, change `apiUrl` in `environment.dev.ts` to `http://localhost:4010`.

## Accounts and roles

Login, signup, the account email and **Admin → Users** use the auth service, tenant `travelbesty`.

- Signup creates a `USER`. The app cannot change roles: only a superadmin can give admin access.
  The role on the user form is read-only.
- `ADMIN` and `STAFF` are admins. In the app, only the Users, Kit Settings and Master Data pages
  require an admin; other `/admin` pages open for any logged-in user, so access is enforced by the
  backends. What an admin may do there depends on their permissions (`BASIC_READ`, `BASIC_UPDATE`,
  `BASIC_DELETE`), which the auth service and the Spring store engine check. The app does not hide buttons,
  so a refused action fails when it is tried.
- Creating a user with a first or last name takes two calls (the auth service ignores names on
  create), so the name also needs the `BASIC_UPDATE` permission. If only that step fails, the user still
  exists and the app says the name was not saved.
- Forgot password: auth-service emails a link to `/reset-password`. It needs SMTP settings and `PROJECT_RESET_URLS` (`travelbesty=https://<site>/reset-password`) on the auth service. An admin can also set a password on the user's edit page.
- Login tokens last 24 hours by default and are not refreshed.

## Development server

```bash
yarn start
```

Open `http://localhost:4200/`.

## Building

```bash
yarn build
```

## Homelab deployment

**Actions → Homelab DEV → Run workflow** builds the image with the `homelab` configuration (Docker
build argument `BUILD_CONFIG=homelab`) and asks `dearlavion-homelab` to deploy it. Setup and deploy
order are in that repo's `docs/travel-besty.md`.

The `homelab` configuration renders pages in the browser only (`app.routes.server.homelab.ts`),
because prerendering would call `/api/...` when no server exists. Its output is `index.csr.html`,
not `index.html`: the homelab role supplies the matching nginx config. The `nginx.conf` in this repo
does not, so do not run the homelab image without that role. Its initial bundle limit is 1.5 MB.

## Running unit tests

```bash
yarn test
```

## Documentation

- [Auth sessions & cross-tab consistency](docs/auth-cross-tab-sessions.md) — how login state is
  stored and kept in sync across browser tabs (one identity everywhere).
