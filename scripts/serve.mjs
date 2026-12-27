import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const host=process.env.HOST||'127.0.0.1';
const port=Number(process.env.PORT||8000);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be 1–65535');
await stat(root);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
  let route=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(route.includes('\\')||route.includes('\0')){res.writeHead(400).end();return}
  if(route==='/subscription'||route==='/subscription/')route='/assets/subscription/index.html';
  if(route.endsWith('/'))route+='index.html';
  const file=path.resolve(root,'.'+route);
  const relative=path.relative(root,file);
  if(relative.startsWith('..')||path.isAbsolute(relative)){res.writeHead(403).end();return}
  const info=await stat(file);
  if(!info.isFile()){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
  if(req.method==='HEAD'){res.end();return}
  const stream=createReadStream(file);
  stream.on('error',()=>res.destroy());
  stream.pipe(res);
 }catch(e){if(!res.headersSent)res.writeHead(e instanceof URIError?400:404);res.end()}
});
server.listen(port,host,()=>console.log('PaperStish: http://'+host+':'+port));
