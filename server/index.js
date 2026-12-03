import { createServer } from 'node:http';
import { createReadStream,statSync } from 'node:fs';
import { resolve,sep,extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createApi } from './api.js';

const types = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf','.txt':'text/plain; charset=utf-8',
  '.woff2':'font/woff2','.json':'application/json','.ico':'image/x-icon',
};

export function makeServer({ dev, api = createApi(), directory = 'dist' } = {}) {
  const root = resolve(directory);
  const server=createServer((req,res)=>{
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    const path = new URL(req.url,'http://localhost').pathname;
    if (path.startsWith('/api/')) return void api.handle(req,res);
    if(dev) return dev(req,res);
    if(!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    let address;
    try { address = resolve(root,'.'+decodeURIComponent(path)); } catch { return res.writeHead(400).end(); }
    if(!address.startsWith(root+sep) && address!==root) return res.writeHead(404).end();
    if (!extname(path)) address=resolve(root,'index.html');
    try {
      const record=statSync(address);
      if(!record.isFile()) return res.writeHead(404).end();
      res.writeHead(200,{'Content-Type':types[extname(address)]||'application/octet-stream','Content-Length':record.size,
        'Cache-Control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'});
      if (req.method==='HEAD') return res.end();
      createReadStream(address).on('error',()=>res.end()).pipe(res);
    } catch { res.writeHead(404).end('File unavailable. Run npm run build to create the production site.'); }
  });
  server.on('close',()=>api.close());
  return server;
}

export function listen(server) {
  const port=Number(process.env.PORT || 3210);
  const host=process.env.HOST || '127.0.0.1';
  server.listen(port,host,()=>console.log(`VitaNexus AI · http://${host}:${port}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) listen(makeServer());
