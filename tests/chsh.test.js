import assert from "node:assert/strict";
import test from "node:test";

import { idealBellDensity, runChshBatch } from "../src/chsh.js";
import { mulberry32 } from "../src/random.js";

test("Bell-state CHSH beats the classical 75% bound", () => {
  const quantum = runChshBatch({
    rounds: 6000,
    mode: "quantum",
    random: mulberry32(7),
    bellDensity: idealBellDensity(),
  });
  const classical = runChshBatch({
    rounds: 6000,
    mode: "classical",
    random: mulberry32(7),
  });
  assert.ok(quantum.rate > 0.82);
  assert.ok(quantum.rate < 0.89);
  assert.ok(classical.rate <= 0.76);
  assert.ok(quantum.rate > classical.rate);
});
