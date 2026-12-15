import data from "../src/data/network.json" with { type: "json" };
import { writeFileSync } from "node:fs";
// NTTA embeds this ArcGIS service in its public toll-rate map.
const url = new URL(
  "https://services.arcgis.com/pS2RA6RqB5M3sZIg/arcgis/rest/services/NTTA_TollLocation_TollRates_View_PROD/FeatureServer/0/query",
);
const rows = Object.values(data.lines).filter((r) => r.plaza);
const ids = [...new Set(rows.map((r) => r.plaza))];
url.search = new URLSearchParams({
  where: "PLAZA_ID IN (" + ids.join(",") + ")",
  returnGeometry: "false",
  f: "json",
  outFields:
    "PLAZA_ID,TYPE,TagFare,PlateFare,VehicleClass,PlazaCode,CORRIDOR,ScheduleType,FromTime,ToTime",
});
const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
if (!response.ok) throw Error("NTTA HTTP " + response.status);
const payload = await response.json();
// Ramp pairs share plaza IDs. Match the actual travel direction.
const features = payload.features?.filter(({ attributes: p }) =>
  rows.some((r) => r.plaza === p.PLAZA_ID && r.type === p.TYPE),
);
const directions = new Set(rows.map((r) => r.plaza + "/" + r.type));
if (features?.length !== directions.size)
  throw Error("Unexpected record count. Preserving verified fares.");
const changes = [];
for (const row of rows) {
  const p = features.find(
    (f) =>
      f.attributes.PLAZA_ID === row.plaza && f.attributes.TYPE === row.type,
  )?.attributes;
  if (
    !p ||
    p.ScheduleType !== "STANDARD" ||
    p.FromTime !== 0 ||
    p.ToTime !== 24 ||
    +p.VehicleClass !== 2 ||
    p.PlazaCode !== row.code ||
    p.CORRIDOR !== row.road ||
    !Number.isFinite(p.TagFare) ||
    !Number.isFinite(p.PlateFare) ||
    p.TagFare <= 0 ||
    p.PlateFare < p.TagFare
  )
    throw Error("Invalid record " + row.plaza);
  const tag = Math.round(p.TagFare * 100),
    mail = Math.round(p.PlateFare * 100);
  if (row.tag !== tag || row.mail !== mail) {
    changes.push({ plaza: row.plaza, tag, mail });
    Object.assign(row, { tag, mail });
  }
}
if (changes.length) {
  console.log("New two-axle rates (cents)", changes);
  writeFileSync(
    "candidate.json",
    JSON.stringify({ ...data, verified: null, effective: null }),
  );
  throw Error(
    "Review candidate against NTTA trip tables and effective dates before publishing.",
  );
}
if (new Date().toISOString().slice(0, 10) > "2027-06-30")
  throw Error("Review the new schedule period.");
console.log("All " + ids.length + " gantries match NTTA.");
