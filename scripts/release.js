import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { setImmediate } from 'node:timers/promises';

const { main: userscriptFile } = JSON.parse(readFileSync('./package.json', 'utf8'));
const RELEASE_PREFIX = 'chore(release):';
const RELEASE_FILES = `package.json package-lock.json ${userscriptFile}`;
const VERSION_PARTS = ['patch', 'minor', 'major'];

/**
 * Runs a command and returns its output.
 *
 * @param command - The shell command.
 * @returns The output without surrounding whitespace.
 */
function read(command) {
  return execSync(command, { encoding: 'utf8' }).trim();
}

/**
 * Collects the messages of the commits made since the last release, oldest first.
 *
 * @returns The joined messages, empty when there is nothing to release.
 */
function getUnreleasedMessages() {
  const lastRelease = read(`git log -1 --pretty=%H --grep="^${RELEASE_PREFIX}"`);
  const range = lastRelease ? `${lastRelease}..HEAD` : 'HEAD';

  return read(`git log --reverse --no-merges --pretty=%B ${range}`);
}

/**
 * Bumps the version, rebuilds the userscript and commits only the version-related files.
 * The build runs the type check, the linter and the tests first. If any step fails or is
 * interrupted, the version files are restored: the working tree is required to be clean, so no
 * other change is lost.
 *
 * @param part - The part of the version to bump: `patch`, `minor` or `major`.
 */
async function release(part) {
  if (!VERSION_PARTS.includes(part)) {
    throw new Error(`Unknown version part "${part}". Use one of: ${VERSION_PARTS.join(', ')}.`);
  }

  if (read('git status --porcelain')) {
    throw new Error('Commit or remove your local changes first.');
  }

  const messages = getUnreleasedMessages();

  if (!messages) {
    throw new Error('Nothing to release: no commits since the last release.');
  }

  let isInterrupted = false;

  // Keeps this script alive on Ctrl+C or a closed terminal, so that it can restore the files
  ['SIGINT', 'SIGHUP', 'SIGTERM'].forEach(signal => process.on(signal, () => {
    isInterrupted = true;
  }));

  try {
    execSync(`npm version ${part} --no-git-tag-version`, { stdio: 'inherit' });
    execSync('npm run build', { stdio: 'inherit' });

    // `concurrently` exits with 0 on Ctrl+C, and the signal reaches the handler only after `execSync` returns
    await setImmediate();

    if (isInterrupted) {
      throw new Error('Interrupted.');
    }

    const { version } = JSON.parse(readFileSync('./package.json', 'utf8'));

    execSync(`git add ${RELEASE_FILES}`);
    // The build has already run every check of the `pre-commit` hook, which would also unstage the userscript
    execSync('git commit --no-verify -F -', {
      input: `${RELEASE_PREFIX} v${version}\n\n${messages}`,
      stdio: ['pipe', 'inherit', 'inherit'],
    });

    console.warn(`\x1B[32m[Release] Released v${version}. Push it to publish the update.\x1B[0m`);
  }
  catch (error) {
    execSync(`git checkout HEAD -- ${RELEASE_FILES}`);

    throw error;
  }
}

try {
  await release(process.argv[2] ?? 'patch');
}
catch (error) {
  console.error(`\x1B[31m[Release] ${error.message}\x1B[0m`);

  process.exit(1);
}
