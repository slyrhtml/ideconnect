import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const SERVER = fileURLToPath(new URL('../server/index.js', import.meta.url));

const clients = [];
const folders = [];

// Servers must exit before their folders can be removed on Windows.
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all(folders.splice(0).map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 5 })));
});

async function makeProject(overview) {
  const dir = await mkdtemp(join(tmpdir(), 'ideconnect-'));
  folders.push(dir);
  if (overview) {
    await mkdir(join(dir, '.ideconnect'));
    await writeFile(join(dir, '.ideconnect', 'overview.md'), `# ${overview}\n`);
  }
  return dir;
}

async function connect({ args = [], cwd, roots, mode }) {
  const client = new Client(
    { name: 'test', version: '1' },
    {
      ...(roots && { capabilities: { roots: {} } }),
      ...(mode && { versionNegotiation: { mode } }),
    }
  );
  if (roots) {
    client.setRequestHandler('roots/list', async () => ({
      roots: roots.map((path) => ({ uri: pathToFileURL(path).href })),
    }));
  }
  const env = { ...process.env, IDECONNECT_PROJECT: '' };
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER, ...args], cwd, env }));
  clients.push(client);
  return client;
}

const overviewOf = async (client) => {
  const result = await client.callTool({ name: 'get_overview', arguments: {} });
  return JSON.parse(result.content[0].text);
};

// "legacy" is the 2025 handshake most IDEs use; "auto" negotiates the 2026-07-28 protocol.
for (const mode of ['legacy', 'auto']) {
  test(`[${mode}] lists the six tools`, async () => {
    const client = await connect({ cwd: await makeProject(), mode });

    const { tools } = await client.listTools();

    assert.equal(tools.length, 6);
  });

  test(`[${mode}] uses the client's workspace over the launch folder`, async () => {
    const workspace = await makeProject('Workspace');
    const launch = await makeProject('Launch');
    const client = await connect({ cwd: launch, roots: [workspace], mode });

    assert.equal((await overviewOf(client)).content, '# Workspace');
  });

  test(`[${mode}] --project overrides the client's workspace`, async () => {
    const pinned = await makeProject('Pinned');
    const workspace = await makeProject('Workspace');
    const client = await connect({ args: ['--project', pinned], cwd: workspace, roots: [workspace], mode });

    assert.equal((await overviewOf(client)).content, '# Pinned');
  });

  test(`[${mode}] falls back to the launch folder`, async () => {
    const client = await connect({ cwd: await makeProject('Launch'), mode });

    assert.equal((await overviewOf(client)).content, '# Launch');
  });
}

test('does not serve another project when the workspace has no context', async () => {
  const client = await connect({ cwd: await makeProject('Launch'), roots: [await makeProject()] });

  const overview = await overviewOf(client);

  assert.match(overview.error, /No \.ideconnect directory/);
});
