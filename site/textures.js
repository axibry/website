// Everything woven, painted or engraved is drawn here on canvases, ink lines included.
import * as THREE from "three";
import { drawScript, SCRIPT_SIZE } from "./script.js";
const INK="#26122e";
let seed=11; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; }, U=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)];
function canvas(w,h,draw,rep){ const c=document.createElement("canvas"); c.width=w; c.height=h; const g=c.getContext("2d"); g.lineJoin=g.lineCap="round"; g.strokeStyle=INK; draw(g,w,h);
  const t=new THREE.CanvasTexture(c); t.flipY=false; t.colorSpace=THREE.NoColorSpace; t.anisotropy=8; if(rep) t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }
const poly=(g,p,fill,lw=3)=>{ g.beginPath(); p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(lw){ g.lineWidth=lw; g.stroke(); } };
const disc=(g,x,y,r,fill,lw=3)=>{ g.beginPath(); g.arc(x,y,r,0,7); if(fill){ g.fillStyle=fill; g.fill(); } if(lw){ g.lineWidth=lw; g.stroke(); } };
// stepped diamond, the base motif of every textile
function diamond(g,cx,cy,w,h,cols,steps=5,lw=3){ cols.forEach((c,k)=>{ const s=1-k/cols.length, n=Math.max(2,Math.round(steps*s)), W=w*s/2, H=h*s/2, p=[];
  for(let i=0;i<n;i++) p.push([W*(i/n),-H*(1-i/n)],[W*((i+1)/n),-H*(1-i/n)]); const q=[...p,...p.slice().reverse().map(([x,y])=>[x,-y])];
  poly(g,[...q,...q.slice().reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[cx+x,cy+y]),c,lw); }); }
function zig(g,x,y,w,h,n,a,b,lw=3){ g.fillStyle=a; g.fillRect(x,y,w,h); const s=w/n; for(let i=0;i<n;i++) poly(g,[[x+i*s,y+h],[x+(i+.5)*s,y],[x+(i+1)*s,y+h]],b,lw); g.lineWidth=lw; g.strokeRect(x,y,w,h); }
export function glyph(g,x,y,s,col,lw){ // an invented script: a stem, one or two bows, a satellite
  g.save(); g.translate(x,y); g.strokeStyle=col; g.fillStyle=col; g.lineWidth=lw; const k=Math.floor(rnd()*8); g.beginPath();
  if(k<5){ g.moveTo(0,-s); g.lineTo(0,s); } if(k%2){ g.moveTo(-s*.6,-s*.5); g.lineTo(s*.6,-s*.5); } if(k%3===0){ g.moveTo(s*.5,s*.35); g.arc(0,s*.35,s*.5,0,Math.PI,k>3); } if(k>4){ g.moveTo(s*.6,0); g.arc(0,0,s*.6,0,U(3,6)); } if(k===2||k===7){ g.moveTo(-s*.6,s); g.lineTo(s*.6,0); } g.stroke();
  g.beginPath(); g.arc(pick([-1,1])*s*.65,pick([-1,1])*s*.8,lw*.9,0,7); g.fill(); g.restore(); }
function rug(P,n){ return canvas(1024,1280,(g,w,h)=>{
  g.fillStyle=P[0]; g.fillRect(0,0,w,h);
  const b=[[0,46,"z",P[1],P[2]],[46,28,"s",P[3]],[74,62,"d",P[4],[P[1],P[3]]],[136,26,"s",P[2]]];
  for(const [o,t,k,c,c2] of b){ g.fillStyle=c; g.fillRect(o,o,w-2*o,h-2*o); g.lineWidth=4; g.strokeRect(o,o,w-2*o,h-2*o);
    if(k==="z") for(const s of [0,1]){ for(let x=0;x<w;x+=32) poly(g,s?[[x,h],[x+16,h-40],[x+32,h]]:[[x,0],[x+16,40],[x+32,0]],c2,3); for(let y=0;y<h;y+=32) poly(g,s?[[w,y],[w-40,y+16],[w,y+32]]:[[0,y],[40,y+16],[0,y+32]],c2,3); }
    if(k==="d"){ for(let x=o+44;x<w-o-20;x+=58.5) for(const y of [o+t/2,h-o-t/2]) diamond(g,x,y,46,50,c2,3,3); for(let y=o+90;y<h-o-60;y+=58.2) for(const x of [o+t/2,w-o-t/2]) diamond(g,x,y,50,46,c2,3,3); } }
  const o=162, W=w-2*o, H=h-2*o; g.fillStyle=P[0]; g.fillRect(o,o,W,H); g.strokeRect(o,o,W,H); g.save(); g.beginPath(); g.rect(o,o,W,H); g.clip();
  for(let y=0;y<9;y++) for(let x=0;x<7;x++) diamond(g,o+x*W/6,o+y*H/8,W/7.5,H/10,[(x+y)%2?P[5]:P[1],P[(x*y)%3+2]],3,3);
  for(let i=0;i<n;i++) diamond(g,w/2,o+H*(i+.5)/n,W*.94,H/n*.98,[P[4],P[1],P[0],P[2],P[5],P[3]],7,4);
  for(let i=0;i<n;i++){ const y=o+H*(i+.5)/n; disc(g,w/2,y,34,P[2],4); disc(g,w/2,y,15,P[4],4); }
  g.restore(); g.globalAlpha=.16; g.lineWidth=1.5; for(let y=0;y<h;y+=9){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } },false); }
const HOT=["#d8344a","#f08a2c","#f9cf5a","#1f8f92","#5b2a78","#f2668a"], SEA=["#1c7f8c","#f2b03d","#f4e0a8","#e2543e","#2b3f8f","#57c2a8"];
// ---- hangings
const ropeLine=(g,p,col,lw)=>{ for(const [c,w] of [[INK,lw+9],[col,lw]]){ g.strokeStyle=c; g.lineWidth=w; g.beginPath(); g.moveTo(...p[0]); p.length===4?g.bezierCurveTo(...p[1],...p[2],...p[3]):g.quadraticCurveTo(...p[1],...p[2]); g.stroke(); } g.strokeStyle=INK; };
const weave=(g,w,h,a=.14)=>{ g.globalAlpha=a; g.strokeStyle=INK; g.lineWidth=1.5; for(let y=0;y<h;y+=8){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } g.globalAlpha=1; };
const star=(g,x,y,r,n,col,lw=4,q=.45)=>poly(g,Array.from({length:n*2},(_,i)=>{ const a=i*Math.PI/n-Math.PI/2, s=i%2?r*q:r; return [x+Math.cos(a)*s,y+Math.sin(a)*s]; }),col,lw);
const figure=()=>canvas(640,960,(g,w,h)=>{ // a many-armed traveller, seated on a lotus, within a border of script
  g.fillStyle="#c22f4c"; g.fillRect(0,0,w,h); g.lineWidth=8; g.strokeRect(4,4,w-8,h-8); for(let i=0;i<9;i++) for(const y of [42,h-42]) glyph(g,60+i*65,y,17,"#ffd27a",6); for(let i=0;i<12;i++) for(const x of [42,w-42]) glyph(g,x,112+i*67,17,"#ffd27a",6);
  g.fillStyle="#2c2f86"; g.fillRect(82,82,w-164,h-164); g.strokeStyle=INK; g.lineWidth=7; g.strokeRect(82,82,w-164,h-164);
  const cx=w/2; disc(g,cx,300,150,"#f9b83a",6); disc(g,cx,300,118,"#f2668a",5); for(const [x,y,r] of [[128,130,14],[512,130,14],[120,470,9],[520,470,9],[150,740,10],[490,740,10]]) star(g,x,y,r*1.6,4,"#ffe6a0",3,.35);
  for(const s of [-1,1]){ const X=x=>cx+s*x; // three pairs of arms, each with something in hand
    ropeLine(g,[[X(40),400],[X(150),380],[X(120),270],[X(176),236]],"#35b3a6",30); ropeLine(g,[[X(44),425],[X(150),450],[X(150),370],[X(200),360]],"#2a9c9c",30); ropeLine(g,[[X(44),455],[X(130),520],[X(150),480],[X(190),500]],"#35b3a6",30);
    for(const [x,y] of [[178,234],[202,360],[192,502]]) disc(g,X(x),y,20,"#35b3a6",5);
    s>0?star(g,X(184),190,36,8,"#ffd05a",4):(disc(g,X(184),190,30,"#fff0c8",5),disc(g,X(172),184,22,"#2c2f86",4)); s>0?poly(g,[[X(204),338],[X(224),300],[X(204),262],[X(184),300]],"#8ff0e6",5):poly(g,[[X(180),340],[X(184),296],[X(202),258],[X(222),300],[X(226),340]],"#f08a2c",5); disc(g,X(196),548,20,s>0?"#f2668a":"#f9cf5a",5);
    poly(g,[[cx,640],[X(60),560],[X(170),610],[X(186),672],[X(60),700]],"#f08a2c",6); }                                                                      // folded legs
  poly(g,[[cx-58,390],[cx+58,390],[cx+42,520],[cx+62,620],[cx-62,620],[cx-42,520]],"#e8486a",6); poly(g,[[cx-30,520],[cx+30,520],[cx+40,700],[cx,730],[cx-40,700]],"#f9cf5a",6); g.lineWidth=5; for(let i=0;i<3;i++){ g.beginPath(); g.arc(cx,392,34+i*13,.25,Math.PI-.25); g.strokeStyle=i%2?INK:"#ffd05a"; g.stroke(); } g.strokeStyle=INK;
  g.beginPath(); g.ellipse(cx,314,50,64,0,0,7); g.fillStyle="#35b3a6"; g.fill(); g.lineWidth=6; g.stroke(); for(const [x,y] of [[-21,318],[21,318],[0,284]]){ g.beginPath(); g.ellipse(cx+x,y,x?13:8,x?8:13,0,0,7); g.fillStyle="#fff3d8"; g.fill(); g.lineWidth=4; g.stroke(); disc(g,cx+x,y,4,INK,0); } g.beginPath(); g.moveTo(cx-12,350); g.lineTo(cx+12,350); g.stroke();
  poly(g,[[cx-48,272],[cx-70,196],[cx-28,236],[cx,172],[cx+28,236],[cx+70,196],[cx+48,272],[cx,250]],"#ffd05a",6);
  for(let i=-3;i<=3;i++) poly(g,[[cx+i*52-34,790],[cx+i*56,716+Math.abs(i)*9],[cx+i*52+34,790],[cx+i*44,824]],i%2?"#ff9ab8":"#f2668a",5); weave(g,w,h); });
