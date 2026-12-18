import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_PULSE_CONFIG,
  applyCZUnitary,
  applyToQubit,
  czPulseSimulation,
  hadamardFidelity,
  hadamardPulseUnitary,
  pulseUnitary,
} from "../src/pulse.js";

test("the default single-qubit pulse is a calibrated Hadamard", () => {
  assert.ok(Math.abs(hadamardFidelity(DEFAULT_PULSE_CONFIG) - 1) < 1e-12);
  const unitary = hadamardPulseUnitary(DEFAULT_PULSE_CONFIG);
  assert.ok(Math.abs(unitary[0][0][0]) < 1e-12);
  assert.ok(Math.abs(unitary[0][0][1] + Math.SQRT1_2) < 1e-12);
});

test("a detuned pulse produces a coherent pulse error", () => {
  const detuned = { ...DEFAULT_PULSE_CONFIG, detuningMHz: 1.1 };
  const fidelity = hadamardFidelity(detuned);
  assert.ok(fidelity < 1);
  assert.ok(fidelity > 0.9);
});

test("the Rydberg blockade pulse sequence gives a CZ gate", () => {
  const simulation = czPulseSimulation(DEFAULT_PULSE_CONFIG);
  assert.ok(simulation.fidelity > 0.999);
  assert.ok(Math.abs(simulation.unitary[3][3][0] + 1) < 1e-6);
  assert.ok(Math.abs(simulation.unitary[0][0][0] - 1) < 1e-6);
});

test("pulse application on a two-qubit state matches a Hadamard", () => {
  const pureZero = [
    [1, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  const hadamard = hadamardPulseUnitary(DEFAULT_PULSE_CONFIG);
  const result = applyToQubit(pureZero, 0, hadamard);
  assert.ok(Math.abs(result[0][0] ** 2 + result[0][1] ** 2 - 0.5) < 1e-12);
  assert.ok(Math.abs(result[2][0] ** 2 + result[2][1] ** 2 - 0.5) < 1e-12);
});

test("an imperfect pulse produces a different unitary", () => {
  const perfect = pulseUnitary({
    omegaMHz: 1,
    detuningMHz: 1,
    durationUs: 1 / (2 * Math.SQRT2),
  });
  const imperfect = pulseUnitary({
    omegaMHz: 1,
    detuningMHz: 1,
    durationUs: 0.5,
  });
  assert.notDeepEqual(perfect, imperfect);
});
