// Leaflet map over the HITMAPS floor SVGs. Pins come from /<map>/pins.json and are our own entities,
// so every pin links back to the glossary and every [[ref]] in the guide can be pointed at.
import L from 'leaflet';

type Loc = [number, number, number, string, (string | null)?];
type Ent = { id: string; name: string; type: string; icon: string | null; locs: Loc[] };
type Pt = { floor: number; x: number; y: number };
export type Leg = { key: string; n: number; do: string; earns: string[]; point: Pt | null; from: Pt | null; aim: Pt | null; at: string | null; aimAt: string | null; load: string | null; save: string | null; loadName: string | null; saveName: string | null; quickSlot: number | null; refs: string[]; marks: string[]; status: { key: string; state: 'ok' | 'no' | 'must'; html: string }[] };
export type Run = { id: string; title: string; scope: string; refs: string[]; legs: Leg[]; saves: { id: string; slot: number; label: string; lastLoad: number; captures: string }[] };
type Pins = {
  floors: number[]; startFloor: number; bounds: [[number, number], [number, number]]; tiles: string[];
  types: Record<string, string>; entities: Ent[]; extras: Record<string, Loc[]>; runs: Run[];
};

export async function initMap(root: HTMLElement) {
  const data: Pins = await (await fetch(root.dataset.pins!)).json();
  const css = getComputedStyle(document.documentElement);
  const color = (t: string) => css.getPropertyValue(`--c-${t}`).trim() || '#fff';
  // Plans come in different scales (1000 units across, or about 200 on older maps).
  const [[b0, b1], [b2, b3]] = data.bounds;
  // The zoom shift follows how far the pins spread, not the size of the plan image: on some maps the image is much
  // larger than the playable area. Ambrose Island (pins about 300 units apart) is the reference with a shift of 0.
  const lats = data.entities.flatMap((e) => e.locs.map((l) => l[2])), lngs = data.entities.flatMap((e) => e.locs.map((l) => l[1]));
  const spread = lats.length ? Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs)) : b2 - b0;
  const zo = Math.log2(300 / Math.max(spread, 1)), padY = (b2 - b0) * 0.2, padX = (b3 - b1) * 0.2;
  const map = L.map(root.querySelector('.canvas') as HTMLElement, {
    crs: L.CRS.Simple, minZoom: zo, maxZoom: 5 + zo, zoomSnap: 0.25, attributionControl: false,
    maxBounds: [[b0 - padY, b1 - padX], [b2 + padY, b3 + padX]],
  });
  const overlays = data.floors.map((_, i) => L.imageOverlay(data.tiles[i], data.bounds));
  const layer = L.layerGroup().addTo(map);
  const cap = root.parentElement!.querySelector('.mapcap');
  const byId = new Map(data.entities.map((e) => [e.id, e]));
  let floor = data.startFloor;
  let visible = new Set<string>(data.entities.map((e) => e.id));
  let focused: string | null = null;
  let extras = new Set<string>();
  let leg: Leg | null = null;

  const floorBox = root.querySelector('.floors')!;
  data.floors.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = String(f); b.title = `Floor ${f}`; b.dataset.f = String(f);
    b.addEventListener('click', () => { floor = f; draw(); });
    floorBox.append(b);
  });
  const tip = (name: string, note: string, f?: number) =>
    `<b>${name}</b>${f !== undefined ? ` <i>(floor ${f})</i>` : ''}${note ? `<br>${note}` : ''}`;
  // `ref` pins are the places the current step talks about: larger, on a dark disc with a ring in the type's colour,
  // so they stand out against the light floor plan. A pin on another floor carries that floor's number.
  const pin = (icon: string | null | undefined, type: string, cls = '', otherFloor?: number) =>
    L.divIcon({
      className: `pin ${cls}`, iconSize: cls.includes('big') ? [34, 34] : cls.includes('ref') ? [32, 32] : [22, 22],
      html: `<span class="pb" style="--pc:${color(type)}">${icon ? `<img src="${icon}" alt="">` : `<i style="background:${color(type)}"></i>`}</span>`
        + (otherFloor !== undefined ? `<b class="fl">${otherFloor}</b>` : ''),
    });

  function draw() {
    overlays.forEach((o, i) => (data.floors[i] === floor ? o.addTo(map) : o.remove()));
    layer.clearLayers();
    const hot = new Set([...(leg ? [leg.at, leg.aimAt] : []), focused].filter(Boolean) as string[]);
    const legFloors = new Set([leg?.point?.floor, leg?.from?.floor, leg?.aim?.floor].filter((f) => f !== undefined));
    floorBox.querySelectorAll('button').forEach((b) => {
      const f = +b.dataset.f!;
      b.classList.toggle('on', f === floor);
      b.classList.toggle('has', legFloors.has(f) || (!!focused && !!byId.get(focused)?.locs.some((l) => l[0] === f)));
    });
    for (const label of extras) {
      for (const [f, x, y, note, icon] of data.extras[label] ?? []) {
        if (f !== floor) continue;
        L.marker([y, x], { icon: pin(icon, 'intel', 'small') }).addTo(layer).bindTooltip(tip(label, note), { className: 'hgtip', direction: 'top' });
      }
    }
    for (const e of data.entities) {
      const isHot = hot.has(e.id);
      if (!visible.has(e.id) && !isHot) continue;
      for (const [i, [f, x, y, note]] of e.locs.entries()) {
        const here = f === floor;
        // Marked = one of the places this step is about. Everything else the text mentions keeps a small pin.
        const marked = !!leg && (leg.marks.includes(e.id) || leg.marks.includes(`${e.id}#${i}`));
        // The destination and aim of the current leg are drawn by drawLeg at their exact location. Other locations
        // of the same thing are still drawn when the step marks them (six mole holes: one is the destination).
        if (leg && (e.id === leg.at || e.id === leg.aimAt)) {
          const isPoint = (q: Pt | null) => !!q && q.floor === f && q.x === x && q.y === y;
          if (!marked || isPoint(leg.point) || isPoint(leg.aim)) continue;
        }
        if (!here && !(isHot || visible.size <= 60)) continue;
        const m = L.marker([y, x], { icon: pin(e.icon, e.type, (here ? '' : 'ghost ') + (isHot ? 'hot ' : '') + (marked ? 'ref' : ''), marked && !here ? f : undefined), zIndexOffset: isHot ? 400 : marked ? 300 : 0 }).addTo(layer);
        m.bindTooltip(tip(e.name, note, here ? undefined : f), { className: 'hgtip', direction: 'top' });
        m.on('click', () => { if (here) root.dispatchEvent(new CustomEvent('hg:pin', { detail: e.id })); else { floor = f; draw(); } });
      }
    }
    if (leg) drawLeg(leg);
    root.dispatchEvent(new CustomEvent('hg:mapstate', { detail: { floor, focus: focused } }));
  }

  function drawLeg(l: Leg) {
    const ll = (p: Pt) => [p.y, p.x] as [number, number];
    const at = l.at ? byId.get(l.at) : null, aimE = l.aimAt ? byId.get(l.aimAt) : null;
    if (l.from && l.point && (l.from.x !== l.point.x || l.from.y !== l.point.y)) {
      const same = l.from.floor === l.point.floor;
      if (l.from.floor === floor || l.point.floor === floor) {
        L.polyline([ll(l.from), ll(l.point)], { color: '#fff', weight: 3, opacity: same ? 0.9 : 0.5, dashArray: '2 8', lineCap: 'round' }).addTo(layer);
        L.circleMarker(ll(l.from), { radius: 6, color: '#fff', weight: 2, fillColor: '#111', fillOpacity: 1 }).addTo(layer)
          .bindTooltip(`You come from here${same ? '' : ` (floor ${l.from.floor})`}`, { className: 'hgtip', direction: 'top' });
      }
    }
    if (l.aim && l.point) {
      L.polyline([ll(l.point), ll(l.aim)], { color: color('target'), weight: 2, dashArray: '10 6' }).addTo(layer);
      L.marker(ll(l.aim), { icon: pin(aimE?.icon, aimE?.type ?? 'target', l.aim.floor === floor ? 'hot' : 'ghost hot'), zIndexOffset: 600 }).addTo(layer)
        .bindTooltip(tip(`Aim at: ${aimE?.name ?? ''}`, '', l.aim.floor === floor ? undefined : l.aim.floor), { className: 'hgtip', direction: 'top' });
    }
    if (l.point) {
      const m = L.marker(ll(l.point), { icon: pin(at?.icon, at?.type ?? 'poi', 'big hot' + (l.point.floor === floor ? '' : ' ghost')), zIndexOffset: 900 }).addTo(layer);
      m.bindTooltip(tip(at?.name ?? '', l.do, l.point.floor === floor ? undefined : l.point.floor), { className: 'hgtip', direction: 'top' });
      m.on('click', () => { if (l.point!.floor !== floor) { floor = l.point!.floor; draw(); } else if (l.at) root.dispatchEvent(new CustomEvent('hg:pin', { detail: l.at })); });
    }
  }

  function fitPts(pts: [number, number][], maxZoom = 3 + zo) {
    if (pts.length === 1) map.setView(pts[0], Math.max(Math.min(map.getZoom(), 3.5 + zo), 2.5 + zo));
    else if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom });
  }

  function focus(id: string, fly = true) {
    const e = byId.get(id);
    if (!e) return false;
    focused = id;
    if (!e.locs.some((l) => l[0] === floor)) floor = e.locs[0][0];
    draw();
    if (fly) fitPts(e.locs.filter((l) => l[0] === floor).map((l) => [l[2], l[1]]));
    const others = [...new Set(e.locs.map((l) => l[0]))].filter((f) => f !== floor);
    if (cap) cap.textContent = `${e.name}: ${e.locs.length} location${e.locs.length > 1 ? 's' : ''}, showing floor ${floor}` + (others.length ? ` (also on floor ${others.join(', ')})` : '');
    return true;
  }

  const all = data.entities.flatMap((e) => e.locs.map((l) => [l[2], l[1]] as [number, number]));
  map.fitBounds(all.length ? L.latLngBounds(all).pad(0.05) : data.bounds);
  draw();
  return {
    focus,
    setVisible(ids: Iterable<string>) { visible = new Set(ids); draw(); },
    /** Point-to-point view of one leg: where you come from, where you go, and what you aim at. null clears it. */
    showLeg(l: Leg | null) {
      leg = l; focused = null;
      if (!l) { draw(); return; }
      visible = new Set(l.refs);
      if (l.point) floor = l.point.floor;
      draw();
      const pts: [number, number][] = [];
      if (l.point) pts.push([l.point.y, l.point.x]);
      if (l.from && l.point && l.from.floor === l.point.floor) pts.push([l.from.y, l.from.x]);
      if (l.aim) pts.push([l.aim.y, l.aim.x]);
      // A step about several places (five tapes, six mole holes) shows all of them, whatever floor they are on.
      for (const k of l.marks) {
        const [id, n] = k.split('#'); const locs = byId.get(id)?.locs ?? [];
        for (const q of n === undefined ? locs : locs.slice(+n, +n + 1)) pts.push([q[2], q[1]]);
      }
      fitPts(pts, 3.5);
      map.invalidateSize();
      if (cap) {
        cap.textContent = !l.point ? 'This step has no place on the map.'
          : (l.from && l.from.floor !== l.point.floor ? `Change from floor ${l.from.floor} to floor ${l.point.floor}. ` : '') + 'Dotted line: straight-line direction, not a walkable path.';
      }
    },
    setExtras(labels: Iterable<string>) { extras = new Set(labels); draw(); },
    setFloor(f: number) { if (data.floors.includes(f)) { floor = f; draw(); } },
    resize() { map.invalidateSize(); },
    entities: data.entities, types: data.types, runs: data.runs, extras: Object.keys(data.extras), byId,
  };
}
