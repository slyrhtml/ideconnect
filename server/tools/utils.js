import { readFile } from 'fs/promises';
import { statSync } from 'fs';
import { dirname, join, resolve } from 'path';

export const CONTEXT_DIR = '.ideconnect';

/** Context sections, in the order they are reported. */
export const SECTIONS = ['overview', 'architecture', 'constraints', 'decisions', 'roadmap'];

function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Find the nearest .ideconnect directory, searching from startPath upwards.
 */
export function findContextDir(startPath = process.cwd()) {
  let current = resolve(startPath);

  while (true) {
    const candidate = join(current, CONTEXT_DIR);
    if (isDirectory(candidate)) return candidate;

    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/**
 * Read a context file. Returns null if the file does not exist.
 */
export async function readContextFile(contextDir, filename) {
  try {
    return (await readFile(join(contextDir, filename), 'utf-8')).trim();
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`Failed to read ${filename}: ${error.message}`);
  }
}

/**
 * Parse markdown content into sections keyed by H1/H2 headings.
 */
export function parseMarkdown(content) {
  if (!content) return { raw: '', sections: {} };

  const sections = {};
  let name = 'intro';
  let body = [];

  const flush = () => {
    if (body.length > 0) sections[name] = body.join('\n').trim();
  };

  for (const line of content.split(/\r?\n/)) {
    const heading = /^##? (.*)$/.exec(line);
    if (heading) {
      flush();
      name = heading[1].trim().toLowerCase().replace(/\s+/g, '_');
      body = [];
    } else {
      body.push(line);
    }
  }
  flush();

  return { raw: content, sections };
}
