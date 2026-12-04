import { writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { requireContextDir } from '../server/tools/context.js';
import { readContextFile, SECTIONS } from '../server/tools/utils.js';

export const INJECT_FILE = '.ideconnect-context.json';

/** Write a single JSON snapshot of the context, for tools without MCP support. */
export async function inject(startDir, { log = console.log } = {}) {
  const contextDir = requireContextDir([startDir]);
  const context = { timestamp: new Date().toISOString(), sources: {} };

  for (const section of SECTIONS) {
    context.sources[section] = await readContextFile(contextDir, `${section}.md`);
  }

  const outputPath = join(dirname(contextDir), INJECT_FILE);
  await writeFile(outputPath, `${JSON.stringify(context, null, 2)}\n`, 'utf-8');
  log(`Generated ${outputPath}`);
  return outputPath;
}
