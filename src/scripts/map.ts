// Leaflet map over the HITMAPS floor SVGs. Pins come from /<map>/pins.json and are our own entities,
// so every pin links back to the glossary and every [[ref]] in the guide can be pointed at.
import L from 'leaflet';

type Loc = [number, number, number, string];
type Ent = { id: string; name: string; type: string; locs: Loc[] };
export type Step = { id: string; title: string; earns: string[]; html: string; refs: string[] };
export type Run = { id: string; title: string; scope: string; refs: string[]; steps: Step[] };
type Pins = {
  floors: number[]; startFloor: number; bounds: [[number, number], [number, number]]; tiles: string[];
  types: Record<string, string>; entities: Ent[]; extras: Record<string, Loc[]>; runs: Run[];
};

export async function initMap(root: HTMLElement) {
  const data: Pins = await (await fetch(root.dataset.pins!)).json();
  const css = getComputedStyle(document.documentElement);
  const color = (t: string) => css.getPropertyValue(`--c-${t}`).trim() || '#fff';
  const map = L.map(root.querySelector('.canvas') as HTMLElement, {
    crs: L.CRS.Simple, minZoom: 0, maxZoom: 5, zoomSnap: 0.25, attributionControl: false, maxBounds: [[-200, -200], [1200, 1200]],
  });
  const overlays = data.floors.map((_, i) => L.imageOverlay(data.tiles[i], data.bounds));
  const layer = L.layerGroup().addTo(map);
  const cap = root.parentElement!.querySelector('.mapcap');
  const byId = new Map(data.entities.map((e) => [e.id, e]));
  let floor = data.startFloor;
  let visible = new Set<string>(data.entities.map((e) => e.id));
  let numbered: string[] = [];           // refs of the selected step, in reading order
  let focused: string | null = null;
  let extras = new Set<string>();
  let ghosts = true;                      // show pins on other floors as hollow rings

  const floorBox = root.querySelector('.floors')!;
  data.floors.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = String(f); b.title = `Floor ${f}`; b.dataset.f = String(f);
    b.addEventListener('click', () => { floor = f; draw(); });
    floorBox.append(b);
  });
  const tip = (name: string, note: string, f?: number) =>
    `<b>${name}</b>${f !== undefined ? ` <i>(floor ${f})</i>` : ''}${note ? `<br>${note}` : ''}`;

  function draw() {
    overlays.forEach((o, i) => (data.floors[i] === floor ? o.addTo(map) : o.remove()));
    layer.clearLayers();
    const hot = new Set([...numbered, ...(focused ? [focused] : [])]);
    floorBox.querySelectorAll('button').forEach((b) => {
      const f = +b.dataset.f!;
      b.classList.toggle('on', f === floor);
      b.classList.toggle('has', [...hot].some((id) => byId.get(id)?.locs.some((l) => l[0] === f)));
    });
    for (const label of extras) {
      for (const [f, x, y, note] of data.extras[label] ?? []) {
        if (f !== floor) continue;
        L.circleMarker([y, x], { radius: 3, color: '#111', weight: 1, fillColor: '#fff', fillOpacity: 0.9 })
          .addTo(layer).bindTooltip(tip(label, note), { className: 'hgtip', direction: 'top' });
      }
    }
    for (const e of data.entities) {
      const isHot = hot.has(e.id);
      if (!visible.has(e.id) && !isHot) continue;
      const n = numbered.indexOf(e.id);
      for (const [f, x, y, note] of e.locs) {
        const here = f === floor;
        if (!here && !(ghosts && (isHot || numbered.length === 0 && visible.size <= 80))) continue;
        let m: L.Layer;
        if (here && n >= 0) {
          m = L.marker([y, x], {
            icon: L.divIcon({ className: 'numpin', html: `<span style="background:${color(e.type)}">${n + 1}</span>`, iconSize: [22, 22] }),
            zIndexOffset: 500,
          });
        } else if (here) {
          m = L.circleMarker([y, x], { radius: isHot ? 9 : 5, color: isHot ? '#fff' : '#000', weight: isHot ? 3 : 1, fillColor: color(e.type), fillOpacity: 1 });
        } else {
          m = L.circleMarker([y, x], { radius: isHot ? 7 : 4, color: color(e.type), weight: 2, fill: true, fillColor: color(e.type), fillOpacity: 0.3, dashArray: '3 3' });
        }
        m.addTo(layer);
        (m as L.CircleMarker).bindTooltip(tip(e.name, note, here ? undefined : f), { className: 'hgtip', direction: 'top' });
        m.on('click', () => { if (here) root.dispatchEvent(new CustomEvent('hg:pin', { detail: e.id })); else { floor = f; draw(); } });
      }
    }
  }

  function fit(ids: string[]) {
    const pts = ids.flatMap((id) => (byId.get(id)?.locs ?? []).filter((l) => l[0] === floor).map((l) => [l[2], l[1]] as [number, number]));
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 2.5));
    else if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.35), { maxZoom: 3 });
  }
  const busiestFloor = (ids: string[]) => {
    const count = new Map<number, number>();
    ids.forEach((id) => new Set(byId.get(id)?.locs.map((l) => l[0])).forEach((f) => count.set(f, (count.get(f) ?? 0) + 1)));
    return [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  };

  function focus(id: string, fly = true) {
    const e = byId.get(id);
    if (!e) return false;
    focused = id;
    if (!e.locs.some((l) => l[0] === floor)) floor = e.locs[0][0];
    draw();
    if (fly) fit([id]);
    const others = [...new Set(e.locs.map((l) => l[0]))].filter((f) => f !== floor);
    if (cap) cap.textContent = `${e.name}: ${e.locs.length} location${e.locs.length > 1 ? 's' : ''}, showing floor ${floor}` + (others.length ? ` (also on floor ${others.join(', ')})` : '');
    return true;
  }

  map.fitBounds([[300, 300], [640, 640]]);
  draw();
  return {
    focus,
    setVisible(ids: Iterable<string>) { visible = new Set(ids); draw(); },
    /** Number the pins of one step in reading order and zoom to them. Pass [] to clear. */
    showStep(refs: string[]) {
      numbered = refs; focused = null;
      const f = busiestFloor(refs);
      if (f !== undefined) floor = f;
      draw(); fit(refs);
      if (cap) cap.textContent = refs.length ? `${refs.length} places in this step. Rings are on another floor; click one to switch.` : '';
    },
    setExtras(labels: Iterable<string>) { extras = new Set(labels); draw(); },
    setGhosts(on: boolean) { ghosts = on; draw(); },
    entities: data.entities, types: data.types, runs: data.runs, extras: Object.keys(data.extras), byId,
  };
}
