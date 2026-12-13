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
// ---- the nook's wall: a woven landscape by night
const nightfall=()=>canvas(1536,854,(g,w,h)=>{ ["#2b2a7c","#45329a","#7a3ba6","#c2478f","#f2767a"].forEach((c,i)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(0,h); g.lineTo(0,i*96-20); for(let x=0;x<=w;x+=24) g.lineTo(x,i*96-20+Math.sin(x*.006+i*1.7)*26); g.lineTo(w,h); g.fill(); if(i){ g.lineWidth=4; g.stroke(); } });
  for(let i=0;i<26;i++) star(g,U(60,w-60),U(40,250),U(6,15),4,"#fff0c8",2.5,.3);
  disc(g,850,245,135,"#ffe9b0",6); disc(g,890,210,26,"#f7cf86",4); disc(g,800,290,34,"#f7cf86",4); disc(g,900,300,15,"#f7cf86",4); g.save(); g.translate(850,245); g.rotate(-.25); for(const [c,l] of [[INK,24],["#4fd0c4",14]]){ g.strokeStyle=c; g.lineWidth=l; g.beginPath(); g.ellipse(0,0,212,46,0,-.5,Math.PI+.5); g.stroke(); } g.restore(); g.strokeStyle=INK;
  const hill=(c,y,a,f,p)=>{ g.fillStyle=c; g.beginPath(); g.moveTo(-9,h+9); for(let x=-9;x<=w+9;x+=12) g.lineTo(x,y+Math.sin(x*f+p)*a+Math.sin(x*f*2.7+p*2)*a*.3); g.lineTo(w+9,h+9); g.closePath(); g.fill(); g.lineWidth=5; g.stroke(); };
  for(const [x,y,s,c,d] of [[170,600,270,"#5b2f8f","#fbe6c8"],[450,620,370,"#3c2a80","#fbe6c8"],[1330,620,330,"#4a2c88","#fbe6c8"]]){ poly(g,[[x-s*.75,y+90],[x,y-s],[x+s*.75,y+90]],c,6); poly(g,[[x,y-s],[x+s*.2,y-s*.7],[x+s*.08,y-s*.74],[x,y-s*.62],[x-s*.09,y-s*.74],[x-s*.2,y-s*.7]],d,5); }
  hill("#1f8f92",600,34,.005,1); hill("#157070",690,28,.007,3.5); hill("#f08a2c",775,20,.006,.4);
  const t=(x,y,s,c)=>{ ropeLine(g,[[x,y],[x-s*.1,y-s*.5],[x+s*.04,y-s]],"#7a2f4a",s*.09); for(const [a,b,r] of [[0,-1.12,.3],[-.28,-.86,.24],[.3,-.84,.25]]){ disc(g,x+a*s,y+b*s,r*s,c,5); g.lineWidth=3; g.beginPath(); g.arc(x+a*s,y+b*s,r*s*.6,2.6,5); g.stroke(); } }; t(170,740,210,"#f2668a"); t(730,720,150,"#ffb43c"); t(1400,750,240,"#e8486a"); t(350,790,130,"#ffb43c"); t(1180,790,120,"#f2668a");
  g.lineWidth=46; g.strokeStyle=INK; g.strokeRect(14,14,w-28,h-28); g.lineWidth=34; g.strokeStyle="#ffc24a"; g.strokeRect(14,14,w-28,h-28); g.strokeStyle=INK; weave(g,w,h,.1); },false);
// ---- plainer cloth
const sprigs=()=>canvas(1024,1024,(g,w,h)=>{ g.fillStyle="#f2a52e"; g.fillRect(0,0,w,h); for(let j=0;j<9;j++) for(let i=0;i<8;i++){ const x=(i+(j%2?.75:.25))*w/8, y=50+j*92; for(let k=0;k<5;k++){ const a=k*1.2566-1.57; disc(g,x+Math.cos(a)*13,y+Math.sin(a)*13,9,"#d8344a",2.5); } disc(g,x,y,7,"#fff0c8",2.5); }
  g.fillStyle="#b8283f"; g.fillRect(0,h-150,w,150); g.fillStyle="#fff0c8"; g.fillRect(0,h-128,w,14); g.fillRect(0,h-36,w,14); g.lineWidth=5; for(const y of [h-150,h-128,h-114,h-36,h-22]){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } },false);
