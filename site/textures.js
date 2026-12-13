// Everything woven, painted or engraved is drawn here on canvases, ink lines included.
import * as THREE from "three";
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
const HOT=["#d8344a","#f08a2c","#f9cf5a","#1f8f92","#5b2a78","#f2668a"], SEA=["#1c7f8c","#f2b03d","#f4e0a8","#e2543e","#2b3f8f","#57c2a8"], DUSK=["#7a3a9a","#f2668a","#f9cf5a","#24a09a","#3a1f66","#f08a2c"], SUN=["#f0a030","#d8344a","#fbe6a6","#24a09a","#8a2a5c","#f2668a"];
function emblem(P,kind){ return canvas(640,960,(g,w,h)=>{ g.fillStyle=P[4]; g.fillRect(0,0,w,h); zig(g,0,0,w,70,12,P[0],P[2],4); g.save(); g.translate(w,h); g.rotate(Math.PI); zig(g,0,0,w,70,12,P[0],P[2],4); g.restore();
  g.lineWidth=6; g.strokeStyle=P[2]; g.strokeRect(36,96,w-72,h-192); g.strokeStyle=INK; const cx=w/2, cy=h*.43;
  for(let i=0;i<24;i++){ const a=i*Math.PI/12, l=i%2?250:215, c=Math.cos, s=Math.sin; poly(g,[[cx+c(a-.09)*130,cy+s(a-.09)*130],[cx+c(a)*l,cy+s(a)*l],[cx+c(a+.09)*130,cy+s(a+.09)*130]],i%2?P[1]:P[5],4); }
  if(kind){ disc(g,cx,cy,150,P[3],6); disc(g,cx,cy,112,P[2],5); poly(g,[[cx-96,cy],[cx-40,cy-44],[cx+40,cy-44],[cx+96,cy],[cx+40,cy+44],[cx-40,cy+44]],"#fff3d8",5); disc(g,cx,cy,40,P[0],5); disc(g,cx,cy,16,INK,0); }
  else { disc(g,cx,cy,150,P[0],6); g.save(); g.beginPath(); g.arc(cx,cy,118,0,7); g.clip(); g.fillStyle=P[3]; g.fillRect(0,0,w,h); disc(g,cx+46,cy-40,60,P[2],5); for(let i=0;i<5;i++) poly(g,[[cx-190+i*70,cy+140],[cx-120+i*64,cy-10+(i%2)*46],[cx-40+i*70,cy+140]],P[[4,0,5,1,4][i]],5); g.restore(); disc(g,cx,cy,118,null,6); }
  for(let i=0;i<4;i++) for(let j=0;j<3;j++) glyph(g,w/2+(i-1.5)*110,h*.75+j*58,18,P[2],7);
  g.globalAlpha=.15; g.lineWidth=1.5; for(let y=0;y<h;y+=8){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } }); }
function stripes(P,rows,w=1024,h=1024){ return canvas(w,h,g=>{ let y=0,i=0; while(y<h){ const t=pick([34,52,76,110]), k=i%4, a=P[i%6], b=P[(i+2)%6]; g.fillStyle=a; g.fillRect(0,y,w,t); g.lineWidth=4; g.strokeRect(-5,y,w+10,t);
  if(k===1) zig(g,0,y,w,t,Math.round(w/t),a,b,4); if(k===3) for(let x=t/2;x<w;x+=t*1.1) diamond(g,x,y+t/2,t*.9,t*.86,[b,P[(i+4)%6]],3,4); y+=t; i++; } }); }
export const frames={};
export function makeTextures(){ const T={
  rugA:rug(HOT,2), rugB:rug(SEA,2), rugC:rug(DUSK,1), bannerA:emblem(DUSK,1), bannerB:emblem(["#1c7f8c","#f2b03d","#f9cf5a","#f08a2c","#a32a4a","#57c2a8"],0),
  blanket:stripes(HOT,0,1408,1024), curtain:stripes(["#c22a4e","#f08a2c","#8a2a78","#f9cf5a","#1f8f92","#f2668a"],0), tapestry:rug(SUN,1),
  cushA:rug(SEA,1), cushB:rug(SUN,1), cushC:rug(DUSK,1),
  frieze:canvas(1024,256,(g,w,h)=>{ g.fillStyle="#b8324a"; g.fillRect(0,0,w,h); for(let i=0;i<8;i++){ const x=(i+.5)*w/8; poly(g,[[x-64,h],[x,30],[x+64,h]],i%2?"#f4a640":"#1f8f92",7); poly(g,[[x-34,h],[x,h-118],[x+34,h]],i%2?"#5b2a78":"#f9cf5a",6); disc(g,x-64,52,22,"#f9cf5a",6); } g.lineWidth=8; g.beginPath(); g.moveTo(0,4); g.lineTo(w,4); g.moveTo(0,h-4); g.lineTo(w,h-4); g.stroke(); },true),
  glyph:canvas(1024,192,(g,w,h)=>{ g.fillStyle="#2f6fa0"; g.fillRect(0,0,w,h); for(let i=0;i<9;i++) glyph(g,(i+.5)*w/9,h/2,44,"#ffd27a",13); },true),
  map:canvas(512,384,(g,w,h)=>{ g.fillStyle="#f7e3b4"; g.fillRect(0,0,w,h); g.lineWidth=3; for(let i=0;i<4;i++){ g.beginPath(); g.ellipse(w*.4,h*.5,40+i*42,26+i*32,.3,0,7); g.stroke(); disc(g,w*.4+Math.cos(i*2)*(40+i*42),h*.5+Math.sin(i*2)*(26+i*32),9,["#d8344a","#1f8f92","#f08a2c","#5b2a78"][i],3); } disc(g,w*.4,h*.5,18,"#f9b03a",3); for(let j=0;j<8;j++) glyph(g,w*.9-(j%2)*40,36+j*42,11,INK,3); }),
  dial:canvas(256,256,(g,w)=>{ g.fillStyle="#fbe6a6"; g.fillRect(0,0,w,w); g.lineWidth=10; for(let i=0;i<9;i++){ g.beginPath(); g.moveTo(i*28+14,0); g.lineTo(i*28+14,90); g.stroke(); } },true) };
  return T; }
// the desk terminal: redrawn a few times a second
export function makeScreen(){ const c=document.createElement("canvas"); c.width=c.height=256; const g=c.getContext("2d"), t=new THREE.CanvasTexture(c); t.flipY=false;
  return {t,draw(s){ seed=777; g.fillStyle="#0d5560"; g.fillRect(0,0,256,256); g.strokeStyle="#7dffe0"; g.lineWidth=5; for(let i=1;i<4;i++){ g.beginPath(); g.arc(128,120,i*27,0,7); g.stroke(); } g.beginPath(); g.moveTo(128,120); g.lineTo(128+Math.cos(s)*84,120+Math.sin(s)*84); g.stroke();
    g.fillStyle="#ff8fb0"; for(let i=0;i<5;i++){ const a=i*1.9+.4, r=24+i*13; if(((s-a)%6.283+6.283)%6.283<2.6){ g.beginPath(); g.arc(128+Math.cos(a)*r,120+Math.sin(a)*r,7,0,7); g.fill(); } } for(let i=0;i<6;i++) glyph(g,60+i*27,226,8,"#ffd27a",3); t.needsUpdate=true; }}; }
