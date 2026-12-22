// The HUD, the label and the panel. The address is the state: #projects is the table, no hash is the whole room,
// so links, Back and bookmarks need nothing extra. The panel's words come out of basic.html, without its pictures.
const $=s=>document.querySelector(s);
export function makeUI({go,hover}){
  const panel=$("#panel"), words=$("#words"), label=$("#label"), hud=$("#hud"), links=Object.assign(Object.create(null),Object.fromEntries([...document.querySelectorAll("#hud nav a")].map(a=>[a.hash.slice(1),a]))), title=document.title;
  let page=null, at="home", shown=null;
  const cache=Object.create(null);
  function nodesFor(id){ if(!cache[id]){ const s=page&&page.getElementById(id); if(!s) return null; cache[id]=[...s.cloneNode(true).childNodes].filter(n=>!n.matches?.(".pic")); } return cache[id]; }
  const ready=fetch("basic.html").then(r=>{ if(!r.ok) throw Error(r.status); return r.text(); }).then(t=>{ page=new DOMParser().parseFromString(t,"text/html"); fill(); }).catch(e=>{ console.error("basic.html",e); page=false; fill(); });
  function fill(){ if(at==="home"||shown===at) return; const ns=nodesFor(at); if(ns){ words.replaceChildren(...ns); shown=at; } else if(page===false||(page&&!ns)){ words.innerHTML='<p>These words didn’t load. Try the <a href="basic.html">basic HTML page</a>.</p>'; shown=null; } }
  let live=false; // the address is acted on once the room is shown (start())
  function route(){ if(!live) return; const k=location.hash.slice(1), name=links[k]?k:"home", was=at; at=name; go(name);
    for(const n in links) n===name?links[n].setAttribute("aria-current","true"):links[n].removeAttribute("aria-current");
    const open=name!=="home"; panel.classList.toggle("open",open); panel.inert=!open; document.title=open?`${links[name].textContent.trim()} · ${title}`:title;
    if(open){ panel.dataset.station=name; panel.setAttribute("aria-label",links[name].textContent.trim()); if(was!==name){ fill(); requestAnimationFrame(()=>{ if(at!==name) return; if(panel.scrollTop) panel.scrollTop=0; panel.focus({preventScroll:true}); }); } } else { if(links[was]) requestAnimationFrame(()=>{ if(at==="home") links[was].focus({preventScroll:true,focusVisible:false}); }); } }
  const open=name=>{ const h=name==="home"?"":"#"+name; if(h===location.hash) return; history.pushState(null,"",location.pathname+location.search+h); route(); };
  addEventListener("hashchange",route); addEventListener("popstate",route); addEventListener("keydown",e=>{ if(e.key==="Escape") open("home"); });
  // links to "#" go home without leaving a bare # in the address; HUD nav links route via pushState to avoid native fragment layout sync
  panel.addEventListener("transitionend",e=>{ if(e.target===panel&&e.propertyName==="transform"&&!panel.classList.contains("open")&&panel.scrollTop) panel.scrollTop=0; });
  document.addEventListener("click",e=>{ const a=e.target.closest?.('a[href="#"]'); if(a&&!e.metaKey&&!e.ctrlKey){ e.preventDefault(); open("home"); } });
  for(const k in links){ const a=links[k]; a.addEventListener("click",e=>{ if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){ e.preventDefault(); open(k); } }); a.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse") hover(k); }); a.addEventListener("pointerleave",()=>hover(null)); a.addEventListener("focus",()=>{ if(a.matches(":focus-visible")) hover(k); }); a.addEventListener("blur",()=>hover(null)); }
  let hudH = 0;
  const RIM = 10; // px of the panel's border that lie outside its ink line, over the room (edges.css): the camera doesn't count them
  const pSize = { w: 0, h: 0 }, labelWs = Object.create(null);
  function measure() {
    hudH = hud.offsetHeight;
    const pw = panel.offsetWidth, side = pw < innerWidth;
    pSize.w = side ? pw - RIM : 0;
    pSize.h = side ? 0 : panel.offsetHeight - RIM;
    for (const k in labelWs) delete labelWs[k];
  }
  measure();
  document.fonts?.ready.then(measure);
  let warmed = false;
  function warm() {
    if (warmed) return Promise.resolve();
    warmed = true;
    // Load body font faces, decode the small woven header trims (~26 KB), and run one off-screen layout pass inside
    // #panel while #load is still opaque so HarfBuzz font shaping doesn't stall the first station click (~60 ms)
    const fonts = Promise.all(
      ['400 18px "Alegreya Sans"', '700 18px "Alegreya Sans"', 'italic 400 18px "Alegreya Sans"']
        .map(f => document.fonts?.load(f).catch(() => {})),
    );
    for (const k of ["about", "projects", "writing", "links", "colophon"]) {
      if (!links[k]) continue;
      const img = new Image();
      img.src = `assets/trim-${k}.webp`;
      img.decode?.().catch(() => {});
    }
    return Promise.all([ready, fonts]).then(() => {
      if (at !== "home" || !page) return;
      for (const id of ["about", "projects", "writing", "links", "colophon"]) {
        const sample = nodesFor(id);
        if (!sample) continue;
        panel.dataset.station = id;
        words.replaceChildren(...sample);
        void panel.offsetHeight; // prime HarfBuzz shaping (400/700/italic) & off-screen panel layer while covered
      }
      if (at === "home") { words.replaceChildren(); shown = null; }
    }).catch(() => {});
  }
  const ui={ ready, open, measure, warm, hudHeight:()=>hudH,
    panelSize:()=>pSize,
    mark(k){ for(const n in links) links[n].classList.toggle("hot",n===k); },
    label(k,x,y,ok=true){ const a=k&&links[k]; label.classList.toggle("on",!!a&&ok); if(!a) return; const txt=a.textContent.trim(); if(label.textContent!==txt) label.textContent=txt; const w=labelWs[k]||(labelWs[k]=label.offsetWidth); x=Math.max(8,Math.min(innerWidth-w-8,x-w/2)); y=Math.max(hudH+10,Math.min(innerHeight-60,y-20)); label.style.transform=`translate3d(${x}px,${y}px,0)`; } };
  ui.start=()=>{ if(!live){ live=true; route(); } }; return ui; }
