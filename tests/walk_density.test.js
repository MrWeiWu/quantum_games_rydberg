import assert from "node:assert/strict";
import test from "node:test";

import { normalizeConfig } from "../src/config.js";
import { runWalk, walkSiteT2Values } from "../src/walk.js";

function purity(result) {
  let value = 0;
  const count = result.cellCount;
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      value +=
        result.densityReal[row][column] ** 2 +
        result.densityImaginary[row][column] ** 2;
    }
  }
  return value;
}

test("A walk uses a normalized density matrix with off-diagonal dephasing", () => {
  const slow = runWalk(
    normalizeConfig({ targetRows: 2, targetCols: 2, T_us: 1, walkT2Us: 1000 }),
  );
  const fast = runWalk(
    normalizeConfig({ targetRows: 2, targetCols: 2, T_us: 1, walkT2Us: 1 }),
  );
  assert.ok(Math.abs(slow.probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-9);
  assert.ok(Math.abs(fast.probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-9);
  assert.ok(purity(fast) < purity(slow));
});

test("site T2 values are independent across the array", () => {
  const config = normalizeConfig({
    targetRows: 4,
    targetCols: 4,
    walkT2Us: 100,
    walkT2Spread: 0.25,
  });
  const values = walkSiteT2Values(config);
  assert.equal(values.length, 16);
  assert.ok(new Set(values).size > 1);
});
