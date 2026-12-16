'use strict';
/* 零依赖静态服务器：node tools/serve.js [端口] */
const http=require('http'), fs=require('fs'), path=require('path');
const root=path.join(__dirname,'..');
const port=Number(process.argv[2])||8000;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.md':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
 let p=decodeURIComponent(req.url.split('?')[0]);
 if(p.endsWith('/')) p+='index.html';
 const f=path.join(root,p);
 if(!f.startsWith(root)){ res.writeHead(403); res.end(); return; }
 fs.readFile(f,(e,d)=>{
  if(e){ res.writeHead(404); res.end('404'); return; }
  res.writeHead(200,{'Content-Type':types[path.extname(f).toLowerCase()]||'application/octet-stream',
   'Cache-Control':'no-store'});
  res.end(d);
 });
}).listen(port,'0.0.0.0',()=>console.log('serving '+root+' on http://0.0.0.0:'+port));