const wheel=()=>canvas(640,960,(g,w,h)=>{ // the year: eight spokes, a ring of moons
  g.fillStyle="#f6dfae"; g.fillRect(0,0,w,h); g.lineWidth=10; g.strokeRect(0,0,w,h); g.fillStyle="#167a78"; g.fillRect(34,34,w-68,h); g.lineWidth=6; g.strokeRect(34,34,w-68,h+40); for(let y=70;y<h;y+=58) for(const x of [17,w-17]) disc(g,x,y,8,"#d8344a",3);
  const cx=w/2, cy=340, G="#ffc53d"; for(let i=0;i<8;i++){ const a=i*Math.PI/4, c=Math.cos(a), s=Math.sin(a); g.lineCap="butt"; for(const [k,l] of [[INK,30],[G,19]]){ g.strokeStyle=k; g.lineWidth=l; g.beginPath(); g.moveTo(cx+c*50,cy+s*50); g.lineTo(cx+c*222,cy+s*222); g.stroke(); } g.strokeStyle=INK; g.lineCap="round"; poly(g,[[cx+c*262,cy+s*262],[cx+c*222-s*24,cy+s*222+c*24],[cx+c*222+s*24,cy+s*222-c*24]],G,5); }
  for(const [k,l] of [[INK,50],[G,38]]){ g.strokeStyle=k; g.lineWidth=l; g.beginPath(); g.arc(cx,cy,172,0,7); g.stroke(); } g.strokeStyle=INK; for(let i=0;i<16;i++){ const a=(i+.5)*Math.PI/8; disc(g,cx+Math.cos(a)*172,cy+Math.sin(a)*172,9,"#d8344a",3); } disc(g,cx,cy,62,G,6); disc(g,cx,cy,36,"#d8344a",5); disc(g,cx,cy,13,"#fff0c8",4);
  for(let i=-2;i<=2;i++){ const x=cx+i*94, y=672+Math.abs(i)*-14; disc(g,x,y,34,i?"#0d4f58":"#fff0c8",5); if(i){ g.save(); g.beginPath(); g.arc(x,y,31,0,7); g.clip(); disc(g,x-Math.sign(i)*(Math.abs(i)===1?18:38),y,34,"#fff0c8",4); g.restore(); disc(g,x,y,34,null,5); } }
  for(const [x,y,r] of [[110,110,20],[530,110,20],[110,570,16],[530,570,16],[200,790,18],[440,790,18],[105,860,14],[535,860,14]]) star(g,x,y,r,4,"#fff0c8",3,.35); weave(g,w,h); });
// ---- the nook's back wall: hand-loomed celestial & geometric tapestry
const nightfall=()=>canvas(1536,640,(g,w,h)=>{
  g.fillStyle="#b83446"; g.fillRect(0,0,w,h); g.lineWidth=10; g.strokeRect(5,5,w-10,h-10);
  g.fillStyle="#f2b23c"; g.fillRect(18,18,w-36,h-36); g.lineWidth=5; g.strokeRect(18,18,w-36,h-36);
  g.fillStyle="#3a2468"; g.fillRect(30,30,w-60,h-60); g.strokeRect(30,30,w-60,h-60);
  for(let x=56;x<w-56;x+=48) for(const y of [48,h-48]) diamond(g,x,y,28,24,["#f4b840","#c83848"],2,2.5);
  for(let y=88;y<h-80;y+=50) for(const x of [48,w-48]) glyph(g,x,y,13,"#f7d27c",4);
  const bx=74, by=70, bw=w-bx*2, bh=h-by*2;
  g.save(); g.beginPath(); g.rect(bx,by,bw,bh); g.clip();
  ["#202464","#362c7e","#5e358c","#993e74","#c85a56"].forEach((c,i)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(bx,h); g.lineTo(bx,by+i*78-10); for(let x=bx;x<=w-bx;x+=24) g.lineTo(x,by+i*78-10+Math.sin(x*.008+i*1.7)*14); g.lineTo(w-bx,h); g.fill(); if(i){ g.lineWidth=3.5; g.stroke(); } });
  // subtle dashed astronomical arc & stars
  g.save(); g.strokeStyle="#f7d27c"; g.lineWidth=2.5; g.setLineDash([10,10]); g.beginPath(); g.arc(w/2,by+bh*.42,270,Math.PI*1.08,Math.PI*1.92); g.stroke(); g.setLineDash([]); g.restore(); g.strokeStyle=INK;
  for(let i=0;i<28;i++) star(g,U(bx+40,w-bx-40),U(by+22,by+210),U(6,13),4,"#ffe8a6",2.5,.32);
  // central ringed moon medallion
  const mx=w/2, my=by+155;
  star(g,mx,my,124,16,"#f2b23c",3,.82);
  disc(g,mx,my,88,"#fbe3a2",5); disc(g,mx+26,my-18,18,"#e8be74",3.5); disc(g,mx-30,my+24,22,"#e8be74",3.5); disc(g,mx+28,my+32,10,"#e8be74",3);
  g.save(); g.translate(mx,my); g.rotate(-.22);
  for(const [c,l] of [[INK,20],["#3ec2b8",12]]){ g.strokeStyle=c; g.lineWidth=l; g.beginPath(); g.ellipse(0,0,156,34,0,-.45,Math.PI+.45); g.stroke(); }
  g.restore(); g.strokeStyle=INK;
  // stepped geometric peaks & woven hills
  const peak=(x,y,s,c,c2)=>{ poly(g,[[x-s*.85,y+90],[x,y-s],[x+s*.85,y+90]],c,5); poly(g,[[x,y-s],[x+s*.24,y-s*.64],[x+s*.08,y-s*.70],[x,y-s*.54],[x-s*.10,y-s*.70],[x-s*.24,y-s*.64]],c2,4); };
  peak(bx+260,by+395,215,"#392978","#f2d29c"); peak(w-bx-260,by+395,225,"#392978","#f2d29c"); peak(mx+265,by+410,165,"#4f2d84","#f2d29c"); peak(mx-255,by+415,155,"#4f2d84","#f2d29c");
  const hill=(c,y,a,f,p)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(bx-8,h); for(let x=bx-8;x<=w-bx+8;x+=12) g.lineTo(x,y+Math.sin(x*f+p)*a+Math.sin(x*f*2.6+p*2)*a*.3); g.lineTo(w-bx+8,h); g.closePath(); g.fill(); g.lineWidth=4.5; g.stroke(); };
  hill("#1d7b80",by+365,20,.007,1.2); hill("#165f68",by+425,16,.009,3.1); hill("#d46e38",by+468,12,.008,.5);
  // flanking woven kilim medallions in the side corners (anchored framing)
  for(const fx of [bx+128,w-bx-128]){ diamond(g,fx,by+185,175,210,["#c83c48","#f2b23c","#1f8286","#362870","#fbe3a2"],5,4); disc(g,fx,by+185,18,"#c83c48",3.5); }
  // woven stylised cypress/alien trees along the foreground ridge
  for(const [tx,ty,ts,tc] of [[mx-170,by+445,86,"#e85a68"],[mx+175,by+440,94,"#f09c38"],[mx-390,by+450,76,"#f09c38"],[mx+385,by+448,80,"#e85a68"]]){
    poly(g,[[tx-ts*.24,ty],[tx,ty-ts],[tx+ts*.24,ty]],tc,4); disc(g,tx,ty-ts*.45,ts*.11,"#fbe3a2",3); }
  g.restore(); g.lineWidth=6; g.strokeRect(bx,by,bw,bh);
  // dense loom weft + subtle warp stitches so it unmistakably reads as woven cloth
  weave(g,w,h,.18); g.globalAlpha=.09; g.lineWidth=1.5; for(let x=0;x<w;x+=14){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); } g.globalAlpha=1; },false);
