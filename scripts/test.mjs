import assert from "node:assert/strict";
import test from "node:test";
import data from "../src/data/network.json" with { type: "json" };
const { lines, routes } = data;
test("Distinct gantries, connected paths and published trip table totals", () => {
  const expected = [
    [329, 658, 23.9],
    [265, 530, 19.1],
    [265, 530, 17.1],
    [187, 374, 10.1],
    [0, 0, 33],
  ];
  routes.forEach(({ legs: keys }, i) => {
    const rows = keys.map((k) => lines[k]);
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
