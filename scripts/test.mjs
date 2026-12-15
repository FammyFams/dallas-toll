import assert from "node:assert/strict";
import test from "node:test";
import data from "../src/data/network.json" with { type: "json" };
const { lines, routes } = data;
test("Distinct gantries, connected paths and published trip table totals", () => {
  const expected = [
    [467, 934, 24.9],
    [403, 806, 20.5],
    [403, 806, 22.9],
    [187, 374, 10.1],
    [0, 0, 26.5],
  ];
  routes.forEach(({ legs: keys }, i) => {
    const rows = keys.map((k) => lines[k]);
    if (routes[i].origin !== "Plano") {
      assert.equal(routes[i].origin, "Love Field");
      assert.deepEqual(rows[0].coords[0], [32.84339, -96.85056]);
    }
    rows
      .slice(1)
      .forEach((r, j) => assert.deepEqual(r.coords[0], rows[j].coords.at(-1)));
    const ids = rows.map((r) => r.plaza).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length);
    const total = (f) => rows.reduce((n, r) => n + (r[f] ?? 0), 0);
    assert.deepEqual(
      [total("tag"), total("mail"), +total("miles").toFixed(1)],
      expected[i],
    );
  });
});
test("Gantry rates and positions", () => {
  for (const r of Object.values(lines)) {
    assert.ok(r.miles > 0);
    if (!r.plaza) continue;
    assert.equal(r.mail, 2 * r.tag);
    assert.ok(Number.isInteger(r.tag) && r.tag > 0);
    assert.ok(
      r.coords.some(
        ([y, x]) => Math.hypot(y - r.point[0], x - r.point[1]) < 0.004,
      ),
      r.name,
    );
  }
});