// ---- alcove textiles: banded nomadic curtain, geometric kilim throw, ochre slub throw, quilted linen, brocade shawl
const drape=()=>canvas(1024,1024,(g,w,h)=>{ // sweeping horizontal embroidered bands
  const bands=[[0,115,"#b83446","dia"],[115,85,"#1f7d85","zig"],[200,120,"#4a286c","med"],[320,80,"#e29834","dot"],[400,125,"#b83446","dia"],[525,85,"#217b82","zig"],[610,120,"#50286e","med"],[730,90,"#df9232","dot"],[820,204,"#432262","hem"]];
  for(const [y,bh,col,k] of bands){
    g.fillStyle=col; g.fillRect(0,y,w,bh); g.fillStyle="#f6dfae"; g.fillRect(0,y,w,12); g.lineWidth=3.5; g.strokeRect(-4,y,w+8,12); g.strokeRect(-4,y,w+8,bh);
    if(k==="dia"){ for(let i=0;i<8;i++) diamond(g,(i+.5)*w/8,y+bh/2+5,96,bh*.72,["#f2b23c","#1f8286","#f6dfae"],3,3); }
    else if(k==="zig"){ zig(g,0,y+14,w,bh-18,16,col,"#f2b23c",3); }
    else if(k==="med"){ for(let i=0;i<6;i++){ const cx=(i+.5)*w/6, cy=y+bh/2+5; disc(g,cx,cy,34,"#d84452",3); star(g,cx,cy,24,6,"#f6c448",2.5,.5); disc(g,cx,cy,8,"#3ec2b8",2.5); } }
    else if(k==="dot"){ for(let i=0;i<16;i++){ const cx=(i+.5)*w/16, cy=y+bh/2+6; poly(g,[[cx-16,cy],[cx,cy-18],[cx+16,cy],[cx,cy+18]],i%2?"#b83446":"#1f7d85",3); } }
    else if(k==="hem"){ g.fillStyle="#a82c42"; g.fillRect(0,y+24,w,bh-52); g.strokeRect(-4,y+24,w+8,bh-52);
      for(let i=0;i<10;i++) diamond(g,(i+.5)*w/10,y+bh/2,84,82,["#f2b23c","#217b82","#f6dfae"],3,3);
      g.fillStyle="#f2b23c"; g.fillRect(0,h-28,w,16); g.strokeRect(-4,h-28,w+8,16); } }
  weave(g,w,h,.16); },false);
const kilim=()=>canvas(1024,1408,(g,w,h)=>{ // bold stepped-diamond kilim throw (v=0 at bottom hem)
  g.fillStyle="#c43846"; g.fillRect(0,0,w,h);
  // side borders
  for(const x of [0,w-108]){ g.fillStyle="#e89e34"; g.fillRect(x,0,108,h); g.lineWidth=4; g.strokeRect(x,-4,108,h+8);
    g.fillStyle="#283276"; g.fillRect(x+22,0,64,h); g.strokeRect(x+22,-4,64,h+8);
    for(let y=28;y<h-220;y+=56) diamond(g,x+54,y,46,44,["#f6dfae","#c43846"],2,3); }
  // inner crimson field with two grand stepped medallions
  const fx=108, fw=w-216, fh=h-230; g.fillStyle="#ba3444"; g.fillRect(fx,0,fw,fh); g.lineWidth=5; g.strokeRect(fx,-4,fw,fh+4);
  g.save(); g.beginPath(); g.rect(fx,0,fw,fh); g.clip();
  for(let y=55;y<fh;y+=115) for(let x=fx+60;x<fx+fw;x+=120) diamond(g,x,y,56,56,["#9a243a","#e89e34"],2,2.5);
  for(const cy of [fh*.28,fh*.72]){ diamond(g,w/2,cy,fw*.86,fh*.40,["#f6dfae","#1e7f84","#2c2c76","#e89e34","#c43846","#f6dfae"],6,4); disc(g,w/2,cy,24,"#1e7f84",3.5); }
  for(const x of [fx,fx+fw]) for(const y of [fh*.5]) diamond(g,x,y,160,190,["#1e7f84","#f2b23c","#2c2c76"],3,3.5);
  g.restore();
  // ornate bottom hanging hem border
  const hy=fh; g.fillStyle="#f6dfae"; g.fillRect(0,hy,w,26); g.strokeRect(-4,hy,w+8,26);
  zig(g,0,hy+26,w,74,14,"#247b82","#f2b23c",3.5);
  g.fillStyle="#2e2a70"; g.fillRect(0,hy+100,w,82); g.strokeRect(-4,hy+100,w+8,82);
  for(let i=0;i<10;i++) diamond(g,(i+.5)*w/10,hy+141,76,62,["#e89e34","#c43846","#f6dfae"],3,3);
  g.fillStyle="#c43846"; g.fillRect(0,hy+182,w,h-hy-182); g.strokeRect(-4,hy+182,w+8,h-hy-182);
  weave(g,w,h,.18); },false);
const ochreThrow=()=>canvas(768,1280,(g,w,h)=>{ // warm raw-woven saffron/ochre under-throw with woven stripe hem
  g.fillStyle="#e29834"; g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=16){ g.fillStyle=y%32?"rgba(255,222,135,0.22)":"rgba(155,72,22,0.12)"; g.fillRect(0,y,w,7); }
  g.strokeStyle=INK; g.globalAlpha=.14; g.lineWidth=1.5;
  for(let x=0;x<w;x+=12){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); }
  g.globalAlpha=1;
  // understated woven hem bands near the hanging bottom edge
  const b=[[h-195,22,"#b63844"],[h-166,12,"#f7e2b6"],[h-146,38,"#4b2868"],[h-100,12,"#f7e2b6"],[h-80,22,"#b63844"]];
  for(const [y,t,c] of b){ g.fillStyle=c; g.fillRect(0,y,w,t); g.lineWidth=3.5; g.strokeRect(-4,y,w+8,t); }
  for(let i=0;i<12;i++) poly(g,[[(i+.5)*w/12-16,h-127],[(i+.5)*w/12,h-142],[(i+.5)*w/12+16,h-127],[(i+.5)*w/12,h-112]],"#f2b23c",2.5);
  g.lineWidth=8; g.strokeRect(4,4,w-8,h-8); weave(g,w,h,.16); },false);
