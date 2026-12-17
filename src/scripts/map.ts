// Leaflet map over the HITMAPS floor SVGs. Pins come from /<map>/pins.json and are our own entities,
// so every pin links back to the glossary and every [[ref]] in the guide can be pointed at.
import L from 'leaflet';

type Ent = { id: string; name: string; type: string; locs: [number, number, number, string][] };
type Pins = { floors: number[]; startFloor: number; bounds: [[number, number], [number, number]]; tiles: string[]; types: Record<string, string>; entities: Ent[] };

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
  let floor = data.startFloor;
  let visible = new Set<string>(data.entities.map((e) => e.id));
  let focused: string | null = null;
  const byId = new Map(data.entities.map((e) => [e.id, e]));

  const floorBox = root.querySelector('.floors')!;
  data.floors.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = String(f); b.title = `Floor ${f}`; b.dataset.f = String(f);
    b.addEventListener('click', () => { floor = f; draw(); });
    floorBox.append(b);
  });

  function draw() {
    overlays.forEach((o, i) => (data.floors[i] === floor ? o.addTo(map) : o.remove()));
    layer.clearLayers();
    const fEnt = focused ? byId.get(focused) : null;
    floorBox.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', +b.dataset.f! === floor);
      b.classList.toggle('has', !!fEnt?.locs.some((l) => l[0] === +b.dataset.f!));
    });
    for (const e of data.entities) {
      if (!visible.has(e.id) && e.id !== focused) continue;
      for (const [f, x, y, note] of e.locs) {
        if (f !== floor) continue;
        const hot = e.id === focused;
        const m = L.circleMarker([y, x], {
          radius: hot ? 9 : 5, color: hot ? '#fff' : '#000', weight: hot ? 3 : 1, fillColor: color(e.type), fillOpacity: 1,
        }).addTo(layer);
        m.bindTooltip(`<b>${e.name}</b>${note ? `<br>${note}` : ''}`, { className: 'hgtip', direction: 'top' });
        m.on('click', () => { location.href = `${root.dataset.glossary}${e.id}/`; });
        if (hot) m.bringToFront();
      }
    }
  }

  function focus(id: string, fly = true) {
    const e = byId.get(id);
    if (!e) return false;
    focused = id;
    if (!e.locs.some((l) => l[0] === floor)) floor = e.locs[0][0];
    draw();
    const here = e.locs.filter((l) => l[0] === floor).map((l) => [l[1 + 1], l[1]] as [number, number]);
    if (fly) here.length === 1 ? map.setView(here[0], Math.max(map.getZoom(), 2.5)) : map.fitBounds(L.latLngBounds(here).pad(0.4), { maxZoom: 3 });
    const others = [...new Set(e.locs.map((l) => l[0]))].filter((f) => f !== floor);
    if (cap) cap.textContent = `${e.name}: ${e.locs.length} location${e.locs.length > 1 ? 's' : ''}, showing floor ${floor}` + (others.length ? ` (also on floor ${others.join(', ')})` : '');
    return true;
  }

  map.fitBounds([[300, 300], [640, 640]]);
  draw();
  return {
    focus,
    setVisible(ids: Iterable<string>) { visible = new Set(ids); draw(); },
    entities: data.entities, types: data.types,
  };
}