const plaid=()=>canvas(1408,1024,(g,w,h)=>{ g.fillStyle="#c92f55"; g.fillRect(0,0,w,h); const S=352, B=[[20,96,"#5b2a78",.62],[150,26,"#ffc24a",.85],[206,70,"#f2767a",.6],[306,12,"#fff0c8",.9]]; // bars crossing bars
  for(const v of [0,1]) for(let o=0;o<(v?w:h);o+=S) for(const [p,t,c,a] of B){ g.globalAlpha=a; g.fillStyle=c; v?g.fillRect(o+p,0,t,h):g.fillRect(0,o+p*.97,w,t); g.globalAlpha=.55; g.lineWidth=2.5; v?g.strokeRect(o+p,-9,t,h+18):g.strokeRect(-9,o+p*.97,w+18,t); } g.globalAlpha=.1; g.lineWidth=2; for(let i=-h;i<w;i+=9){ g.beginPath(); g.moveTo(i,0); g.lineTo(i+h,h); g.stroke(); } g.globalAlpha=1; });
const sq=f=>canvas(512,512,(g,w)=>{ f(g,w); g.lineWidth=16; g.strokeStyle=INK; g.strokeRect(0,0,w,w); });
const CUSH={ // one sun, one broad stripe, one leaf print, one plain with a button
  sun:()=>sq((g,w)=>{ g.fillStyle="#167a8c"; g.fillRect(0,0,w,w); star(g,w/2,w/2,215,16,"#ffc24a",5,.72); disc(g,w/2,w/2,128,"#f08a2c",5); disc(g,w/2,w/2,88,"#fff0c8",5); disc(g,w/2,w/2,46,"#d8344a",5); }),
  stripe:()=>sq((g,w)=>{ ["#fff0c8","#e8486a","#fff0c8","#e8486a","#fff0c8","#e8486a","#fff0c8"].forEach((c,i)=>{ g.fillStyle=c; g.fillRect(i*w/7,0,w/7+1,w); g.lineWidth=4; g.strokeRect(i*w/7,-9,w/7,w+18); }); }),
  leaf:()=>sq((g,w)=>{ g.fillStyle="#4a2c88"; g.fillRect(0,0,w,w); for(let j=0;j<4;j++) for(let i=0;i<4;i++){ g.save(); g.translate(64+i*128,64+j*128); g.rotate((i+j)%2?.8:-.8); g.beginPath(); g.moveTo(0,-56); g.quadraticCurveTo(40,0,0,56); g.quadraticCurveTo(-40,0,0,-56); g.fillStyle=(i+j)%2?"#4fd0a4":"#ff9ab8"; g.fill(); g.lineWidth=4; g.stroke(); g.beginPath(); g.moveTo(0,-44); g.lineTo(0,56); for(const y of [-18,6,30]){ g.moveTo(-14,y-12); g.lineTo(0,y); g.lineTo(14,y-12); } g.lineWidth=3; g.stroke(); g.restore(); } }),
  plain:()=>sq((g,w)=>{ g.fillStyle="#ffb43c"; g.fillRect(0,0,w,w); g.lineWidth=5; for(let i=0;i<8;i++){ const a=i*Math.PI/4+.2; g.beginPath(); g.moveTo(w/2+Math.cos(a)*34,w/2+Math.sin(a)*34); g.quadraticCurveTo(w/2+Math.cos(a+.15)*80,w/2+Math.sin(a+.15)*80,w/2+Math.cos(a)*(120+i%3*22),w/2+Math.sin(a)*(120+i%3*22)); g.stroke(); } disc(g,w/2,w/2,24,"#d8344a",5); }) };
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
export function makeTextures(){ const T={
  rugA:rug(HOT,2), rugB:medallion(), rugC:shepherd(), rugD:flame(), bannerA:figure(), bannerB:wheel(),
  blanket:plaid(), curtain:sprigs(), tapestry:nightfall(), sash:canvas(256,64,(g,w,h)=>{ g.fillStyle="#167a78"; g.fillRect(0,0,w,h); for(let i=0;i<4;i++) disc(g,32+i*64,32,11,"#ffc24a",4); },true),
  cushA:CUSH.sun(), cushB:CUSH.stripe(), cushC:CUSH.leaf(), cushD:CUSH.plain(), cushE:rug(SEA,1),
  frieze:canvas(1024,256,(g,w,h)=>{ g.fillStyle="#b8324a"; g.fillRect(0,0,w,h); for(let i=0;i<8;i++){ const x=(i+.5)*w/8; poly(g,[[x-64,h],[x,30],[x+64,h]],i%2?"#f4a640":"#1f8f92",7); poly(g,[[x-34,h],[x,h-118],[x+34,h]],i%2?"#5b2a78":"#f9cf5a",6); disc(g,x-64,52,22,"#f9cf5a",6); } g.lineWidth=8; g.beginPath(); g.moveTo(0,4); g.lineTo(w,4); g.moveTo(0,h-4); g.lineTo(w,h-4); g.stroke(); },true),
  glyph:canvas(1024,192,(g,w,h)=>{ g.fillStyle="#2f6fa0"; g.fillRect(0,0,w,h); for(let i=0;i<9;i++) glyph(g,(i+.5)*w/9,h/2,44,"#ffd27a",13); },true),
  map:canvas(512,384,(g,w,h)=>{ g.fillStyle="#f7e3b4"; g.fillRect(0,0,w,h); g.lineWidth=3; for(let i=0;i<4;i++){ g.beginPath(); g.ellipse(w*.4,h*.5,40+i*42,26+i*32,.3,0,7); g.stroke(); disc(g,w*.4+Math.cos(i*2)*(40+i*42),h*.5+Math.sin(i*2)*(26+i*32),9,["#d8344a","#1f8f92","#f08a2c","#5b2a78"][i],3); } disc(g,w*.4,h*.5,18,"#f9b03a",3); for(let j=0;j<8;j++) glyph(g,w*.9-(j%2)*40,36+j*42,11,INK,3); }),
  dial:canvas(256,256,(g,w)=>{ g.fillStyle="#fbe6a6"; g.fillRect(0,0,w,w); g.lineWidth=10; for(let i=0;i<9;i++){ g.beginPath(); g.moveTo(i*28+14,0); g.lineTo(i*28+14,90); g.stroke(); } },true) };
  return T; }
// the desk terminal: redrawn a few times a second
export function makeScreen(){ const c=document.createElement("canvas"); c.width=c.height=256; const g=c.getContext("2d"), t=new THREE.CanvasTexture(c); t.flipY=false;
  return {t,draw(s){ seed=777; g.fillStyle="#0d5560"; g.fillRect(0,0,256,256); g.strokeStyle="#7dffe0"; g.lineWidth=5; for(let i=1;i<4;i++){ g.beginPath(); g.arc(128,120,i*27,0,7); g.stroke(); } g.beginPath(); g.moveTo(128,120); g.lineTo(128+Math.cos(s)*84,120+Math.sin(s)*84); g.stroke();
    g.fillStyle="#ff8fb0"; for(let i=0;i<5;i++){ const a=i*1.9+.4, r=24+i*13; if(((s-a)%6.283+6.283)%6.283<2.6){ g.beginPath(); g.arc(128+Math.cos(a)*r,120+Math.sin(a)*r,7,0,7); g.fill(); } } for(let i=0;i<6;i++) glyph(g,60+i*27,226,8,"#ffd27a",3); t.needsUpdate=true; }}; }
