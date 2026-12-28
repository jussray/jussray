// Local source-proof fixture server; never a production deployment target.
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const MIME = { '.html': 'text/html', '.jpg': 'image/jpeg', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.svg': 'image/svg+xml',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf',
  '.wasm': 'application/wasm' };

export function createProofAssetHandler(root) {
  const dir = realpathSync(resolve(root));
  return (req,res) => {
    if (!['GET','HEAD'].includes(req.method)) {
      res.writeHead(405,{Allow:'GET, HEAD'}); return res.end();
    }
    try {
      const path=decodeURIComponent(req.url.split('?')[0]);
      if (!path.startsWith('/') || path.includes('\\') || path.includes('\0') ||
          path.split('/').some(part=>part==='..' || (part.startsWith('.') && part!=='.well-known'))) throw Error('invalid path');
      let candidate=join(dir,path==='/'?'index.html':path==='/portfolio'?'portfolio.html':path);
      if (existsSync(candidate) && statSync(candidate).isDirectory()) candidate=join(candidate,'index.html');
      const file=realpathSync(candidate);
      if (!file.startsWith(dir+sep) || !statSync(file).isFile()) throw Error('not a served file');
      const bytes=req.method==='HEAD'?undefined:readFileSync(file);
      res.writeHead(200, {'content-type':MIME[extname(file)]||'application/octet-stream'});
      return res.end(bytes);
    } catch {
      res.writeHead(404,{'content-type':'text/plain'}); return res.end('Not found');
    }
  };
}
