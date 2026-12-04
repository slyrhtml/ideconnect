#!/usr/bin/env node

/**
 * CLI access for tools without MCP support. Kept for 1.0.x users;
 * "ideconnect get <section>" is the shorter way to do the same thing.
 */

import { callTool, TOOLS } from '../../server/tools/context.js';

const commands = Object.keys(TOOLS).map((name) => name.replaceAll('_', '-'));
const command = process.argv[2];

if (!commands.includes(command)) {
  console.error('Usage: ideconnect-cli <command>\n\nAvailable commands:');
  for (const name of commands) console.error(`  ${name}`);
  process.exit(1);
}

const result = await callTool(command.replaceAll('-', '_'), [process.cwd()]);
console.log(JSON.stringify(result, null, 2));
if (result.isError) process.exitCode = 1;
