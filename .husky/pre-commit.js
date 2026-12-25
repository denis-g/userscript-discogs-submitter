import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));

/**
 * Reads the minimum Node.js version from `package.json` `engines.node`.
 * Without a version there, `0` lets every Node.js pass the check.
 *
 * @returns The required version, or `0` when nothing is declared.
 */
function getMinNodeVersion() {
  const engines = pkg.engines?.node || '';

  return engines.match(/\d+(?:\.\d+)*/)?.[0] ?? '0';
}

/**
 * Ensures the developer is using the Node.js version declared in `package.json` `engines.node`.
 */
function checkNodeVersion() {
  const minNodeVersion = getMinNodeVersion();

  // `numeric` compares each version part as a number: 22.9.0 is lower than 22.22.1
  if (process.versions.node.localeCompare(minNodeVersion, undefined, { numeric: true }) < 0) {
    console.error(`\x1B[31m[Husky] Error: Node.js v${minNodeVersion} or higher is required.\x1B[0m`);
    console.error(`\x1B[31m[Husky] Current version: ${process.version}\x1B[0m`);

    process.exit(1);
  }
}

/**
 * Unstages the built userscript: only `npm run release` rebuilds and commits it.
 * `git commit --no-verify` skips this guard together with the whole hook.
 */
function unstageBuildArtifact() {
  const stagedFiles = execSync('git diff --cached --name-only', { encoding: 'utf8' })
    .split('\n')
    .map(file => file.trim())
    .filter(Boolean);

  if (!stagedFiles.includes(pkg.main)) {
    return;
  }

  console.warn(`\x1B[33m[Husky] Unstaging ${pkg.main}: "npm run release" builds and commits it.\x1B[0m`);
  execSync(`git reset HEAD -- ${pkg.main}`, { stdio: 'pipe' });
}

/**
 * Runs the Husky `pre-commit` hook: the Node.js version, lint-staged and the tests.
 * Lint runs first so cheap formatting failures abort early before the slower test pass.
 * The version bump and the rebuild are a separate step, `npm run release`.
 */
function preCommit() {
  try {
    checkNodeVersion();
    unstageBuildArtifact();

    console.warn('\x1B[36m[Husky] Running lint-staged...\x1B[0m');
    execSync('npx lint-staged', { stdio: 'inherit' });

    console.warn('\x1B[36m[Husky] Running tests...\x1B[0m');
    execSync('npm run test:run', { stdio: 'inherit' });
  }
  catch (error) {
    console.error(`\x1B[31m[Husky] Pre-commit hook failed: ${error.message}\x1B[0m`);

    process.exit(1);
  }
}

preCommit();
