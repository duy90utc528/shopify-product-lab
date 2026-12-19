import { constants, copyFileSync, mkdirSync, rmSync, rmdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { copyLocalSnapshot } from './local-d1.mjs';

const [input, folder, ...extra] = process.argv.slice(2);
if (!input || !folder || extra.length) {
  console.error('Usage: npm run restore-local -- <backup.sqlite> <new-folder>');
  process.exitCode = 1;
} else {
  const source = resolve(input);
  const directory = resolve(folder);
  const staging = join(directory, '.restore.sqlite');
  let created = false;
  try {
    if (!statSync(source).isFile()) throw Error('Choose a OneLab SQLite backup file.');
    mkdirSync(directory, { mode: 0o700 });
    created = true;
    copyLocalSnapshot(source, staging);
    copyFileSync(staging, join(directory, 'workspace.sqlite'), constants.COPYFILE_EXCL);
    try { rmSync(staging, { force: true }); } catch { /* The verified workspace has already been published. */ }
    console.log('Restored OneLab workspace in ' + directory);
    console.log('Set ONELAB_LOCAL_DATA_DIR to that folder and run npm run local.');
  } catch (error) {
    if (created) {
      try {
        rmSync(staging, { force: true });
        rmSync(staging + '-journal', { force: true });
        rmdirSync(directory);
      } catch { /* Do not remove other files from the destination. */ }
    }
    const message = error.code === 'EEXIST' ? 'Choose a new folder. The destination already exists.' :
      error.code === 'ENOENT' ? 'Check the backup path and the parent of the destination folder.' : error.message;
    console.error('Restore failed. ' + message);
    process.exitCode = 1;
  }
}
