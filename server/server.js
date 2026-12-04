import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { CLIENT_CAPABILITIES_META_KEY, inputRequired, McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { callTool, TOOLS } from './tools/context.js';

export const VERSION = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
).version;

/** The project folder the user named explicitly, if any. */
export function explicitProject(argv, env) {
  const flag = argv.indexOf('--project');
  if (flag !== -1) {
    if (!argv[flag + 1]) throw new Error('--project needs a folder');
    return argv[flag + 1];
  }
  const inline = argv.find((arg) => arg.startsWith('--project='));
  if (inline) return inline.slice('--project='.length);
  return env.IDECONNECT_PROJECT || null;
}

function rootPaths(roots) {
  return roots.flatMap((root) => {
    try {
      return [fileURLToPath(root.uri)];
    } catch {
      return [];
    }
  });
}

/**
 * Build a server instance. The project is chosen, in order, from:
 * the explicit folder, the client's open workspace (MCP roots), then the
 * folder the server was launched in.
 */
export function createServer({ project = null, cwd = process.cwd() } = {}) {
  const server = new McpServer({ name: 'ideconnect', version: VERSION });

  for (const [name, tool] of Object.entries(TOOLS)) {
    server.registerTool(name, { description: tool.description }, async (ctx) => {
      if (project) return callTool(name, [project]);

      const response = ctx.mcpReq.inputResponses?.roots;
      if (response) {
        const paths = rootPaths(response.roots ?? []);
        return callTool(name, paths.length > 0 ? paths : [cwd]);
      }

      const capabilities =
        ctx.mcpReq.envelope?.[CLIENT_CAPABILITIES_META_KEY] ?? server.server.getClientCapabilities();
      if (capabilities?.roots) {
        return inputRequired({ inputRequests: { roots: inputRequired.listRoots() } });
      }

      return callTool(name, [cwd]);
    });
  }

  return server;
}

export function startServer(argv = process.argv.slice(2), env = process.env) {
  const project = explicitProject(argv, env);
  serveStdio(() => createServer({ project }), {
    onerror: (error) => console.error(`IDEConnect: ${error.message}`),
  });
  console.error('IDEConnect server running on stdio');
}