const ticking=()=>canvas(768,1024,(g,w,h)=>{ // warm oatmeal-sand quilted linen mattress ticking
  g.fillStyle="#ead7b3"; g.fillRect(0,0,w,h);
  g.fillStyle="#dfd0aa"; for(let x=0;x<w;x+=96) g.fillRect(x,0,14,h);
  g.strokeStyle="#8a6c58"; g.globalAlpha=.26; g.lineWidth=2;
  for(let x=0;x<w;x+=96){ g.beginPath(); g.moveTo(x+7,0); g.lineTo(x+7,h); g.stroke(); }
  g.strokeStyle=INK; g.globalAlpha=.14; g.lineWidth=2; g.setLineDash([8,10]);
  for(let y=64;y<h;y+=128){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); }
  for(let x=48;x<w;x+=96){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); }
  g.setLineDash([]); g.globalAlpha=.38; g.lineWidth=2.5;
  for(let y=64;y<h;y+=128) for(let x=48;x<w;x+=96){ g.beginPath(); g.moveTo(x-7,y-7); g.lineTo(x+7,y+7); g.moveTo(x+7,y-7); g.lineTo(x-7,y+7); g.stroke(); }
  g.globalAlpha=1; weave(g,w,h,.10); },true);
const shawlTex=()=>canvas(512,960,(g,w,h)=>{ // ornate botanical/scroll brocade shawl
  g.fillStyle="#cc4248"; g.fillRect(0,0,w,h);
  for(const x of [0,w-46]){ g.fillStyle="#227f86"; g.fillRect(x,0,46,h); g.lineWidth=3.5; g.strokeRect(x,-4,46,h+8);
    for(let y=28;y<h-140;y+=48) disc(g,x+23,y,10,"#f4b840",2.5); }
  for(let j=0;j<7;j++) for(let i=0;i<3;i++){
    const cx=106+i*150, cy=72+j*112;
    g.save(); g.translate(cx,cy); g.rotate((i+j)%2?.28:-.28);
    g.beginPath(); g.moveTo(0,-42); g.bezierCurveTo(36,-22,34,26,0,44); g.bezierCurveTo(-34,26,-36,-22,0,-42);
    g.fillStyle=(i+j)%2?"#24888e":"#f2a838"; g.fill(); g.lineWidth=3.5; g.stroke();
    disc(g,0,6,14,(i+j)%2?"#f4b840":"#522a74",2.5); disc(g,0,-16,7,"#f6e0b0",2); g.restore(); }
  g.fillStyle="#482468"; g.fillRect(0,h-150,w,150); g.lineWidth=4; g.strokeRect(-4,h-150,w+8,154);
  zig(g,0,h-142,w,48,8,"#482468","#f2b23c",3);
  for(let i=0;i<5;i++) diamond(g,(i+.5)*w/5,h-50,76,66,["#24888e","#f4b840","#f6e0b0"],3,3);
  weave(g,w,h,.16); },false);
const sq=f=>canvas(512,512,(g,w)=>{ f(g,w); g.lineWidth=16; g.strokeStyle=INK; g.strokeRect(0,0,w,w); });
const CUSH={ // sunburst, terracotta geometric band, warmed alien-leaf brocade, calm sage raw linen
  sun:()=>sq((g,w)=>{ g.fillStyle="#187888"; g.fillRect(0,0,w,w); star(g,w/2,w/2,212,16,"#f6ba3c",5,.72); disc(g,w/2,w/2,126,"#e67e2c",5); disc(g,w/2,w/2,84,"#fae4b6",5); disc(g,w/2,w/2,44,"#c83448",5); weave(g,w,w,.12); }),
  ikat:()=>sq((g,w)=>{ g.fillStyle="#b8384a"; g.fillRect(0,0,w,w);
    g.fillStyle="#227c84"; g.fillRect(0,152,w,208); g.lineWidth=5; g.strokeRect(-6,152,w+12,208);
    for(const y of [68,w-68]) zig(g,0,y-28,w,56,8,"#b8384a","#f2b03a",4);
    for(let i=0;i<3;i++) diamond(g,(i+.5)*w/3,w/2,150,156,["#f4b63c","#c8384a","#fae4b6"],3,4);
    g.fillStyle="#fae4b6"; g.fillRect(0,140,w,12); g.fillRect(0,360,w,12); g.strokeRect(-6,140,w+12,12); g.strokeRect(-6,360,w+12,12); weave(g,w,w,.14); }),
  leaf:()=>sq((g,w)=>{ g.fillStyle="#52328a"; g.fillRect(0,0,w,w); for(let j=0;j<4;j++) for(let i=0;i<4;i++){ g.save(); g.translate(64+i*128,64+j*128); g.rotate((i+j)%2?.8:-.8); g.beginPath(); g.moveTo(0,-54); g.quadraticCurveTo(38,0,0,54); g.quadraticCurveTo(-38,0,0,-54); g.fillStyle=(i+j)%2?"#4cc89e":"#f29852"; g.fill(); g.lineWidth=4; g.stroke(); g.beginPath(); g.moveTo(0,-42); g.lineTo(0,54); for(const y of [-18,6,30]){ g.moveTo(-14,y-12); g.lineTo(0,y); g.lineTo(14,y-12); } g.lineWidth=3; g.stroke(); g.restore(); } weave(g,w,w,.12); }),
  slub:()=>sq((g,w)=>{ g.fillStyle="#97aa82"; g.fillRect(0,0,w,w);
    for(let y=0;y<w;y+=12){ g.fillStyle=y%24?"rgba(255,244,210,0.16)":"rgba(50,62,48,0.10)"; g.fillRect(0,y,w,5); }
    g.strokeStyle="#4d5c45"; g.lineWidth=4; g.setLineDash([12,10]); g.strokeRect(32,32,w-64,w-64); g.setLineDash([]);
    g.strokeStyle=INK; g.lineWidth=3.5; g.strokeRect(20,20,w-40,w-40); weave(g,w,w,.15); }) };
// ---- rugs that aren't kilims
const medallion=()=>canvas(960,1600,(g,w,h)=>{ // all curves: a great flower, quarter flowers in the corners, vines between
  g.fillStyle="#f2a52e"; g.fillRect(0,0,w,h); g.lineWidth=8; g.strokeRect(0,0,w,h); for(let i=0;i<9;i++) for(const y of [40,h-40]) disc(g,(i+.5)*w/9,y,20,i%2?"#d8344a":"#fff0c8",5); for(let i=0;i<15;i++) for(const x of [40,w-40]) disc(g,x,(i+.5)*h/15,20,i%2?"#d8344a":"#fff0c8",5);
  g.fillStyle="#0f6673"; g.fillRect(80,80,w-160,h-160); g.strokeRect(80,80,w-160,h-160); g.save(); g.beginPath(); g.rect(80,80,w-160,h-160); g.clip();
  const petals=(x,y,r,n,l,wd,c,c2)=>{ for(let i=0;i<n;i++){ g.save(); g.translate(x,y); g.rotate(i*2*Math.PI/n); for(const [k,f] of [[1,c],[.55,c2]]){ g.beginPath(); g.moveTo(0,-r); g.bezierCurveTo(wd*k,-r-l*.35*k,wd*k,-r-l*.8*k,0,-r-l*k); g.bezierCurveTo(-wd*k,-r-l*.8*k,-wd*k,-r-l*.35*k,0,-r); g.fillStyle=f; g.fill(); g.lineWidth=5; g.stroke(); } g.restore(); } };
  for(const s of [-1,1]) for(const t of [-1,1]){ ropeLine(g,[[w/2+s*40,h/2+t*330],[w/2+s*330,h/2+t*380],[w/2+s*40,h/2+t*560],[w/2+s*200,h/2+t*640]],"#57c2a8",10); for(const [x,y] of [[120,372],[205,430],[150,520],[130,590]]) disc(g,w/2+s*x,h/2+t*y,22,"#f2668a",5); }
  for(const x of [80,w-80]) for(const y of [80,h-80]){ petals(x,y,120,16,130,38,"#d8344a","#ffc24a"); disc(g,x,y,125,"#fff0c8",6); disc(g,x,y,78,"#f08a2c",5); }
  petals(w/2,h/2,200,16,140,52,"#f2668a","#fff0c8"); petals(w/2,h/2,120,12,120,44,"#ffc24a","#d8344a"); disc(g,w/2,h/2,128,"#5b2a78",6); petals(w/2,h/2,40,8,76,28,"#57c2a8","#fff0c8"); disc(g,w/2,h/2,42,"#ffc24a",6); g.restore(); weave(g,w,h); });
