import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [-0.3031, 36.08];

/**
 * Leaflet map on OpenStreetMap tiles. `points` are numbered pins, `legs` join them: a real road
 * line when routing returned geometry, otherwise a dashed straight line.
 */
export default function MapView({ points = [], legs = [], tall = false, onSelect }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    map.current = L.map(el.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView(DEFAULT_CENTER, 9);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    const t = setTimeout(() => map.current && map.current.invalidateSize(), 150);
    return () => { clearTimeout(t); map.current.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    layer.current.clearLayers();
    const byId = new Map(points.map((p) => [p.id, p]));
    legs.forEach((leg) => {
      const a = byId.get(leg.from_item_id); const b = byId.get(leg.to_item_id);
      if (!a || !b) return;
      const warn = leg.status !== 'ok';
      const style = { color: warn ? '#B3261E' : '#C21F47', weight: 4, opacity: 0.85 };
      if (leg.geometry) L.geoJSON(leg.geometry, { style }).addTo(layer.current);
      else L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { ...style, weight: 3, dashArray: '6 9' }).addTo(layer.current);
    });
    points.forEach((p, i) => {
      const icon = L.divIcon({
        className: '', iconSize: [30, 30], iconAnchor: [15, 32],
        html: `<div class="pin ${p.type || 'other'}"><b>${p.n ?? i + 1}</b></div>`,
      });
      const marker = L.marker([p.lat, p.lng], { icon, keyboard: true, title: p.label }).addTo(layer.current);
      const tip = document.createElement('span'); tip.textContent = p.label;
      marker.bindTooltip(tip, { direction: 'top', offset: [0, -30] });
      if (onSelect) marker.on('click', () => onSelect(p));
    });
    if (points.length > 1) m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 13 });
    else if (points.length === 1) m.setView([points[0].lat, points[0].lng], 12);
  }, [points, legs, onSelect]);

  return <div ref={el} className={`map-box ${tall ? 'tall' : ''}`} role="region" aria-label="Trip map" />;
}
