# Contributing to Discogs Submitter

Thank you for your interest in contributing! The rules below keep the parsing reliable across all supported stores.

## Development Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/denis-g/userscript-discogs-submitter.git
   cd userscript-discogs-submitter
   ```
2. **Install dependencies** (the minimum Node.js version is `engines.node` in `package.json`, `nvm install` reads `.nvmrc`):
   ```bash
   npm install
   ```
3. **Install a userscript manager:** [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
4. **Build the userscript:**
   ```bash
   npm run build
   ```
5. **Install the userscript:** Copy the contents of `discogs-submitter.user.js` into a new script in your userscript manager.

`discogs-submitter.user.js` is build output: never edit it by hand and do not commit it, `npm run release` does.

### Scripts

- `npm run dev` - starts the Vite development server, which offers a development copy of the userscript to install.
- `npm run watch` - rebuilds the userscript on every change, without the checks.
- `npm run build` - runs the type check, the linter and the tests, then builds the userscript.
- `npm run typecheck` - checks the types.
- `npm run lint` / `npm run lint:fix` - checks the code style / also fixes it.
- `npm run test` / `npm run test:run` - runs the tests in watch mode / once.
- `npm run release` - see [Releases](#releases).

## Development Protocol

### Autonomous Providers

Each music store is unique. Keep scraping logic (selectors, JSON-LD parsing, regex for catalog numbers) inside the provider, even when two stores look alike. Normalize artists, titles, dates and labels with the shared functions from `src/domain/normalizers/`. A wrong normalization is fixed there or in `src/config/` for the whole class of strings, not for one string in one provider.

### Surgical Changes

Touch only what the task needs. Avoid broad refactorings or cleanup of unrelated code.

## Project Structure

The architecture, the folder structure rule and the place of each kind of file are described in [CONTEXT.md](CONTEXT.md).

## Adding a New Provider

1. **Create the adapter:** `src/providers/<store>/index.ts`. Implement the `StoreAdapter` interface (`id`, `test`, `supports`, `parse`).
2. **URL matching:** Use `matchUrls(...)` from `@/utils/url` in the `test` predicate to declare which page URLs the provider handles. Match only release pages, or the button is offered where there is nothing to parse. See `src/providers/qobuz/index.ts`; `src/providers/beatport/index.ts` uses a regular expression instead, as it also takes the release ID from the URL. If some release pages have nothing to parse, add the optional `hasRelease?: () => boolean`, which checks the page itself (see `src/providers/boomkat/index.ts`). A store whose pages the Web Archive keeps with their tracks also takes the archived address, in `test` and in `match`: no API answers there, the original address stands at the end of the path, and the calendar of the archive has the address of a release too, so `hasRelease` looks for a track (see `src/providers/7digital/index.ts`).
3. **Implement parsing:** Extract data into the `ReleaseData` structure inside `parse()`. Reuse normalizers from `@/domain/normalizers/`: `normalizeAlbumTitle` for the title of the release (return the uncleaned one as `rawTitle`: the format descriptions are read from it), `normalizeTitle` for the tracks (with `isBonus: isBonusTrack(rawTrackTitle)` next to it: the cleaning cuts "Bonus Track" off, and the release notes name the track), `extractTextCredits` for the lines of a description or of the credits.
4. **Register the store** in every place that lists the stores:
   - the `list` in `src/providers/index.ts`;
   - `match` and `connect` (the hosts of the API and the covers) in `vite.config.js`. Keep `match` wide for a store that changes pages without a reload: the script must already run on the page the user comes from;
   - `description` and `keywords` in `package.json`;
   - the table of stores and the screenshots in `README.md`;
   - the store list in `.github/ISSUE_TEMPLATE/bug_report.yml`.
5. **Test:** Create `src/providers/<store>/__tests__/parse.test.ts` with mock DOM data.
6. **(Optional) Store-specific styles:** Add `src/providers/<store>/styles.css`. It is discovered via `import.meta.glob`, injected when the user opens a matching page and removed when the user leaves it. The widget and the inject button are `position: fixed` and do not depend on the page, so use this only when the store's own CSS leaks into our elements (e.g. `img { opacity: 0.5 }` changes our cover image, see `src/providers/bleep/styles.css`).
7. **(Optional) Provider-private API types:** If the store API returns complex types, put them in `src/providers/<store>/types.ts` so they do not leak into the shared `src/types.ts`.
8. **(Optional) Pre-parse hook:** If the page has to settle before scraping (SPA rendering, lazy-loaded tracks), implement `beforeParse?: () => Promise<void> | void` on the adapter. It runs once before `parse()` and must swallow its own failures. See `src/providers/qobuz/index.ts`: it presses "See more" until every track is in the DOM.

## Coding Standards

### No Abbreviations

Never use short variable names like `i`, `e`, `el`, etc. The only exception is `pos`, the track position key of the Discogs API.

- **Bad:** `tracks.map(t => t.title)`
- **Good:** `tracks.map(track => track.title)`

### Mandatory Documentation (JSDoc)

All exported functions, interfaces, and public methods must have JSDoc comments.

- Describe what the code does and, when it is not obvious, why.
- Define all `@param` and `@returns` (except for `void` returns).
- Provide an `@example` for complex logic or utilities.

### Strict Typing

Avoid `any`. Cross-layer contracts go in `src/types.ts`, provider-private API types in `src/providers/<store>/types.ts`, module-internal types in `src/<layer>/<name>/types.ts`.

### CSS Standards

CSS is co-located with the component it styles:

- **Global stylesheets** in `src/assets/styles/` are collected by `import.meta.glob` and injected once at startup by `injectGlobalStyles`. Files are prefixed with a numeric band (`10-reset`, `20-variables`, `30-inputs`, `40-buttons`), so the alphabetical order is the cascade order. Pick an unused number in the right band for a new file.
- **Component styles** are a `styles.css` next to the component's `index.ts` (e.g., `src/ui/widget/preview/styles.css`). The widget discovers every `styles.css` inside `src/ui/widget/`; the inject button imports its own.
- **Provider styles** are `src/providers/<store>/styles.css`, injected only on a matching page.

We follow these principles:

- **BEM Methodology:** Use BEM-like naming for classes (e.g., `discogs-submitter__header__title`).
- **Scoped Styling:** Prefix all classes with `discogs-submitter` to avoid collisions with the store's page.
- **CSS Variables:** Use the variables in `src/assets/styles/20-variables.css` for colors, gaps, border-radius, and transitions. Take the text and background colors from the `--ds-palette-*` variables: the dark theme (the `is-dark` class on the widget) swaps them.
- **Vite Inline Imports:** Import CSS files in TypeScript via `import css from './styles.css?inline'` or `import.meta.glob`, and add them to the page with `injectStyle(id, css)` from `@/utils/dom`.

### HTML Templates & Accessibility

The widget is built from `<div>` and `<svg>` elements, so that the CSS of the store's page does not change it. Accessibility semantics therefore have to be added explicitly: every interactive element must be reachable by keyboard and announced by screen readers.

**A clickable element that is not a native `<button>` / `<a>` / `<input>`** needs:

- `role="button"` - tells assistive tech that this is a button.
- `tabindex="0"` - makes the element focusable.
- `aria-label="<concise action description>"` - read by screen readers; `title` alone is unreliable.
- `bindActivation(element, handler)` from `@/utils/dom` instead of `element.addEventListener('click', handler)`. It handles the click and the `Enter` / `Space` keys in one call.

**Elements of our own templates** are looked up with `getRequiredElement(parent, selector)` from `@/utils/dom`. It throws when the template no longer has the element, so the code after it needs no `null` checks. Use `querySelector` only for elements that may be missing: on store pages and in conditional parts of a template.

**Common shapes:**

- **Icon button:** `<svg class="discogs-submitter__button is-icon ..." role="button" tabindex="0" title="..." aria-label="..."><use href="#ds-icon-..."></use></svg>`. The `<svg>` itself carries the role and the label.
- **Text button:** `<div class="discogs-submitter__button ..." role="button" tabindex="0" aria-label="...">Label</div>`.

**Common ARIA patterns:**

- **Dialog/sidebar shell** - `role="dialog"` + `aria-modal="false"` + `aria-label`.
- **Live status banners** - `role="status"` + `aria-live="polite"` on the container; a change of the inner text is announced.
- **Busy/loading state** - `role="status"` + `aria-busy="true"` + `aria-label="Loading"`; CSS toggles the visibility, which also hides the element from assistive tech.
- **Custom `<select>` (`Select`)** - the trigger uses `role="combobox"` + `aria-haspopup="listbox"` + `aria-expanded`; the list uses `role="listbox"` + `aria-multiselectable`; items use `role="option"` + `aria-selected`. Give the `<select>` an `aria-label`: it names the trigger and the list. The list works from the keyboard: the arrows move through the options, `Enter` / `Space` opens the list and chooses an option, `Escape` and `Tab` close it. `data-search="<placeholder>"` on the `<select>` adds a search field to the list (the lists of countries and credit roles have one); there `Space` types a space and only `Enter` chooses. A long list that many selects share goes into `Select.init(select, values)`, and the markup keeps only the options of the current choice: the rest is added below them when the list opens, so a release with hundreds of credits renders as fast as before. `data-icon="<name>"` on every `<option>` makes it an icon menu (the theme and the dock side in the header): the options show only icons, and their text becomes the tooltip and the accessible name. A list that does not fit below opens upward when there is more room above, one that does not fit on the right moves to the left, and it is never larger than the room in its scroll area. The closed list has `display: none`: a hidden one wider than its select would let that area scroll sideways.
- **Resize handle** - `role="separator"` + `tabindex="0"` + `aria-orientation` + `aria-valuenow` / `aria-valuemin` / `aria-valuemax` (in pixels). An arrow key moves the edge in its own direction.
- **Editable fields** - every text field is a native `<textarea>` with `aria-label`, so long values wrap instead of overflowing. Values are bound via the `data-value` template directive, and a field grows with its content. `Enter` leaves the field; add the `is-multiline` class to a field where it has to insert a line break (release and submission notes).
- **Preview re-render** - `PreviewController.render` updates the elements on the page in place (`src/ui/widget/preview/patch.ts`), so the focus, an open list and a pressed button survive it. When the update removes the focused control, the focus goes to the next one. Never clear the preview to render it again: a button replaced between `mousedown` and `mouseup` gets no `click`.
- **Decorative SVG icons** (icons inside a labelled button, list markers) - `aria-hidden="true"`, so the icon is not announced separately from its parent's label.

### Linting & Formatting

The project uses [Antfu ESLint Config](https://github.com/antfu/eslint-config) for both linting and formatting. Run `npm run lint:fix` to fix formatting issues.

The `pre-commit` hook runs on every commit. It:

1. checks the Node.js version;
2. unstages `discogs-submitter.user.js`;
3. lints and formats the staged files with `lint-staged`;
4. runs all tests.

### Releases

A commit never releases anything by itself. When the committed changes are ready for users, run:

```bash
npm run release
```

- The command needs a clean working tree and at least one commit since the last release.
- It bumps the patch version; for new features run `npm run release -- minor`, for breaking changes `npm run release -- major`.
- It runs all checks, rebuilds `discogs-submitter.user.js` and creates a commit titled `chore(release): vX.Y.Z` with only `package.json`, `package-lock.json` and the rebuilt userscript. The body lists the messages of the released commits.
- If a check or the build fails, the version files are restored and nothing is committed.
- Nothing is pushed: users get the update once the release commit is on `master`.

## Testing & Quality

We use **Vitest**. Every bug fix or new feature must include a test; for a bug fix, write the failing test first.

### Testing Guidelines

- **Location:** Tests live in `__tests__/` next to the code they cover:
  - Module tests inside the module folder: `src/providers/<store>/__tests__/parse.test.ts`, `src/libs/template/__tests__/render.test.ts`.
  - Collection tests at the collection root: `src/domain/normalizers/__tests__/<topic>.test.ts`, `src/utils/__tests__/<topic>.test.ts`.
- **Test Data:** Use "Artist Name", "Track Title", "Album Title", never real artists, tracks or albums.
- **DOM Mocking:** The default Vitest environment is `node`; add `// @vitest-environment happy-dom` at the top of any test file that touches the DOM.
- **Script Manager Storage:** `vitest.setup.ts` gives every test an empty one; a test of saved settings stubs `GM_getValue` and `GM_setValue` itself.
- **Regex Testing:** Cover a new parsing pattern with the strings it must match and the similar ones it must not.

Before submitting a pull request, make sure that all checks pass:

```bash
# Check the types
npm run typecheck

# Run the linter
npm run lint

# Run all tests
npm run test:run
```

## Commit Messages

We use [Conventional Commits](https://www.conventionalcommits.org/), enforced by `commitlint` in the `commit-msg` hook.

- `chore: update dependencies`
- `docs: update contributing guidelines`
- `feat: add Beatport provider`
- `fix: resolve incorrect duration parsing on Bandcamp`

The rules of `@commitlint/config-conventional` that you will meet most often:

- **Header:** at most 100 characters (`header-max-length`). Move details to the body.
- **Body lines:** at most 100 characters (`body-max-line-length`).
- **Blank line between the header and the body:** expected (`body-leading-blank` warns).

The `subject-case` rule is disabled, so that subjects in any language are allowed.

## Pull Requests

Fill in the [pull request template](.github/pull_request_template.md) and go through its checklist.
