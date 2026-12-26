# Project Context: Discogs Submitter

## Overview

**Discogs Submitter** is a userscript that submits music releases to Discogs. It parses the metadata of a release page in a digital store and creates a draft, which the user reviews on Discogs.

## Architecture

The project follows a **Modular Monolith with Component Co-location** pattern. Each module is a self-contained folder (`index.ts` and its companions). Modules are organized in layered top-level folders.

### Layers

The top-level folders inside `src/`:

- **`src/app/`** - userscript bootstrap and page-level orchestration. Composes the widget, inject button and SPA observer, injects the global and store styles and the SVG sprite. A second copy of the userscript on the same page does nothing.
- **`src/libs/`** - reusable engines without domain knowledge: `network`, `storage`, `template`. Each could be extracted into a standalone package.
- **`src/providers/`** - store adapters. Each provider directory is autonomous: it owns its scraping and parsing logic, optional CSS, optional local API types, and its tests. The registry (`src/providers/index.ts`) discovers per-provider CSS via `import.meta.glob`.
- **`src/domain/`** - release-shape business logic: the `mapper` produces the Discogs payload, the `normalizers/` collection enforces formatting rules (artists, date, duration, format, label, text credits, titles).
- **`src/ui/`** - widget shell, inject button, custom select. Each component folder co-locates its `index.ts`, `template.html`, `styles.css`, types, and tests. The widget itself is split into per-concern controllers (theme, resize, header, about, loader, status, preview, submission).
- **`src/assets/`** - static resources (`icons/*.svg`, `styles/*.css`).
- **`src/config/`** - configuration constants (abbreviations, cleanup, countries, credits, distributors, formats, joiners, labels, roles, etc.).
- **`src/utils/`** - generic helpers (dom, object, regex, string, url).

### Layer dependencies

Dependencies flow inward: `ui` → `domain` + `libs` → `utils` + `config`. Providers stand on their own and depend on `libs/network`, `domain/normalizers`, `utils` and `config`. `utils` and `config` are one bottom layer and use each other. `app/` is the composition root and depends on everything below.

### Key Technical Decisions

- **Provider Autonomy:** Each store has a dedicated adapter directory in `src/providers/`. Scraping logic, store-specific selectors, and provider-private API types stay inside the directory. Cross-provider duplication is preferred over premature abstraction because store DOMs and APIs evolve independently.
- **No Shared Scrapers:** If a store uses JSON-LD, the logic stays within its provider to maintain isolation and prevent side effects.
- **Declarative Templates:** UI is rendered via a tiny template engine (`src/libs/template`) using `<var>` and `data-*` directives.
- **Purely Client-Side:** Logic runs entirely in the browser. Cross-origin requests use the typed `networkRequest` wrapper around `GM_xmlhttpRequest`.
- **Navigation Without a Reload:** `SpaObserver` listens to the page's `currententrychange` (Navigation API) and `popstate` events, and compares the URL on every DOM mutation as a fallback. It never patches `history`: in a script manager's sandbox the page's calls do not reach the patch. The inject button is offered only where a provider's `test` matches, checked again after each URL change, so the userscript `@match` of such stores stays wider than `test`. A provider with an optional `hasRelease` also checks the page on every refresh: without a release there is no button. A change of the path or of a hash route (`#/album/1`) resets the widget, a new query or anchor does not; a parse still running for the previous page is dropped. A store that replaces the whole `<body>` (Turbo on Boomkat) gets the button, the widget and the icons mounted again.
- **Preview Updated in Place:** An edit changes the payload at once and patches the elements on the page (`src/ui/widget/preview/patch.ts`). The patch waits while a pointer is pressed or Tab moves the focus, so no click and no focus is lost.
- **Tracks Follow the Release Artists:** After a parse and after "Restore all", `PreviewController` links each release artist to its entry in every track with the same artist names. Adding, removing and joining an artist of the release edits the linked entries, never copies the list, so a track keeps its order and its own joins. A track where an artist was added or removed no longer follows.
- **Settings in the Script Manager:** The theme, the dock side and the size are saved through `src/libs/storage` (`GM_getValue` / `GM_setValue`), so all stores share them. A missing, broken or refused value gives the default: the automatic theme, the right side, a width of 580px and half of the window's height.
- **Size Computed in One Place:** `src/ui/widget/resize` fits the chosen size to its limits and to the window and passes it to the CSS as `--ds-panel-width` and `--ds-panel-height`. The width of the sides and the height of the bottom are saved apart; a smaller window limits a saved size without changing it.
- **One Markup for Every Dock Side:** The `is-position-*` class on the widget and on the inject button does the docking in CSS. At the bottom the track list becomes a second column with its own scroll; at the sides its wrapper is `display: contents`, so the order of the fields and of Tab is the same everywhere.
- **Automatic Theme:** `src/ui/widget/theme/page-theme.ts` judges the background the user sees: the innermost opaque one among the containers that fill the window and at least half of their parent, then the one of `<body>` or `<html>`. Without an opaque background it takes the theme the page declares with `color-scheme`; a page without both leaves the choice to the system. The declaration comes second because Qobuz declares the dark theme on a white page. It knows no store names and runs again when the widget opens and when the system theme changes.
- **One Draft per Submit:** Requests that create something on Discogs run with `retries = 0`, one submission at a time. An unconfirmed draft is reported with a hint to check the drafts, never retried.
- **Explicit Releases:** Only `npm run release` (`scripts/release.js`) bumps the version, rebuilds the userscript and creates the release commit. An ordinary commit never releases.

## Folder Structure Rule (Single Source of Truth)

There are two types of folders:

1. **Layer folder** (`app/`, `libs/`, `domain/`, `providers/`, `ui/`) - contains **only sub-folders**, each a named module shaped as `<name>/index.ts` and its companions (`template.html`, `styles.css`, `types.ts`, `__tests__/`, sub-modules). A single `index.ts` is allowed at the layer root only for a composition root or registry that wires the sub-modules together (e.g. `app/index.ts`, `providers/index.ts`), with its tests in `__tests__/` beside it.
2. **Collection folder** (`config/`, `utils/`, `domain/normalizers/`) - contains **only flat `<topic>.ts` files**, an optional `index.ts` that re-exports them, and a shared `__tests__/`.

Inside a module folder, internal helpers stay flat (`types.ts`, `resolver.ts`, etc.): they are not standalone modules.

Where things live:

- Class / controller / engine → `<layer>/<name>/index.ts`
- Utility function or constant → `<collection>/<topic>.ts`
- Internal helper of a module → `<module>/<helper>.ts`
- Types shared by several layers → `src/types.ts`
- Tests of a module → `<module>/__tests__/`
- Tests of a collection → `<collection>/__tests__/`

## Documentation & Maintenance

- **Source of Truth:** This file describes the architecture, `CONTRIBUTING.md` the development standards.
- **Synchronization:** A change of public behavior, parsing rules, scripts, file locations or architecture updates `README.md`, `CONTEXT.md` and `CONTRIBUTING.md` in the same change.

## Data Flow

1. **Detection:** `DigitalStoreRegistry.detectByLocation()` matches the URL to a `StoreAdapter`.
2. **Injection:** `App.refreshInjection()` mounts the inject button and the provider-specific CSS.
3. **Parsing:** On button click the adapter scrapes the page and returns a normalized `ReleaseData` object. A release without tracks is refused with a message: the page has not loaded yet or is not supported.
4. **Transformation:** `mapToPayload` (`src/domain/mapper`) produces the final `DiscogsPayload`.
5. **Submission:** `SubmissionController` sends the payload via `networkRequest` and reports outcomes to `StatusController`.
