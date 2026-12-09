// Local preview of extracted frontend; Tauri native commands are unavailable here.
const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../extracted'),port=58434;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1'),name=decodeURIComponent(url.pathname);
 let p=path.resolve(root,'.'+name);
 if(p!==root&&!p.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){
  if(path.extname(name)&&name!=='/'){res.writeHead(404).end();return;}
  p=path.join(root,'index.html');
 }
 res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});
 fs.createReadStream(p).pipe(res);
}catch{res.writeHead(400).end();}}).listen(port,'127.0.0.1',()=>console.log(`Preview: http://127.0.0.1:${port}\nCtrl+C to stop. Native features require original Tauri host.`));
