import { copyFile, mkdir, readFile, realpath, rename, stat, unlink, writeFile, constants } from 'fs/promises';
import { existsSync } from 'fs';
import { homedir } from 'os';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isDeepStrictEqual } from 'util';

export const SERVER_PATH = fileURLToPath(new URL('../server/index.js', import.meta.url));

/** IDEs whose configuration IDEConnect knows how to edit. */
export function ideTargets({ home = homedir(), platform = process.platform, env = process.env } = {}) {
  const claudeDir =
    platform === 'darwin'
      ? join(home, 'Library', 'Application Support', 'Claude')
      : platform === 'win32'
        ? join(env.APPDATA || join(home, 'AppData', 'Roaming'), 'Claude')
        : join(home, '.config', 'claude');

  return {
    cursor: {
      name: 'Cursor',
      configPath: join(home, '.cursor', 'mcp.json'),
      // One global entry serves every project: the server asks Cursor for the open workspace.
      pinsProject: false,
    },
    claude: {
      name: 'Claude Desktop',
      configPath: join(claudeDir, 'claude_desktop_config.json'),
      // Claude Desktop has no workspace, so the project has to be named.
      pinsProject: true,
    },
  };
}

export function serverEntry(ide, projectDir) {
  return {
    command: 'node',
    args: ide.pinsProject ? [SERVER_PATH, '--project', projectDir] : [SERVER_PATH],
  };
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Read an IDE config. A missing or blank file is an empty config. Anything that
 * cannot be safely edited throws, so that it is never overwritten.
 */
export async function readConfig(configPath) {
  let text;
  try {
    text = await readFile(configPath, 'utf-8');
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }

  text = text.replace(/^﻿/, '');
  if (text.trim() === '') return {};

  let config;
  try {
    config = JSON.parse(text);
  } catch (error) {
    throw new Error(`${configPath} is not valid JSON (${error.message})`);
  }

  if (!isPlainObject(config) || (config.mcpServers !== undefined && !isPlainObject(config.mcpServers))) {
    throw new Error(`${configPath} does not have the expected structure`);
  }
  return config;
}

/**
 * Add or update the ideconnect entry, leaving everything else as it was.
 * An existing file is backed up before it is replaced.
 */
export async function writeServerEntry(configPath, entry, { dryRun = false } = {}) {
  const config = await readConfig(configPath);
  const previous = config.mcpServers?.ideconnect;
  const next = { ...previous, ...entry };

  if (isDeepStrictEqual(previous, next)) return { changed: false, previous };
  if (dryRun) return { changed: true, previous };

  const exists = existsSync(configPath);
  // Write through a symlinked config instead of replacing the link.
  const target = exists ? await realpath(configPath) : configPath;
  let backupPath = null;
  let mode = 0o600;

  if (exists) {
    mode = (await stat(target)).mode & 0o777;
    backupPath = `${configPath}.ideconnect-backup-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await copyFile(target, backupPath, constants.COPYFILE_EXCL);
  } else {
    await mkdir(dirname(target), { recursive: true });
  }

  config.mcpServers = { ...config.mcpServers, ideconnect: next };

  const temporary = `${target}.ideconnect-tmp-${process.pid}`;
  try {
    await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { encoding: 'utf-8', mode });
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }

  return { changed: true, previous, backupPath };
}