const shepherd=()=>canvas(1280,864,(g,w,h)=>{ // undyed wool, a loose hand-drawn lattice, a few dabs of colour
  g.fillStyle="#f9e6c0"; g.fillRect(0,0,w,h); const j=()=>U(-9,9); g.strokeStyle="#4a2660"; g.lineWidth=11; for(let k=-3;k<9;k++) for(const s of [-1,1]){ g.beginPath(); for(let t=0;t<=12;t++){ const y=t*h/12, x=k*213+(s>0?y:h-y)*.74+j(); t?g.lineTo(x,y):g.moveTo(x,y); } g.stroke(); }
  g.strokeStyle=INK; const C=["#e8486a","#1f9a98","#f2a52e","#7f45c0"]; let n=0; for(let y=0;y<7;y++) for(let x=0;x<13;x++) if((x*3+y*5)%7===0){ const X=x*106.5+53, Y=y*144; poly(g,[[X-26+j(),Y+j()],[X+j(),Y-34+j()],[X+26+j(),Y+j()],[X+j(),Y+34+j()]],C[n++%4],5); } g.lineWidth=12; g.strokeRect(0,0,w,h); weave(g,w,h,.12); });
const flame=()=>canvas(880,1210,(g,w,h)=>{ const C=["#d8344a","#f2767a","#f9cf5a","#1f8f92","#2b2a7c","#8a3aa0"]; for(let i=-3;i<26;i++){ g.beginPath(); for(let k=0;k<=8;k++){ const x=k*w/8,y=i*52+(k%2?95:0); k?g.lineTo(x,y):g.moveTo(x,y); } g.lineTo(w,h+200); g.lineTo(0,h+200); g.closePath(); g.fillStyle=C[(i+6)%6]; g.fill(); g.lineWidth=5; g.stroke(); } weave(g,w,h); });
// ---- carved table apron, charts & labels
const apronTex=()=>canvas(512,128,(g,w,h)=>{ // carved dark timber table apron with brass diamond bosses
  g.fillStyle="#8e3b30"; g.fillRect(0,0,w,h); g.lineWidth=6; g.strokeRect(0,3,w,h-6);
  g.fillStyle="#b85634"; g.fillRect(0,16,w,h-32); g.lineWidth=4; g.strokeRect(-4,16,w+8,h-32);
  for(let i=0;i<4;i++){ const x=i*128; g.fillStyle="#78302c"; g.fillRect(x+12,26,104,h-52); g.strokeRect(x+12,26,104,h-52);
    diamond(g,x+64,h/2,44,44,["#e89c36","#f6d67a"],2,3.5);
    disc(g,x+26,h/2,5,"#f4b840",2.5); disc(g,x+102,h/2,5,"#f4b840",2.5); } },true);
const map1=()=>canvas(512,384,(g,w,h)=>{ // orbital star chart
  g.fillStyle="#f7e3b4"; g.fillRect(0,0,w,h); g.lineWidth=5; g.strokeRect(10,10,w-20,h-20); g.lineWidth=2.5;
  for(let i=0;i<4;i++){ g.beginPath(); g.ellipse(w*.38,h*.5,38+i*40,26+i*30,.28,0,7); g.stroke(); disc(g,w*.38+Math.cos(i*2)*(38+i*40),h*.5+Math.sin(i*2)*(26+i*30),9,["#d8344a","#1f8f92","#f08a2c","#5b2a78"][i],3); }
  disc(g,w*.38,h*.5,18,"#f9b03a",3); star(g,w*.38,h*.5,28,8,"#f9b03a",2,.65);
  for(let j=0;j<7;j++) glyph(g,w*.86-(j%2)*36,48+j*44,11,INK,3); });
const map2=()=>canvas(512,384,(g,w,h)=>{ // engineering reactor / portal ring blueprint
  g.fillStyle="#f2dfb2"; g.fillRect(0,0,w,h);
  g.strokeStyle="rgba(36,120,132,0.28)"; g.lineWidth=1.5;
  for(let x=24;x<w-20;x+=28){ g.beginPath(); g.moveTo(x,18); g.lineTo(x,h-18); g.stroke(); }
  for(let y=24;y<h-20;y+=28){ g.beginPath(); g.moveTo(18,y); g.lineTo(w-18,y); g.stroke(); }
  g.strokeStyle=INK; g.lineWidth=5; g.strokeRect(12,12,w-24,h-24);
  // ring-gate schematic left
  const cx=165, cy=190; disc(g,cx,cy,105,"rgba(47,138,148,0.18)",3.5); disc(g,cx,cy,76,null,3); disc(g,cx,cy,28,"#f2b03c",3);
  for(let i=0;i<8;i++){ const a=i*Math.PI/4; g.beginPath(); g.moveTo(cx+Math.cos(a)*28,cy+Math.sin(a)*28); g.lineTo(cx+Math.cos(a)*118,cy+Math.sin(a)*118); g.stroke(); }
  // side elevation & callouts right
  g.fillStyle="rgba(208,68,78,0.22)"; g.fillRect(320,66,136,144); g.lineWidth=3.5; g.strokeRect(320,66,136,144);
  disc(g,388,138,34,"#36a5b5",3); g.beginPath(); g.moveTo(270,138); g.lineTo(320,138); g.moveTo(320,248); g.lineTo(456,248); g.stroke();
  for(let j=0;j<3;j++) for(let i=0;i<4;i++) glyph(g,332+i*34,274+j*30,9,"#2b3c7c",2.5); });
const map3=()=>canvas(512,384,(g,w,h)=>{ // illustrated field notes & botanical/crystal manuscript
  g.fillStyle="#f9e8be"; g.fillRect(0,0,w,h); g.lineWidth=4; g.strokeRect(14,14,w-28,h-28);
  // illuminated crimson drop-cap box & glyph columns on left
  g.fillStyle="#c83848"; g.fillRect(34,36,64,64); g.lineWidth=3.5; g.strokeRect(34,36,64,64); glyph(g,66,68,20,"#fae4b0",4.5);
  for(let r=0;r<7;r++){ const x0=r<2?118:38, y=52+r*44;
    for(let x=x0;x<252;x+=28) glyph(g,x,y,8.5,INK,2.5); }
  // framed alien mushroom/crystal botanical ink sketch on right
  g.fillStyle="#f2dbb0"; g.fillRect(284,36,192,238); g.lineWidth=3; g.strokeRect(284,36,192,238);
  ropeLine(g,[[380,250],[372,186],[384,126]],"#e8b878",14);
  g.beginPath(); g.ellipse(384,126,64,34,0,Math.PI,Math.PI*2); g.closePath(); g.fillStyle="#d84654"; g.fill(); g.lineWidth=3.5; g.stroke();
  for(const [dx,dy,r] of [[-28,-12,8],[8,-18,10],[34,-8,7]]) disc(g,384+dx,126+dy,r,"#fae6b8",2.5);
  poly(g,[[310,250],[326,184],[344,250]],"#3ec2b8",3); poly(g,[[416,250],[434,196],[452,250]],"#f28ac4",3);
  for(let i=0;i<5;i++) glyph(g,306+i*36,312,9,"#7c2c40",2.5); });
