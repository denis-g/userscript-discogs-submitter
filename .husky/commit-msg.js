import { execSync } from 'node:child_process';
import process from 'node:process';

/**
 * Runs the Husky `commit-msg` hook: checks the commit message with commitlint.
 */
function commitMsg() {
  try {
    const editMsgFile = process.argv[2];

    if (!editMsgFile) {
      throw new Error('No commit message file provided.');
    }

    execSync(`npx --no -- commitlint --edit "${editMsgFile}"`, { stdio: 'inherit' });
  }
  catch (error) {
    console.error(`[Husky] Commit message validation failed: ${error.message}`);

    process.exit(1);
  }
}

commitMsg();
