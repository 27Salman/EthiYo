"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import { Point, Rider, colors, initials } from "./data";

type Props = {
  target: Point | null;
  riders?: Rider[];
  select?: (p: Point) => void;
  disconnected?: boolean;
  gap?: [number, number];
  meetup?: Point | null;
  stops?: (Point | null)[];
  focus?: number;
};
export default function Map({
  target, riders, select, focus, disconnected, gap, meetup, stops,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef(select);
  pin.current = select;
  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false }).setView(
      [10.06, 76.32],
      13,
    );
    map.current = m;
    L.control.zoom({ position: "bottomright" }).addTo(m);
    const layer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        // Identify the site to OSM even under Django's same-origin page policy.
        referrerPolicy: "strict-origin-when-cross-origin",
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(m);
    const info = L.DomUtil.create("div", "maperror", m.getContainer());
    layer.on("tileerror", () => {
      info.textContent = "Map tiles unavailable. Check internet.";
    });
    layer.on("tileload", () => {
      info.textContent = "";
    });
    m.on("click", (e) => pin.current?.(e.latlng));
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current!);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (!target || !map.current) return;
    const m = map.current;
    const p = L.latLng(target.lat, target.lng);
    const layers = L.layerGroup().addTo(m);
    L.circle(p, {
      radius: 100,
      color: "#df642c",
      weight: 2,
      dashArray: "6 4",
      fillOpacity: 0.15,
    }).addTo(layers);
    L.marker(p, {
      title: "Checkpoint",
      interactive: !select,
      icon: L.divIcon({
        className: "flagpin",
        html: "⚑",
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      }),
    }).addTo(layers);
    stops?.forEach((stop, i) => {
      if (!stop || (stop.lat === meetup?.lat && stop.lng === meetup?.lng)) return;
      L.marker([stop.lat, stop.lng], {
        title: "Stop " + (i + 1),
        interactive: false,
        zIndexOffset: 500,
        opacity: disconnected ? 0.55 : 1,
        icon: L.divIcon({
          className: "vote-pin",
          html: String(i + 1),
          iconSize: [29, 29],
          iconAnchor: [14, 32],
        }),
      }).addTo(layers);
    });
    if (meetup) {
      L.marker([meetup.lat, meetup.lng], {
        title: "Meetup",
        zIndexOffset: 1000,
        interactive: false,
        opacity: disconnected ? 0.55 : 1,
        icon: L.divIcon({
          className: "meetup-pin",
          html: "<span>M</span>",
          iconSize: [34, 34],
          iconAnchor: [17, 38],
        }),
      }).addTo(layers);
    }
    if (gap && riders) {
      const ends = riders.filter((r) => gap.includes(r.id));
      if (ends.length === 2) {
        const line = ends.map((r) => L.latLng(r.lat!, r.lng!));
        L.polyline(line, {
          className: "rider-gap",
          color: "#ad400c",
          weight: 4,
          dashArray: "6 9",
          interactive: false,
        }).addTo(layers);
      }
    }
    riders?.forEach((r, i) => {
      if (r.lat === null || r.lng === null) return;
      const b = document.createElement("b");
      b.className = "bike";
      b.textContent = initials(r.name);
      b.style.background = colors[i % 5];
      L.marker([r.lat, r.lng], {
        interactive: !select,
        title: disconnected ? r.name + " (connection lost)" : r.name,
        opacity: disconnected || r.age === null || r.age > 20 ? 0.55 : 1,
        icon: L.divIcon({ className: "", html: b, iconSize: [36, 36] }),
      }).addTo(layers);
    });
    return () => {
      layers.remove();
    };
  }, [target, riders, disconnected, gap, meetup, select, stops]);
  useEffect(() => {
    const m = map.current;
    if (!target || !m) return;
    const points: L.LatLngExpression[] = [[target.lat, target.lng]];
    if (meetup && !select) points.push([meetup.lat, meetup.lng]);
    if (!select) stops?.forEach((p) => {
      if (p) points.push([p.lat, p.lng]);
    });
    riders?.forEach((r) => {
      if (r.lat !== null && r.lng !== null) points.push([r.lat, r.lng]);
    });
    m.fitBounds(L.latLngBounds(points), {
      padding: [60, 60],
      maxZoom: 16,
      animate: false,
    });
  }, [
    focus,
    target?.lat,
    target?.lng,
    select ? undefined : meetup?.lat,
    select ? undefined : meetup?.lng,
    select ? undefined : JSON.stringify(stops),
    Boolean(gap),
    riders?.filter((r) => r.lat !== null).length,
  ]);
  return <div className="leafmap" ref={el} />;
}
