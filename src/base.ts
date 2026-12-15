import L from "leaflet";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

// Paint OpenMapTiles directly so the line hierarchy stays quiet behind the fares.
export function base(map: L.Map) {
  const url = fetch("https://tiles.openfreemap.org/planet")
    .then((r) => r.json())
    .then((d) => d.tiles[0] as string);
  const options = {
    tileSize: 256,
    maxNativeZoom: 14,
    attribution:
      '<a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://openmaptiles.org">© OpenMapTiles</a> · <a href="https://openstreetmap.org/copyright">© OpenStreetMap</a>',
  };
  const cache = new Map<string, Uint8Array>();
  class BaseTiles extends L.GridLayer {
    createTile(coord: L.Coords, done: L.DoneCallback) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 512;
      const ctx = canvas.getContext("2d")!;
      async function paint() {
        const path = L.Util.template(await url, coord);
        let bytes = cache.get(path);
        if (!bytes) {
          const response = await fetch(path);
          if (!response.ok) throw Error("Map unavailable");
          bytes = new Uint8Array(await response.arrayBuffer());
          if (cache.size > 100) cache.delete(cache.keys().next().value!);
          cache.set(path, bytes);
        }
        const layers = new VectorTile(new PbfReader(bytes)).layers;
        const light = document.body.classList.contains("light");
        const water = light ? "#9bcde5" : "#183e57",
          park = light ? "#cae1cb" : "#243e38";
        for (const key of [
          "landcover",
          "park",
          "waterway",
          "water",
          "aeroway",
          "transportation",
        ]) {
          const features = layers[key];
          if (!features) continue;
          const scale = 512 / features.extent;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          const roads: [number, Path2D][] = [];
          for (let i = 0; i < features.length; i++) {
            const f = features.feature(i),
              type = String(f.properties.class);
            if (
              key === "landcover" &&
              !["wood", "grass", "wetland", "forest"].includes(type)
            )
              continue;
            if (
              key === "transportation" &&
              ["rail", "path", "service", "track", "transit"].includes(type)
            )
              continue;
            const path = new Path2D();
            for (const line of f.loadGeometry()) {
              line.forEach(({ x, y }, j) =>
                j ? path.lineTo(x, y) : path.moveTo(x, y),
              );
            }
            if (key === "transportation") {
              const level = ["motorway", "trunk"].includes(type)
                ? 3
                : type === "primary"
                  ? 2
                  : ["secondary", "tertiary"].includes(type)
                    ? 1
                    : 0;
              roads.push([level, path]);
            } else {
              ctx.fillStyle = ctx.strokeStyle = key.startsWith("water")
                ? water
                : key === "aeroway"
                  ? light
                    ? "#c2c9d0"
                    : "#475362"
                  : park;
              ctx.lineWidth = (key === "aeroway" ? 5 : 2) / scale;
              if (f.type === 3) ctx.fill(path, "evenodd");
              else ctx.stroke(path);
            }
          }
          for (const [level, path] of roads.sort((a, b) => a[0] - b[0])) {
            ctx.strokeStyle = (
              light
                ? ["#fafbf9", "#ffffff", "#fff", "#fcfcfa"]
                : ["#303a45", "#39444f", "#44505d", "#566373"]
            )[level];
            ctx.lineWidth = [1.15, 2, 3, 5][level] / scale;
            ctx.stroke(path);
          }
        }
        done(undefined, canvas);
      }
      paint().catch((err) => {
        done(err, canvas);
        document.body.classList.add("tile-error");
      });
      return canvas;
    }
  }
  const layer = new BaseTiles(options).addTo(map);
  return layer;
}
