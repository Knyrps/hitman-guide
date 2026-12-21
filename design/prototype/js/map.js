// Leaflet map over the HITMAPS floor plans, with the app's own pins. Used by the play page now and the map page later.
// Only the floor switcher, zoom and two chips float on the canvas; every fit keeps the step's pins clear of them.
(function () {
  'use strict';
  const HG = (window.HG = window.HG || {});
  const PIN_R = 26;            // half the big pin (34 px) plus its ring and pulse

  HG.createMap = function (wrap, data, hooks = {}) {
    const L = window.L;
    const css = getComputedStyle(document.documentElement);
    const color = (t) => css.getPropertyValue(`--c-${t}`).trim() || '#fff';
    wrap.innerHTML = '<div class="canvas"></div><div class="mapctl"><button type="button" class="floorpick" aria-haspopup="true" aria-expanded="false"></button><span class="fkey"><kbd>]</kbd></span><div class="floors" role="group" aria-label="Floor"></div><span class="fkey"><kbd>[</kbd></span>' +
      '<div class="zoom"><button type="button" class="zin" aria-label="Zoom in">' + HG.lib('add', 's20') + '</button><button type="button" class="zout" aria-label="Zoom out">' + HG.lib('remove', 's20') + '</button></div></div>' +
      '<div class="mapchips"><button type="button" class="mchip floorback" hidden></button><button type="button" class="mchip recentre" hidden>Re-centre</button><span class="mchip nomarker" hidden>No marker: see text</span></div>';
    const [[b0, b1], [b2, b3]] = data.bounds;
    const lats = data.entities.flatMap((e) => e.locs.map((l) => l[2])), lngs = data.entities.flatMap((e) => e.locs.map((l) => l[1]));
    const spread = lats.length ? Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs)) : b2 - b0;
    const zo = Math.log2(300 / Math.max(spread, 1)), padY = b2 - b0, padX = b3 - b1;
    const map = L.map(wrap.querySelector('.canvas'), {
      crs: L.CRS.Simple, minZoom: zo - 0.5, maxZoom: 5 + zo, zoomSnap: 0.25, zoomControl: false, attributionControl: false, keyboard: false,
      maxBounds: [[b0 - padY, b1 - padX], [b2 + padY, b3 + padX]], fadeAnimation: false, zoomAnimation: !HG.reduced(), markerZoomAnimation: !HG.reduced(),
    });
    const overlays = data.floors.map((_, i) => L.imageOverlay(data.tiles[i], data.bounds));
    const layer = L.layerGroup().addTo(map);
    const byId = new Map(data.entities.map((e) => [e.id, e]));
    let floor = data.startFloor, visible = new Set(data.entities.map((e) => e.id)), leg = null, hover = null, manual = false, legFloor = null, last = null;

    const floorBox = wrap.querySelector('.floors');
    const backChip = wrap.querySelector('.floorback'), noMark = wrap.querySelector('.nomarker'), recentre = wrap.querySelector('.recentre');
    // The map never keeps keyboard focus: after a click or drag on it, arrow keys go back to the steps.
    wrap.addEventListener('pointerup', () => setTimeout(() => { const a = document.activeElement; if (a && a !== document.body && wrap.contains(a)) a.blur(); }, 0));
    // Under 600 px one "Floor n" button opens the floor list (P7); the zoom buttons are hidden there (pinch zooms).
    const ctlBox = wrap.querySelector('.mapctl'), pick = wrap.querySelector('.floorpick');
    const openPick = (on) => { ctlBox.classList.toggle('open', on); pick.setAttribute('aria-expanded', String(on)); };
    pick.addEventListener('click', () => openPick(!ctlBox.classList.contains('open')));
    document.addEventListener('pointerdown', (e) => { if (!ctlBox.contains(e.target)) openPick(false); });
    if (data.floors.length < 2) { floorBox.hidden = true; pick.hidden = true; wrap.querySelectorAll('.fkey').forEach((k) => { k.hidden = true; }); }
    [...data.floors].reverse().forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.f = f; b.title = `Floor ${f}`; b.innerHTML = `<span>${f}</span><i></i>`;
      b.addEventListener('click', () => { setFloor(f, true); openPick(false); });
      floorBox.append(b);
    });
    wrap.querySelector('.zin').addEventListener('click', () => map.zoomIn(0.5, { animate: !HG.reduced() }));
    wrap.querySelector('.zout').addEventListener('click', () => map.zoomOut(0.5, { animate: !HG.reduced() }));
    backChip.addEventListener('click', () => { if (legFloor != null) setFloor(legFloor, false); });
    recentre.addEventListener('click', () => { recentre.hidden = true; if (lastFit?.length) fit(lastFit); });
    // A zoom or pan by hand (not one of our own fits) offers "Re-centre" on the step.
    let fitting = false;
    map.on('zoomstart movestart', () => { if (!fitting && leg) recentre.hidden = false; });

    const tip = (name, note, f) => `<b>${HG.esc(name)}</b>${f !== undefined ? ` <i>(floor ${f})</i>` : ''}${note ? `<br>${HG.esc(note)}` : ''}`;
    const pin = (icon, type, cls = '', other) => L.divIcon({
      className: `pin ${cls}`, iconSize: cls.includes('big') ? [34, 34] : cls.includes('ref') ? [32, 32] : [22, 22],
      html: `<span class="pb" style="--pc:${color(type)}">${icon ? `<img src="${icon}" alt="">` : `<i style="background:${color(type)}"></i>`}</span>` +
        (other !== undefined ? `<b class="fl">${other}</b>` : ''),
    });

    function setFloor(f, byHand) {
      if (!data.floors.includes(f)) return;
      floor = f;
      manual = byHand && legFloor != null && f !== legFloor;
      draw(); hooks.onFloor?.(floor, manual);
    }
    const marked = (e, i) => !!leg && (leg.marks.includes(e.id) || leg.marks.includes(`${e.id}#${i}`));
    const markLocs = (l) => l.marks.flatMap((k) => { const [id, n] = k.split('#'); const locs = byId.get(id)?.locs ?? []; return n === undefined ? locs : locs.slice(+n, +n + 1); });

    function draw() {
      overlays.forEach((o, i) => (data.floors[i] === floor ? o.addTo(map) : o.remove()));
      layer.clearLayers();
      const hot = new Set([...(leg ? [leg.at, leg.aimAt] : []), hover].filter(Boolean));
      // How many of this step's pins sit on each floor, shown on the floor buttons.
      const count = new Map(), addF = (f) => count.set(f, (count.get(f) ?? 0) + 1);
      if (leg) { if (leg.point) addF(leg.point.floor); if (leg.aim) addF(leg.aim.floor); markLocs(leg).forEach((l) => addF(l[0])); }
      floorBox.querySelectorAll('button').forEach((b) => {
        const f = +b.dataset.f;
        b.setAttribute('aria-pressed', String(f === floor));
        b.querySelector('i').textContent = count.get(f) && f !== floor ? String(count.get(f)) : '';
        b.classList.toggle('step', f === legFloor);
      });
      pick.innerHTML = `<span>Floor ${floor}</span><span class="caret"></span>`;
      pick.setAttribute('aria-label', `Floor ${floor}: choose another floor`);
      backChip.hidden = !(manual && legFloor != null && floor !== legFloor);
      backChip.textContent = `Back to step floor ${legFloor}`;
      for (const e of data.entities) {
        const isHot = hot.has(e.id);
        if (!visible.has(e.id) && !isHot) continue;
        e.locs.forEach(([f, x, y, note], i) => {
          const here = f === floor, mk = marked(e, i);
          if (leg && (e.id === leg.at || e.id === leg.aimAt)) {
            const isPoint = (q) => !!q && q.floor === f && q.x === x && q.y === y;
            if (!mk || isPoint(leg.point) || isPoint(leg.aim)) return;
          }
          if (!here && !(isHot || mk || visible.size <= 60)) return;
          const m = L.marker([y, x], { icon: pin(e.icon, e.type, (here ? '' : 'ghost ') + (isHot ? 'hot ' : '') + (mk ? 'ref' : ''), mk && !here ? f : undefined),
            zIndexOffset: isHot ? 400 : mk ? 300 : 0, keyboard: false }).addTo(layer);
          m.getElement()?.setAttribute('data-ent', e.id);
          if (mk) m.getElement()?.classList.add('markpin');
          m.bindTooltip(tip(e.name, note, here ? undefined : f), { className: 'hgtip', direction: 'top' });
          m.on('click', () => { if (!here) setFloor(f, true); });
        });
      }
      if (leg) drawLeg(leg);
      if (leg && last?.point) {
        // A step without a place: the last real destination stays as a dimmed pin, so the floor is never empty.
        const e = last.at ? byId.get(last.at) : null, other = last.point.floor !== floor;
        const m = L.marker([last.point.y, last.point.x], { icon: pin(e?.icon, e?.type ?? 'poi', 'big lastpin' + (other ? ' ghost' : ''), other ? last.point.floor : undefined), zIndexOffset: 800, keyboard: false }).addTo(layer);
        m.getElement()?.classList.add('lastpin');
        m.bindTooltip(tip(`Last place: ${e?.name ?? ''}`, 'This step has no place of its own: see the text', other ? last.point.floor : undefined), { className: 'hgtip', direction: 'top' });
      }
    }
    function drawLeg(l) {
      const ll = (p) => [p.y, p.x];
      const at = l.at ? byId.get(l.at) : null, aimE = l.aimAt ? byId.get(l.aimAt) : null;
      if (l.from && l.point && (l.from.x !== l.point.x || l.from.y !== l.point.y) && (l.from.floor === floor || l.point.floor === floor)) {
        const same = l.from.floor === l.point.floor;
        L.polyline([ll(l.from), ll(l.point)], { color: '#fff', weight: 3, opacity: same ? 0.9 : 0.5, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(layer);
        L.circleMarker(ll(l.from), { radius: 6, color: '#fff', weight: 2, fillColor: '#111', fillOpacity: 1 }).addTo(layer)
          .bindTooltip(`You come from here${same ? '' : ` (floor ${l.from.floor})`}`, { className: 'hgtip', direction: 'top' });
      }
      if (l.aim && l.point) {
        const other = l.aim.floor !== floor;
        L.polyline([ll(l.point), ll(l.aim)], { color: color('target'), weight: 2, dashArray: '10 6', interactive: false }).addTo(layer);
        const m = L.marker(ll(l.aim), { icon: pin(aimE?.icon, aimE?.type ?? 'target', (other ? 'ghost ' : '') + 'hot', other ? l.aim.floor : undefined), zIndexOffset: 600, keyboard: false }).addTo(layer);
        m.getElement()?.classList.add('markpin');
        m.bindTooltip(tip(`Aim at: ${aimE?.name ?? ''}`, '', other ? l.aim.floor : undefined), { className: 'hgtip', direction: 'top' });
      }
      if (l.point) {
        const other = l.point.floor !== floor;
        const m = L.marker(ll(l.point), { icon: pin(at?.icon, at?.type ?? 'poi', 'big hot' + (other ? ' ghost' : ''), other ? l.point.floor : undefined), zIndexOffset: 900, keyboard: false }).addTo(layer);
        m.getElement()?.classList.add('destpin');
        m.bindTooltip(tip(at?.name ?? '', l.do, other ? l.point.floor : undefined), { className: 'hgtip', direction: 'top' })
          .on('click', () => { if (other) setFloor(l.point.floor, true); });
      }
    }

    // Padding for a fit: controls sit in the right strip, chips along the top, so pins are kept out of both.
    // `inset` is the height of a panel lying over the top of the canvas (the full conditions list): the fit uses the area below it.
    let inset = 0;
    function pad() {
      const ctl = wrap.querySelector('.mapctl');
      const right = (ctl && ctl.offsetParent ? ctl.offsetWidth + 8 : 0) + PIN_R + 6;
      const top = Math.max(44 + PIN_R, inset + PIN_R + 6);
      return { paddingTopLeft: [PIN_R + 6, Math.min(top, Math.max(44 + PIN_R, wrap.clientHeight - 3 * PIN_R))], paddingBottomRight: [right, PIN_R + 6] };
    }
    // Fit a set of points, never closer than a span of MIN_SPAN map units (metres) in either direction, so rooms stay readable.
    const MIN_SPAN = 60;
    function fit(pts, maxZoom = map.getMaxZoom()) {
      if (!pts.length || !wrap.clientWidth || !wrap.clientHeight) return;
      const b = L.latLngBounds(pts), c = b.getCenter();
      const h = Math.max(MIN_SPAN, b.getNorth() - b.getSouth()) / 2, w = Math.max(MIN_SPAN, b.getEast() - b.getWest()) / 2;
      fitting = true;
      try { map.fitBounds(L.latLngBounds([[c.lat - h, c.lng - w], [c.lat + h, c.lng + w]]), { ...pad(), maxZoom, animate: false }); } finally { fitting = false; }
    }
    function legPoints(l) {
      const pts = [];
      if (l.point) pts.push([l.point.y, l.point.x]);
      if (l.from && l.point) pts.push([l.from.y, l.from.x]);
      if (l.aim) pts.push([l.aim.y, l.aim.x]);
      for (const q of markLocs(l)) pts.push([q[2], q[1]]);
      return pts;
    }

    const all = data.entities.flatMap((e) => e.locs.map((l) => [l[2], l[1]]));
    map.fitBounds(all.length ? L.latLngBounds(all).pad(0.05) : data.bounds, { animate: false });
    draw();
    let lastFit = null;
    const api = {
      map,
      /** Show one step: destination, aim and marked places, fitted clear of the controls. keepFloor keeps a floor picked by hand. */
      showLeg(l, { keepFloor = false, lastLeg = null } = {}) {
        leg = l; hover = null; recentre.hidden = true;
        if (!l) { legFloor = null; manual = false; last = null; noMark.hidden = true; draw(); return; }
        const ml = markLocs(l), placed = !!(l.point || ml.length);
        last = placed ? null : lastLeg;
        legFloor = l.point ? l.point.floor : ml.length ? ml[0][0] : last?.point ? last.point.floor : null;
        noMark.hidden = placed;
        visible = new Set(l.refs);
        if (!(keepFloor && manual)) { manual = false; if (legFloor != null) floor = legFloor; }
        draw();
        // Without a place of its own, the step keeps the view of the last placed step.
        lastFit = placed ? legPoints(l) : last ? legPoints(last) : [];
        fit(lastFit);
        hooks.onFloor?.(floor, manual);
      },
      /** Viewport rectangles a floating panel must keep clear of for entity `id`: each of its places, drawn as a pin. */
      pinRects(id) {
        const e = byId.get(id); if (!e) return [];
        const o = wrap.getBoundingClientRect();
        return e.locs.map(([, x, y]) => { const p = map.latLngToContainerPoint([y, x]); return { left: o.left + p.x - PIN_R, right: o.left + p.x + PIN_R, top: o.top + p.y - PIN_R, bottom: o.top + p.y + PIN_R }; })
          .filter((r) => r.right > o.left && r.left < o.right && r.bottom > o.top && r.top < o.bottom);
      },
      /** Overview and briefing pages: show a set of places, no step. */
      showSet(ids) {
        leg = null; hover = null; legFloor = null; manual = false; last = null; noMark.hidden = true; recentre.hidden = true;
        visible = new Set(ids); draw();
        const pts = [...visible].flatMap((id) => (byId.get(id)?.locs ?? []).map((q) => [q[2], q[1]]));
        lastFit = pts; if (pts.length) fit(pts, 2.5 + zo);
      },
      highlight(id) { const h = id && byId.has(id) ? id : null; if (hover === h) return; hover = h; draw(); },
      floorStep(d) { const i = data.floors.indexOf(floor) + d; if (i >= 0 && i < data.floors.length) setFloor(data.floors[i], true); },
      get floor() { return floor; },
      get manual() { return manual; },
      /** A panel covers the top `px` of the canvas (0 when it closes): refit the step into the free area below it. */
      setInset(px) { const v = Math.max(0, Math.round(px)); if (v === inset) return; inset = v; if (lastFit?.length) fit(lastFit, leg ? undefined : 2.5 + zo); },
      refit() { map.invalidateSize({ pan: false }); recentre.hidden = true; if (lastFit?.length) fit(lastFit, leg ? undefined : 2.5 + zo); },
      byId,
    };
    let lastSize = '';
    new ResizeObserver(() => { const s = `${wrap.clientWidth}x${wrap.clientHeight}`; if (s !== lastSize) { lastSize = s; api.refit(); } }).observe(wrap);
    return api;
  };
})();
