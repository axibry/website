// node tools/bench.mjs [view,view] [w] [h] [ss] [frames] [--root dir] [--gpu] : how long a frame takes. For each view (as in shot.mjs:
// home, a station, night-…, name@x_y_z@x_y_z) it loads ?still, then times `frames` calls of stage.js's paint(), each waited
// for with a 1-pixel readPixels, and prints the median and fastest in ms, plus the ms from navigation until the still frame is ready.
// Without a GPU this is SwiftShader on the CPU: compare runs on the same machine, never read the numbers as real frame rates
import {chromium} from "playwright-core"; import http from "http"; import fs from "fs"; import path from "path";
const args=process.argv.slice(2), ri=args.indexOf("--root"), rootArg=ri>=0?args.splice(ri,2)[1]:null, gi=args.indexOf("--gpu"), gpu=gi>=0&&!!args.splice(gi,1);
const root=path.resolve(rootArg||path.resolve(import.meta.dirname,"../site")), [views="home,night-home",w=1280,h=720,ss=2,N=15]=args;
const MT={".html":"text/html",".js":"text/javascript",".glb":"model/gltf-binary",".css":"text/css",".woff2":"font/woff2",".wasm":"application/wasm",".svg":"image/svg+xml",".jpg":"image/jpeg"};
const srv=http.createServer((q,r)=>{ const f=path.join(root,path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/,"/index.html")); fs.readFile(f,(e,b)=>{ r.writeHead(e?404:200,{"content-type":MT[path.extname(f)]||"application/octet-stream"}); r.end(b); }); }).listen(0,"127.0.0.1"); await new Promise(r=>srv.once("listening",r));
// --gpu: a visible window of full Chromium (npx playwright-core install chromium), which can reach the GPU; headless falls back to SwiftShader
const b=await chromium.launch(gpu?{headless:false,args:["--ignore-gpu-blocklist"]}:{args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
{ const p=await b.newPage(); console.log("renderer", await p.evaluate(()=>{const g=document.createElement("canvas").getContext("webgl2"), e=g&&g.getExtension("WEBGL_debug_renderer_info"); return g?(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)):"no webgl2"})); await p.close(); }
console.log(`${root}  ${w}x${h} ss=${ss}  ${N} frames`);
for(const name of views.split(",")){ const night=name.startsWith("night-"), v=name.replace(/^night-/,""), p=await b.newPage({viewport:{width:+w,height:+h},colorScheme:night?"dark":"light"}); p.on("pageerror",e=>console.log("PAGEERROR",e.message));
  const t=Date.now(); await p.goto(`http://127.0.0.1:${srv.address().port}/?still&ss=${ss}${v.includes('@')?'&eye='+v.split('@')[1].replaceAll('_',',')+'&at='+v.split('@')[2].replaceAll('_',','):v==='home'?'':'#'+v}`);
  try{ await p.waitForFunction("window.READY",null,{timeout:240000}); const load=Date.now()-t;
    const r=await p.evaluate(async N=>{ const {paint,renderer}=await import("./stage.js"); const gl=renderer.getContext(), px=new Uint8Array(4);
      const one=()=>{ const t=performance.now(); paint(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); return performance.now()-t; };
      for(let i=0;i<3;i++) one(); const a=[]; for(let i=0;i<N;i++) a.push(one()); a.sort((x,y)=>x-y); return {median:a[N>>1],min:a[0]}; },+N);
    console.log(`${name.split('@')[0].padEnd(14)} median ${r.median.toFixed(1).padStart(7)} ms   min ${r.min.toFixed(1).padStart(7)} ms   ready after ${load} ms`);
  }catch(e){ console.log("FAIL",name,e.message.slice(0,200)); } await p.close(); }
await b.close(); srv.close();
