// node tools/shot.mjs out-dir view[,view] [w] [h] [ss] : renders ?still frames of the site in a headless browser
import {chromium} from "playwright-core"; import http from "http"; import fs from "fs"; import path from "path";
const root=path.resolve(import.meta.dirname,"../site"), [,,out,views="home",w=1600,h=900,ss=2]=process.argv, MT={".html":"text/html",".js":"text/javascript",".glb":"model/gltf-binary"};
const srv=http.createServer((q,r)=>{ const f=path.join(root,path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/,"/index.html")); fs.readFile(f,(e,b)=>{ r.writeHead(e?404:200,{"content-type":MT[path.extname(f)]||"application/octet-stream"}); r.end(b); }); }).listen(0,"127.0.0.1"); await new Promise(r=>srv.once("listening",r));
const b=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
for(const v of views.split(",")){ const p=await b.newPage({viewport:{width:+w,height:+h}}); p.on("console",m=>{ if(["error","warning"].includes(m.type())&&!/ReadPixels|404/.test(m.text())) console.log(m.type(),m.text().slice(0,1500)); }); p.on("pageerror",e=>console.log("PAGEERROR",e.message));
  const t=Date.now(); await p.goto(`http://127.0.0.1:${srv.address().port}/?still&view=${v}&ss=${ss}`); try{ await p.waitForFunction("window.READY",null,{timeout:240000}); await p.waitForTimeout(1000); await p.screenshot({path:`${out}/${v}.png`,timeout:120000}); console.log(v,Date.now()-t,"ms"); }catch(e){ console.log("FAIL",v,e.message.slice(0,200)); } await p.close(); }
await b.close(); srv.close();
