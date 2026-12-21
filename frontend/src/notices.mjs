// Include copyright notices in the standalone browser artifact and nginx images.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const root = resolve('node_modules');
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
const texts = new Map();
for (const [path, meta] of Object.entries(lock.packages)) {
  if (!path || meta.dev) continue;
  const dir = resolve(path);
  if (!dir.startsWith(root + sep)) throw new Error('Unexpected lockfile path');
  const id = `${path.split('node_modules/').at(-1)}@${meta.version} (${meta.license})`;
  const files = (await readdir(dir)).filter(f => /^(license([.-].*)?|copyrightnotice\.txt|notice(\.txt)?)$/i.test(f));
  // These MLC distributions declare Apache-2.0 without a separate license file.
  const mlc = path.startsWith('node_modules/@mlc-ai/') && meta.license === 'Apache-2.0';
  if (!files.length && !mlc) throw new Error(`Missing license text: ${id}`);
  const paths = files.length ? files.map(f => resolve(dir, f)) : [resolve(root, '@mlc-ai/web-llm/LICENSE')];
  for (const file of paths) {
    const text = (await readFile(file, 'utf8')).trim();
    if (!texts.has(text)) texts.set(text, []);
    texts.get(text).push(id);
  }
}
const notices = Array.from(texts, ([text, packages]) => `${packages.join('\n')}\n\n${text}`);
notices.unshift(await readFile('src/upstream-notices.txt', 'utf8'));
await writeFile('dist/rigalens/browser/third-party-notices.txt', notices.join('\n\n----\n\n'));
