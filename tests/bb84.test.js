import assert from "node:assert/strict";
import test from "node:test";

import { runBb84Comparison } from "../src/bb84.js";
import { mulberry32 } from "../src/random.js";

test("BB84 detects an intercept-resend eavesdropper", () => {
  const clean = runBb84Comparison({ rounds: 4000, eve: false, random: mulberry32(11) });
  const attacked = runBb84Comparison({ rounds: 4000, eve: true, random: mulberry32(11) });
  assert.ok(clean.quantum.errorRate < 0.01);
  assert.ok(attacked.quantum.errorRate > 0.18);
  assert.ok(attacked.quantum.errorRate < 0.32);
  assert.equal(attacked.classical.errorRate, 0);
});
