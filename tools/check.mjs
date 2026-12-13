// node tools/check.mjs : clicks through the site in a headless browser (stations, nav, Back, Escape, deep links, dark mode, reduced motion). Exits 1 if anything fails. Takes a minute or two without a GPU
import {chromium} from "playwright-core"; import http from "http"; import fs from "fs"; import path from "path";
const root=path.resolve(import.meta.dirname,"../site"), MT={".html":"text/html",".js":"text/javascript",".css":"text/css",".glb":"model/gltf-binary",".woff2":"font/woff2",".wasm":"application/wasm",".svg":"image/svg+xml"};
const srv=http.createServer((q,r)=>{ const f=path.join(root,path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/,"/index.html")); fs.readFile(f,(e,b)=>{ r.writeHead(e?404:200,{"content-type":MT[path.extname(f)]||"application/octet-stream"}); r.end(b); }); }).listen(0,"127.0.0.1"); await new Promise(r=>srv.once("listening",r));
const b=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]}), U=`http://127.0.0.1:${srv.address().port}/`; let bad=0;
const p=await b.newPage({viewport:{width:800,height:450}}); p.on("pageerror",e=>{ bad++; console.log("FAIL page error:",e.message); });
const ready=()=>p.waitForFunction("window.CABIN&&CABIN.frames>6",null,{timeout:120000}), wait=ms=>p.waitForTimeout(ms);
// a place is right when the camera's goal, the address, the panel and its heading (as written in basic.html) all agree
const headings=await (async()=>{ await p.goto(U+"basic.html"); return p.evaluate(()=>Object.fromEntries([...document.querySelectorAll("main>section")].map(s=>[s.id,s.querySelector("h2")?.textContent]))); })();
async function expect(what,goal,hash=goal==="home"?"":"#"+goal){ const s=await p.evaluate(()=>({goal:CABIN.goal,hash:location.hash,open:document.querySelector("#panel").classList.contains("open"),h2:document.querySelector("#words h2")?.textContent}));
  const ok=s.goal===goal&&s.hash===hash&&s.open===(goal!=="home")&&(goal==="home"||s.h2===headings[goal]); if(!ok) bad++; console.log(ok?"ok  ":"FAIL",what,ok?"":JSON.stringify(s)); }
const middle=k=>p.evaluate(k=>{ const b=CABIN.places[k].box, v=b.getCenter(b.min.clone()).project(CABIN.cam); return [(v.x*.5+.5)*innerWidth,(.5-v.y*.5)*innerHeight]; },k);
try{
  await p.goto(U+"?ss=.25"); await ready(); await expect("load","home");
  for(const k of await p.evaluate(()=>Object.keys(CABIN.places).filter(k=>k!=="home"))){ const [x,y]=await middle(k); await p.mouse.click(Math.max(4,x),y); await wait(300); await expect("click "+k,k);
    await p.keyboard.press("Escape"); await p.waitForFunction(()=>CABIN.places.home.eye.toArray().every((v,i)=>Math.abs(CABIN.now[i]-v)<.1),null,{timeout:120000}); }
  await expect("escape","home"); await p.click('#hud a[href="#lab"]'); await p.click('#hud a[href="#writing"]'); await wait(300); await expect("nav","writing"); await p.goBack(); await wait(300); await expect("back","lab"); await p.click("#panel .close"); await wait(300); await expect("close link","home");
  await p.goto("about:blank"); await p.goto(U+"?ss=.25#links"); await ready(); await expect("deep link","links"); await p.goto("about:blank"); await p.goto(U+"?ss=.25#nonsense"); await ready(); await expect("unknown link","home","#nonsense");
  await p.goto("about:blank"); await p.goto(U+"?ss=.25#constructor"); await ready(); await expect("a link named like a JavaScript built-in","home","#constructor");
  // dark mode is night. Switching while the page is open turns it gradually, and back
  const turns=async(colorScheme,to)=>{ await p.emulateMedia({colorScheme}); const seen=await p.evaluate(to=>new Promise(done=>{ const all=[], t0=performance.now(), look=()=>{ all.push(CABIN.night); all.at(-1)===to||performance.now()-t0>60000?done(all):requestAnimationFrame(look); }; look(); }),to); const ok=seen.at(-1)===to&&seen.some(n=>n>0&&n<1); if(!ok) bad++; console.log(ok?"ok  ":"FAIL",colorScheme+" mode",ok?"":seen.slice(-3)); };
  await turns("dark",1); await turns("light",0);
  // with reduced motion nothing is drawn while nothing changes, and a click still gets there
  await p.emulateMedia({reducedMotion:"reduce"}); await p.goto("about:blank"); await p.goto(U+"?ss=.25"); await p.waitForFunction("window.CABIN&&CABIN.frames>3",null,{timeout:120000}); await wait(3000);
  const f=()=>p.evaluate("CABIN.frames"), f0=await f(); await wait(2000); const still=await f()===f0; if(!still) bad++; console.log(still?"ok  ":"FAIL","reduced motion holds still"); await p.click('#hud a[href="#lab"]'); await wait(1500); await expect("reduced motion nav","lab");
  await p.emulateMedia({colorScheme:"dark"}); await wait(3000); const n=await p.evaluate("CABIN.night"), f1=await f(); await wait(1500); const set=n===1&&await f()===f1; if(!set) bad++; console.log(set?"ok  ":"FAIL","reduced motion goes straight to night, then holds still",set?"":n);
}catch(e){ bad++; console.log("FAIL",e.message.split("\n")[0]); }
await b.close(); srv.close(); console.log(bad?`${bad} failed`:"all ok"); process.exit(bad?1:0);
