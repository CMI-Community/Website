import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, MapPin } from "@phosphor-icons/react/ssr";
import { Actions, Category, Photo } from "./Cards";
import { intro, mapsFor, pathFor, pin, type Place } from "./model";
import { googleReady } from "./google";
import { linkWindow } from "../welcome/interaction";

type Point = { id: number; title: string; lat: number; lng: number; category: string };
type Props = {
  list: Place[];
  en: boolean;
  mapsKey: string;
  mapId: string;
  focus: number;
  up: (id: number, votes: number) => void;
};
const label = (id: number) => String(id).padStart(2, "0");
function known(p: Place): p is Place & Point {
  return p.lat !== null && p.lng !== null;
}
function openMap(
  node: HTMLElement,
  all: Point[],
  select: (id: number) => void,
  en: boolean,
  initialId: number,
) {
  const map = L.map(node, {
    scrollWheelZoom: false,
    attributionControl: true,
    zoomControl: true,
    maxZoom: 19,
  });
  const tile = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(map);
  let loaded = false;
  const warning = L.DomUtil.create("div", "tile-warning", node);
  tile.on("tileerror", () => {
    if (!loaded)
      warning.innerText = en ? "Base map unavailable. Pins still work." : "底图暂不可用，仍可点选地点。";
  });
  tile.on("tileload", () => {
    loaded = true;
    warning.innerText = "";
  });
  const group = L.layerGroup().addTo(map);
  const fit = (points: Point[]) =>
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), {
      padding: [40, 40],
      maxZoom: 16,
      animate: false,
    });
  const city = all.filter((p) => Math.abs(p.lat - 18.789) < 0.053 && Math.abs(p.lng - 98.99) < 0.067);
  let active = initialId;
  function paint() {
    group.clearLayers();
    const groups = new Map<string, Point[]>();
    for (const p of all) {
      const pos = map.project([p.lat, p.lng]);
      const cell =
        map.getZoom() >= 18 || active === p.id
          ? "p" + p.id
          : Math.round(pos.x / 44) + ":" + Math.round(pos.y / 44);
      const items = groups.get(cell) || [];
      items.push(p);
      groups.set(cell, items);
    }
    for (const points of groups.values()) {
      const p = points[0],
        multi = points.length > 1;
      const position = multi
        ? L.latLngBounds(points.map((x) => [x.lat, x.lng])).getCenter()
        : L.latLng(p.lat, p.lng);
      const title = multi ? points.length + (en ? " places" : " 个地点") : p.title;
      const name = multi ? "cluster" : active === p.id ? "picked" : "is-" + p.category;
      const marker = L.marker(position, {
        title,
        alt: title,
        zIndexOffset: p.id === active ? 1000 : 0,
        icon: L.divIcon({
          className: "cmi-pin " + name,
          html: multi ? "+" + points.length : label(p.id),
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
      });
      marker
        .on("click", () => {
          if (multi)
            map.fitBounds(L.latLngBounds(points.map((x) => [x.lat, x.lng])), {
              padding: [48, 48],
              maxZoom: 18,
            });
          else select(p.id);
        })
        .addTo(group);
      const text = document.createElement("span");
      text.textContent = title;
      marker.bindTooltip(text, { direction: "top", offset: [0, -16] });
    }
  }
  map.on("zoomend", paint);
  if (all.length) fit(city.length > 12 && all.length >= 40 ? city : all);
  else map.setView([18.789, 98.99], 12);
  paint();
  const observer = new ResizeObserver(() => map.invalidateSize());
  observer.observe(node);
  return {
    focus: (id: number) => {
      active = id;
      const p = all.find((p) => p.id === id);
      if (p) map.setView([p.lat, p.lng], Math.max(15, map.getZoom()), { animate: false });
      paint();
    },
    fit: () => {
      if (all.length) fit(all);
    },
    remove: () => {
      observer.disconnect();
      map.remove();
      warning.remove();
    },
  };
}

export default function Explorer({ list, en, mapsKey, mapId, up, focus }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const [selected, select] = useState(focus);
  const [googleView, setGoogleView] = useState(false);
  const [count, setCount] = useState(0);
  const [failure, setFailure] = useState(false);
  const [done, setDone] = useState(false);
  const controls = useRef<{ focus: (id: number) => void; fit: () => void } | null>(null);
  const current = list.find((p) => p.id === selected);
  const inOrder = [...list].sort((a, b) => a.id - b.id);
  const firstCityId =
    list.length >= 40
      ? inOrder.find((p) => known(p) && Math.abs(p.lat - 18.789) < 0.028 && Math.abs(p.lng - 98.99) < 0.035)
          ?.id
      : undefined;
  const defaultId = firstCityId || inOrder.find(known)?.id || inOrder[0].id;
  const focusId = useRef(focus);
  const empty = !googleView && !list.some(known);
  // Vote counts and sorting do not reset the viewport.
  const spec = JSON.stringify(
    list
      .map(({ id, lat, lng, title, placeId, category }) => ({ id, lat, lng, title, placeId, category }))
      .sort((a, b) => a.id - b.id),
  );
  useEffect(() => {
    const host = node.current;
    if (!host) return;
    const data = JSON.parse(spec) as Place[];
    const region = document.createElement("div");
    region.className = "map-surface";
    host.replaceChildren(region);
    if (!googleView) {
      const map = openMap(region, data.filter(known), select, en, defaultId);
      controls.current = map;
      return () => {
        controls.current = null;
        map.remove();
      };
    }
    let cancelled = false;
    const markers = new Map<number, google.maps.marker.AdvancedMarkerElement>();
    async function mount() {
      await googleReady(mapsKey, en);
      const [{ Map: GMap }, { AdvancedMarkerElement }, { Geocoder }] = await Promise.all([
        google.maps.importLibrary("maps"),
        google.maps.importLibrary("marker"),
        google.maps.importLibrary("geocoding"),
      ]);
      if (cancelled) return;
      const map = new GMap(region, {
        mapId: mapId || "DEMO_MAP_ID",
        center: { lat: 18.789, lng: 98.99 },
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
      });
      const bounds = new google.maps.LatLngBounds();
      const geocoder = new Geocoder();
      const fit = () => {
        if (!bounds.isEmpty()) {
          map.fitBounds(bounds, 44);
          if (markers.size === 1) map.setZoom(15);
        }
      };
      controls.current = {
        fit,
        focus: (id) => {
          const pos = markers.get(id)?.position;
          if (pos) {
            map.panTo(pos);
            map.setZoom(16);
          }
        },
      };
      setCount(0);
      setDone(false);
      function add(p: Place, pos: google.maps.LatLngLiteral | google.maps.LatLng) {
        const marker = new AdvancedMarkerElement({ map, position: pos, title: p.title, gmpClickable: true });
        marker.addEventListener("gmp-click", () => select(p.id));
        bounds.extend(pos);
        markers.set(p.id, marker);
        setCount(markers.size);
      }
      for (const p of data.filter(known)) add(p, { lat: p.lat, lng: p.lng });
      fit();
      // Resolve only this explicitly requested view. Google coordinates never
      // enter D1, search, nearby calculations or the non-Google renderer.
      for (const p of data.filter((x) => !known(x) && x.placeId)) {
        if (cancelled) return;
        try {
          const r = await geocoder.geocode({ placeId: p.placeId! });
          if (cancelled) return;
          if (r.results.length) add(p, r.results[0].geometry.location);
        } catch (e) {
          if (String(e).match(/DENIED|LIMIT/)) break;
        }
      }
      if (!cancelled) {
        setDone(true);
        fit();
        controls.current?.focus(focusId.current);
      }
    }
    // Avoid starting billable lookups on every keystroke.
    const wait = window.setTimeout(
      () =>
        void mount().catch(() => {
          if (!cancelled) {
            setFailure(true);
            setGoogleView(false);
          }
        }),
      450,
    );
    return () => {
      clearTimeout(wait);
      cancelled = true;
      controls.current = null;
      markers.forEach((m) => (m.map = null));
      region.remove();
    };
  }, [spec, googleView, mapsKey, mapId, en, empty, defaultId]);
  useEffect(() => {
    focusId.current = current?.id || 0;
    if (focusId.current) controls.current?.focus(focusId.current);
  }, [current?.id, spec, googleView, defaultId]);
  const visible = googleView ? count : list.filter(known).length;
  const selectedPlace = current || list.find((p) => p.id === defaultId)!;
  const choose = (p: Place) => {
    select(p.id);
    controls.current?.focus(p.id);
    if (window.matchMedia("(max-width:840px)").matches)
      document.querySelector(".explorer-layout")?.scrollIntoView({ block: "start" });
  };
  const raw = mapsFor(selectedPlace).map;
  return (
    <section className="place-explorer" aria-label={en ? "Interactive map" : "互动地图"}>
      <div className="explorer-bar">
        <span>
          {en
            ? visible + " of " + list.length + " mapped"
            : list.length + " 个地点中已标出 " + visible + " 个"}
          {googleView && !done ? " …" : ""}
        </span>
        <button onClick={() => controls.current?.fit()} disabled={!visible}>
          <Crosshair size={18} />
          {en ? "Fit all" : "查看全域"}
        </button>
        {mapsKey && (
          <button
            onClick={() => {
              setGoogleView(!googleView);
              setFailure(false);
            }}
          >
            {googleView ? "OpenStreetMap" : "Google Maps"}
          </button>
        )}
      </div>
      <div className="explorer-layout">
        {empty ? (
          <div className="explorer-map is-empty">
            <p>
              {en ? "These locations still need coordinates." : "这些地点的坐标还在核对中。"}
              <a href={raw} {...linkWindow(raw)}>
                {en ? "Open in Google Maps" : "在 Google 地图查看"} ↗
              </a>
            </p>
          </div>
        ) : (
          <div ref={node} className="explorer-map" />
        )}
        <aside className="explorer-side">
          <div className="place-card" key={selectedPlace.id}>
            <a className="place-info" href={pathFor(selectedPlace.id, en)}>
              <Photo p={selectedPlace} eager />
              <div className="place-name">
                <Category p={selectedPlace} en={en} />
                <h2 dir="auto">{selectedPlace.title}</h2>
              </div>
              <p>{intro(selectedPlace, en)}</p>
            </a>
            <a className="place-original" href={raw} {...linkWindow(raw)}>
              {!pin(selectedPlace) && !googleView ? (en ? "Pin pending · " : "坐标待核 · ") : ""}Google Maps ↗
            </a>
            <Actions p={selectedPlace} en={en} onVote={up} />
          </div>
          <div className="map-index">
            {list.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => choose(p)}
                aria-pressed={p.id === selectedPlace.id}
              >
                <b>{label(p.id)}</b>
                <span dir="auto">{p.title}</span>
                {known(p) && <MapPin weight="fill" />}
              </button>
            ))}
          </div>
        </aside>
      </div>
      <p className="map-source">
        {failure && (en ? "Google Maps unavailable. " : "Google 地图暂时不可用。")}
        {en
          ? "Approximate pins. Check the destination before leaving. "
          : "图钉为参考位置，出发前请核对导航目的地。"}
        <a href="https://docs.overturemaps.org/attribution/" {...linkWindow("https://docs.overturemaps.org")}>
          © Overture Maps Foundation
        </a>{" "}
        · <a href="/map-data-notice.txt">{en ? "Licences" : "许可"}</a>
      </p>
    </section>
  );
}
