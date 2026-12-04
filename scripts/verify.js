import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { findContextDir, SECTIONS } from '../server/tools/utils.js';
import { TOOLS } from '../server/tools/context.js';
import { ideTargets, readConfig, SERVER_PATH } from './ide-config.js';

/** Start the real server and ask it for its tool list. */
export function probeServer(serverPath = SERVER_PATH, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });
    let buffer = '';
    let stderr = '';

    const finish = (error, tools) => {
      clearTimeout(timer);
      child.kill();
      if (error) reject(error);
      else resolve(tools);
    };
    const timer = setTimeout(() => finish(new Error('server did not respond')), timeoutMs);
    const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);

    child.on('error', (error) => finish(error));
    child.on('exit', (code) => finish(new Error(`server exited with code ${code}: ${stderr.trim()}`)));
    child.stdin.on('error', () => {});
    child.stderr.on('data', (data) => (stderr += data));
    child.stdout.on('data', (data) => {
      buffer += data;
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.error) return finish(new Error(message.error.message));
        if (message.id === 1) {
          send({ method: 'notifications/initialized' });
          send({ id: 2, method: 'tools/list', params: {} });
        } else if (message.id === 2) {
          return finish(null, message.result.tools.map((tool) => tool.name));
        }
      }
    });

    send({
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'ideconnect-verify', version: '1' },
      },
    });
  });
}

/** Check the context files, the IDE entries and the server. Returns true if healthy. */
export async function runVerify(projectDir, { log = console.log, targets = ideTargets() } = {}) {
  let ok = true;

  log('Context files');
  const contextDir = findContextDir(projectDir);
  if (!contextDir) {
    ok = false;
    log('  FAIL no .ideconnect directory. Run "ideconnect init".');
  } else {
    log(`  using ${contextDir}`);
    for (const section of SECTIONS) {
      const present = existsSync(join(contextDir, `${section}.md`));
      const optional = section === 'roadmap';
      if (!present && !optional) ok = false;
      log(`  ${present ? 'ok  ' : optional ? 'skip' : 'FAIL'} ${section}.md`);
    }
  }

  log('\nIDE configuration');
  for (const ide of Object.values(targets)) {
    try {
      const entry = (await readConfig(ide.configPath)).mcpServers?.ideconnect;
      if (!entry) {
        log(`  skip ${ide.name}: not configured`);
        continue;
      }
      const serverPath = entry.args?.[0];
      if (!serverPath || !existsSync(serverPath)) {
        ok = false;
        log(`  FAIL ${ide.name}: points at a missing file (${serverPath}). Run "ideconnect setup".`);
      } else {
        log(`  ok   ${ide.name}: ${serverPath}`);
      }
    } catch (error) {
      ok = false;
      log(`  FAIL ${ide.name}: ${error.message}`);
    }
  }

  log('\nServer');
  try {
    const tools = await probeServer();
    const missing = Object.keys(TOOLS).filter((name) => !tools.includes(name));
    if (missing.length > 0) throw new Error(`missing tools: ${missing.join(', ')}`);
    log(`  ok   starts and lists ${tools.length} tools`);
  } catch (error) {
    ok = false;
    log(`  FAIL ${error.message}`);
  }

  log(ok ? '\nEverything looks good.' : '\nProblems found.');
  return ok;
}
