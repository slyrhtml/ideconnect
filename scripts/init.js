import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { CONTEXT_DIR } from '../server/tools/utils.js';
import { TEMPLATES } from './templates.js';

/**
 * Create .ideconnect/ in projectDir. Existing files are never overwritten.
 * Returns the names of the files that were created.
 */
export async function initContext(projectDir, { dryRun = false, log = console.log } = {}) {
  const contextDir = join(projectDir, CONTEXT_DIR);
  if (!dryRun) await mkdir(contextDir, { recursive: true });

  const created = [];
  for (const [filename, content] of Object.entries(TEMPLATES)) {
    if (dryRun) {
      log(`  would create ${filename} if missing`);
      continue;
    }
    try {
      await writeFile(join(contextDir, filename), content, { encoding: 'utf-8', flag: 'wx' });
      created.push(filename);
      log(`  created ${filename}`);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      log(`  kept existing ${filename}`);
    }
  }

  log(`Context directory: ${contextDir}`);
  return created;
}
