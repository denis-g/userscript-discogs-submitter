# Project Context: Discogs Submitter

## Overview
**Discogs Submitter** is a high-performance userscript that automates music release submissions to Discogs. It parses metadata from various digital stores and generates a standardized "Draft" submission.

## Architecture

The project follows a **Modular Monolith with Component Co-location** pattern. Each module is a self-contained folder (`index.ts` + companions). Modules are organized in layered top-level folders.

### Layers (top-level folders inside `src/`)

- **`src/app/`** — userscript bootstrap and page-level orchestration. Composes the widget, inject button and SPA observer, injects the global and store styles and the SVG sprite. A second copy of the userscript on the same page does nothing.
- **`src/libs/`** — re-usable engines that have no domain knowledge: `network`, `template`. Each could in principle be extracted into a standalone package.
- **`src/providers/`** — store adapters. Each provider directory is autonomous: it owns its scraping/parsing logic, optional CSS, optional local API types, and its tests. The registry (`src/providers/index.ts`) discovers per-provider CSS via `import.meta.glob`.
- **`src/domain/`** — release-shape business logic: the `mapper` produces the Discogs payload, the `normalizers/` collection enforces formatting rules (artists, date, duration, format, label, titles).
- **`src/ui/`** — widget shell, inject button, custom select. Each component folder co-locates its `index.ts`, `template.html`, `styles.css`, types, and tests. The widget itself is decomposed into per-concern controllers (header, loader, status, preview, submission).
- **`src/assets/`** — static resources (`icons/*.svg`, `styles/*.css`).
- **`src/config/`** — configuration constants (joiners, credits, abbreviations, formats, …).
- **`src/utils/`** — generic helpers (dom, object, regex, string, url).

### Layer dependencies

Dependencies flow inward: `ui` → `domain` + `libs` → `utils` + `config`. Providers stand on their own and depend on `libs/network` plus `domain/normalizers`. `app/` is the composition root and depends on everything below.

### Key Technical Decisions

- **Provider Autonomy:** Each store has a dedicated adapter directory in `src/providers/`. Scraping logic, store-specific selectors, and provider-private API types stay inside the directory. Cross-provider duplication is preferred over premature abstraction because store DOMs and APIs evolve independently.
- **No Shared Scrapers:** If a store uses JSON-LD, the logic stays within its provider to maintain isolation and prevent side effects.
- **Declarative Templates:** UI is rendered via a tiny template engine (`src/libs/template`) using `<var>` and `data-*` directives.
- **Component Co-location:** Each UI component folder contains its `template.html`, `styles.css`, types, and tests next to its `index.ts`. Provider-specific CSS lives in the provider folder and is auto-discovered.
- **Purely Client-Side:** Logic runs entirely in the browser. Cross-origin requests use the typed `networkRequest` wrapper around `GM_xmlhttpRequest`.
- **Navigation Without a Reload:** `SpaObserver` listens to the page's `currententrychange` (Navigation API) and `popstate` events, and compares the URL on every DOM mutation as a fallback. It never patches `history`: in a script manager's sandbox the page's calls do not reach the patch. The inject button is offered only where a provider's `test` matches, checked again after each URL change, so the userscript `@match` of such stores stays wider than `test`. A provider with an optional `hasRelease` also checks the page on every refresh: without a release there is no button. A change of the path or of a hash route (`#/album/1`) resets the widget, a new query or anchor does not; a parse still running for the previous page is dropped. A store that replaces the whole `<body>` (Turbo on Boomkat) gets the button, the widget and the icons mounted again.
- **Preview Updated in Place:** An edit changes the payload at once and patches the elements on the page (`src/ui/widget/preview/patch.ts`). The patch waits while a pointer is pressed or Tab moves the focus, so no click and no focus is lost.
- **One Draft per Submit:** Requests that create something on Discogs run with `retries = 0`, one submission at a time. An unconfirmed draft is reported with a hint to check the drafts, never retried.
- **Explicit Releases:** Only `npm run release` (`scripts/release.js`) bumps the version, rebuilds the userscript and creates the release commit. An ordinary commit never releases.
- **Standards:** Strict descriptive naming (no abbreviations), JSDoc on every exported symbol, synchronized documentation.

## Folder Structure Rule (Single Source of Truth)

Two types of top-level/sub-level folders exist, and the discriminator is unambiguous:

1. **Layer folder** (`app/`, `libs/`, `domain/`, `providers/`, `ui/`) — contains **only sub-folders**, each a named module shaped as `<name>/index.ts` + companions (`template.html`, `styles.css`, `types.ts`, `__tests__/`, sub-modules). A single `index.ts` is allowed at the layer root only for a composition root or registry that wires the sub-modules together (e.g. `app/index.ts`, `providers/index.ts`).
2. **Collection folder** (`config/`, `utils/`, `domain/normalizers/`) — contains **only flat `<topic>.ts` files** plus a shared `__tests__/`.

Inside a module folder, internal helpers stay flat (`types.ts`, `resolver.ts`, etc.) — they are not standalone modules.

Where things live (predictable):
- Class / controller / engine → `<layer>/<name>/index.ts`
- Utility function or constant → `<collection>/<topic>.ts`
- Internal helper of a module → `<module>/<helper>.ts`
- Tests of a module → `<module>/__tests__/`
- Tests of a collection → `<collection>/__tests__/`

## Documentation & Maintenance

- **Source of Truth:** This `CONTEXT.md` is the definitive authority for project architecture, `CONTRIBUTING.md` for development standards.
- **Mandatory Synchronization:** Any change to core logic, configurations, file structures, or heuristics MUST be immediately reflected in `README.md`, `CONTEXT.md`, and `CONTRIBUTING.md`.
- **Validation Mandate:** No task is complete without running the full suite of validation tools (`npm run typecheck`, `npm run lint`, `npm run test:run`) to ensure project integrity.

## Data Flow

1.  **Detection:** `DigitalStoreRegistry.detectByLocation()` matches the URL to a `StoreAdapter`.
2.  **Injection:** `App.refreshInjection()` mounts the inject button and the provider-specific CSS.
3.  **Parsing:** On button click the adapter scrapes the page and returns a normalized `ReleaseData` object. A release without tracks is refused with a message: the page has not loaded yet or is not supported.
4.  **Transformation:** `mapToPayload` (`src/domain/mapper`) produces the final `DiscogsPayload`.
5.  **Submission:** `SubmissionController` sends the payload via `networkRequest` and reports outcomes to `StatusController`.
