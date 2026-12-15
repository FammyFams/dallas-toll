import L from "leaflet";
import { base } from "./base";
import network from "./data/network.json";

type Line = {
  name: string;
  ends: string;
  dir: string;
  miles: number;
  coords: number[][];
  point?: number[];
  tag?: number;
  mail?: number;
  road?: string;
  code?: string;
};
const lines: Record<string, Line> = network.lines;
const $ = (id: string) => document.getElementById(id)!;
const trip = $("trip") as HTMLSelectElement;
const metric = $("metric") as HTMLSelectElement;
const mobile = matchMedia("(max-width: 760px)");
const body = document.body;
body.classList.toggle("light", localStorage.theme === "light");
const map = L.map("map", {
  zoomControl: false,
  zoomSnap: 0.1,
  minZoom: 9,
  maxZoom: 15,
  attributionControl: false,
  maxBounds: [
    [32.45, -97.65],
    [33.65, -96.1],
  ],
});
L.control.attribution({ prefix: false }).addTo(map);
const tiles = base(map);
const roads = L.layerGroup().addTo(map),
  labels = L.layerGroup().addTo(map);
let pay: "tag" | "mail" = "tag";
const money = (c: number) => "$" + (c / 100).toFixed(2);
const names: Record<string, string> = {
  SRT: "Sam Rayburn Tollway",
  DNT: "Dallas North Tollway",
  PGBT: "President George Bush Turnpike",
  LLTB: "Lewisville Lake Toll Bridge",
  AATT: "Addison Airport Toll Tunnel",
};
const sources = {
  rates:
    "https://www.ntta.org/sites/default/files/2025-06/NTTAS_2025-2027_Toll%20Rate%20Tables.pdf",
  calc: "https://www.ntta.org/sites/default/files/2025-06/NTTAS%20Toll%20Calculator_April%202025.pdf",
  map: "https://www.ntta.org/toll-rate-map",
  dfw: "https://www.dfwairport.com/park/terminal/",
  lbj: "https://www.txdot.gov/discover/toll-roads-managed-lanes/txdot-toll-roads/dallas-fort-worth-area-toll-roads.html",
};
const link = (url: string, title: string) =>
  `<a href="${url}" target="_blank" rel="noopener">${title} ↗</a>`;
const date = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const dates =
  "Effective " +
  date(network.effective) +
  " – Jun 30, 2027 · Checked " +
  date(network.verified);
$("verified").textContent = "Verified " + date(network.verified);
const note =
  "TxDOT confirms EZ TAG acceptance on DFW toll roads. Estimates use the published TollTag rate. Exact HCTRA billing parity is unconfirmed. ZipCash means standard pay by mail, without autopay discounts.";
function dialog(html: string) {
  $("copy").innerHTML = html;
  document.querySelector("dialog")!.showModal();
}
$("dismiss").onclick = () => document.querySelector("dialog")!.close();
$("info").onclick = $("sources").onclick = () =>
  dialog(`<h2>Rates & sources</h2><p>${dates}</p>
<p>Two-axle vehicles, one way. ${note}</p>
<p>${link(sources.rates, "NTTA rates")} · ${link(sources.calc, "Trip tables")} · ${link(sources.map, "Gantry map")}</p>
<p>Each colored section represents one charge along the shown path. Per-mile values divide that charge by the displayed section length. Other entries and exits can change the fare. The map omits some ramps.</p>
<p>Airport trips start beyond the north plaza. ${link(sources.dfw, "Airport fees")} and ${link(sources.lbj, "TEXpress rates")} are separate. Purple follows the general corridor.</p>
<p>Approximate paths and distances from OSRM and ${link("https://www.openstreetmap.org/copyright", "OpenStreetMap contributors")} (ODbL). For comparison only. Follow posted signs.</p>`);
function detail(k: string) {
  const r = lines[k];
  const info =
    k === "dfw"
      ? `<p>Time-based airport fee, separate from all trips. For 0–8 minutes, DFW lists $12 with an enabled TollTag and $15 by card at exit from Oct 1, 2026. EZ TAG rate unavailable.</p>${link(sources.dfw, "DFW fee schedule")}`
      : k === "lbj"
        ? `<p>Dynamic pricing. Check the overhead sign before entering. No live price available. Line follows the I-635 corridor, not lane boundaries.</p>${link(sources.lbj, "TxDOT managed lanes")}`
        : r.tag
          ? `<h3>${names[r.road!]} · ${r.code}</h3><dl><dt>EZ TAG estimate</dt><dd>${money(r.tag)}</dd><dt>TollTag</dt><dd>${money(r.tag)}</dd><dt>ZipCash</dt><dd>${money(r.mail!)}</dd><dt>Tag savings</dt><dd>${money(r.mail! - r.tag)} (${percent(r.tag, r.mail!)})</dd><dt>Tag / mi</dt><dd>${money(r.tag / r.miles)}</dd><dt>Mail / mi</dt><dd>${money(r.mail! / r.miles)}</dd></dl><p>${note}</p><p>${dates}</p>${link(sources.rates, "NTTA rates")} · ${link(sources.map, "Gantry map")}`
          : "<p>No road toll on this section. Use general-purpose lanes only. Airport fees excluded.</p>";
  dialog(
    `<h2>${r.name}</h2><p>${r.ends} · ${r.dir} · ~${r.miles.toFixed(1)} mi</p>${info}`,
  );
}
const preset = () =>
  network.routes.find((r) => r.id === trip.value) ?? network.routes[0];
