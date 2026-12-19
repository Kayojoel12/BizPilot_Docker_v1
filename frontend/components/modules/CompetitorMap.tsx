"use client";

import React, { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type * as L from "leaflet";

export interface MapPoint { id: string; nom: string; latitude: number; longitude: number; info?: string; couleur?: string }

interface Props {
  centre: { latitude: number; longitude: number } | null;
  rayon: number;
  points: MapPoint[];
  /** Clic sur la carte (placer la boutique ou un concurrent). */
  onPick?: (lat: number, lon: number) => void;
}

const DEFAUT: [number, number] = [4.0511, 9.7679]; // Douala, si aucune position

/** Carte OpenStreetMap : la boutique (bleu), son rayon d'analyse et les concurrents (rouge). */
export default function CompetitorMap({ centre, rayon, points, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const lib = useRef<typeof L | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((Lmod) => {
      if (cancelled || !box.current || map.current) return;
      lib.current = Lmod;
      const m = Lmod.map(box.current).setView(DEFAUT, 13);
      Lmod.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "© OpenStreetMap",
      }).addTo(m);
      m.on("click", (e: L.LeafletMouseEvent) => pick.current?.(e.latlng.lat, e.latlng.lng));
      layer.current = Lmod.layerGroup().addTo(m);
      map.current = m;
      draw();
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draw = () => {
    const Lm = lib.current, m = map.current, g = layer.current;
    if (!Lm || !m || !g) return;
    g.clearLayers();
    const bounds: [number, number][] = [];
    if (centre) {
      const c: [number, number] = [centre.latitude, centre.longitude];
      Lm.circle(c, { radius: rayon, color: "#2563eb", weight: 1, fillOpacity: 0.06 }).addTo(g);
      Lm.circleMarker(c, { radius: 9, color: "#fff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip("Ma boutique").addTo(g);
      bounds.push(c);
    }
    for (const p of points) {
      const c: [number, number] = [p.latitude, p.longitude];
      Lm.circleMarker(c, { radius: 7, color: "#fff", weight: 1.5, fillColor: p.couleur ?? "#e11d48", fillOpacity: 0.9 })
        .bindTooltip(p.info ? `${p.nom} — ${p.info}` : p.nom).addTo(g);
      bounds.push(c);
    }
    if (centre) m.setView([centre.latitude, centre.longitude], rayon > 5000 ? 12 : rayon > 2000 ? 13 : 15);
    else if (bounds.length) m.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
  };

  useEffect(draw, // eslint-disable-line react-hooks/exhaustive-deps
    [centre?.latitude, centre?.longitude, rayon, points]);

  return <div ref={box} className="w-full h-80 rounded-xl overflow-hidden border border-slate-200 z-0" />;
}
