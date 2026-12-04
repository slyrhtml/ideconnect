#!/usr/bin/env node

import { statSync } from 'fs';
import { resolve } from 'path';
import { parseArgs } from 'util';
import { VERSION, startServer } from '../server/server.js';
import { callTool, TOOLS } from '../server/tools/context.js';
import { initContext } from '../scripts/init.js';
import { inject } from '../scripts/inject.js';
import { runSetup } from '../scripts/setup.js';
import { runVerify } from '../scripts/verify.js';

const HELP = `IDEConnect ${VERSION}

Usage: ideconnect <command> [options]

Commands:
  setup            Create context files and register the server with your IDEs
  init             Create context files only
  verify           Check context files, IDE configuration and the server
  inject           Write .ideconnect-context.json for tools without MCP support
  get <section>    Print context: project-context, overview, architecture,
                   constraints, decisions or roadmap
  serve            Run the MCP server on stdio

Options:
  --project <dir>  Project folder (default: current folder)
  --ide <name>     setup: configure only this IDE (cursor, claude); repeatable
  --dry-run        setup, init: show what would change without writing
  -h, --help       Show this help
  -v, --version    Show the version`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string' },
      ide: { type: 'string', multiple: true },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  const [command, argument, ...extra] = positionals;

  if (values.version) return console.log(VERSION);
  if (values.help || !command || command === 'help') return console.log(HELP);

  if (extra.length > 0 || (argument && command !== 'get')) {
    throw new Error(`Unexpected argument: ${command === 'get' ? extra[0] : argument}`);
  }

  const projectDir = resolve(values.project ?? process.cwd());
  const dryRun = values['dry-run'] ?? false;
  if (!statSync(projectDir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`Project folder not found: ${projectDir}`);
  }

  switch (command) {
    case 'setup':
      if (!(await runSetup(projectDir, { only: values.ide ?? [], dryRun }))) process.exitCode = 1;
      return;
    case 'init':
      await initContext(projectDir, { dryRun });
      return;
    case 'verify':
      if (!(await runVerify(projectDir))) process.exitCode = 1;
      return;
    case 'inject':
      await inject(projectDir);
      return;
    case 'get': {
      const tool = `get_${(argument ?? '').replaceAll('-', '_')}`;
      if (!Object.hasOwn(TOOLS, tool)) {
        throw new Error(`Unknown section "${argument ?? ''}". See "ideconnect help".`);
      }
      const result = await callTool(tool, [projectDir]);
      console.log(result.content[0].text);
      if (result.isError) process.exitCode = 1;
      return;
    }
    case 'serve':
      startServer(values.project ? ['--project', projectDir] : []);
      return;
    default:
      throw new Error(`Unknown command "${command}". See "ideconnect help".`);
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
