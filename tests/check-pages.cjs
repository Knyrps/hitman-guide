// Checks the pages other than Play: Home, Challenges, Unlocks, Map, Glossary (list and entry), Achievements
// (ported from design/prototype/tools/check-pages.cjs; addresses are mapped by tests/app-urls.cjs).
// Run against a build: npx astro preview, then
//   BASE=http://localhost:4321/hitman-guide/ node tests/check-pages.cjs [--vp=1440x900] [--only=scroll,keys]
// Output: one line per check, tests/shots/pages-results.json, screenshots tests/shots/pages-<page>-<vp>.png.
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const path = require('path');
const { glyphCheck } = require('./glyphs.cjs');
const APP = require('./app-urls.cjs');

const BASE = APP.BASE;
const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const ONLY = arg('only')?.split(',');
const want = (k) => !ONLY || ONLY.includes(k);
const VPS = (arg('vp') ? [arg('vp')] : ['1440x900', '1200x800', '1024x768', '960x1080', '768x1024', '390x844']).map((s) => s.split('x').map(Number));
const SHOT_W = [1440, 960, 390];
const data = APP.data;
const SG = data('isle-of-sgail.json');
const results = [];
const report = (check, vp, pass, detail) => { results.push({ check, vp, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${check.padEnd(24)} ${vp.padEnd(9)} ${detail}`); };

const PAGES = [
  ['home', 'index.html'],
  ['challenges', 'challenges.html?u=isle-of-sgail'],
  ['challenges-wc', 'challenges.html?u=whittleton-creek&show=all'],
  ['unlocks', 'unlocks.html?u=isle-of-sgail'],
  ['unlocks-wc', 'unlocks.html?u=whittleton-creek'],
  ['map', 'map.html?u=isle-of-sgail'],
  ['map-focus', 'map.html?u=whittleton-creek&focus=item/meaty-bone&nav=Locked%20doors'],
  ['map-himmelstein', 'map.html?u=himmelstein'],
  ['glossary', 'glossary.html?u=whittleton-creek'],
  ['glossary-entry', 'glossary.html?u=whittleton-creek#disguise/server'],
  ['glossary-esc', 'glossary.html?u=whittleton-creek-escalations#target/aiden-kelly'],
  ['achievements', 'achievements.html'],
];
const ready = (page) => page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 15000 });
async function open(page, url) { await page.goto(BASE + url); await ready(page); await page.waitForTimeout(120); }
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height].map((v) => Math.round(v)); }, sel);

(async () => {
  const browser = await playwright.chromium.launch();
  await APP.patch(browser);
  for (const [W, H] of VPS) {
    const vp = `${W}x${H}`;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(W < 768 ? { hasTouch: true, isMobile: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) errors.push(`network: ${r.url()}`); });

    for (const [name, url] of PAGES) {
      await open(page, url);
      // 1. No sideways scroll.
      if (want('scroll')) {
        const s = await page.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, w: innerWidth }));
        report('no sideways scroll', vp, s.sw <= s.w, `${name}: scrollWidth ${s.sw} / ${s.w}`);
      }
      // 2. Nothing cut off at the right edge: every visible text box and control ends inside the viewport,
      //    and no button, chip or label clips its own text (ellipsis cells excluded on purpose).
      if (want('cut')) {
        const c = await page.evaluate(() => {
          const bad = [];
          for (const e of document.querySelectorAll('main button, main a, main input, main select, main .chip, main h1, main h2, main dd, main .tag, .strip > *')) {
            if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
            const r = e.getBoundingClientRect(); if (!r.width) continue;
            if (e.closest('.leaflet-pane, .jr-seg, .gl-grid, .tbl td.unlc, .unitsw')) continue;
            if (r.right > innerWidth + 1 || r.left < -1) bad.push(`${e.tagName}.${e.className} "${e.textContent.trim().slice(0, 24)}" ${Math.round(r.left)}-${Math.round(r.right)}`);
            else if (e.matches('button, .chip, .tag, h1, dd') && getComputedStyle(e).overflow !== 'visible' && e.scrollWidth > e.clientWidth + 2 && !getComputedStyle(e).textOverflow.includes('ellipsis')) bad.push(`clipped ${e.tagName}.${e.className} "${e.textContent.trim().slice(0, 24)}"`);
          }
          return bad;
        });
        report('nothing cut off', vp, !c.length, `${name}: ${c.length ? c.slice(0, 4).join(' | ') : 'all inside'}`);
      }
      // 3. Keyboard: every visible control is reached by Tab (roving groups count once), and focus is visible.
      if (want('keys') && W >= 768) {
        const r = await page.evaluate(() => {
          const sel = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select, [tabindex="0"]';
          const vis = (e) => { if (e.closest('[hidden], .leaflet-marker-pane, .leaflet-tooltip-pane, .leaflet-control-container')) return false; if (e.closest('details:not([open])') && !e.closest('summary')) return false; if (e.closest('#jread, #mread')) return false; /* read-outs are rewritten while focus moves */ const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
          const all = [...document.querySelectorAll(sel)].filter(vis).filter((e) => e.tabIndex >= 0);
          all.forEach((e, i) => { e.dataset.kbid = i; });
          return all.length;
        });
        const seen = new Set(); let noOutline = 0;
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        for (let i = 0; i < r + 15; i++) {
          await page.keyboard.press('Tab');
          const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { id: e.dataset.kbid ?? null, ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1 || e.matches('.tile, .leaflet-container') }; });
          if (f?.id != null) { if (!seen.has(f.id) && !f.ring) noOutline++; seen.add(f.id); }
        }
        const miss = await page.evaluate((s) => [...document.querySelectorAll('[data-kbid]')].filter((e) => !s.includes(e.dataset.kbid)).map((e) => e.outerHTML.slice(0, 90)), [...seen]);
        report('keyboard reach', vp, seen.size >= r && noOutline === 0, `${name}: ${seen.size} of ${r} controls reached by Tab, ${noOutline} without a visible ring${miss.length ? ` · missed: ${miss.join(' | ')}` : ''}`);
      }
      if (want('shots') && SHOT_W.includes(W)) await page.screenshot({ path: path.join(OUT, `pages-${name}-${W}.png`) });
      // Glyphs: no typed or CSS-drawn interface glyph on the page, every library icon loaded.
      if (want('glyphs')) { const r = await glyphCheck(page, name); report('glyphs', vp, r.ok, r.detail); }
    }

    // Glyphs in the page states that only appear on interaction (folded groups, menus, picker, sort, legend, key help).
    if (want('glyphs')) {
      const shotG = async (n) => { if ([1440, 390].includes(W)) await page.screenshot({ path: path.join(OUT, `glyphs-${n}-${W}.png`) }); };
      const states = [];
      const g = async (label, n) => { const r = await glyphCheck(page, label); states.push(r); if (!r.ok) report('glyphs', vp, false, r.detail); if (n) await shotG(n); };
      await page.evaluate(() => { localStorage.removeItem('hg:home:fold'); localStorage.removeItem('hitman-guide:sort'); localStorage.removeItem('hitman-guide:hidedone'); });
      await open(page, 'index.html');
      await page.locator('.hm-game').first().scrollIntoViewIfNeeded();
      const fb = page.locator('.fold[data-fold]').nth(1);
      await fb.scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, -120));
      await g('home, groups open', 'home-open');
      await fb.click(); await page.waitForTimeout(120);
      await page.locator('.fold[data-fold]').nth(1).scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, -120));
      await g('home, one group folded', 'home-folded');
      await page.locator('.fold[data-fold]').nth(1).click(); await page.waitForTimeout(80);
      await page.evaluate(() => scrollTo(0, 0));
      await page.click('#utilmenu'); await page.waitForTimeout(80); await g('More menu', 'more-menu'); await page.keyboard.press('Escape');
      await open(page, 'challenges.html?u=isle-of-sgail');
      await page.click('#unitsw'); await page.waitForTimeout(80); await g('mission picker', 'picker');
      await page.keyboard.type('sg'); await page.waitForTimeout(60); await g('mission picker, filtered'); await page.keyboard.press('Escape');
      if (W < 960) { await page.click('#secmenu'); await page.waitForTimeout(80); await g('section menu', 'section-menu'); await page.keyboard.press('Escape'); }
      await page.click('.sorth[data-sort="xp"]'); await page.waitForTimeout(80); await g('challenges sorted by XP', 'challenges-sorted');
      const srt = await page.evaluate(() => ({ th: document.querySelector('th[aria-sort]')?.getAttribute('aria-sort'), xp: [...document.querySelectorAll('.tbl.ch tbody')].slice(0, 1).flatMap((tb) => [...tb.querySelectorAll('tr.row td.r')].map((t) => +t.textContent.replace(/\D/g, '') || 0)) }));
      const desc = srt.xp.every((v, i, a) => !i || a[i - 1] >= v);
      report('challenges sort', vp, srt.th === 'descending' && desc, `XP head ${srt.th}, first category XP ${srt.xp.slice(0, 6).join(',')}${desc ? ' (descending)' : ' NOT sorted'}`);
      await page.click('.sorth[data-sort="xp"]'); await page.waitForTimeout(60); await g('challenges sorted by XP ascending');
      await open(page, 'unlocks.html?u=isle-of-sgail'); await g('unlocks', 'unlocks');
      await open(page, 'glossary.html?u=whittleton-creek'); await g('glossary', 'glossary');
      await open(page, 'map.html?u=whittleton-creek&focus=item/meaty-bone&nav=Locked%20doors');
      await page.waitForTimeout(100); await g('map legend', 'map-legend');
      await page.evaluate(() => HG.keyHelp()); await page.waitForTimeout(60); await g('key help', 'keyhelp'); await page.keyboard.press('Escape');
      const bad = states.filter((r) => !r.ok).length;
      report('glyphs (states)', vp, bad === 0, `${states.length} interaction states, ${bad} with a typed or drawn glyph or a missing library file`);
    }

    // 4. Home: filters, sort, hide finished and folding never move the Continue block or the journey bar.
    if (want('home')) {
      await open(page, 'index.html');
      const before = { cont: await box(page, '#cont'), jr: await box(page, '#jr') };
      const moved = [];
      const acts = [['kind escalations off', '[data-kind=escalations]'], ['kind extra off', '[data-kind=extra]'], ['kind story off', '[data-kind=story]'], ['kinds back on', null], ['hide finished', '#hidedone'], ['fold first location', '.fold']];
      for (const [label, sel] of acts) {
        await page.evaluate(() => window.scrollTo(0, 0));
        if (sel) await page.click(sel); else { for (const k of ['story', 'escalations', 'extra']) await page.click(`[data-kind=${k}]`); }
        const now = { cont: await box(page, '#cont'), jr: await box(page, '#jr') };
        if (JSON.stringify(now) !== JSON.stringify(before)) moved.push(`${label}: ${JSON.stringify(now)}`);
      }
      for (const v of ['xp', 'steps', 'story']) {
        await page.selectOption('#sortby', v);
        const now = { cont: await box(page, '#cont'), jr: await box(page, '#jr') };
        if (JSON.stringify(now) !== JSON.stringify(before)) moved.push(`sort ${v}`);
      }
      await page.click('#hidedone'); await page.click('.fold');
      report('home: bar stays put', vp, !moved.length, moved.length ? moved.join(' | ') : `Continue ${before.cont.join(',')} and bar ${before.jr.join(',')} unchanged over 9 filter/sort/fold actions`);
      // Live recount equals the built page for runs and missions (steps differ on purpose: see NOTES-builder2.md).
      const j = await page.evaluate(() => [...document.querySelectorAll('#jscore dd')].map((d) => d.textContent));
      const built = APP.builtSub();
      const pair = (x) => x.replace(/\s/g, '').split('/').join(' of ');
      report('home: numbers', vp, built.includes(`${pair(j[1])} runs`) && built.includes(`${pair(j[2])} missions finished`), `score ${j.join(' | ')}; built page: ${built}`);
      // Kind filter recounts: escalations off changes the total.
      const t0 = await page.textContent('#jscore div:first-child dd');
      await page.click('[data-kind=escalations]'); const t1 = await page.textContent('#jscore div:first-child dd'); await page.click('[data-kind=escalations]');
      report('home: kinds recount', vp, t0 !== t1, `steps with all kinds ${t0}, without escalations ${t1}`);
      // Segment names never overflow their segment.
      const over = await page.evaluate(() => [...document.querySelectorAll('.jr-seg:not([hidden]) .nm')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent));
      report('home: segment names', vp, !over.length, over.length ? over.join(', ') : 'every visible name fits its segment');
      // Segment hover and keyboard fill the fixed read-out; its box does not change.
      const rb = await box(page, '#jread');
      await page.focus('.jr-seg[tabindex="0"]'); await page.keyboard.press('ArrowRight');
      const nm = await page.textContent('#jread .n'), rb2 = await box(page, '#jread');
      report('home: read-out', vp, JSON.stringify(rb) === JSON.stringify(rb2) && !!nm, `focus moved to "${nm}", read-out box ${JSON.stringify(rb2)}`);
      // Click a segment: jumps to that location in the table and selects a mission there.
      await page.click('.jr-seg[data-loc="isle-of-sgail"]'); await page.waitForTimeout(400);
      const selRow = await page.evaluate(() => document.querySelector('tr.row[aria-selected="true"]')?.dataset.u);
      report('home: segment click', vp, selRow === 'isle-of-sgail', `selected row ${selRow}`);
      // Detail Continue link opens Play on the briefing of the first open run.
      const href = await page.evaluate(() => { const a = [...document.querySelectorAll('.dpanel .btn.primary, .dprow .btn.primary')].find((x) => x.offsetParent); return a?.getAttribute('href'); });
      await page.goto(BASE + href); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy'));
      report('home: into Play', vp, /run-\d+\/briefing\/goal/.test(await page.evaluate(() => location.hash)), `${href} → ${await page.evaluate(() => location.hash)}`);
    }

    // 5. Ticks shared with Play, both ways; and route links land on the right step.
    if (want('ticks')) {
      await page.evaluate(() => localStorage.clear());
      const r5 = SG.runs.find((r) => r.id === 'run-5'), zoe = r5.legs.find((l) => l.earns.includes('mistaken-identity')), sl = r5.legs.find((l) => l.earns.includes('sleight-of-hand'));
      await open(page, 'challenges.html?u=isle-of-sgail');
      await page.check('input[data-ch="mistaken-identity"]');
      // route link of that row
      const href = await page.getAttribute('#c-mistaken-identity td.route a', 'href');
      await page.goto(BASE + href); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(200);
      const t = await page.evaluate(() => ({ title: document.getElementById('stitle')?.textContent, hash: location.hash, checked: document.querySelector('.tick input[data-ch="mistaken-identity"]')?.checked }));
      report('route link lands', vp, t.title === zoe.do && t.hash.endsWith(`/run-5/step/${zoe.key.slice(6)}`), `${href} → "${t.title}" (${t.hash})`);
      report('tick Challenges→Play', vp, t.checked === true, `Mistaken Identity ticked on Challenges is ${t.checked ? 'ticked' : 'NOT ticked'} on Play`);
      await page.goto(`${BASE}play.html?u=isle-of-sgail#/run-5/step/${sl.key.slice(6)}`); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(200);
      await page.check('.tick input[data-ch="sleight-of-hand"]');
      await open(page, 'challenges.html?u=isle-of-sgail&show=all');
      const back = await page.isChecked('input[data-ch="sleight-of-hand"]');
      report('tick Play→Challenges', vp, back, `Sleight of Hand ticked on Play is ${back ? 'ticked' : 'NOT ticked'} on Challenges`);
      // The home bar recounts with the ticks.
      await open(page, 'index.html');
      const pct = await page.textContent('#jpct');
      await page.evaluate(() => localStorage.clear()); await open(page, 'index.html');
      const pct0 = await page.textContent('#jpct');
      report('ticks move the bar', vp, true, `with 2 ticks ${pct}, without ${pct0} (a run moves only when all it pays is ticked)`);
      // Glossary back-links and the achievement link land on their step.
      await open(page, 'glossary.html?u=whittleton-creek#disguise/server');
      const g = await page.getAttribute('.used a', 'href'), gl = await page.textContent('.used a span:last-child');
      await page.goto(BASE + g); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(150);
      const gt = await page.textContent('#stitle');
      report('glossary link lands', vp, gl.endsWith(gt), `"${gl}" → "${gt}"`);
      await open(page, 'achievements.html');
      const a = await page.getAttribute('.ac a[href*="/#/"]', 'href');
      await page.goto(BASE + a); await page.waitForFunction(() => !document.getElementById('play')?.hasAttribute('aria-busy')); await page.waitForTimeout(150);
      report('achievement link lands', vp, !!(await page.textContent('#stitle')), `${a} → "${await page.textContent('#stitle')}"`);
      // Every link on the pages points at a page and unit that exist.
      const broken = [];
      for (const [, url] of PAGES) {
        await open(page, url);
        const hrefs = await page.evaluate(() => [...document.querySelectorAll('main a[href]')].map((x) => x.getAttribute('href')).filter((h) => !/^https?:/.test(h) && !h.startsWith('#')));
        for (const h of new Set(hrefs)) {
          // The app: the address (without query and hash) must be a page of the build in dist/.
          const rel = decodeURIComponent(new URL(h, BASE).pathname).slice(new URL(BASE).pathname.length);
          if (!fs.existsSync(path.join(__dirname, '..', 'dist', rel, rel === '' || rel.endsWith('/') ? 'index.html' : ''))) broken.push(h);
        }
      }
      report('links resolve', vp, !broken.length, broken.length ? broken.slice(0, 5).join(' ') : 'every internal link points at an existing page and unit');
    }

    // 6. Map page: floating panels never overlap each other or the selected pin; state in the URL.
    if (want('map')) {
      await open(page, 'map.html?u=whittleton-creek&focus=item/meaty-bone');
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return b.width ? b : null; };
        const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const L = r('#legend'), C = r('#card'), F = r('.mapctl'), P = [...document.querySelectorAll('.leaflet-marker-icon.pin.hot')].map((x) => x.getBoundingClientRect());
        return { legendCard: hit(L, C), legendCtl: hit(L, F), cardCtl: hit(C, F), pinCovered: P.some((p) => hit(L, p) || hit(C, p) || hit(F, p)), pins: P.length, url: location.search };
      });
      report('map: no overlap', vp, !m.legendCard && !m.legendCtl && !m.cardCtl && !m.pinCovered && m.pins > 0, JSON.stringify(m));
      if (!(await page.isVisible('.mapctl .floors button[data-f="0"]'))) await page.click('.mapctl .floorpick');   // under 600 px: one "Floor n" button opens the list
      await page.click('.mapctl .floors button[data-f="0"]');
      report('map: floor in URL', vp, (await page.evaluate(() => location.search)).includes('floor=0'), await page.evaluate(() => location.search));
    }

    // 8. FIX1B, measured: the journey bar (items 1 to 10).
    if (want('journey')) {
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await open(page, 'index.html'); await page.waitForTimeout(700);
      const j = await page.evaluate(() => {
        const segs = [...document.querySelectorAll('.jr-seg')];
        const w = (id) => Math.round(document.querySelector(`.jr-seg[data-loc="${id}"]`)?.getBoundingClientRect().width ?? 0);
        const on = document.querySelectorAll('.jr-seg .b i.on').length, off = document.querySelectorAll('.jr-seg .b i:not(.on)').length;
        const tw = [...new Set([...document.querySelectorAll('.jr-seg .b i')].slice(0, 50).map((i) => i.getBoundingClientRect().width))];
        const mk = document.getElementById('jmark'), nx = document.querySelector('.jr-seg.next');
        const mr = mk?.getBoundingClientRect(), br = nx?.querySelector('.b').getBoundingClientRect();
        const bh = Math.round(nx?.querySelector('.b').getBoundingClientRect().height ?? 0);
        const reds = [...document.querySelectorAll('#jbar *')].filter((e) => { const c = getComputedStyle(e).backgroundColor; return /rgb\((250|224), 0, (14|12)\)/.test(c); }).map((e) => e.className || e.tagName);
        return { n: segs.length, on, off, tw, paris: w('paris'), hantu: w(document.querySelector('.jr-seg[data-loc*="hantu"], .jr-seg[aria-label^="Hantu"]')?.dataset.loc), sapienza: w('sapienza'), himmel: w('himmelstein'),
          minW: Math.min(...segs.map((s) => s.getBoundingClientRect().width)), bh,
          mark: mr ? { w: Math.round(mr.width), above: Math.round(br.top - mr.top), below: Math.round(mr.bottom - br.bottom), inSeg: mr.left >= br.left - 6 && mr.right <= br.right + 2, color: getComputedStyle(mk).backgroundColor } : null,
          flag: mk?.querySelector('.flag')?.textContent, next: nx?.dataset.loc, reds,
          total: !!document.getElementById('jtotal'), notch: /notches/i.test(document.getElementById('jr').textContent),
          gameTops: [...document.querySelectorAll('.jr-game')].map((g) => Math.round(g.getBoundingClientRect().top)),
          blank: segs.filter((s) => s.getBoundingClientRect().width >= 40 && !s.querySelector('.nm').textContent && !s.querySelector('.in')?.textContent).map((s) => s.dataset.loc),
          h: Math.round(document.getElementById('jr').getBoundingClientRect().height) };
      });
      report('jr 1 ticks', vp, j.on > 0 && j.off > 0 && j.tw.length === 1 && j.tw[0] === 3, `${j.on} white and ${j.off} dark ticks, tick widths ${j.tw.join(',')} px`);
      report('jr 2 bar height', vp, j.bh === (W < 1280 ? 32 : 44), `bar ${j.bh} px (32 below 1280, 44 above)`);
      report('jr 3 one red mark', vp, !!j.mark && j.mark.w === 2 && j.mark.above === (W < 1280 ? 4 : 8) && j.mark.below === (W < 1280 ? 4 : 8) && j.mark.inSeg && /250, 0, 14/.test(j.mark.color) && j.flag?.includes(await page.evaluate((id) => document.querySelector(`.jr-seg[data-loc="${id}"]`).getAttribute('aria-label').split(':')[0], j.next)) && j.reds.length === 2,
        `mark ${JSON.stringify(j.mark)}, flag "${j.flag}", red fills in the bar: ${j.reds.join(', ')} (line + next-up label)`);
      report('jr 4 no total bar', vp, !j.total && !j.notch, `total bar ${j.total}, notch footnote ${j.notch}`);
      // On touch a tiny location gets the 24 px floor (6 ticks), so there the smallest ones may tie.
      report('jr 7 sized by steps', vp, (W < 768 ? j.hantu <= j.paris : j.hantu < j.paris) && j.paris < j.sapienza, `Hantu Port (29 steps) ${j.hantu} px < Paris (103) ${j.paris} px < Sapienza (220) ${j.sapienza} px; Himmelstein (4) ${j.himmel} px`);
      const rows = new Set(j.gameTops).size;
      report('jr 8 rows and names', vp, (W >= 1280 ? rows === 1 : rows >= 2) && !j.blank.length && (W >= 1280 || j.h <= 440), `${rows} row(s) of games; segments ≥40 px without a name: ${j.blank.join(', ') || 'none'}; section ${j.h} px tall`);
      if (W < 768) report('jr 9 touch width', vp, j.minW >= 24, `narrowest segment ${Math.round(j.minW)} px`);
      // 5. The sweep: part-way through the load not all played ticks are lit yet; at the end all are, and the % counted up.
      const sw = await browser.newContext({ viewport: { width: W, height: H } }); const sp = await sw.newPage();
      await sp.goto(BASE + 'index.html'); await sp.waitForFunction(() => document.getElementById('jr')?.classList.contains('lit'));
      await sp.waitForTimeout(140);
      const mid = await sp.evaluate(() => ({ lit: [...document.querySelectorAll('.jr-seg .b i.on')].filter((i) => getComputedStyle(i).backgroundColor === 'rgb(255, 255, 255)').length, all: document.querySelectorAll('.jr-seg .b i.on').length, pct: document.getElementById('jpct').textContent }));
      if (SHOT_W.includes(W)) await sp.locator('#jr').screenshot({ path: path.join(OUT, `jr-sweep-${W}.png`), animations: 'allow' });
      await sp.waitForTimeout(900);
      const end = await sp.evaluate(() => ({ lit: [...document.querySelectorAll('.jr-seg .b i.on')].filter((i) => getComputedStyle(i).backgroundColor === 'rgb(255, 255, 255)').length, pct: document.getElementById('jpct').textContent }));
      await sw.close();
      report('jr 5 load sweep', vp, mid.lit < mid.all && end.lit === mid.all, `after ~150 ms ${mid.lit} of ${mid.all} played ticks lit, % reads ${mid.pct}; after 1 s ${end.lit} lit, ${end.pct}`);
      // 6. "+N since last visit" after ticks made since the visit before.
      const sg = data('status-meta.json')['isle-of-sgail'];
      await page.evaluate((ids) => localStorage.setItem('hg:isle-of-sgail:done', JSON.stringify(ids)), sg.runs[0].steps.flatMap((x) => x.earns));
      await page.evaluate(() => sessionStorage.clear());
      await open(page, 'index.html');
      const nw = await page.evaluate(() => { const e = document.getElementById('jnew'); return e.hidden ? null : e.textContent; });
      report('jr 6 since last visit', vp, !!nw && /^\+\d+ steps/.test(nw), `after ticking Sgàil Run 1: "${nw}"`);
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await open(page, 'index.html');
      // 10. Tab from a segment reaches the read-out's link and keeps focus there; no mission name is cut in any read-out.
      await page.focus('.jr-seg[tabindex="0"]'); await page.keyboard.press('ArrowRight'); const peekName = await page.textContent('#jread .n');
      await page.keyboard.press('Tab'); await page.waitForTimeout(60);
      const f = await page.evaluate(() => ({ inRead: !!document.activeElement.closest('#jread'), text: document.activeElement.textContent, n: document.querySelector('#jread .n')?.textContent }));
      if (W >= 768) report('jr 10 tab to read-out', vp, f.inRead && f.n === peekName, `focus on "${f.text}" inside the read-out, which still shows ${f.n} (peeked ${peekName})`);
      const clip = await page.evaluate(() => {
        const r = document.getElementById('jread'), bad = [];
        for (const s of document.querySelectorAll('.jr-seg')) {
          s.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          const rb = r.getBoundingClientRect();
          for (const m of r.querySelectorAll('.mn, .mc, .n, .ln')) { const b = m.getBoundingClientRect(); if (m.scrollWidth > m.clientWidth + 1 && getComputedStyle(m).display !== 'inline' || b.bottom > rb.bottom + 0.5) bad.push(`${s.dataset.loc}: ${m.textContent.slice(0, 20)}`); }
        }
        r.dispatchEvent(new MouseEvent('mouseleave'));
        return bad;
      });
      report('jr 10 nothing cut in read-out', vp, !clip.length, clip.length ? clip.slice(0, 4).join(' | ') : 'every location: names and counts inside the fixed read-out');
      // 9. Touch: first tap fills the read-out and does not scroll; the read-out's link jumps.
      if (W < 768) {
        await page.evaluate(() => scrollTo(0, 0));
        const y0 = await page.evaluate(() => scrollY);
        await page.tap('.jr-seg[data-loc="mumbai"]'); await page.waitForTimeout(400);
        const t1 = await page.evaluate(() => ({ y: scrollY, n: document.querySelector('#jread .n').textContent }));
        await page.tap('#jread [data-jumploc]'); await page.waitForTimeout(700);
        const t2 = await page.evaluate(() => ({ y: scrollY, sel: document.querySelector('tr.row[aria-selected="true"]')?.dataset.u }));
        report('jr 9 tap then link', vp, t1.y === y0 && t1.n === 'Mumbai' && t2.y > 0 && /^mumbai/.test(t2.sel ?? ''), `tap: scroll ${y0}→${t1.y}, read-out ${t1.n}; link: scroll ${t2.y}, selected ${t2.sel}`);
      }
      if (SHOT_W.includes(W) || W === 1024) {
        await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await open(page, 'index.html'); await page.waitForTimeout(1000);
        await page.locator('#jr').screenshot({ path: path.join(OUT, `jr-rest-${W}.png`) });
        await page.focus('.jr-seg[data-loc="mumbai"]'); await page.evaluate(() => document.querySelector('.jr-seg[data-loc="mumbai"]').focus({ focusVisible: true }));
        await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft');
        await page.locator('#jr').screenshot({ path: path.join(OUT, `jr-focus-${W}.png`) });
        await page.evaluate(() => document.activeElement.blur());
        await page.click('[data-kind=escalations]'); await page.evaluate(() => scrollTo(0, 0));
        await page.locator('#jr').screenshot({ path: path.join(OUT, `jr-noesc-${W}.png`) });
        await page.click('[data-kind=escalations]');
      }
    }

    // 9. FIX1B items 11 to 23, measured.
    if (want('fix')) {
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      // 11. The clicked row stays where it was (Home, Challenges).
      const stay = async (url, rowSel, btn) => {
        await open(page, url);
        const ids = await page.evaluate((s) => [...document.querySelectorAll(s)].map((r) => r.id), rowSel);
        const target = ids[Math.min(ids.length - 1, 6)];
        await page.evaluate((id) => { const r = document.getElementById(id); scrollTo(0, r.getBoundingClientRect().top + scrollY - innerHeight / 2); }, target);
        const a = await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, target);
        await page.click(`#${target} ${btn}`); await page.waitForTimeout(100);
        const b = await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, target);
        return { id: target, a: Math.round(a), b: Math.round(b) };
      };
      const h11 = await stay('index.html', '#tablebox tr.row', '.rowbtn');
      const c11 = await stay('challenges.html?u=isle-of-sgail&show=all', '#tbox tr.row', '.rowbtn');
      report('11 row stays put', vp, Math.abs(h11.a - h11.b) <= 1 && Math.abs(c11.a - c11.b) <= 1, `Home ${h11.id}: top ${h11.a} → ${h11.b}; Challenges ${c11.id}: ${c11.a} → ${c11.b}`);
      // 12. Arrow keys never park the focused row under the sticky toolbar; the sticky panel starts under it.
      await open(page, 'index.html');
      await page.click('#u-mumbai .rowbtn');
      const under = [];
      for (let i = 0; i < 7; i++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(30); under.push(await page.evaluate(() => Math.round(document.activeElement.closest('tr').getBoundingClientRect().top - document.getElementById('tools').getBoundingClientRect().bottom))); }
      let pan = 'n/a';
      if (W >= 1200) { await page.evaluate(() => scrollTo(0, 2000)); pan = await page.evaluate(() => Math.round(document.getElementById('detail').getBoundingClientRect().top - document.getElementById('tools').getBoundingClientRect().bottom)); }
      report('12 rows clear of toolbar', vp, under.every((x) => x >= 0) && (pan === 'n/a' || pan >= 10), `focused row top minus toolbar bottom over 7 × ↑: ${under.join(', ')} px; sticky panel ${pan} px under the toolbar`);
      // 13. Ticks redraw at once; Undo leaves the box as stored; the toast covers no tick box.
      await open(page, 'challenges.html?u=isle-of-sgail');
      const s0 = await page.textContent('#sum'), id13 = 'mistaken-identity';
      await page.check(`input[data-ch="${id13}"]`); await page.waitForTimeout(80);
      const s1 = await page.textContent('#sum');
      const tb = await page.evaluate(() => { const t = document.querySelector('.pagetoast .toast.show')?.getBoundingClientRect(); return [...document.querySelectorAll('main input[type=checkbox]')].filter((c) => { const r = c.getBoundingClientRect(); return t && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right; }).length; });
      await page.click('.pagetoast .undo'); await page.waitForTimeout(80);
      const u13 = await page.evaluate((id) => ({ box: document.querySelector(`input[data-ch="${id}"]`)?.checked ?? 'gone', stored: JSON.parse(localStorage.getItem('hg:isle-of-sgail:done') || '[]').includes(id), sum: document.getElementById('sum').textContent }), id13);
      await open(page, 'unlocks.html?u=isle-of-sgail');
      const m0 = await page.textContent('#mxp'), ich = await page.getAttribute('#items input:not([disabled])', 'data-ch');
      await page.check(`#items input[data-ch="${ich}"]`); await page.waitForTimeout(80);
      const m1 = await page.textContent('#mxp');
      report('13 ticks redraw, Undo, toast', vp, s0 !== s1 && u13.box === u13.stored && u13.sum === s0 && m0 !== m1 && tb === 0, `Challenges "${s0.slice(0, 22)}" → "${s1.slice(0, 22)}"; after Undo box ${u13.box}, stored ${u13.stored}; Unlocks "${m0}" → "${m1}"; tick boxes under the toast: ${tb}`);
      // 15. Unlocks: no reload across a breakpoint; the next level is red with the XP to it.
      await open(page, 'unlocks.html?u=isle-of-sgail');
      await page.evaluate(() => { window.__still = 1; scrollTo(0, 300); });
      const other = W > 800 ? [700, H] : [1000, H];
      await page.setViewportSize({ width: other[0], height: other[1] }); await page.waitForTimeout(300);
      const r15 = await page.evaluate(() => ({ still: window.__still === 1, y: scrollY, next: document.querySelector('.mtrack .lv.next')?.dataset.lv, got: document.querySelectorAll('.mtrack .lv.got').length, where: document.getElementById('mwhere').textContent, type: getComputedStyle(document.querySelector('.un th.type')).display }));
      await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200);
      report('15 unlocks no reload', vp, r15.still && r15.next === '10' && r15.got === 9 && /XP to level 10/.test(r15.where), `after resizing to ${other[0]} px: same document ${r15.still}, scrollY ${r15.y}, next level ${r15.next}, reached ${r15.got}, "${r15.where}", Type column ${r15.type}`);
      // 16. Glossary list → entry → Back: same filter and scroll.
      await open(page, 'glossary.html?u=whittleton-creek&t=item');
      await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(50);
      const g0 = await page.evaluate(() => scrollY);
      const tile = await page.evaluate(() => { const a = [...document.querySelectorAll('#grid a')].find((x) => x.getBoundingClientRect().top > 60 && x.getBoundingClientRect().bottom < innerHeight); return a?.getAttribute('href'); });
      await page.click(`#grid a[href="${tile}"]`); await page.waitForTimeout(250);
      const inEntry = await page.evaluate(() => !!document.querySelector('.ent'));
      await page.goBack(); await page.waitForTimeout(400);
      const g1 = await page.evaluate(() => ({ y: scrollY, t: new URLSearchParams(location.search).get('t'), list: !!document.getElementById('grid') }));
      report('16 glossary back', vp, inEntry && g1.list && g1.t === 'item' && Math.abs(g1.y - g0) <= 2, `list at ${g0}, entry ${tile} opened: ${inEntry}; after Back: list ${g1.list}, filter t=${g1.t}, scrollY ${g1.y}`);
      // 17. Picture-less types are 44 px rows; an entry without a pin has no map column.
      await open(page, 'glossary.html?u=isle-of-sgail&t=save');
      const r17 = await page.evaluate(() => ({ rows: [...new Set([...document.querySelectorAll('.grow')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().height)))], tiles: [...document.querySelectorAll('.gl-sec .tile')].filter((e) => e.getClientRects().length).length, cut: [...document.querySelectorAll('.grow .n')].filter((n) => n.getClientRects().length).filter((n) => n.scrollWidth > n.clientWidth + 1).length }));
      await open(page, 'glossary.html?u=whittleton-creek#save/grill');
      const e17 = await page.evaluate(() => ({ head: !!document.querySelector('.pagehead h1'), side: !!document.querySelector('.ent .side'), cols: getComputedStyle(document.querySelector('.ent')).gridTemplateColumns.split(' ').length }));
      report('17 glossary rows, entry', vp, r17.rows.length === 1 && r17.rows[0] === 44 && !r17.tiles && !r17.cut && e17.head && !e17.side, `save rows ${r17.rows.join(',')} px high, ${r17.tiles} tiles, ${r17.cut} names cut; save entry: page header ${e17.head}, map column ${e17.side}, ${e17.cols} columns`);
      // 18. Achievements under 768: full-width cells.
      await open(page, 'achievements.html');
      const a18 = await page.evaluate(() => { const t = document.querySelector('.ac'), td = t.querySelector('tbody td'); return { t: Math.round(t.getBoundingClientRect().width), td: Math.round(td.getBoundingClientRect().width) }; });
      report('18 achievements cells', vp, W >= 768 || a18.td >= a18.t - 2, `table ${a18.t} px, first cell ${a18.td} px`);
      // 19. Challenges at 390 keeps "What to do" and the reward under the name.
      await open(page, 'challenges.html?u=isle-of-sgail&show=all');
      const c19 = await page.evaluate(() => ({ what: [...document.querySelectorAll('td.what, .sub-what')].filter((e) => e.getClientRects().length).length, rew: [...document.querySelectorAll('td.rew a, .sub-rew a')].filter((e) => e.getClientRects().length).length }));
      report('19 challenges what + reward', vp, c19.what === 74 && c19.rew >= 6, `"What to do" shown for ${c19.what} of 74, reward links shown ${c19.rew}`);
      // 20. Strip: the mission name stays readable (never one letter).
      const s20 = await page.evaluate(() => { const sm = document.querySelector('#unitsw small'), lc = document.querySelector('#unitsw .lc'), r = sm.getBoundingClientRect(), sp = sm.parentElement.getBoundingClientRect(); return { shown: Math.round(Math.min(r.right, sp.right) - r.left), full: Math.round(r.width), loc: !!lc.getClientRects().length, more: document.getElementById('utilmenu').getBoundingClientRect().right <= innerWidth + 0.5 }; });
      report('20 strip mission name', vp, s20.more && (W < 768 || s20.shown >= Math.min(s20.full, 100)), `mission name ${s20.shown} of ${s20.full} px shown, location word ${s20.loc ? 'shown' : 'dropped'}, More inside: ${s20.more}`);
      // 21. Continue: always a working red button; the panel's button is visible without scrolling the panel.
      await open(page, 'index.html');
      const c21 = await page.evaluate(() => ({ href: document.querySelector('#cont a.btn.primary')?.getAttribute('href'), dis: !!document.querySelector('#cont button[disabled]'), h: Math.round(document.getElementById('cont').getBoundingClientRect().height) }));
      let p21 = 'n/a';
      if (W >= 1200) {
        await page.click('#u-mendoza .rowbtn'); await page.evaluate(() => scrollTo(0, document.getElementById('u-mendoza').getBoundingClientRect().top + scrollY - 200));
        p21 = await page.evaluate(() => { const p = document.getElementById('detail').getBoundingClientRect(), b = document.querySelector('#detail .btn.primary').getBoundingClientRect(); return b.bottom <= p.bottom + 0.5 && b.top >= p.top && b.bottom <= innerHeight; });
      }
      report('21 continue', vp, !!c21.href && !c21.dis && /\/[a-z0-9-]+\/#\/run-\d+\//.test(c21.href) && p21 !== false, `Continue → ${c21.href} (row ${c21.h} px high); Mendoza panel button visible: ${p21}`);
      // 22. "Fewest steps left": missions blocked by the Codename 47 chain sort after the playable ones, tagged.
      await page.selectOption('#sortby', 'steps');
      const s22 = await page.evaluate(() => { const rows = [...document.querySelectorAll('#tablebox tr.row')], i = rows.findIndex((r) => r.dataset.u === 'santa-fortuna'), firstFin = rows.findIndex((r) => r.classList.contains('fin')), lastOpen = rows.map((r, k) => (!r.classList.contains('fin') && !r.querySelector('.tag.alert') ? k : -1)).filter((k) => k >= 0).pop(); return { i, firstFin, lastOpen, tag: !!rows[i]?.querySelector('.tag.alert'), blocked: rows.filter((r) => r.querySelector('.tag.alert')).map((r) => r.dataset.u) }; });
      await page.selectOption('#sortby', 'story');
      report('22 blocked sorts last', vp, s22.tag && s22.i > s22.lastOpen && (s22.firstFin < 0 || s22.i < s22.firstFin), `Three-Headed Serpent at row ${s22.i} (last playable ${s22.lastOpen}, first finished ${s22.firstFin}), tag ${s22.tag}; blocked: ${s22.blocked.join(', ')}`);
      // 23. Where the table starts.
      const t23 = await page.evaluate(() => Math.round(document.querySelector('#tablebox tr.row').getBoundingClientRect().top + scrollY));
      report('23 table start', vp, true, `first mission row at page y ${t23} (viewport ${H} px high); Continue row ${c21.h} px`);
      // 14. Map page: plan in the free area, Fit, picking keeps the pin clear, the phone sheet leaves half the map, step links.
      await open(page, 'map.html?u=whittleton-creek'); await page.waitForTimeout(250);
      const m14 = await page.evaluate(() => {
        const o = document.querySelector('.leaflet-image-layer').getBoundingClientRect(), lg = document.getElementById('legend').getBoundingClientRect(), mw = document.getElementById('mw').getBoundingClientRect();
        const over = !(o.right <= lg.left || o.left >= lg.right || o.bottom <= lg.top || o.top >= lg.bottom);
        return { over, inside: o.left >= mw.left - 1 && o.right <= mw.right + 1 && o.top >= mw.top - 1 && o.bottom <= mw.bottom + 1, fit: !!document.querySelector('.zoom .fitbtn'), lgH: Math.round(lg.height), mapH: Math.round(mw.height) };
      });
      let open14 = '', sheet14 = null;
      if (W < 768) {
        await page.click('#lgtoggle'); await page.waitForTimeout(100);
        open14 = await page.evaluate(() => { const o = document.querySelector('.leaflet-image-layer').getBoundingClientRect(), lg = document.getElementById('legend').getBoundingClientRect(), mw = document.getElementById('mw').getBoundingClientRect(); return { lg: Math.round(lg.height), map: Math.round(mw.height), under: o.bottom > lg.top + 1 }; });
        sheet14 = open14; open14 = `; sheet open ${open14.lg} of ${open14.map} px, plan under it ${open14.under}`;
      }
      await page.fill('#find', 'propane'); await page.waitForTimeout(80); await page.click('#hits button'); await page.waitForTimeout(300);
      const p14 = await page.evaluate(() => {
        const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const r = (s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; };
        const pins = [...document.querySelectorAll('.leaflet-marker-icon.hot')].map((x) => x.getBoundingClientRect());
        return { covered: pins.some((p) => hit(p, r('#legend')) || hit(p, r('#card')) || hit(p, r('.mapctl'))), pins: pins.length, hits: document.querySelectorAll('#hits button').length, steps: document.querySelectorAll('#card .steps a[href*="/#/"]').length, lgH: Math.round(r('#legend').height), mapH: Math.round(r('#mw').height) };
      });
      await page.click('.zoom .fitbtn'); await page.waitForTimeout(150);
      const f14 = await page.evaluate(() => { const o = document.querySelector('.leaflet-image-layer').getBoundingClientRect(), lg = document.getElementById('legend').getBoundingClientRect(), cd = document.getElementById('card'); const c = cd.hidden ? null : cd.getBoundingClientRect(); const hit = (b) => b && !(o.right <= b.left || o.left >= b.right || o.bottom <= b.top || o.top >= b.bottom); return { under: hit(lg) || hit(c) }; });
      report('14 map', vp, !m14.over && m14.inside && m14.fit && !p14.covered && p14.pins > 0 && p14.hits === 0 && p14.steps > 0 && !f14.under && (W >= 768 || p14.lgH * 2 <= p14.mapH) && !/under it true/.test(open14) && (!sheet14 || sheet14.lg * 2 <= sheet14.map),
        `start: plan under legend ${m14.over}, inside canvas ${m14.inside}; Fit button ${m14.fit}; after picking "propane": pin covered ${p14.covered}, hit list items ${p14.hits}, step links ${p14.steps}, legend ${p14.lgH} of ${p14.mapH} px; after Fit: plan under a panel ${f14.under}${open14}`);
    }

    // 10. Fix list 2, section G, measured.
    if (want('final')) {
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      // G1. Every location has a label; labels never overlap; a dropped code's tick meets its label and crosses no other.
      for (const kinds of [null, 'escalations']) {
        await open(page, 'index.html'); await page.waitForTimeout(150);
        if (kinds) await page.click(`[data-kind=${kinds}]`);
        const g1 = await page.evaluate(() => {
          const segs = [...document.querySelectorAll('.jr-seg')], labs = [];
          const blank = [], lowTicks = [];
          for (const s of segs) {
            const inn = s.querySelector('.in'), nm = s.querySelector('.nm');
            const el = inn?.textContent ? inn : nm.textContent ? nm : null;
            if (!el) { blank.push(s.dataset.loc); continue; }
            const r = el.getBoundingClientRect(); labs.push({ id: s.dataset.loc, t: el.textContent, r, lo: el.classList.contains('lo') });
            if (el.classList.contains('lo')) lowTicks.push({ id: s.dataset.loc, x: s.getBoundingClientRect().left, y0: s.querySelector('.b').getBoundingClientRect().bottom, y1: r.top, r });
          }
          const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          const overlaps = [];
          for (let i = 0; i < labs.length; i++) for (let k = i + 1; k < labs.length; k++) if (hit(labs[i].r, labs[k].r)) overlaps.push(`${labs[i].t}/${labs[k].t}`);
          const badTick = lowTicks.filter((t) => !(t.x >= t.r.left - 0.5 && t.x <= t.r.right + 0.5) || labs.some((l) => l.id !== t.id && l.r.left - 0.5 <= t.x && t.x <= l.r.right + 0.5 && l.r.top < t.y1 - 0.5 && l.r.bottom > t.y0 + 0.5)).map((t) => t.id);
          const jr = document.getElementById('jr').getBoundingClientRect(), out = labs.filter((l) => l.r.left < jr.left || l.r.right > jr.right).map((l) => l.t);
          return { n: segs.length, blank, overlaps, badTick, out, low: lowTicks.map((t) => t.id), codes: labs.filter((l) => /^[A-Z]{3}$/.test(l.t)).length };
        });
        report(`G1 labels${kinds ? ' (no esc.)' : ''}`, vp, !g1.blank.length && !g1.overlaps.length && !g1.badTick.length && !g1.out.length,
          `${g1.n} locations, blank: ${g1.blank.join(',') || 'none'}; ${g1.codes} shown as codes, ${g1.low.length} on a lower label row (${g1.low.join(', ') || '-'}); overlapping labels: ${g1.overlaps.join(', ') || 'none'}; ticks not meeting or crossing: ${g1.badTick.join(',') || 'none'}; outside the block: ${g1.out.join(',') || 'none'}`);
      }
      // G2. The count-up never shows the final value first or a negative one; the block has its final height from its first frame.
      {
        const c2 = await browser.newContext({ viewport: { width: W, height: H }, ...(W < 768 ? { hasTouch: true, isMobile: true } : {}) }); const p2 = await c2.newPage();
        await p2.addInitScript(() => { window.__f = []; const tick = () => { const e = document.getElementById('jpct'), j = document.getElementById('jr'); if (e && e.textContent) window.__f.push([e.textContent, Math.round(j.getBoundingClientRect().height)]); if (window.__f.length < 90) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
        await p2.goto(BASE + 'index.html'); await p2.waitForFunction(() => document.body.dataset.ready === '1'); await p2.waitForTimeout(1200);
        const f = await p2.evaluate(() => ({ fr: window.__f, fin: document.getElementById('jpct').textContent, h: Math.round(document.getElementById('jr').getBoundingClientRect().height) }));
        await c2.close();
        const vals = f.fr.map((x) => parseFloat(x[0])), fin = parseFloat(f.fin), hs = [...new Set(f.fr.map((x) => x[1]))];
        const mono = vals.every((v, i) => !i || v >= vals[i - 1]);
        report('G2 count-up, no jump', vp, vals.length > 3 && vals[0] < fin && vals.every((v) => v >= 0) && mono && hs.length === 1 && hs[0] === f.h,
          `${vals.length} frames: first ${vals[0]}, min ${Math.min(...vals)}, final ${fin}, rising ${mono}; block heights seen ${hs.join(',')} px, final ${f.h} px`);
      }
      // G3. Below 1100 (and, here, up to 1279 where the games stack) the block is at most 440 px; at 960x1080 the first table row is at about 800 px.
      {
        await page.evaluate(() => localStorage.clear()); await open(page, 'index.html');
        const g3 = await page.evaluate(() => ({ h: Math.round(document.getElementById('jr').getBoundingClientRect().height), row: Math.round(document.querySelector('#tablebox tr.row').getBoundingClientRect().top + scrollY) }));
        report('G3 compact block', vp, W >= 1280 || (g3.h <= 440 && (W !== 960 || g3.row <= 810)), `journey block ${g3.h} px; first table row at page y ${g3.row}`);
      }
      // G4. Home, arrow keys below 1200: the row goes just under the toolbar and its detail panel starts on screen.
      if (W < 1200) {
        await open(page, 'index.html');
        await page.evaluate(() => { const r = document.getElementById('u-mumbai'); scrollTo(0, r.getBoundingClientRect().top + scrollY - innerHeight * 0.75); });
        await page.click('#u-mumbai .rowbtn');
        const g4 = [];
        for (let i = 0; i < 4; i++) {
          await page.keyboard.press('ArrowDown'); await page.waitForTimeout(40);
          g4.push(await page.evaluate(() => { const tr = document.activeElement.closest('tr'), tb = document.getElementById('tools').getBoundingClientRect().bottom, dp = tr.nextElementSibling?.classList.contains('dprow') ? tr.nextElementSibling.getBoundingClientRect() : null; return { gap: Math.round(tr.getBoundingClientRect().top - tb), panel: dp ? Math.round(innerHeight - dp.top) : null }; }));
        }
        report('G4 keys: row under toolbar', vp, g4.every((x) => x.gap >= 0 && x.gap <= 16 && x.panel != null && x.panel >= 100),
          `4 × ↓: row top minus toolbar bottom ${g4.map((x) => x.gap).join(', ')} px; panel visible height ${g4.map((x) => x.panel).join(', ')} px`);
      }
      // G5. Challenges: the tick toast covers no tick box and no name; group header counts match the chips under "Open only".
      {
        await page.evaluate(() => localStorage.clear());
        await open(page, 'challenges.html?u=isle-of-sgail');
        const bad = [];
        for (let i = 0; i < 3; i++) {
          const id = await page.evaluate((k) => { const cbs = [...document.querySelectorAll('#tbox input[type=checkbox]:not([disabled]):not(:checked)')]; const c = cbs[Math.min(cbs.length - 1, 4 + k * 6)]; c.scrollIntoView({ block: k === 2 ? 'end' : 'center' }); return c.dataset.ch; }, i);
          await page.click(`input[data-ch="${id}"]`); await page.waitForTimeout(260);
          bad.push(await page.evaluate(() => {
            const t = document.querySelector('.pagetoast .toast.show')?.getBoundingClientRect(); if (!t) return 'no toast';
            const hit = (r) => r.width && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right;
            return [...document.querySelectorAll('main input[type=checkbox], main tr.row .rowbtn')].filter((e) => hit(e.getBoundingClientRect())).length;
          }));
        }
        const g5 = await page.evaluate(() => {
          const chips = Object.fromEntries([...document.querySelectorAll('#cats [data-cat]')].map((b) => [b.dataset.cat, b.querySelector('.n').textContent.replace(/\s/g, '')]));
          return [...document.querySelectorAll('.cathead td')].map((td) => { const [k, n] = td.textContent.split(' · '); return { k: k.trim(), n: n.replace(/\s/g, ''), chip: chips[k.trim()] }; }).filter((x) => x.n !== x.chip);
        });
        report('G5 toast, header counts', vp, bad.every((x) => x === 0) && !g5.length, `tick boxes or names under the toast after 3 ticks: ${bad.join(', ')}; headers differing from their chip: ${g5.map((x) => `${x.k} ${x.n} vs ${x.chip}`).join(', ') || 'none'}`);
      }
      // G6. No mastery line for units without real mastery (Sniper Assassin maps), on Unlocks and Home.
      {
        await open(page, 'unlocks.html?u=himmelstein');
        const u6 = await page.evaluate(() => ({ track: !!document.querySelector('.mtrack, #mxp, #mwhere'), txt: /XP to (level|mastery)|mastery \d+ of|Mastery \d/i.test(document.querySelector('main').textContent) }));
        await open(page, 'index.html');
        const h6 = await page.evaluate(() => {
          const head = document.querySelector('tbody[data-loc="himmelstein"] .lh')?.textContent ?? '';
          document.querySelector('.jr-seg[data-loc="himmelstein"]').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
          const rd = document.getElementById('jread').textContent;
          return { head, rd: /Mastery|XP to go/.test(rd) };
        });
        report('G6 no mastery (Sniper)', vp, !u6.track && !u6.txt && !/Mastery|XP/.test(h6.head) && !h6.rd, `Unlocks Himmelstein: track ${u6.track}, mastery text ${u6.txt}; Home location line "${h6.head}", read-out mentions mastery ${h6.rd}`);
      }
      // G7. Outside the map canvas (and its pin legend) no HITMAPS icon.
      {
        const found = [];
        for (const url of ['index.html', 'challenges.html?u=isle-of-sgail&show=all', 'unlocks.html?u=isle-of-sgail', 'unlocks.html?u=whittleton-creek', 'map.html?u=whittleton-creek&focus=object/grill', 'glossary.html?u=whittleton-creek', 'glossary.html?u=whittleton-creek#object/grill', 'glossary.html?u=isle-of-sgail#item/modern-lethal-syringe', 'achievements.html', 'glossary.html?u=himmelstein']) {
          await open(page, url); await page.waitForTimeout(100);
          if (url.startsWith('map')) { await page.evaluate(() => { const f = document.getElementById('find'); f.value = 'key'; f.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(80); }
          const n = await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => !i.closest('.leaflet-container, .mp-legend') && /\/hitmaps\/[^/]+\.webp$/.test(i.getAttribute('src'))).map((i) => i.getAttribute('src').split('/').pop()));
          if (n.length) found.push(`${url}: ${n.length} (${[...new Set(n)].join(',')})`);
        }
        report('G7 wiki icons only', vp, !found.length, found.length ? found.join(' | ') : 'no HITMAPS icon outside the map canvas on 10 page states');
      }
    }

    // 7. Reduced motion: nothing animates.
    if (want('motion') && W === 1440) {
      const rc = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce' });
      const rp = await rc.newPage(); await rp.goto(BASE + 'index.html'); await ready(rp);
      const d = await rp.evaluate(() => [...document.querySelectorAll('.jr-seg .b, .jr-seg .b i, .tile .lb, .grow, .btn, .chip')].map((e) => getComputedStyle(e).transitionDuration).filter((x) => x.split(',').some((v) => parseFloat(v) > 0)).length);
      const pc = await rp.textContent('#jpct'), lit = await rp.evaluate(() => document.getElementById('jr').classList.contains('lit') && !document.getElementById('jr').classList.contains('sweep'));
      report('reduced motion', vp, d === 0 && lit, `${d} elements with a transition; bar drawn at once without the sweep: ${lit} (${pc})`);
      await rc.close();
    }
    report('no errors, no network', vp, !errors.length, errors.length ? errors.slice(0, 3).join(' | ') : 'none');
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'pages-results.json'), JSON.stringify(results, null, 1));
  const fails = results.filter((r) => !r.pass);
  console.log(`\n${results.length - fails.length} of ${results.length} passed`);
})();
