// Shell shared by every page: icon lookup, stored progress, top strip with unit switcher and menus,
// status export, hover cards, key help, toast. Pages call HG.shell({ section, unit }) and then do their own work.
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});

  // ---- One icon lookup. Only HITMAN wiki and HITMAPS icons are allowed; a role without a real icon yet maps to null
  // and the UI shows its text label instead. Files live under assets/img/icons/ (and later assets/icons/wiki/).
  // Table from design/ICONS.md (need → file). null = no real icon exists: the UI uses a key cap or a text label.
  HG.ICONS = {
    save: null, load: null, quick: null, menu: null, close: null, export: null, external: null, search: null,
    unverified: null, optional: null, locked: null, 'mark-allowed': null,
    next: 'icons/wiki/exit.webp', back: 'icons/wiki/exit.webp',          // Back is drawn mirrored (class "mirror")
    'cond-alive': 'icons/wiki/character.webp', 'cond-kills': 'icons/wiki/target.webp', 'cond-bodies': 'icons/wiki/method.webp',
    'cond-clothes': 'icons/wiki/disguise.webp', 'cond-weapon': 'icons/wiki/pistol.webp', 'cond-exit': 'icons/wiki/exit.webp',
    'preset-sa': 'icons/wiki/silent-assassin.png', 'preset-sniper': 'icons/wiki/sniper.webp',
    'mark-forbidden': 'icons/wiki/complication.webp', 'mark-required': 'icons/wiki/objective.webp',
    steps: 'icons/wiki/mission-story.webp', map: 'icons/wiki/location.webp', zoom: 'icons/wiki/variable-scope.webp',
    briefing: 'icons/wiki/briefing.webp', overview: 'icons/wiki/mission.webp',
    objectives: 'icons/wiki/objective.webp', loadout: 'icons/wiki/inventory.webp', saveplan: null,
    'lo-start': 'icons/wiki/start-location.webp', 'lo-suit': 'icons/wiki/disguise.webp', 'lo-pistol': 'icons/wiki/pistol.webp',
    'lo-gear': 'icons/wiki/tool.webp', 'lo-smuggle': 'icons/wiki/smuggled-item.webp',
    challenge: 'icons/wiki/objective.webp', challenges: 'icons/wiki/objective.webp', unlocks: 'icons/wiki/inventory.webp',
    glossary: 'icons/wiki/intel.webp', achievements: 'icons/wiki/classic.webp', home: 'icons/wiki/mission.webp', debrief: 'icons/wiki/classic.webp',
    // ---- HITMAPS icons still used outside the map, only because the wiki has none. Swap here if wiki files turn up.
    // (Link types item, object and shortcut also keep their HITMAPS icon; those come with the data's link HTML.)
    'cond-seen': 'icons/hitmaps/blend-in.webp', 'cond-cameras': 'icons/hitmaps/camera.webp',
  };

  HG.icon = (role, cls = 'ico') => (HG.ICONS[role] ? `<img class="${cls}" src="assets/${HG.ICONS[role]}" alt="">` : '');

  // ==== BEGIN library icons (generic interface glyphs; design/ICONS.md "Interface glyphs: icon library") ============
  // Rule: game meaning = Hitman wiki file (HG.ICONS above), map canvas = HITMAPS, generic interface = this library.
  // Nothing is typed (no ▾ → × ✓) or drawn in CSS. Library: Material Symbols, Sharp style, weight 600
  // (@material-symbols/svg-600 0.51.0, Apache 2.0, assets/icons/lib/LICENSE). Only the files below are copied.
  // A library icon takes the text colour: it is a CSS mask over currentColor (class "li", data-li = role).
  HG.LIB = {
    'chevron-down': 'keyboard_arrow_down', 'chevron-up': 'keyboard_arrow_up', 'chevron-right': 'keyboard_arrow_right',
    'arrow-right': 'arrow_forward', 'arrow-left': 'arrow_back', 'arrow-up': 'arrow_upward', 'arrow-down': 'arrow_downward',
    'sort-asc': 'arrow_upward', 'sort-desc': 'arrow_downward', external: 'open_in_new',
    add: 'add', remove: 'remove', check: 'check', search: 'search', undo: 'undo', close: 'close',
  };
  HG.libUrl = (role) => new URL(`assets/icons/lib/${HG.LIB[role]}.svg`, document.baseURI).href;
  // <i class="li" data-li="role">: 16 px by default; size classes s12 / s20 / s24 (4 px grid). label → role="img".
  HG.lib = (role, cls = '', label = '') => (HG.LIB[role]
    ? `<i class="li${cls ? ` ${cls}` : ''}" data-li="${role}"${label ? ` role="img" aria-label="${HG.esc(label)}"` : ' aria-hidden="true"'}></i>` : '');
  // Key caps for the arrow keys show the library arrow; any other key stays its letter.
  const KEY_ARROW = { '←': ['arrow-left', 'Left arrow'], '→': ['arrow-right', 'Right arrow'], '↑': ['arrow-up', 'Up arrow'], '↓': ['arrow-down', 'Down arrow'] };
  HG.kbd = (k) => (KEY_ARROW[k] ? `<kbd class="kli">${HG.lib(KEY_ARROW[k][0], 's12', KEY_ARROW[k][1])}</kbd>` : `<kbd>${HG.esc(k)}</kbd>`);
  // A typed arrow inside a sentence ("Gatehouse → Stone Circle", "9 → 10") becomes the library arrow.
  HG.arrows = (html) => String(html ?? '').replace(/\s*→\s*/g, ` ${HG.lib('arrow-right', 'tx', 'to')} `);
  (function libStyle() {
    const css = [':root{', ...Object.keys(HG.LIB).map((r) => `--li-${r}:url("${HG.libUrl(r)}");`), '}',
      ...Object.keys(HG.LIB).map((r) => `.li[data-li="${r}"]{--li:var(--li-${r})}`)].join('\n');
    const s = document.createElement('style'); s.id = 'lib-icons'; s.textContent = css; document.head.append(s);
  })();
  // ==== END library icons ===========================================================================================

  // ==== BEGIN HG.linkIcon (fix list 2, "Icons outside the map") ==========================================
  // The wiki icon for an entity shown OUTSIDE the map canvas (links in text, tiles, chips, hover cards, loadout,
  // glossary, unlocks). On the canvas itself the HITMAPS symbols stay. Only the conditions "spotted" and "cameras"
  // keep HITMAPS icons outside the map (HG.ICONS above), and those are not entities.
  // entity: a card object ({ type, kind, name, icon }) or a ref id 'type/slug' (looked up in HG.cards).
  // Returns a path such as 'assets/icons/wiki/poison.webp' (never null for a known type).
  const WIKI = (f) => `assets/icons/wiki/${f}.webp`;
  const TYPE_ICON = { area: 'discovery', disguise: 'disguise', exit: 'exit', shortcut: 'exit', intel: 'intel', pickup: 'smuggled-item',
    stash: 'smuggled-item', poi: 'location', place: 'location', start: 'start-location', target: 'target', npc: 'character', person: 'character',
    unlock: 'inventory', object: 'tool', challenge: 'objective' };
  // Name rules, checked in this order (the data gives no kind for owned gear such as the Sieker 1 or the syringes).
  const NAME_RULES = [
    ['disguise', /\b(suit|outfit)\b/i],
    ['poison', /\b(poison|syringe|pills?|vial|toxin|emetic|sedative|lethal (pills|vial|syringe)|chloroform|insecticide|rat poison|frog)\b/i],
    ['tool', /\b(lockpick|crowbar|wrench|screwdriver|keys?|keycard|key hacker|hacker|scrambler|dongle|manypass)\b/i],
    ['container', /\b(briefcase|toolbox|suitcase)\b/i],
    ['sniper', /\b(sniper|jaeger 7|sieger|druzhina|leviathan|woodsman|hunting rifle|kazo trg|kalmer 2)\b/i],
    ['explosive', /\b(explosive|grenade|bomb|demo block|c4|mine|breaching charge|emp charge|concussion|gunpowder|nitroglycerin|propane)\b/i],
    ['pistol', /\b(pistol|ica19|silverballer|sieker|kalmer|bartoli 75|dak x|hackl 9|el matador|krugermeier|custom 5mm|rude ruby|striker)/i],
    ['melee', /\b(fiber wire|knife|axe|sword|saber|katana|dagger|scalpel|cleaver|machete)\b/i],
  ];
  const KIND_ICON = { poison: 'poison', explosive: 'explosive', 'lethal melee': 'melee', 'non-lethal melee': 'melee' };
  HG.linkIcon = function (entity) {
    const id = typeof entity === 'string' ? entity : null;
    const e = id ? (HG.cards?.[id] ?? { type: id.split('/')[0], name: id.split('/')[1]?.replace(/-/g, ' ') }) : (entity ?? {});
    const type = e.type ?? '', kind = String(e.kind ?? '').toLowerCase(), name = String(e.name ?? '');
    if (type === 'item' || type === 'unlock' || type === 'gear') {
      for (const [f, re] of NAME_RULES) if (re.test(name)) return WIKI(f);
      if (KIND_ICON[kind]) return WIKI(KIND_ICON[kind]);
      return WIKI('inventory');
    }
    if (type === 'object' || type === 'shortcut') return WIKI(TYPE_ICON[type]);
    // Everything else keeps the wiki icon it already has; a HITMAPS icon is swapped for the type's wiki icon.
    if (e.icon && /\/wiki\//.test(e.icon)) return e.icon.replace('assets/img/icons/wiki/', 'assets/icons/wiki/');
    return TYPE_ICON[type] ? WIKI(TYPE_ICON[type]) : WIKI('inventory');
  };
  // Rewrites the icons of rendered entity links (a.ref[data-ref] > img.ico) inside root to HG.linkIcon. Call after
  // inserting data HTML outside the map canvas; the link HTML from the data still carries HITMAPS icons.
  HG.wikiIcons = function (root) {
    root?.querySelectorAll?.('a.ref[data-ref] > img.ico').forEach((img) => {
      const src = HG.linkIcon(img.parentElement.dataset.ref);
      if (src && !img.src.endsWith(src)) img.setAttribute('src', src);
    });
    return root;
  };
  // ==== END HG.linkIcon ===================================================================================

  HG.esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  HG.fmt = (n) => Number(n).toLocaleString('en');
  HG.param = (k) => new URLSearchParams(location.search).get(k);
  HG.json = async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
  HG.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Stored progress (same keys as the current app, so an exported status stays compatible).
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
  HG.store = {
    done(unit, baseline = []) { return new Set([...read(`hg:${unit}:done`, []), ...baseline]); },
    setDone(unit, set) { localStorage.setItem(`hg:${unit}:done`, JSON.stringify([...set])); localStorage.setItem('hg:lastTick', JSON.stringify({ u: unit, at: Date.now() })); window.dispatchEvent(new CustomEvent('hg:ticks', { detail: unit })); },
    play(unit) { return read(`hg:${unit}:play`, null); },
    setPlay(unit, st) { localStorage.setItem(`hg:${unit}:play`, JSON.stringify(st)); localStorage.setItem('hg:last', unit); localStorage.setItem('hg:lastAt', String(Date.now())); },
    scope() { return localStorage.getItem('hg:scope') || 'm20'; },
    setScope(s) { localStorage.setItem('hg:scope', s); },
    last() { return localStorage.getItem('hg:last'); },
  };
  // Ticks made in another tab show up here too.
  window.addEventListener('storage', (e) => { if (e.key && /^hg:.*:done$/.test(e.key)) window.dispatchEvent(new CustomEvent('hg:ticks', { detail: e.key.split(':')[1] })); });

  const SECTIONS = [['play', 'Play', 'play.html'], ['challenges', 'Challenges', 'challenges.html'], ['unlocks', 'Unlocks', 'unlocks.html'],
    ['map', 'Map', 'map.html'], ['glossary', 'Glossary', 'glossary.html']];

  let home = null, drop = null, dropBtn = null;
  HG.home = async () => (home ??= await HG.json('data/home.json'));

  function closeDrop() { if (!drop) return; drop.remove(); drop = null; if (dropBtn) { dropBtn.setAttribute('aria-expanded', 'false'); dropBtn.focus({ preventScroll: true }); } dropBtn = null; }
  HG.closeDrop = closeDrop;
  HG.dropOpen = () => !!drop;
  function openDrop(btn, build) {
    const same = dropBtn === btn; closeDrop(); if (same) return;
    drop = document.createElement('div'); drop.className = 'drop'; drop.setAttribute('role', 'dialog');
    build(drop);
    document.body.append(drop);
    const r = btn.getBoundingClientRect();
    drop.style.left = `${Math.max(0, Math.min(r.left, innerWidth - drop.offsetWidth))}px`;
    dropBtn = btn; btn.setAttribute('aria-expanded', 'true');
    (drop.querySelector('input, a, button'))?.focus({ preventScroll: true });
  }
  document.addEventListener('pointerdown', (e) => { if (drop && !drop.contains(e.target) && !dropBtn?.contains(e.target)) closeDrop(); });

  // ---- Unit switcher: filterable, grouped by location, the current location's units first.
  function switcher(btn, ctx) {
    openDrop(btn, (d) => {
      d.innerHTML = `<span class="srch">${HG.lib('search')}<input type="search" placeholder="Filter missions and locations" aria-label="Filter units"></span><div class="scroll" role="listbox"></div>`;
      const box = d.querySelector('.scroll'), inp = d.querySelector('input');
      const sect = SECTIONS.find((s) => s[0] === ctx.section) ?? SECTIONS[0];
      const href = (id) => `${sect[2]}?u=${id}`;
      function fill() {
        // Accents folded and every typed word matched anywhere ("sgail" finds Isle of Sgàil, "pill whittleton" finds A Bitter Pill).
        const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const f = fold(inp.value.trim()), words = f.split(/\s+/).filter(Boolean);
        const units = home.units.filter((u) => !words.length || words.every((w) => fold(`${u.loc} ${u.mission} ${u.id}`).includes(w)));
        const here = ctx.unit ? home.units.find((u) => u.id === ctx.unit)?.loc : null;
        const groups = [];
        if (here && !f) groups.push([`This location: ${here}`, units.filter((u) => u.loc === here)]);
        for (const u of units) {
          if (here && !f && u.loc === here) continue;
          const g = groups.find((x) => x[0] === u.loc); if (g) g[1].push(u); else groups.push([u.loc, [u]]);
        }
        box.innerHTML = groups.map(([name, us]) => `<h3>${HG.esc(name)}</h3>` + us.map((u) =>
          `<a href="${href(u.id)}" data-u="${u.id}"${u.id === ctx.unit ? ' aria-current="page"' : ''}><span>${HG.esc(u.mission)}</span>${u.inPrototype ? '' : '<span class="tag">not in prototype</span>'}</a>`).join('')).join('')
          || '<p class="dim" style="padding:.9rem">No mission matches.</p>';
      }
      fill();
      inp.addEventListener('input', fill);
      inp.addEventListener('keydown', (e) => {
        const links = [...box.querySelectorAll('a')]; let i = links.findIndex((a) => a.classList.contains('kb'));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); links[i]?.classList.remove('kb');
          i = e.key === 'ArrowDown' ? Math.min(links.length - 1, i + 1) : Math.max(0, i - 1);
          links[i]?.classList.add('kb'); links[i]?.scrollIntoView({ block: 'nearest' });
        }
        if (e.key === 'Enter') { const a = links[Math.max(0, i)]; if (a) location.href = a.href; }
      });
    });
  }

  function menu(btn, items) {
    openDrop(btn, (d) => {
      d.style.width = '16rem';
      d.innerHTML = `<div class="scroll">${items.map((it, i) => it.href
        ? `<a href="${it.href}"${it.current ? ' aria-current="page"' : ''}>${HG.esc(it.label)}${it.key ? `<span class="key">${it.key}</span>` : ''}</a>`
        : `<button class="item" type="button" data-i="${i}">${HG.esc(it.label)}${it.key ? `<span class="key">${it.key}</span>` : ''}</button>`).join('')}</div>`;
      d.querySelectorAll('button[data-i]').forEach((b) => b.addEventListener('click', () => { closeDrop(); items[+b.dataset.i].run(); }));
    });
  }

  // ---- Top strip. One row, never wraps: brand · All maps · Achievements · unit switcher · sections · mastery badge · utility menu.
  HG.shell = async function (ctx) {
    await HG.home();
    const u = ctx.unit ? home.units.find((x) => x.id === ctx.unit) : null;
    const strip = document.getElementById('strip');
    const sec = (s) => `<a class="sec" href="${s[2]}${u ? `?u=${u.id}` : ''}"${ctx.section === s[0] ? ' aria-current="page"' : ''}>${s[1]}</a>`;
    strip.innerHTML =
      `<a class="brand" href="index.html"${ctx.section === 'home' ? ' aria-current="page"' : ''}><i></i><span class="bt">Mastery guide</span></a>` +
      `<a class="glob" href="index.html"${ctx.section === 'home' ? ' aria-current="page"' : ''}>All maps</a>` +
      `<a class="glob" href="achievements.html"${ctx.section === 'achievements' ? ' aria-current="page"' : ''}>Achievements</a>` +
      (u ? `<button class="unitsw" type="button" id="unitsw" aria-haspopup="dialog" aria-expanded="false" title="Switch mission (/)"><span><span class="lc">${HG.esc(u.loc)} </span><small>${HG.esc(u.mission)}</small></span><kbd>/</kbd></button>`
         : `<button class="unitsw" type="button" id="unitsw" aria-haspopup="dialog" aria-expanded="false" title="Switch mission (/)"><span>Pick a mission</span><kbd>/</kbd></button>`) +
      (u ? SECTIONS.map(sec).join('') : '') +
      `<button class="secmenu" type="button" id="secmenu" aria-haspopup="dialog" aria-expanded="false"><span>${HG.esc((SECTIONS.find((s) => s[0] === ctx.section) ?? ['', 'Menu'])[1])}</span><span class="caret"></span></button>` +
      '<span class="spacer"></span>' +
      (u && u.masteryLevel != null ? `<span class="badge" title="Mastery level of ${HG.esc(u.loc)}"><span class="bt">Mastery</span><span class="bnum"><b>${u.masteryLevel} / ${u.maxLevel}</b><span class="mtrack mini" aria-hidden="true">${Array.from({ length: u.maxLevel }, (_, k) => `<i${k < u.masteryLevel ? ' class="on"' : ''}></i>`).join('')}</span></span></span>` : '') +
      '<button type="button" id="utilmenu" aria-haspopup="dialog" aria-expanded="false" title="More">More<span class="caret"></span></button>';
    document.getElementById('unitsw').addEventListener('click', (e) => switcher(e.currentTarget, ctx));
    document.getElementById('secmenu').addEventListener('click', (e) => menu(e.currentTarget, [
      { label: 'All maps', href: 'index.html', current: ctx.section === 'home' }, { label: 'Achievements', href: 'achievements.html', current: ctx.section === 'achievements' },
      ...(u ? SECTIONS.map((s) => ({ label: s[1], href: `${s[2]}?u=${u.id}`, current: ctx.section === s[0] })) : []),
    ]));
    document.getElementById('utilmenu').addEventListener('click', (e) => menu(e.currentTarget, [
      { label: 'Export status', run: exportStatus }, { label: 'Keyboard keys', key: '?', run: keyHelp },
    ]));
    HG.unitInfo = u;
    if (u && u.masteryLevel != null) HG.refreshBadge();
    return u;
  };
  HG.openSwitcher = () => { const b = document.getElementById('unitsw'); if (b) switcher(b, HG.ctx ?? {}); };

  // ---- Status export / import (same JSON as the current app).
  let meta = null;
  // The mastery badge recounts from the ticks, the same way as the debrief and Unlocks (fix list 2, P5):
  // level = max(level at the profile sync, top level − ceil(XP still needed / XP per level)).
  HG.masteryFromTicks = async function (id) {
    const u = home?.units.find((x) => x.id === id); if (!u || u.masteryLevel == null) return null;
    meta ??= await HG.json('data/status-meta.json');
    const m = meta[id]; if (!m) return u.masteryLevel;
    const done = new Set([...read(`hg:${id}:done`, []), ...m.baseline]);
    const earned = [...done].filter((c) => !m.baseline.includes(c) && m.challenges[c]).reduce((a, c) => a + m.challenges[c].xp, 0);
    const left = Math.max(0, (m.xpNeeded ?? 0) - earned), max = u.maxLevel;
    if (!left) return max;
    return u.xpPerLevel ? Math.max(u.masteryLevel, max - Math.ceil(left / u.xpPerLevel)) : u.masteryLevel;
  };
  HG.refreshBadge = async function () {
    const u = HG.unitInfo, b = document.querySelector('#strip .badge'); if (!u || !b) return;
    const lv = await HG.masteryFromTicks(u.id); if (lv == null) return;
    b.querySelector('b').textContent = `${lv} / ${u.maxLevel}`;
    b.querySelectorAll('.mtrack i').forEach((i, k) => i.classList.toggle('on', k < lv));
  };
  window.addEventListener('hg:ticks', (e) => { if (e.detail === HG.unitInfo?.id) HG.refreshBadge(); });
  async function buildStatus() {
    meta ??= await HG.json('data/status-meta.json');
    const maps = {};
    for (const [id, m] of Object.entries(meta)) {
      const done = [...new Set([...read(`hg:${id}:done`, []), ...m.baseline])];
      const play = read(`hg:${id}:play`, null);
      const run = m.runs.find((r) => r.id === play?.run);
      const since = done.filter((c) => !m.baseline.includes(c) && m.challenges[c]);
      const unticked = m.baseline.filter((c) => !done.includes(c));
      const xp = since.reduce((a, c) => a + m.challenges[c].xp, 0);
      const name = (c) => ({ id: c, name: m.challenges[c].name, xp: m.challenges[c].xp, ...(m.challenges[c].reward ? { unlocks: m.challenges[c].reward } : {}) });
      maps[id] = {
        name: m.name, baseline: { asOf: m.asOf, masteryLevel: m.masteryLevel, xpNeededForMax: m.xpNeeded },
        position: run ? { phase: play.phase, run: run.title, step: play.phase === 'play' ? `${play.leg + 1}/${run.steps.length}: ${run.steps[play.leg]?.title}` : null } : null,
        completedSinceBaseline: since.map(name), challengeXpEarnedSinceBaseline: xp, xpStillNeededForMax: Math.max(0, m.xpNeeded - xp),
        itemsUnlockedSinceBaseline: since.filter((c) => m.challenges[c].reward).map((c) => m.challenges[c].reward),
        stillOpen: Object.keys(m.challenges).filter((c) => !done.includes(c)).map(name),
        ...(unticked.length ? { untickedFromBaseline: unticked } : {}), raw: { done, play },
      };
    }
    return { app: 'hitman-guide', exportedAt: new Date().toISOString(), page: location.pathname + location.search + location.hash, scope: HG.store.scope(), maps };
  }
  function dialog(html) {
    const d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = html; document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.showModal(); return d;
  }
  async function exportStatus() {
    const d = dialog(`<div class="body"><div class="kicker">Status</div><h2>Export or import your progress</h2><p class="dim small msg" style="margin-bottom:.5rem">This is your current status. Copy it and paste it to Claude.</p>
      <textarea spellcheck="false" aria-label="Status as JSON"></textarea></div>
      <div class="acts"><button class="btn primary block" data-a="copy">Copy</button><button class="btn block" data-a="dl">Download</button>
      <button class="btn block" data-a="imp">Import from box</button><button class="btn block" data-a="close">Close</button></div>`);
    const ta = d.querySelector('textarea'), msg = d.querySelector('.msg'), say = (t) => { msg.textContent = t; };
    ta.value = JSON.stringify(await buildStatus(), null, 2);
    d.querySelector('[data-a=copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(ta.value); say('Copied to the clipboard.'); } catch { ta.select(); say('Press Ctrl+C to copy.'); } });
    d.querySelector('[data-a=dl]').addEventListener('click', () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ta.value], { type: 'application/json' }));
      a.download = `hitman-guide-status-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href); say('Downloaded.');
    });
    d.querySelector('[data-a=imp]').addEventListener('click', () => {
      try {
        const j = JSON.parse(ta.value);
        if (j.app !== 'hitman-guide' || !j.maps) throw new Error('not a status export');
        for (const [id, m] of Object.entries(j.maps)) {
          if (Array.isArray(m.raw?.done)) localStorage.setItem(`hg:${id}:done`, JSON.stringify(m.raw.done));
          if (m.raw?.play) localStorage.setItem(`hg:${id}:play`, JSON.stringify(m.raw.play));
        }
        if (j.scope) HG.store.setScope(j.scope);
        say('Imported. Reloading.'); setTimeout(() => { location.hash = ''; location.reload(); }, 600);
      } catch (e) { say(`Could not import: ${e.message}. Paste a status export into the box first.`); }
    });
    d.querySelector('[data-a=close]').addEventListener('click', () => d.close());
  }
  HG.exportStatus = exportStatus;

  // ---- Key help. Pages register their keys; the shell adds its own.
  HG.keys = [['/', 'Switch mission'], ['?', 'This list'], ['Esc', 'Close']];
  function keyHelp() {
    if (document.querySelector('dialog.dlg.keyhelp')) return;
    const d = dialog(`<div class="body"><div class="kicker">Keyboard</div><h2>Keys</h2><dl class="keys">${HG.keys.map(([k, t]) =>
      `<dt>${k.split(' ').map(HG.kbd).join('')}</dt><dd>${HG.esc(t)}</dd>`).join('')}</dl></div>
      <div class="acts"><button class="btn block primary" data-a="close">Close</button></div>`);
    d.classList.add('keyhelp');
    d.querySelector('[data-a=close]').addEventListener('click', () => d.close());
  }
  HG.keyHelp = keyHelp;
  HG.typing = (e) => e.target.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey;
  HG.modalOpen = () => !!document.querySelector('dialog[open]');
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (drop) { e.preventDefault(); closeDrop(); } hideCard(); return; }
    if (HG.typing(e) || HG.modalOpen()) return;
    if (e.key === '/') { e.preventDefault(); HG.openSwitcher(); }
    else if (e.key === '?') { e.preventDefault(); keyHelp(); }
  });

  // ---- Hover cards on every a.ref[data-ref]. Pages set HG.cards and may set HG.cardPlace(rect) to steer placement.
  const card = document.createElement('div'); card.id = 'hovercard'; card.setAttribute('role', 'tooltip'); card.hidden = true;
  let showT = 0, hideT = 0, current = null;
  const touch = () => matchMedia('(hover: none)').matches;
  function show(a) {
    const id = a.dataset.ref, c = HG.cards?.[id];
    if (!c) return;
    current = a;
    if (!card.isConnected) document.body.append(card);
    card.className = `t-${c.type}`;
    card.innerHTML = (c.image ? `<img class="pic" src="${c.image}" alt="">` : '') +
      `<div class="b"><div class="ty"><img src="${HG.linkIcon(c)}" alt="">${HG.esc(c.typeLabel)}${c.kind ? ` · ${HG.esc(c.kind)}` : ''}</div>` +
      `<div class="nm">${HG.esc(c.name)}</div>${c.summary ? `<div>${HG.esc(c.summary)}</div>` : ''}` +
      (c.facts?.length ? `<ul>${c.facts.map((f) => `<li>${HG.esc(f)}</li>`).join('')}</ul>` : '') +
      `<div class="acts"><a href="${c.url}">Glossary entry</a></div></div>`;
    card.hidden = false;
    const r = a.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
    const pos = HG.cardPlace?.(r, w, h, a) ?? null;
    let left, top;
    if (pos) ({ left, top } = pos);
    else {
      left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
      top = r.bottom + 6; if (top + h + 8 > innerHeight) top = r.top > h + 12 ? r.top - h - 6 : Math.max(8, innerHeight - h - 8);
    }
    card.style.left = `${left}px`; card.style.top = `${top}px`;
    document.dispatchEvent(new CustomEvent('hg:ref', { detail: { id, pin: c.pin } }));
  }
  function hideCard() { if (card.hidden) return; card.hidden = true; current = null; document.dispatchEvent(new CustomEvent('hg:ref', { detail: { id: null } })); }
  HG.hideCard = hideCard;
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest?.('a.ref[data-ref]');
    if (a) { clearTimeout(hideT); clearTimeout(showT); if (current !== a) showT = setTimeout(() => show(a), 300); return; }
    if (e.target.closest?.('#hovercard')) { clearTimeout(hideT); return; }
    clearTimeout(showT); if (current) { clearTimeout(hideT); hideT = setTimeout(hideCard, 250); }
  });
  document.addEventListener('focusin', (e) => { const a = e.target.closest?.('a.ref[data-ref]'); if (a && e.target.matches(':focus-visible')) { clearTimeout(hideT); show(a); } });
  document.addEventListener('focusout', (e) => { if (e.target.closest?.('a.ref[data-ref]')) { hideT = setTimeout(hideCard, 250); } });
  // Touch: first tap opens the card, second tap follows the link.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a.ref[data-ref]');
    if (a && touch() && current !== a && HG.cards?.[a.dataset.ref]) { e.preventDefault(); show(a); }
    else if (!a && !e.target.closest?.('#hovercard')) hideCard();
  });
  window.addEventListener('scroll', () => { if (current) hideCard(); }, { passive: true, capture: true });

  // ---- Toast with optional Undo, placed by the page inside a host element (bottom of the detail column).
  HG.toast = function (host, text, undo) {
    let t = host.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); host.append(t); }
    t.innerHTML = `<span>${HG.esc(text)}</span>${undo ? `<button type="button" class="undo">${HG.lib('undo')}Undo</button>` : ''}`;
    if (undo) t.querySelector('.undo').addEventListener('click', () => { undo(); t.classList.remove('show'); });
    t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 4000);
  };

  // ---- Stub pages (Home, Challenges, Unlocks, Map, Glossary, Achievements): built in the next task.
  HG.stub = async function (section, title, what) {
    const unit = HG.param('u');
    HG.ctx = { section, unit };
    const u = await HG.shell({ section, unit });
    const main = document.getElementById('main');
    main.innerHTML = `<div class="stub"><div class="pagehead"><div class="box">${HG.icon(section) || ''}</div><div>
      <div class="kicker">${u ? `${HG.esc(u.loc)} · ${HG.esc(u.mission)}` : 'Hitman mastery guide'}</div><h1>${HG.esc(title)}</h1></div></div>
      <p><span class="tag warn">Built in the next task</span></p><p class="dim">${HG.esc(what)}</p><div id="stubextra"></div></div>`;
    return { u, main, extra: document.getElementById('stubextra') };
  };
})();
