import {allowed,challengeHeaders,privateHeaders} from '../hosting/access.mjs';
import {createReadStream} from 'node:fs';
import {realpath, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve, sep} from 'node:path';
import {pipeline} from 'node:stream/promises';

const root = await realpath(process.argv[2] || '.');
const port = Number(process.argv[3] || 4182);
const types = {'.mp3':'audio/mpeg', '.js':'text/javascript', '.css':'text/css',
  '.html':'text/html', '.json':'application/json', '.musicxml':'application/xml',
  '.xml':'application/xml', '.svg':'image/svg+xml', '.woff2':'font/woff2'};

createServer(async (req, res) => {
  try {
    if (process.env.PRACTICE_HASH) {
      if (!await allowed(req.headers.authorization,process.env.PRACTICE_HASH)) {res.writeHead(401,challengeHeaders).end();return;}
      for (const [key,value] of Object.entries(privateHeaders)) res.setHeader(key,value);
    }
    if (!['GET','HEAD'].includes(req.method)) {
      res.writeHead(405, {Allow:'GET, HEAD'}).end();
      return;
    }
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    const file = await realpath(resolve(root, '.' + (path === '/' ? '/index.html' : path)));
    if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404).end(); return; }
    let start = 0, end = info.size - 1;
    const headers = {'Content-Type':types[extname(file)] || 'application/octet-stream',
      'Accept-Ranges':'bytes','Last-Modified':info.mtime.toUTCString()};
    if (req.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if (range && (range[1] || range[2])) {
        start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
        end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
      } else start = info.size;
      if (!(start <= end && start < info.size)) {
        res.writeHead(416, {'Content-Range':'bytes */' + info.size}).end();
        return;
      }
      headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
    }
    headers['Content-Length'] = Math.max(0, end - start + 1);
    res.writeHead(req.headers.range ? 206 : 200, headers);
    if (req.method === 'HEAD' || !info.size) { res.end(); return; }
    await pipeline(createReadStream(file, {start,end}), res);
  } catch {
    if (!res.headersSent && !res.destroyed) res.writeHead(404).end();
    else res.destroy();
  }
}).listen(port, '127.0.0.1', () => console.log('Practice reader listening on 127.0.0.1:' + port));
