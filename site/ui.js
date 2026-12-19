// The HUD, the label and the panel. The address is the state: #projects is the table, no hash is the whole room,
// so links, Back and bookmarks need nothing extra. The panel's words come out of basic.html, without its pictures.
const $=s=>document.querySelector(s);
export function makeUI({go,hover}){
  const panel=$("#panel"), words=$("#words"), label=$("#label"), hud=$("#hud"), links=Object.assign(Object.create(null),Object.fromEntries([...document.querySelectorAll("#hud nav a")].map(a=>[a.hash.slice(1),a]))), title=document.title;
  let page=null, at="home";
  const ready=fetch("basic.html").then(r=>{ if(!r.ok) throw Error(r.status); return r.text(); }).then(t=>{ page=new DOMParser().parseFromString(t,"text/html"); fill(); }).catch(e=>{ console.error("basic.html",e); page=false; fill(); });
  function fill(){ if(at==="home") return; const s=page&&page.getElementById(at); words.replaceChildren(...(s?[...s.cloneNode(true).childNodes].filter(n=>!n.matches?.(".pic")):[])); if(page===false||(page&&!s)) words.innerHTML='<p>These words didn’t load. Try the <a href="basic.html">basic HTML page</a>.</p>'; }
  let live=false; // the address is acted on once the room is shown (start())
  function route(){ if(!live) return; const k=location.hash.slice(1), name=links[k]?k:"home", was=at; at=name; go(name);
    for(const n in links) n===name?links[n].setAttribute("aria-current","true"):links[n].removeAttribute("aria-current");
    const open=name!=="home"; panel.classList.toggle("open",open); panel.inert=!open; document.title=open?`${links[name].textContent.trim()} · ${title}`:title;
    if(open){ panel.dataset.station=name; panel.setAttribute("aria-label",links[name].textContent.trim()); if(was!==name){ fill(); panel.scrollTop=0; panel.focus({preventScroll:true}); } } else if(links[was]) links[was].focus({preventScroll:true,focusVisible:false}); }
  const open=name=>{ const h=name==="home"?"":"#"+name; if(h===location.hash) return; history.pushState(null,"",location.pathname+location.search+h); route(); };
  addEventListener("hashchange",route); addEventListener("popstate",route); addEventListener("keydown",e=>{ if(e.key==="Escape") open("home"); });
  // links to "#" go home without leaving a bare # in the address
  document.addEventListener("click",e=>{ const a=e.target.closest?.('a[href="#"]'); if(a&&!e.metaKey&&!e.ctrlKey){ e.preventDefault(); open("home"); } });
  for(const k in links){ const a=links[k]; a.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse") hover(k); }); a.addEventListener("pointerleave",()=>hover(null)); a.addEventListener("focus",()=>{ if(a.matches(":focus-visible")) hover(k); }); a.addEventListener("blur",()=>hover(null)); }
  let hudH = 0, labelW = 0;
  const pSize = { w: 0, h: 0 };
  function measure() {
    hudH = hud.offsetHeight;
    const pw = panel.offsetWidth, side = pw < innerWidth;
    pSize.w = side ? pw : 0;
    pSize.h = side ? 0 : panel.offsetHeight;
  }
  measure();
  document.fonts?.ready.then(() => { labelW = 0; measure(); });
  const ui={ ready, open, measure, hudHeight:()=>hudH,
    panelSize:()=>pSize,
    mark(k){ for(const n in links) links[n].classList.toggle("hot",n===k); },
    label(k,x,y,ok=true){ const a=k&&links[k]; label.classList.toggle("on",!!a&&ok); if(!a) return; const txt=a.textContent.trim(); if(label.textContent!==txt||!labelW){ label.textContent=txt; labelW=label.offsetWidth; } x=Math.max(8,Math.min(innerWidth-labelW-8,x-labelW/2)); y=Math.max(hudH+10,Math.min(innerHeight-60,y-20)); label.style.transform=`translate(${x}px,${y}px)`; } };
  ui.start=()=>{ if(!live){ live=true; route(); } }; return ui; }