const route = () => preset().legs;
const percent = (tag: number, mail: number) =>
  Math.round((1 - tag / mail) * 100) + "%";
function fit(region = true) {
  const inset = mobile.matches
    ? 0
    : body.classList.contains("closed")
      ? 0
      : 368;
  const bottom = mobile.matches
    ? body.classList.contains("closed")
      ? 68
      : 265
    : 92;
  const bounds: L.LatLngBoundsExpression = region
    ? [
        [32.88, -97.095],
        [33.195, -96.675],
      ]
    : (route().flatMap((k) => lines[k].coords) as L.LatLngTuple[]);
  map.fitBounds(bounds, {
    paddingTopLeft: [inset + 35, mobile.matches ? 95 : 80],
    paddingBottomRight: [mobile.matches && !region ? 65 : 45, bottom],
    animate: false,
  });
}
const palette = ["#21ce8b", "#f4ca41", "#ff883d", "#ff5258"];
function amount(r: Line) {
  return metric.value === "save"
    ? r.mail! - r.tag!
    : Math.round(r[pay]! / (metric.value === "mile" ? r.miles : 1));
}
function color(k: string) {
  if (k === "dfw") return "#a5a0be";
  if (k === "lbj") return "#b68aff";
  if (!lines[k].tag) return "#95a5b7";
  const v = amount(lines[k]);
  return palette[
    (metric.value === "mile" ? [15, 25, 40] : [100, 150, 200]).filter(
      (t) => v >= t,
    ).length
  ];
}
function summary() {
  const alternate = network.routes.find((r) => r.id === preset().alternate);
  const legs = route().map((k) => lines[k]);
  const sum = (field: "tag" | "mail" | "miles") =>
    legs.reduce((s, r) => s + (r[field] || 0), 0);
  const tag = sum("tag"),
    mail = sum("mail");
  const tolls = route().filter((k) => lines[k].tag);
  $("summary").innerHTML =
    `<p class="meta">${sum("miles").toFixed(1)} mi &nbsp;·&nbsp; ${tag ? "Via " + [...new Set(legs.map((r) => r.road).filter(Boolean))].join(" + ") : "Via I-635 + Preston Rd"} &nbsp;·&nbsp; ${tolls.length} tolls</p>
 <div class="prices"><div>EZ TAG est.<strong>${money(tag)}</strong></div><div>ZipCash<strong>${money(mail)}</strong></div></div>
 <div class="save">${tag ? "Save " + money(mail - tag) + " with a tag <b>" + percent(tag, mail) + "</b>" : "No road tolls · General lanes"}</div>`;
  $("breakdown").innerHTML =
    `<div class="heading"><h2>Toll breakdown</h2>${pay === "tag" ? "EZ TAG est." : "ZipCash"}</div>` +
    tolls
      .map((k) => {
        const r = lines[k];
        return `<button class="row" data-k="${k}" style="--line:${color(k)}"><i></i><span>${r.name}<small>${r.road} · ${r.code} · ${r.miles.toFixed(1)} mi</small></span><b>${money(r[pay]!)}</b>›</button>`;
      })
      .join("") +
    `<p>${preset().origin === "Plano" ? "From PGBT at Dallas North Tollway." : "From DFW north exit. Airport fees excluded."} ${tag ? "EZ TAG uses TollTag prices as an estimate." : "Stay off TEXpress lanes."}</p>` +
    (alternate
      ? `<button id="alternate">${(tag ? "View toll-free route" : "View toll route") + " · " + alternate.legs.reduce((m, k) => m + lines[k].miles, 0).toFixed(1) + " mi"} →</button>`
      : "");
  document
    .querySelectorAll<HTMLElement>("[data-k]")
    .forEach((el) => (el.onclick = () => detail(el.dataset.k!)));
  if ($("alternate"))
    $("alternate").onclick = () => {
      trip.value = preset().alternate;
      changeTrip();
    };
}
const cities: [string, number, number][] = [
  ["Frisco", 33.15, -96.823],
  ["Plano", 33.02, -96.7],
  ["The Colony", 33.091, -96.889],
  ["Lewisville", 33.047, -96.995],
  ["Coppell", 32.954, -96.994],
  ["Carrollton", 32.953, -96.89],
  ["Addison", 32.961, -96.83],
  ["Grapevine", 32.935, -97.078],
  ["Irving", 32.815, -96.949],
  ["Richardson", 32.949, -96.73],
  ["Little Elm", 33.163, -96.938],
  ["Flower Mound", 33.03, -97.077],
  ["Farmers Branch", 32.929, -96.88],
  ["Allen", 33.104, -96.67],
  ["McKinney", 33.197, -96.615],
  ["Dallas", 32.78, -96.8],
  ["Las Colinas", 32.889, -96.946],
  ["DFW Airport", 32.898, -97.041],
];
let visible: string[] = [];
function annotate() {
  labels.clearLayers();
  const boxes: L.Bounds[] = [];
  function mark(
    pos: number[],
    html: string,
    cls: string,
    w: number,
    h: number,
    k = "",
    force = false,
    offset = 0,
    dx = 0,
  ) {
    const ll = pos as L.LatLngTuple;
    const pt = map.latLngToContainerPoint(ll).add([dx, offset]);
    const box = L.bounds(
      pt.subtract([w / 2 + 3, h / 2 + 3]),
      pt.add([w / 2 + 3, h / 2 + 3]),
    );
    if (
      !force &&
      !k &&
      (box.min!.x < 0 ||
        box.max!.x > map.getSize().x ||
        box.min!.y < 0 ||
        box.max!.y > map.getSize().y)
    )
      return;
    if (!force && boxes.some((b) => b.intersects(box))) return;
    boxes.push(box);
    const m = L.marker(ll, {
      icon: L.divIcon({
        className: cls,
        html,
        iconSize: [w, h],
        iconAnchor: [w / 2 - dx, h / 2 - offset],
      }),
      keyboard: !!k,
      interactive: !!k,
      title: k ? lines[k].name : "",
    }).addTo(labels);
    if (k) m.on("click", () => detail(k));
  }
  const current = route();
  const start = lines[current[0]].coords[0],
    end = lines[current[current.length - 1]].coords.at(-1)!;
  const origin = preset().origin === "Plano" ? "Plano" : "DFW";
  const destination = preset().destination;
  mark(
    start,
    "<i></i><b>" + origin + "</b>",
    "endpoint origin",
    18,
    18,
    "",
    true,
  );
  mark(end, "<i></i><b>" + destination + "</b>", "endpoint", 18, 18, "", true);
  for (const k of [
    ...current,
    ...visible.filter((k) => !current.includes(k)),
  ]) {
    const r = lines[k];
    if (
      !r.point ||
      (!current.includes(k) && mobile.matches && map.getZoom() < 11)
    )
      continue;
    const on = route().includes(k);
    mark(
      r.point,
      `<span style="--line:${color(k)}">${money(amount(r))}</span>`,
      "fare" + (on ? " active" : ""),
      56,
      26,
      k,
      on,
      r.code === "STOPY" ? 3 : -23,
      r.code === "STOPY" ? -42 : 0,
    );
  }
  for (const [name, y, x] of cities)
    if (name !== destination && name !== origin)
      mark(
        [y, x],
        name === "DFW Airport" ? "✈ DFW Airport" : name,
        "city",
        name.length * 8 + 14,
        20,
      );
  for (const [name, y, x] of [
    ["SRT", 33.032, -96.928],
    ["DNT", 33.07, -96.824],
    ["PGBT", 32.983, -96.91],
    ["PGBT", 33.012, -96.807],
    ["DNT", 32.944, -96.823],
    ["SRT", 33.107, -96.78],
    ["35E", 33.038, -96.992],
    ["635", 32.924, -96.855],
    ["75", 33.066, -96.691],
    ["114", 32.925, -97.011],
  ] as typeof cities)
    mark(
      [y, x],
      name,
      "shield " + (isNaN(parseInt(name)) ? "" : "blue"),
      38,
      20,
    );
  mark([33.105, -96.979], "Lewisville Lake", "lake", 114, 20);
  mark([32.981, -97.09], "Grapevine Lake", "lake", 114, 20);
}
function draw() {
  roads.clearLayers();
  const selected = route();
  visible = [
    "bridge",
    "tunnel",
    "dfw",
    "lbj",
    "sandy",
    "frank",
    "coit",
    "trinity",
    "parker",
    "eld",
    "custer",
    "stone",
    "josey",
    "tap",
  ]
    .filter(
      (k) =>
        !selected.some(
          (s) =>
            lines[s].point &&
            lines[s].code === lines[k].code &&
            lines[s].road === lines[k].road,
        ),
    )
    .concat(selected);
  for (const k of visible) {
    const r = lines[k],
      coords = r.coords as L.LatLngTuple[],
      on = selected.includes(k);
    const weight = on ? (r.tag ? 7 : 4) : 4.5;
    const dashArray = ["lbj", "dfw"].includes(k) ? "8 7" : undefined;
    L.polyline(coords, {
      color: on ? "#f6faff" : "#101922",
      weight: weight + (on ? 4 : 2),
      opacity: on ? 0.94 : 0.55,
      interactive: false,
      dashArray,
    }).addTo(roads);
    L.polyline(coords, {
      color: color(k),
      weight,
      opacity: on ? 1 : 0.9,
      dashArray,
    }).addTo(roads);
    L.polyline(coords, { weight: 17, opacity: 0 })
      .bindTooltip(
        r.name +
          " · " +
          (r.tag
            ? money(amount(r)) + (metric.value === "mile" ? "/mi" : "")
            : k === "dfw"
              ? "Time-based"
              : k === "lbj"
                ? "Dynamic"
                : "Free"),
        { sticky: true },
      )
      .on("click", () => detail(k))
      .addTo(roads);
    if (r.point)
      L.circleMarker(r.point as L.LatLngTuple, {
        radius: on ? 6 : 4.5,
        color: "#fff",
        weight: 2,
        fillColor: "#13202c",
        fillOpacity: 1,
      })
        .on("click", () => detail(k))
        .addTo(roads);
  }
  const isMile = metric.value === "mile";
  const scale = isMile
    ? ["<15¢", "15–24¢", "25–39¢", "40¢+"]
    : ["<$1", "$1–1.49", "$1.50–1.99", "$2+"];
  $("legend").innerHTML =
    "<b>" +
    (isMile ? "Toll / mi" : metric.value === "save" ? "Saved" : "Toll") +
    "</b>" +
    [...scale, "Free", "Dynamic", "Unverified"]
      .map(
        (label, i) =>
          `<span><i style="--line:${[...palette, "#95a5b7", "#b68aff", "#a5a0be"][i]}"></i>${label}</span>`,
      )
      .join("");
  annotate();
  summary();
}
function changeTrip() {
  if (!trip.value) trip.value = preset().id;
  body.classList.remove("expanded");
  fit(false);
  draw();
}
trip.onchange = changeTrip;
metric.onchange = draw;
document.querySelectorAll<HTMLElement>("[data-pay]").forEach(
  (el) =>
    (el.onclick = () => {
      pay = el.dataset.pay as typeof pay;
      document
        .querySelectorAll("[data-pay]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      if (metric.value === "save") metric.value = "total";
      draw();
    }),
);
$("theme").onclick = () => {
  localStorage.theme = body.classList.toggle("light") ? "light" : "dark";
  tiles.redraw();
};
$("fit").onclick = () => fit();
$("plus").onclick = () => map.zoomIn();
$("minus").onclick = () => map.zoomOut();
$("close").onclick = $("open").onclick = () => {
  body.classList.toggle("closed");
  body.classList.remove("expanded");
  fit();
};
$("expand").onclick = () => body.classList.toggle("expanded");
map.on("moveend", annotate);
mobile.addEventListener("change", () => fit(!mobile.matches));
fit(!mobile.matches);
draw();
