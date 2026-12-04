import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = new URL('../../', import.meta.url);
const directory = new URL('media/badges/', root);

const escapeXml = (text) => String(text).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[character]);

export function badge(label, value, { accent = false, hasStats = false } = {}) {
  const left = Math.ceil(label.length * 6.6) + 16;
  const right = Math.ceil(String(value).length * 6.6) + 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${left + right}" height="22" role="img" aria-label="${escapeXml(`${label}: ${value}`)}" data-has-stats="${hasStats}">
  <title>${escapeXml(`${label}: ${value}`)}</title>
  <rect width="${left}" height="22" fill="#15232e"/>
  <rect x="${left}" width="${right}" height="22" fill="${accent ? '#64efdb' : '#243746'}"/>
  <g font-family="DejaVu Sans Mono,monospace" font-size="11" text-anchor="middle">
    <text x="${left / 2}" y="15" fill="#ffffff">${escapeXml(label)}</text>
    <text x="${left + right / 2}" y="15" fill="${accent ? '#080f19' : '#ffffff'}">${escapeXml(value)}</text>
  </g>
</svg>
`;
}

export async function downloadsBadge(packageName, previous = '', request = fetch) {
  try {
    const response = await request(
      `https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(packageName)}`,
      { signal: AbortSignal.timeout(15000) },
    );
    if (response.status === 404) {
      console.warn('npm has not published download statistics yet.');
    } else {
      if (!response.ok) throw new Error(`npm returned HTTP ${response.status}`);
      const data = await response.json();
      if (data.package !== packageName || !Number.isSafeInteger(data.downloads) || data.downloads < 0) {
        throw new Error('npm returned invalid download statistics');
      }
      return badge('npm downloads/month', data.downloads.toLocaleString('en-US'), { accent: true, hasStats: true });
    }
  } catch (error) {
    console.warn(`Download counter could not refresh: ${error.message}`);
  }
  // Keep real statistics during an outage; never substitute a made-up zero.
  return previous.includes('data-has-stats="true"')
    ? previous
    : badge('npm downloads/month', 'pending');
}

async function main() {
  const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  await mkdir(directory, { recursive: true });
  const previous = await readFile(new URL('downloads.svg', directory), 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  const downloads = process.argv.includes('--offline')
    ? previous || badge('npm downloads/month', 'pending')
    : await downloadsBadge(pkg.name, previous);
  const images = {
    release: badge('release', `v${pkg.version}`, { accent: true }),
    downloads,
    node: badge('Node.js', pkg.engines.node.replace(/^>=/, '') + '+'),
    mcp: badge('transport', 'MCP / stdio'),
    license: badge('license', pkg.license),
  };
  for (const [name, svg] of Object.entries(images)) {
    await writeFile(new URL(`${name}.svg`, directory), svg);
  }
  console.log(`Updated ${Object.keys(images).length} README badges.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
