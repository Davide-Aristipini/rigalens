import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.xml':'application/xml',
  '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.txt':'text/plain; charset=utf-8',
};

/** Snapshot exactly one built site; incoming URLs never access the filesystem. */
export async function preview({ port = 4180, live = false, prefix = '/rigalens/' } = {}) {
  const files = new Map();
  async function load(dir, relative = '') {
    for (const entry of await readdir(dir, {withFileTypes: true})) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) throw new Error('Unexpected artifact');
      const file = join(dir,entry.name);
      const key = relative + entry.name;
      if (entry.isDirectory()) await load(file,`${key}/`);
      else if (entry.isFile() && mime[extname(file)]) {
        files.set(prefix + key, {type:mime[extname(file)],body:await readFile(file)});
      }
    }
  }
  await load(live ? 'dist/site-public' : 'dist/site');
  if (!files.has(`${prefix}404.html`) || !files.has(`${prefix}index.html`)) throw new Error('Missing built site');
  const server = createServer((req,res) => {
    if (req.headers.host !== `127.0.0.1:${server.address().port}`) return res.writeHead(403).end();
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
    const raw = req.url.split('?',1)[0];
    if (raw === '/' && prefix !== '/') return res.writeHead(302,{Location:prefix}).end();
    if (!raw.endsWith('/') && files.has(`${raw}/index.html`)) return res.writeHead(301,{Location:`${raw}/`}).end();
    const match = files.get(raw.endsWith('/') ? `${raw}index.html` : raw);
    const file = match ?? files.get(`${prefix}404.html`);
    res.writeHead(match ? 200 : 404,{
      'Content-Type':file.type, 'Content-Length':file.body.length, 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex, nofollow',
      'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY',
    });
    res.end(req.method === 'HEAD' ? undefined : file.body);
  });
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port,'127.0.0.1',resolve);
  });
  const base = `http://127.0.0.1:${server.address().port}${prefix}`;
  return {base,server};
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const { base } = await preview();
  console.log(`RigaLens preview: ${base}`);
}
