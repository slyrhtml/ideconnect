import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ideTargets, SERVER_PATH } from '../scripts/ide-config.js';
import { runSetup } from '../scripts/setup.js';

const BIN = fileURLToPath(new URL('../bin/ideconnect.js', import.meta.url));

/** A throwaway home folder and project, so real IDE configs are never touched. */
async function sandbox(t) {
  const root = await mkdtemp(join(tmpdir(), 'ideconnect-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const project = join(root, 'project');
  await mkdir(home);
  await mkdir(project);
  const env = { ...process.env, HOME: home, USERPROFILE: home, APPDATA: join(home, 'AppData') };
  const targets = ideTargets({ home, env });
  const lines = [];
  return { home, project, env, targets, lines, log: (line) => lines.push(line) };
}

async function writeConfig(path, text) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

const readJson = async (path) => JSON.parse(await readFile(path, 'utf-8'));

test('adds the server, keeps other entries and backs up the original', async (t) => {
  const { project, targets, log } = await sandbox(t);
  const path = targets.cursor.configPath;
  const original = JSON.stringify({ theme: 'x', mcpServers: { other: { command: 'other' } } });
  await writeConfig(path, original);

  assert.equal(await runSetup(project, { targets, log }), true);

  const config = await readJson(path);
  assert.equal(config.theme, 'x');
  assert.deepEqual(config.mcpServers.other, { command: 'other' });
  assert.deepEqual(config.mcpServers.ideconnect, { command: 'node', args: [SERVER_PATH] });

  const backups = (await readdir(dirname(path))).filter((name) => name.includes('backup'));
  assert.equal(backups.length, 1);
  assert.equal(await readFile(join(dirname(path), backups[0]), 'utf-8'), original);
  assert.ok(existsSync(join(project, '.ideconnect', 'overview.md')));
});

for (const [label, text] of [
  ['invalid JSON', '{ "mcpServers": { "other": {} }, }'],
  ['a non-object', '[]'],
  ['a non-object mcpServers', '{ "mcpServers": [] }'],
]) {
  test(`leaves a config with ${label} untouched`, async (t) => {
    const { project, targets, log } = await sandbox(t);
    await writeConfig(targets.cursor.configPath, text);

    assert.equal(await runSetup(project, { targets, log }), false);

    assert.equal(await readFile(targets.cursor.configPath, 'utf-8'), text);
    assert.deepEqual(await readdir(dirname(targets.cursor.configPath)), ['mcp.json']);
  });
}

test('accepts a config saved with a byte order mark', async (t) => {
  const { project, targets, log } = await sandbox(t);
  await writeConfig(targets.cursor.configPath, '﻿{ "mcpServers": { "other": {} } }');

  assert.equal(await runSetup(project, { targets, log }), true);

  assert.deepEqual(Object.keys((await readJson(targets.cursor.configPath)).mcpServers), ['other', 'ideconnect']);
});

test('names the project for Claude Desktop and is idempotent', async (t) => {
  const { project, targets, log } = await sandbox(t);

  await runSetup(project, { targets, log, only: ['claude'] });
  await runSetup(project, { targets, log, only: ['claude'] });

  const entry = (await readJson(targets.claude.configPath)).mcpServers.ideconnect;
  assert.deepEqual(entry.args, [SERVER_PATH, '--project', project]);
  assert.deepEqual(await readdir(dirname(targets.claude.configPath)), ['claude_desktop_config.json']);
});

test('only touches IDEs that are installed', async (t) => {
  const { project, targets, log } = await sandbox(t);

  await runSetup(project, { targets, log });

  assert.equal(existsSync(targets.cursor.configPath), false);
  assert.equal(existsSync(targets.claude.configPath), false);
});

test('dry run writes nothing', async (t) => {
  const { project, targets, log } = await sandbox(t);

  await runSetup(project, { targets, log, only: ['cursor'], dryRun: true });

  assert.deepEqual(await readdir(project), []);
  assert.equal(existsSync(targets.cursor.configPath), false);
});

test('CLI: setup writes into the folder it is run from', async (t) => {
  const { project, env } = await sandbox(t);

  const result = spawnSync(process.execPath, [BIN, 'setup'], { cwd: project, env, encoding: 'utf-8' });

  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(project, '.ideconnect', 'overview.md')));
});

test('CLI: init does not configure any IDE', async (t) => {
  const { project, env, home } = await sandbox(t);
  await mkdir(join(home, '.cursor'));

  const result = spawnSync(process.execPath, [BIN, 'init'], { cwd: project, env, encoding: 'utf-8' });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await readdir(join(home, '.cursor')), []);
});

test('CLI: no command prints help, unknown commands fail, and verify passes after setup', async (t) => {
  const { project, env } = await sandbox(t);
  const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { cwd: project, env, encoding: 'utf-8' });

  assert.match(run().stdout, /Usage:/);
  assert.deepEqual(await readdir(project), []);
  assert.equal(run('bogus').status, 1);

  assert.equal(run('setup', '--ide', 'cursor').status, 0);
  const verify = run('verify');
  assert.equal(verify.status, 0, verify.stdout);
});

test('CLI: a mistyped --project is an error, not a new folder', async (t) => {
  const { project, env } = await sandbox(t);
  const typo = join(project, 'nope');

  const result = spawnSync(process.execPath, [BIN, 'init', '--project', typo], { env, encoding: 'utf-8' });

  assert.equal(result.status, 1);
  assert.equal(existsSync(typo), false);
});

test('package.json runs nothing at install time', async () => {
  const { scripts } = await readJson(new URL('../package.json', import.meta.url));

  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert.equal(scripts[hook], undefined);
  }
});
