import assert from "node:assert/strict";
import test from "node:test";

import {
  applyHadamardRegisterPulseDensity,
  applyCZPulseDensity,
  createGateDensity,
  densityProbabilities,
  measureDensity,
  samplePureQubit,
} from "../src/lindblad.js";
import { DEFAULT_PULSE_CONFIG } from "../src/pulse.js";

test("Lindblad H and CZ density gates preserve normalized probabilities", () => {
  let density = createGateDensity();
  density = applyHadamardRegisterPulseDensity(density, 0, DEFAULT_PULSE_CONFIG);
  density = applyHadamardRegisterPulseDensity(density, 1, DEFAULT_PULSE_CONFIG);
  density = applyCZPulseDensity(density, DEFAULT_PULSE_CONFIG);
  const probabilities = densityProbabilities(density);
  assert.ok(Math.abs(probabilities.reduce((sum, value) => sum + value, 0) - 1) < 1e-3);
});

test("density measurement collapses to a valid basis state", () => {
  let density = createGateDensity();
  density = applyHadamardRegisterPulseDensity(density, 0, DEFAULT_PULSE_CONFIG);
  const result = measureDensity(density, () => 0.2);
  assert.ok(result.index === 0 || result.index === 2);
  const after = densityProbabilities(result.density);
  assert.equal(after[result.index], 1);
  assert.equal(after.reduce((sum, value) => sum + value, 0), 1);
});

test("pure-state sampling from a density matrix is normalized", () => {
  const density = [
    [[0.5, 0], [0.5, 0]],
    [[0.5, 0], [0.5, 0]],
  ];
  const state = samplePureQubit(density, () => 0.25);
  const norm = state[0][0] ** 2 + state[0][1] ** 2 + state[1][0] ** 2 + state[1][1] ** 2;
  assert.ok(Math.abs(norm - 1) < 1e-12);
});
