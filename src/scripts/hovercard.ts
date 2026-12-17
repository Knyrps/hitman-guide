// One hover card for every entity link (a.ref[data-ref]) on the page. Data comes from /<map>/cards.json.
type Card = { name: string; type: string; typeLabel: string; kind?: string; summary: string; image: string | null; icon: string | null; facts: string[]; pin: boolean; url: string };
const el = document.getElementById('hovercard')!;
const src = document.body.dataset.cards;
let cards: Record<string, Card> | null = null;
let loading: Promise<void> | null = null;
let hideT = 0, showT = 0, current: HTMLElement | null = null;

const load = () => (loading ??= fetch(src!).then((r) => r.json()).then((j) => { cards = j; }));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function show(a: HTMLElement) {
  const id = a.dataset.ref!;
  const c = cards?.[id];
  if (!c) return;
  current = a;
  const mapUrl = document.body.dataset.mapurl;
  el.innerHTML =
    (c.image ? `<img src="${c.image}" alt="">` : '') +
    `<div class="body"><span class="badge t-${c.type}">${c.icon ? `<img class="ico" src="${c.icon}" width="14" height="14" alt="">` : ''}${esc(c.typeLabel)}${c.kind ? ' · ' + esc(c.kind) : ''}</span>` +
    `<div class="name">${esc(c.name)}</div><div class="sum">${esc(c.summary)}</div>` +
    (c.facts.length ? `<ul>${c.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : '') +
    `<div class="acts"><a href="${c.url}">Glossary entry</a>${c.pin ? `<a href="${mapUrl}?focus=${encodeURIComponent(id)}">Show on map</a>` : ''}</div></div>`;
  const r = a.getBoundingClientRect();
  // Re-enter the top layer on every show so the card sits above an open wizard dialog.
  if (el.matches(':popover-open')) el.hidePopover();
  // A modal dialog makes everything outside it inert, so the card has to live inside the dialog
  // that holds the link, or its own links could not be hovered or clicked.
  const home = a.closest('dialog') ?? document.body;
  if (el.parentElement !== home) home.append(el);
  el.classList.add('on');
  el.showPopover?.();
  const w = el.offsetWidth, h = el.offsetHeight;
  const left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - w - 8));
  let top = r.bottom + 6;
  if (top + h + 8 > window.innerHeight) top = r.top > h + 12 ? r.top - h - 6 : Math.max(8, window.innerHeight - h - 8);
  el.style.left = `${left}px`; el.style.top = `${top}px`;
  document.dispatchEvent(new CustomEvent('hg:ref', { detail: { id, pin: c.pin } }));
}
function hide() { el.classList.remove('on'); if (el.matches(':popover-open')) el.hidePopover(); current = null; }
window.addEventListener('scroll', () => { if (current) hide(); }, { passive: true, capture: true });

if (src) {
  const over = (e: Event) => {
    const a = (e.target as HTMLElement).closest?.('a.ref[data-ref]') as HTMLElement | null;
    if (!a) return;
    clearTimeout(hideT); clearTimeout(showT);
    showT = window.setTimeout(() => load().then(() => show(a)), 120);
  };
  const out = (e: Event) => {
    if (!(e.target as HTMLElement).closest?.('a.ref[data-ref], #hovercard')) return;
    clearTimeout(showT);
    hideT = window.setTimeout(hide, 300);
  };
  document.addEventListener('mouseover', over);
  document.addEventListener('focusin', over);
  document.addEventListener('mouseout', out);
  document.addEventListener('focusout', out);
  el.addEventListener('mouseover', () => clearTimeout(hideT));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // Touch: first tap opens the card, second tap follows the link.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest?.('a.ref[data-ref]') as HTMLElement | null;
    if (a && matchMedia('(hover: none)').matches && current !== a) { e.preventDefault(); load().then(() => show(a)); }
    else if (!a && !(e.target as HTMLElement).closest?.('#hovercard')) hide();
  });
}
