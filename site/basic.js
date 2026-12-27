// Day and night on the plain pages (basic.html and the posts). Without this file they follow the system's own mode, through media queries:
// in basic.css, and on each <source> that has a night picture. The button overrules it by rewriting those queries, so everything for night
// is written once. The choice is the cabin's too: kept in the same place and by the same rules (choose() in main.js)
{
  const CHOICE = "cabin-theme", root = document.documentElement, dark = matchMedia("(prefers-color-scheme:dark)");
  // everything that asks for dark mode, first the style sheet's rules, then the pictures, too, once they are there
  const asks = [...document.styleSheets].flatMap(s => [...s.cssRules]).filter(r => r.type === CSSRule.MEDIA_RULE && /prefers-color-scheme/.test(r.media.mediaText))
    .map(r => ({ set: m => { r.media.mediaText = m; }, own: r.media.mediaText }));
  let choice = null, button; // null: as the system has it
  const night = () => (choice ? choice === "night" : dark.matches);

  function show() {
    for (const { set, own } of asks) set(choice ? (choice === "night" ? "all" : "not all") : own);
    if (choice) root.dataset.theme = choice;
    else delete root.dataset.theme;
    if (!button) return;
    const n = night();
    button.classList.toggle("night", n);
    button.setAttribute("aria-pressed", String(n));
    button.title = n ? "Switch to day" : "Switch to night";
    button.setAttribute("aria-label", button.title);
  }
  function choose(to) {
    choice = to === (dark.matches ? "night" : "day") ? null : to; // what the system asks for anyway is no choice worth keeping
    try {
      if (choice) localStorage.setItem(CHOICE, choice);
      else localStorage.removeItem(CHOICE);
    } catch {}
    show();
  }
  function recall() {
    let kept = null;
    try { kept = localStorage.getItem(CHOICE); } catch {}
    choose(kept === "night" || kept === "day" ? kept : null);
  }

  recall(); // before anything is drawn
  addEventListener("DOMContentLoaded", () => {
    for (const s of document.querySelectorAll('source[media*="prefers-color-scheme"]')) asks.push({ set: m => { s.media = m; }, own: s.media });
    button = document.getElementById("theme");
    button.hidden = false; // without JavaScript it would do nothing, so it isn't shown
    button.addEventListener("click", () => choose(night() ? "day" : "night"));
    show();
  });
  dark.addEventListener("change", () => choose(null));
  addEventListener("pageshow", e => { if (e.persisted) recall(); }); // back from the cabin, where it may have been changed
}
