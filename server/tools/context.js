import { findContextDir, parseMarkdown, readContextFile, SECTIONS } from './utils.js';

/**
 * Locate the context directory by searching upwards from each starting folder.
 * The first folder that leads to one wins.
 */
export function requireContextDir(startPaths) {
  for (const startPath of startPaths) {
    const found = findContextDir(startPath);
    if (found) return found;
  }
  throw new Error(
    `No .ideconnect directory found from ${startPaths.join(', ')}. ` +
      'Run "ideconnect init" in your project, or pass --project <folder> to the server.'
  );
}

/** Every context file at once. Missing files are reported as null. */
export async function getProjectContext(contextDir) {
  const context = {};
  for (const section of SECTIONS) {
    context[section] = (await readContextFile(contextDir, `${section}.md`)) || null;
  }
  context.timestamp = new Date().toISOString();
  return context;
}

/** One context file, raw and split into sections. */
export async function getSection(contextDir, section) {
  const content = await readContextFile(contextDir, `${section}.md`);
  if (!content) {
    return { error: `${section}.md not found or empty. Run "ideconnect init" to create it.` };
  }
  return {
    content,
    parsed: parseMarkdown(content),
    timestamp: new Date().toISOString(),
  };
}

export const TOOLS = {
  get_project_context: {
    description:
      'Get complete project context including overview, architecture, constraints, decisions, and roadmap',
    run: getProjectContext,
  },
  get_overview: {
    description: 'Get project overview including purpose, scope, and goals',
    run: (dir) => getSection(dir, 'overview'),
  },
  get_architecture: {
    description: 'Get project architecture documentation including system design and patterns',
    run: (dir) => getSection(dir, 'architecture'),
  },
  get_constraints: {
    description: 'Get project constraints including technical, business, and resource limits',
    run: (dir) => getSection(dir, 'constraints'),
  },
  get_decisions: {
    description: 'Get recorded architectural decisions with rationale',
    run: (dir) => getSection(dir, 'decisions'),
  },
  get_roadmap: {
    description: 'Get project roadmap and future plans (optional)',
    run: (dir) => getSection(dir, 'roadmap'),
  },
};

/** Run a tool and wrap its output as an MCP tool result. */
export async function callTool(name, startPaths) {
  try {
    const data = await TOOLS[name].run(requireContextDir(startPaths));
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  } catch (error) {
    return {
      content: [{ type: 'text', text: JSON.stringify({ error: error.message, tool: name }, null, 2) }],
      isError: true,
    };
  }
}
