import assert from "node:assert/strict";
import test from "node:test";

import { normalizeConfig } from "../src/config.js";
import { runClassicalWalk } from "../src/classicalwalk.js";

test("classical twin walk is normalized and can reach the goal", () => {
  const result = runClassicalWalk(
    normalizeConfig({ targetRows: 2, targetCols: 2, T_us: 1, walls: [] }),
  );
  assert.ok(Math.abs(result.probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-9);
  assert.ok(result.hitProbability > 0);
});
