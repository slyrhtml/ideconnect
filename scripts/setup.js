import { existsSync } from 'fs';
import { dirname } from 'path';
import { ideTargets, serverEntry, writeServerEntry } from './ide-config.js';
import { initContext } from './init.js';

/**
 * Create the context files in projectDir and register the server with IDEs.
 * Without `only`, just the IDEs already present on this machine are touched.
 * Returns false if any IDE could not be configured.
 */
export async function runSetup(projectDir, { only = [], dryRun = false, log = console.log, targets = ideTargets() } = {}) {
  const unknown = only.filter((key) => !Object.hasOwn(targets, key));
  if (unknown.length > 0) {
    throw new Error(`Unknown IDE: ${unknown.join(', ')}. Choose from: ${Object.keys(targets).join(', ')}`);
  }

  if (dryRun) log('Dry run: nothing will be written.\n');

  log('Context files');
  await initContext(projectDir, { dryRun, log });

  const selected =
    only.length > 0
      ? only
      : Object.keys(targets).filter((key) => existsSync(dirname(targets[key].configPath)));

  log('\nIDE configuration');
  if (selected.length === 0) {
    log(`  No supported IDE found. Use --ide <${Object.keys(targets).join('|')}> to configure one anyway.`);
  }

  let ok = true;
  for (const key of selected) {
    const ide = targets[key];
    const entry = serverEntry(ide, projectDir);
    try {
      const result = await writeServerEntry(ide.configPath, entry, { dryRun });
      if (!result.changed) {
        log(`  ${ide.name}: already configured`);
        continue;
      }
      log(`  ${ide.name}: ${dryRun ? 'would update' : 'updated'} ${ide.configPath}`);
      if (result.backupPath) log(`    backup: ${result.backupPath}`);

      const flag = result.previous?.args?.indexOf('--project') ?? -1;
      const oldProject = flag === -1 ? null : result.previous.args[flag + 1];
      if (ide.pinsProject && oldProject && oldProject !== projectDir) {
        log(`    note: ${ide.name} serves one project at a time; it was ${oldProject}`);
      }
    } catch (error) {
      ok = false;
      log(`  ${ide.name}: NOT configured, file left unchanged. ${error.message}`);
      log('    Fix the file, then run setup again, or add this under "mcpServers" yourself:');
      log(`    "ideconnect": ${JSON.stringify(entry)}`);
    }
  }

  if (!dryRun) {
    log('\nNext: fill in the files in .ideconnect/, then restart your IDE.');
  }
  return ok;
}
