/**
 * The empty storage of the script manager for every test: without it each widget logs that its
 * settings cannot be read. A test of the saved settings puts its own stubs over these.
 */
Object.assign(globalThis, {
  GM_getValue: () => undefined,
  GM_setValue: () => {},
});
