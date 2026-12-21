// Link-type icons. Rule (design/ICONS.md): an icon with a game meaning is the Hitman wiki file; HITMAPS symbols only on the
// map canvas and its legend. Nothing is drawn here. Saves have no in-game icon, so their links carry none.
const FILE: Record<string, string> = {
  target: 'wiki/target', npc: 'wiki/character', disguise: 'wiki/disguise', area: 'wiki/discovery', poi: 'hitmaps/location',
  object: 'hitmaps/interaction', item: 'hitmaps/misc-item', intel: 'wiki/intel', start: 'wiki/start-location',
  pickup: 'wiki/smuggled-item', exit: 'wiki/exit', shortcut: 'hitmaps/shortcut', unlock: 'wiki/inventory', challenge: 'wiki/objective',
};
const CHALLENGE: Record<string, string> = {
  Assassination: 'wiki/assassination', Discovery: 'wiki/discovery', Feats: 'wiki/disguise', Targets: 'wiki/target',
  'The Classics': 'wiki/classic', 'Cloud Nine': 'wiki/objective',
};

/** Path (below /img/icons/) of the MAP icon for an entity: the generic symbol of its type, never one per item. Used on the
 *  map canvas and its legend only. */
export function iconFile(e: { type: string; kind?: string }) {
  if (e.type === 'save') return null;
  if (e.type === 'challenge') return CHALLENGE[e.kind ?? ''] ?? FILE.challenge;
  return FILE[e.type] ?? null;
}

// Outside the map: always a wiki icon. Same rules as HG.linkIcon in src/scripts/hg/shell.js (keep the two in step).
const NAME_RULES: [string, RegExp][] = [
  ['disguise', /\b(suit|outfit)\b/i],
  ['poison', /\b(poison|syringe|pills?|vial|toxin|emetic|sedative|lethal (pills|vial|syringe)|chloroform|insecticide|rat poison|frog)\b/i],
  ['tool', /\b(lockpick|crowbar|wrench|screwdriver|keys?|keycard|key hacker|hacker|scrambler|dongle|manypass)\b/i],
  ['container', /\b(briefcase|toolbox|suitcase)\b/i],
  ['sniper', /\b(sniper|jaeger 7|sieger|druzhina|leviathan|woodsman|hunting rifle|kazo trg|kalmer 2)\b/i],
  ['explosive', /\b(explosive|grenade|bomb|demo block|c4|mine|breaching charge|emp charge|concussion|gunpowder|nitroglycerin|propane)\b/i],
  ['pistol', /\b(pistol|ica19|silverballer|sieker|kalmer|bartoli 75|dak x|hackl 9|el matador|krugermeier|custom 5mm|rude ruby|striker)/i],
  ['melee', /\b(fiber wire|knife|axe|sword|saber|katana|dagger|scalpel|cleaver|machete)\b/i],
];
const KIND_ICON: Record<string, string> = { poison: 'poison', explosive: 'explosive', 'lethal melee': 'melee', 'non-lethal melee': 'melee' };
/** Path (below /img/icons/) of the icon shown for an entity OUTSIDE the map canvas, or null (saves). */
export function linkIconFile(e: { type: string; kind?: string; name?: string }) {
  if (e.type === 'save') return null;
  if (e.type === 'item' || e.type === 'unlock') {
    for (const [f, re] of NAME_RULES) if (re.test(e.name ?? '')) return `wiki/${f}`;
    const k = KIND_ICON[(e.kind ?? '').toLowerCase()];
    return `wiki/${k ?? 'inventory'}`;
  }
  if (e.type === 'object') return 'wiki/tool';
  if (e.type === 'shortcut') return 'wiki/exit';
  if (e.type === 'poi') return 'wiki/location';
  return iconFile(e);
}
export function iconHtml(e: { type: string; kind?: string; name?: string }, base: string, size = 16) {
  const f = linkIconFile(e);
  return f ? `<img class="ico" src="${base}img/icons/${f}.webp" width="${size}" height="${size}" alt="">` : '';
}