const labelTex=()=>canvas(256,128,(g,w,h)=>{ // parchment apothecary bottle label
  g.fillStyle="#f6e3b6"; g.fillRect(0,0,w,h); g.lineWidth=6; g.strokeRect(6,6,w-12,h-12);
  g.lineWidth=2.5; g.strokeRect(14,14,w-28,h-28);
  disc(g,52,64,22,"#c83848",3); star(g,52,64,14,4,"#fae4b0",2,.4);
  for(let i=0;i<4;i++) glyph(g,104+i*36,48,11,INK,3);
  g.beginPath(); g.moveTo(92,84); g.lineTo(w-26,84); g.moveTo(92,98); g.lineTo(w-56,98); g.stroke(); },false);
const dialTex=()=>canvas(256,256,(g,w)=>{ // circular pressure gauge / brass compass dial
  const cx=w/2, cy=w/2; g.fillStyle="#fbe8b4"; g.fillRect(0,0,w,w);
  disc(g,cx,cy,118,"#fae4ae",6);
  // red danger zone arc (top-right quadrant)
  g.beginPath(); g.arc(cx,cy,96,-Math.PI*.35,Math.PI*.15); g.strokeStyle="#d63848"; g.lineWidth=16; g.stroke();
  g.strokeStyle=INK; disc(g,cx,cy,84,null,3); disc(g,cx,cy,26,"#e89c34",4);
  for(let i=0;i<16;i++){ const a=i*Math.PI/8, major=i%2===0; g.lineWidth=major?6:3;
    g.beginPath(); g.moveTo(cx+Math.cos(a)*(major?74:86),cy+Math.sin(a)*(major?74:86)); g.lineTo(cx+Math.cos(a)*112,cy+Math.sin(a)*112); g.stroke(); }
  for(const [dx,dy] of [[0,-52],[52,0],[0,52],[-52,0]]) glyph(g,cx+dx,cy+dy,10,INK,3); },false);
// ---- feline coat textures: painted ginger tabby & painterly calico (with subtle comic fur strokes)
const furStrokes=(g,w,h,col,n,len,lw,a=.25)=>{ g.save(); g.strokeStyle=col; g.globalAlpha=a; g.lineWidth=lw;
  for(let i=0;i<n;i++){ const x=U(8,w-8), y=U(8,h-8), ang=U(-.25,.25);
    g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.sin(ang)*len,y+Math.cos(ang)*len); g.stroke(); } g.restore(); };
const tabbyHeadTex=()=>canvas(512,256,(g,w,h)=>{ // all-over warm ginger tabby head: M-stripes, crown & cheek stripes, subtle muzzle shading (no white)
  g.fillStyle="#e68432"; g.fillRect(0,0,w,h);
  const cx=w*.75;
  // subtle warm golden-ginger glow around whisker pads (stays ginger, no white patch)
  const softBlob=(x,y,rx,ry,col)=>{ g.fillStyle=col; g.beginPath();
    for(let i=0;i<=32;i++){ const a=i*Math.PI*2/32, r=1+.06*Math.sin(a*5+.4); const px=x+Math.cos(a)*rx*r, py=y+Math.sin(a)*ry*r; i?g.lineTo(px,py):g.moveTo(px,py); } g.closePath(); g.fill(); };
  softBlob(cx,h*.65,34,26,"#ee9846");
  // delicate feline philtrum, subtle closed cat mouth & whisker dots
  g.strokeStyle="#6e2f1e"; g.lineWidth=2.4; g.lineCap="round";
  g.beginPath(); g.moveTo(cx,h*.585); g.lineTo(cx,h*.625);
  g.moveTo(cx,h*.625); g.quadraticCurveTo(cx-6,h*.648,cx-14,h*.636);
  g.moveTo(cx,h*.625); g.quadraticCurveTo(cx+6,h*.648,cx+14,h*.636); g.stroke();
  for(const s of [-1,1]) for(const [dx,dy] of [[13,5],[21,9],[16,14]]) disc(g,cx+s*dx,h*.595+dy,1.8,"#9c431a",0);
  // classic tabby M-shaped forehead stripes flowing up over the crown + sleek cheek & jaw stripes
  g.strokeStyle="#a94119"; g.lineCap="round";
  const st=(pts,lw)=>{ g.lineWidth=lw; g.beginPath(); pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.stroke(); };
  st([[cx,88],[cx,54],[cx,12]],7);
  for(const s of [-1,1]){
    st([[cx+s*7,84],[cx+s*20,54],[cx+s*16,14]],6.5);
    st([[cx+s*20,90],[cx+s*42,60],[cx+s*38,16]],6);
    st([[cx+s*48,112],[cx+s*78,118],[cx+s*108,128]],5.5);
    st([[cx+s*52,126],[cx+s*80,135],[cx+s*104,146]],4.5);
    st([[cx+s*44,146],[cx+s*72,158],[cx+s*94,168]],4.2); }
  // gentle back-of-head crown stripes so side profile looks cohesive
  for(const x of [w*.16,w*.25,w*.34]) st([[x,16],[x+6,68],[x,126]],7);
  furStrokes(g,w,h,"#9a3916",80,12,1.9,.24); furStrokes(g,w,h,"#f8c26e",55,10,1.7,.20); },false);
const tabbyBodyTex=()=>canvas(512,256,(g,w,h)=>{ // all-over mackerel ginger tabby: unified undulating ribcage bands (zero perpendicular lines)
  g.fillStyle="#e68432"; g.fillRect(0,0,w,h);
  // continuous undulating mackerel ribcage stripes wrapping seamlessly from dorsal spine (u=0.25) -> flanks (0/0.5) -> chest (0.75)
  g.strokeStyle="#aa4219"; g.lineCap="round";
  const rib=(y0,amp,lw,phase=0,broken=false)=>{
    g.lineWidth=lw;
    const drawSeg=(u0,u1)=>{ g.beginPath();
      for(let i=0;i<=48;i++){ const u=u0+(u1-u0)*i/48, a=(u-.25)*Math.PI*2;
        const y=y0-amp*Math.cos(a)+4.5*Math.sin(a*2+phase)+2.5*Math.cos(a*3-phase);
        i?g.lineTo(u*w,y):g.moveTo(u*w,y); } g.stroke(); };
    if(!broken){ drawSeg(0,1); }
    else { drawSeg(0,.62); drawSeg(.88,1); drawSeg(.66,.84); } };
  rib(22,12,7.5,.2,false);
  rib(52,15,9.0,1.1,false);
  rib(84,17,9.5,2.0,false);
  rib(118,16,9.0,.6,true);
  rib(152,15,9.5,1.8,false);
  rib(186,14,9.0,2.7,true);
  rib(218,12,8.5,.9,false);
  rib(246,10,8.0,1.6,false);
  // subtle secondary tabby shoulder/flank forks flowing along the exact same ribcage curve
  g.lineWidth=5.5;
  for(const [y0,u0,u1] of [[68,.28,.56],[68,-.06,.22],[134,.30,.60],[134,-.10,.20],[202,.28,.54],[202,-.04,.22]]){
    for(const ox of [-w,0,w]){ g.beginPath();
      for(let i=0;i<=20;i++){ const u=u0+(u1-u0)*i/20, a=(u-.25)*Math.PI*2;
        const y=y0-15*Math.cos(a)+3*Math.sin(a*2); i?g.lineTo(u*w+ox,y):g.moveTo(u*w+ox,y); } g.stroke(); } }
  furStrokes(g,w,h,"#963815",95,14,1.9,.22); furStrokes(g,w,h,"#f8c26e",65,12,1.7,.19); },true);
