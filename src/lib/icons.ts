// Link-type icons. In-game UI icons come from the Hitman wiki, map symbols from HITMAPS.
// Saves have no in-game icon, so that one is drawn here.
const FILE: Record<string, string> = {
  target: 'wiki/target', npc: 'wiki/character', disguise: 'wiki/disguise', area: 'wiki/discovery', poi: 'hitmaps/location',
  object: 'hitmaps/interaction', item: 'hitmaps/misc-item', intel: 'wiki/intel', start: 'wiki/start-location',
  pickup: 'wiki/smuggled-item', exit: 'wiki/exit', shortcut: 'hitmaps/shortcut', unlock: 'wiki/inventory', challenge: 'wiki/objective',
};
const CHALLENGE: Record<string, string> = {
  Assassination: 'wiki/assassination', Discovery: 'wiki/discovery', Feats: 'wiki/disguise', Targets: 'wiki/target',
  'The Classics': 'wiki/classic', 'Cloud Nine': 'wiki/objective',
};
const SAVE = '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>';

/** Path (below /img/icons/) of the icon for an entity. Always the generic symbol of its type, never one per item. */
export function iconFile(e: { type: string; kind?: string }) {
  if (e.type === 'save') return null;
  if (e.type === 'challenge') return CHALLENGE[e.kind ?? ''] ?? FILE.challenge;
  return FILE[e.type] ?? null;
}
export function iconHtml(e: { type: string; kind?: string }, base: string, size = 16) {
  const f = iconFile(e);
  if (f) return `<img class="ico" src="${base}img/icons/${f}.webp" width="${size}" height="${size}" alt="">`;
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SAVE}</svg>`;
}
