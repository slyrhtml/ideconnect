import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findContextDir, parseMarkdown } from '../server/tools/utils.js';
import { callTool } from '../server/tools/context.js';
import { initContext } from '../scripts/init.js';
import { inject } from '../scripts/inject.js';

const quiet = () => {};

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'ideconnect-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('finds the context directory from a nested folder', async (t) => {
  const dir = await tempDir(t);
  await mkdir(join(dir, '.ideconnect'));
  await mkdir(join(dir, 'src', 'deep'), { recursive: true });

  assert.equal(findContextDir(join(dir, 'src', 'deep')), join(dir, '.ideconnect'));
});

test('parses sections from files with Windows line endings', () => {
  const { sections } = parseMarkdown('# Title\r\n\r\n## Next Steps\r\nShip it\r\n');

  assert.equal(sections.next_steps, 'Ship it');
});

test('init creates missing files and keeps existing ones', async (t) => {
  const dir = await tempDir(t);
  await mkdir(join(dir, '.ideconnect'));
  await writeFile(join(dir, '.ideconnect', 'overview.md'), 'mine');

  const created = await initContext(dir, { log: quiet });

  assert.equal(created.length, 4);
  assert.equal(await readFile(join(dir, '.ideconnect', 'overview.md'), 'utf-8'), 'mine');
});

test('tools report a missing context directory as an error', async (t) => {
  const dir = await tempDir(t);

  const result = await callTool('get_overview', [dir]);

  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /No \.ideconnect directory/);
});

test('inject writes the snapshot into the project, not the current folder', async (t) => {
  const dir = await tempDir(t);
  await initContext(dir, { log: quiet });

  const output = await inject(dir, { log: quiet });

  assert.equal(output, join(dir, '.ideconnect-context.json'));
  assert.match(JSON.parse(await readFile(output, 'utf-8')).sources.overview, /Project Overview/);
});
