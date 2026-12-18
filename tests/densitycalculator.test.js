import assert from "node:assert/strict";
import test from "node:test";

import {
  applySmallReadout,
  buildSmallProgram,
  runSmallDensity,
} from "../src/densitycalculator.js";

test("8-qubit full density calculator handles 0-5 addition", () => {
  for (let a = 0; a <= 5; a += 1) {
    for (let b = 0; b <= 5; b += 1) {
      const result = runSmallDensity(a, b, "+", { noise: false });
      assert.equal(result.result, a + b);
      assert.ok(Math.abs(result.distribution[a + b] - 1) < 1e-9);
    }
  }
});

test("8-qubit full density calculator handles signed two's-complement subtraction", () => {
  for (let a = 0; a <= 5; a += 1) {
    for (let b = 0; b <= 5; b += 1) {
      const result = runSmallDensity(a, b, "-", { noise: false });
      const expected = (a - b + 16) & 15;
      assert.equal(result.result, expected);
      assert.ok(Math.abs(result.distribution[expected] - 1) < 1e-9);
    }
  }
  assert.equal(runSmallDensity(0, 5, "-", { noise: false }).result, 11);
});

test("8-qubit density channels preserve normalization and readout distribution", () => {
  const result = runSmallDensity(5, 5, "+", {
    noise: true,
    t1Us: 30,
    t2Us: 20,
    gateDurationUs: 0.2,
    readoutError: 0.02,
  });
  const total = result.distribution.reduce((sum, value) => sum + value, 0);
  assert.ok(Math.abs(total - 1) < 1e-8);
  const densityTotal = result.density.real.reduce((sum, value, index) => {
    const row = Math.floor(index / 256);
    const column = index % 256;
    return sum + (row === column ? value : 0);
  }, 0);
  assert.ok(Math.abs(densityTotal - 1) < 1e-8);
});

test("8-qubit density readout error moves probability to flipped values", () => {
  const distribution = new Array(16).fill(0);
  distribution[10] = 1;
  const noisy = applySmallReadout(distribution, 0.01);
  const total = noisy.reduce((sum, value) => sum + value, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(noisy[10] < 1);
  assert.ok(noisy[10] > 0.9);
  assert.ok(noisy[11] > 0);
  const program = buildSmallProgram(5, 5, "+");
  assert.equal(program.gateCount, 116);
});
