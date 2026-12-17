// One icon per link type. 24x24, stroke-only, drawn in the type's colour.
export const ICONS: Record<string, string> = {
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  npc: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  disguise: '<path d="M3 8c3-2 6-2 9 0 3-2 6-2 9 0-.5 6-3 9-5.5 9-1.5 0-2.5-1.5-3.5-1.5S10 17 8.5 17C6 17 3.5 14 3 8z"/><path d="M7 11h3M14 11h3"/>',
  area: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  poi: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  object: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.5"/>',
  item: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  intel: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
  start: '<path d="M6 21V4"/><path d="M6 4h11l-2.5 4L17 12H6"/>',
  pickup: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M9 8V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V8M3 13h18"/>',
  exit: '<path d="M10 4H5v16h5"/><path d="M10 12h10M16 8l4 4-4 4"/>',
  shortcut: '<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V7.5a4 4 0 017.7-1.5"/>',
  challenge: '<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 6H4c0 3 1.5 4.5 3.5 4.8M17 6h3c0 3-1.5 4.5-3.5 4.8M12 14v4M8 21h8M9 18h6"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
};
export const icon = (type: string, size = 14) =>
  `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[type] ?? ''}</svg>`;