const tabbyTailTex=()=>canvas(256,256,(g,w,h)=>{ // fully banded ginger tabby tail with classic dark-ginger tip (u: 0 base -> 1 tip)
  g.fillStyle="#e68432"; g.fillRect(0,0,w,h);
  for(let i=0;i<7;i++){ const x=12+i*32; g.fillStyle="#ab431a"; g.fillRect(x,0,13,h); }
  g.fillStyle="#a63e18"; g.fillRect(w*.88,0,w*.12,h);
  furStrokes(g,w,h,"#943815",45,12,1.8,.22); },false);
const calicoTex=()=>canvas(512,256,(g,w,h)=>{ // mostly white calico loaf with a compact organic black haunch spot on her side (clear of spine & tail base)
  g.fillStyle="#faf0e0"; g.fillRect(0,0,w,h);
  const blob=(cx,cy,rx,ry,col)=>{ for(const ox of [-w,0,w]){ g.fillStyle=col; g.beginPath();
    for(let i=0;i<=64;i++){ const a=i*Math.PI*2/64, r=1+.10*Math.sin(a*3+.3)+.07*Math.cos(a*5-1.1)+.04*Math.sin(a*9+.8);
      const x=cx+ox+Math.cos(a)*rx*r, y=cy+Math.sin(a)*ry*r; i?g.lineTo(x,y):g.moveTo(x,y); }
    g.closePath(); g.fill(); } };
  blob(w*.87,h*.46,45,35,"#241c32"); blob(w*.82,h*.50,25,21,"#241c32");
  furStrokes(g,w,h,"#cab6a6",65,12,1.8,.20); furStrokes(g,w,h,"#382e4a",32,10,1.8,.22); },true);
const calicoHeadTex=()=>canvas(512,256,(g,w,h)=>{ // white calico head & muzzle with painterly tortoiseshell cap across crown, brow & ears
  g.fillStyle="#faf0e0"; g.fillRect(0,0,w,h);
  const cx=w*.75;
  // natural asymmetric tortoiseshell cap across top of crown & brow (also covers top band so outer ears map to rich tortie!)
  g.save(); g.beginPath();
  g.moveTo(0,0); g.lineTo(w,0); g.lineTo(w,64);
  g.bezierCurveTo(cx+120,76,cx+102,108,cx+66,112);
  g.bezierCurveTo(cx+34,114,cx+14,82,cx-4,84);
  g.bezierCurveTo(cx-24,86,cx-36,102,cx-68,102);
  g.bezierCurveTo(cx-108,102,cx-128,74,w*.45,58);
  g.bezierCurveTo(w*.32,46,w*.16,56,0,64); g.closePath();
  // and on down her nape, seen only when she turns right round to the window (drawn the same way round, so the two join)
  g.moveTo(44,40); g.lineTo(216,40); g.bezierCurveTo(228,96,206,146,160,150); g.bezierCurveTo(140,152,136,180,110,178); g.bezierCurveTo(72,176,38,120,44,40); g.closePath();
  g.fillStyle="#241b32"; g.fill(); g.clip();
  // painterly organic fur-tuft tortoiseshell dabs across the cap & upper crown
  const tuft=(x,y,rx,ry,rot,col)=>{ g.save(); g.translate(x,y); g.rotate(rot); g.fillStyle=col; g.beginPath();
    for(let i=0;i<=18;i++){ const a=i*Math.PI*2/18, r=1+.24*Math.sin(a*3+x*.1)+.15*Math.cos(a*5+y*.1);
      const px=Math.cos(a)*rx*r, py=Math.sin(a)*ry*r; i?g.lineTo(px,py):g.moveTo(px,py); } g.closePath(); g.fill(); g.restore(); };
  for(const [x,y,rx,ry,rot,c] of [
    [cx-78,24,24,11,.25,"#d86626"],[cx-32,18,22,10,-.3,"#e99e38"],[cx+18,22,26,11,.2,"#d86626"],[cx+74,28,24,11,-.35,"#e99e38"],
    [cx-92,58,20,10,.4,"#e99e38"],[cx-48,54,22,9,-.2,"#c65222"],[cx-8,48,20,10,.3,"#d86626"],[cx+42,58,24,10,-.25,"#e99e38"],[cx+90,62,22,10,.3,"#d86626"],
    [cx-66,84,22,9,-.2,"#d86626"],[cx-22,72,18,8,.4,"#e99e38"],[cx+24,80,20,9,-.3,"#c65222"],[cx+68,90,22,9,.2,"#d86626"],[cx+102,88,16,8,-.4,"#e99e38"],
    [cx-38,34,14,7,.5,"#241b32"],[cx+52,36,15,7,-.4,"#241b32"],[cx-8,66,14,7,.2,"#241b32"],[cx+48,78,13,6,-.3,"#241b32"],
    [cx-54,68,10,5,.3,"#f7dfae"],[cx+12,38,11,5,-.2,"#f7dfae"],[cx+82,46,10,5,.4,"#f7dfae"],[cx+54,100,10,5,-.2,"#f7dfae"],
    [48,24,26,12,.2,"#d86626"],[112,28,24,11,-.3,"#e99e38"],[176,22,24,11,.25,"#c85422"],[228,32,20,10,-.2,"#e99e38"],
    [76,48,20,9,-.25,"#e99e38"],[146,44,22,9,.3,"#d86626"],[204,48,18,9,-.3,"#f7dfae"],[486,36,24,11,.2,"#d86626"],
    [150,92,70,46,.15,"#dc6f2a"],[170,64,44,20,-.1,"#dc6f2a"],[112,146,34,24,.3,"#dc6f2a"],[182,112,24,13,-.4,"#e99e38"],[128,74,22,10,.3,"#e99e38"],[118,128,16,9,-.4,"#e99e38"],[84,84,26,22,.4,"#241b32"],[166,98,15,7,-.3,"#a8481c"],[140,118,12,6,.4,"#a8481c"],[102,104,10,5,.3,"#f7dfae"]]){ tuft(x,y,rx,ry,rot,c); }
  furStrokes(g,w,h,"#1d1428",65,12,2.1,.32);
  g.restore();
  // delicate feline philtrum, tiny peaceful mouth & whisker dots on white muzzle
  g.strokeStyle="#8c625e"; g.lineWidth=2.0; g.lineCap="round";
  g.beginPath(); g.moveTo(cx,h*.585); g.lineTo(cx,h*.622);
  g.moveTo(cx,h*.622); g.quadraticCurveTo(cx-5,h*.642,cx-12,h*.632);
  g.moveTo(cx,h*.622); g.quadraticCurveTo(cx+5,h*.642,cx+12,h*.632); g.stroke();
  for(const s of [-1,1]) for(const [dx,dy] of [[13,5],[21,9],[16,13]]) disc(g,cx+s*dx,h*.595+dy,1.6,"#b89c94",0);
  furStrokes(g,w,h,"#cbb8a8",45,10,1.6,.18); },false);
const tortieTex=()=>canvas(512,512,(g,w,h)=>{ // richly brindled painterly tortoiseshell fur for the calico tail
  g.fillStyle="#241b32"; g.fillRect(0,0,w,h);
  const dab=(cx,cy,rx,ry,rot,col)=>{ for(const ox of [-w,0,w]) for(const oy of [-h,0,h]){
    g.save(); g.translate(cx+ox,cy+oy); g.rotate(rot); g.fillStyle=col; g.beginPath();
    for(let i=0;i<=16;i++){ const a=i*Math.PI*2/16, r=1+.22*Math.sin(a*3+cx)+.14*Math.cos(a*5+cy);
      const x=Math.cos(a)*rx*r, y=Math.sin(a)*ry*r; i?g.lineTo(x,y):g.moveTo(x,y); }
    g.closePath(); g.fill(); g.restore(); } };
  const C=["#df6c28","#f0a43a","#cc5622","#e88632"];
  for(let gy=0;gy<9;gy++) for(let gx=0;gx<9;gx++){
    const cx=(gx+.5)*w/9+Math.sin(gx*3+gy*5)*12, cy=(gy+.5)*h/9+Math.cos(gx*7+gy*2)*12;
    if((gx*5+gy*3)%4!==0) dab(cx,cy,21+(gx+gy)%3*5,12+(gx*2+gy)%3*3,(gx-gy)*.45,C[(gx+gy*2)%4]); }
  for(let gy=0;gy<6;gy++) for(let gx=0;gx<6;gx++){
    const cx=(gx+.3)*w/6+Math.cos(gx*4+gy*3)*14, cy=(gy+.7)*h/6+Math.sin(gx*2+gy*6)*14;
    if((gx+gy)%3===0) dab(cx,cy,13,8,gx*.7,"#241b32"); else dab(cx,cy,9,5.5,-gy*.5,"#f8e4b8"); }
  furStrokes(g,w,h,"#1a1226",75,14,2,.26); },true);
const capeTex=()=>canvas(1024,320,(g,w,h)=>{ // the robot's cape, from the neck (top) to the hem: tall rays like a rising sun, between a dark yoke and a striped border
  g.fillStyle="#f3a93a"; g.fillRect(0,0,w,h); const n=18, s=w/n;
  for(let i=0;i<n;i++){ const x=i*s, m=x+s/2; poly(g,[[x,258],[m,52],[x+s,258]],i%2?"#d8344a":"#b8285c",4.5); poly(g,[[x+s*.24,258],[m,136],[x+s*.76,258]],"#fbe3ae",3.5); poly(g,[[x+s*.36,258],[m,186],[x+s*.64,258]],"#1c7f8c",3); disc(g,x,96,6.5,"#fbe3ae",2.5); disc(g,x,128,4.5,"#d8344a",2); }
  g.fillStyle="#3c2f86"; g.fillRect(0,0,w,46); for(const [y,t,c] of [[46,9,"#fbe3ae"],[258,11,"#3c2f86"],[269,9,"#fbe3ae"],[278,26,"#1c7f8c"],[304,16,"#d8344a"]]){ g.fillStyle=c; g.fillRect(0,y,w,t); }
  g.lineWidth=3.5; for(const y of [46,55,258,269,278,304]){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } 
  for(let i=0;i<n*3;i++){ const x=i*s/3; poly(g,[[x,304],[x+s/6,281],[x+s/3,304]],"#f3a93a",2.5); } weave(g,w,h,.12); });
const scarfTex=()=>canvas(128,512,(g,w,h)=>{ // the end of his scarf
  g.fillStyle="#7a3fb8"; g.fillRect(0,0,w,h); for(const [y,t,c] of [[250,14,"#f7c55a"],[276,44,"#d8344a"],[332,14,"#f7c55a"],[372,60,"#24a79c"],[450,16,"#f7c55a"]]){ g.fillStyle=c; g.fillRect(0,y,w,t); g.lineWidth=4; g.strokeRect(-5,y,w+10,t); }
  for(let i=0;i<4;i++) star(g,16+i*32,402,14,4,"#fbe3ae",2.5,.4); weave(g,w,h,.14); });
const bootsTex=()=>canvas(384,512,(g,w,h)=>{ // felt boots, unrolled from the cuff (top) to the toe. The front runs down a quarter of the way across, the heel three quarters
  const X=u=>u*w, Y=v=>v*h, seam=(x0,y0,x1,y1,n)=>{ g.lineWidth=2.5; g.strokeStyle="#fbe3ae"; for(let i=0;i<n;i++){ const a=(i+.22)/n, b=(i+.72)/n; g.beginPath(); g.moveTo(x0+(x1-x0)*a,y0+(y1-y0)*a); g.lineTo(x0+(x1-x0)*b,y0+(y1-y0)*b); g.stroke(); } g.strokeStyle=INK; };
  g.fillStyle="#c9743c"; g.fillRect(0,0,w,h); g.fillStyle="#d98a4a"; for(let i=0;i<9;i++){ g.beginPath(); g.ellipse(U(0,w),Y(.15+.5*rnd()),U(18,40),U(8,16),U(-.4,.4),0,7); g.fill(); }
  g.fillStyle="#3c2f86"; g.fillRect(0,Y(.12),w,Y(.085)); g.lineWidth=3; for(const v of [.12,.205]){ g.beginPath(); g.moveTo(0,Y(v)); g.lineTo(w,Y(v)); g.stroke(); } for(let i=0;i<12;i++) diamond(g,(i+.5)*w/12,Y(.1625),24,30,[i%2?"#f3a93a":"#24a79c","#fbe3ae"],2,2.5);
  poly(g,[[0,h],[0,Y(.70)],[X(.25),Y(.60)],[X(.5),Y(.70)],[X(.75),Y(.76)],[w,Y(.70)],[w,h]],"#8c2f55",3.5); seam(0,Y(.72),X(.25),Y(.62),8); seam(X(.25),Y(.62),X(.5),Y(.72),8); // toe cap
  g.beginPath(); g.ellipse(X(.75),Y(.47),X(.17),Y(.13),0,0,7); g.fillStyle="#8c2f55"; g.fill(); g.lineWidth=3.5; g.stroke(); // heel
  for(const u of [0,.5,1]) seam(X(u),Y(.215),X(u),Y(.69),13);
  g.lineWidth=5; g.strokeStyle="#fbe3ae"; for(let i=0;i<4;i++){ const y=Y(.245+i*.052); g.beginPath(); g.moveTo(X(.19),y); g.lineTo(X(.31),y+Y(.04)); g.moveTo(X(.31),y); g.lineTo(X(.19),y+Y(.04)); g.stroke(); } g.strokeStyle=INK; for(let i=0;i<5;i++) for(const u of [.18,.32]) disc(g,X(u),Y(.243+i*.052),4.5,"#f3a93a",2);
  weave(g,w,h,.12); });
export function makeTextures(){ const T={
  rugA:rug(HOT,2), rugB:medallion(), rugC:shepherd(), rugD:flame(), bannerA:figure(), bannerB:wheel(),
  blanket:kilim(), throwB:ochreThrow(), linen:ticking(), shawl:shawlTex(), curtain:drape(), tapestry:nightfall(),
  apron:(seed=1419314726, apronTex()), tabbyHead:tabbyHeadTex(), tabbyBody:tabbyBodyTex(), tabbyTail:tabbyTailTex(), calico:calicoTex(), calicoHead:calicoHeadTex(), tortie:tortieTex(),
  sash:canvas(256,64,(g,w,h)=>{ g.fillStyle="#167a78"; g.fillRect(0,0,w,h); g.fillStyle="#f4b840"; g.fillRect(0,6,w,5); g.fillRect(0,h-11,w,5); g.lineWidth=3; g.strokeRect(-4,6,w+8,5); g.strokeRect(-4,h-11,w+8,5); for(let i=0;i<4;i++) disc(g,32+i*64,32,11,"#ffc24a",4); },true),
  cushA:CUSH.sun(), cushB:CUSH.ikat(), cushC:CUSH.leaf(), cushD:CUSH.slub(), cushE:rug(SEA,1),
  frieze:canvas(1024,256,(g,w,h)=>{ g.fillStyle="#b8324a"; g.fillRect(0,0,w,h); for(let i=0;i<8;i++){ const x=(i+.5)*w/8; poly(g,[[x-64,h],[x,30],[x+64,h]],i%2?"#f4a640":"#1f8f92",7); poly(g,[[x-34,h],[x,h-118],[x+34,h]],i%2?"#5b2a78":"#f9cf5a",6); disc(g,x-64,52,22,"#f9cf5a",6); } g.lineWidth=8; g.beginPath(); g.moveTo(0,4); g.lineTo(w,4); g.moveTo(0,h-4); g.lineTo(w,h-4); g.stroke(); },true),
  glyph:canvas(...SCRIPT_SIZE,(g,w,h)=>{ drawScript(g,w,h); seed=1803740194; /* so that the maps after it stay as they were */ }),
  map:map1(), map2:map2(), map3:map3(), label:labelTex(), dial:dialTex(),
  cape:capeTex(), scarf2:scarfTex(), boots:bootsTex() };
  return T; }
// the desk terminal: redrawn a few times a second
