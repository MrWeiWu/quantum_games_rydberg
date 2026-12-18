import assert from "node:assert/strict";
import test from "node:test";

import {
  BELL_CIRCUIT,
  applyCZ,
  applyGateStep,
  applyH,
  createBasisState,
  createGateState,
  gateProbabilities,
  measureGateState,
  qubitMarginals,
} from "../src/gatelab.js";

test("H and CZ build a Bell state in the gate lab circuit", () => {
  const state = createGateState();
  for (const step of BELL_CIRCUIT) applyGateStep(state, step);
  const probabilities = gateProbabilities(state);
  assert.ok(Math.abs(probabilities[0] - 0.5) < 1e-12);
  assert.ok(Math.abs(probabilities[3] - 0.5) < 1e-12);
  assert.ok(Math.abs(probabilities[1]) < 1e-12);
  assert.ok(Math.abs(probabilities[2]) < 1e-12);
  const marginals = qubitMarginals(probabilities);
  assert.ok(Math.abs(marginals.q0 - 0.5) < 1e-12);
  assert.ok(Math.abs(marginals.q1 - 0.5) < 1e-12);
});

test("H on a single qubit creates an equal superposition", () => {
  const state = createGateState();
  applyH(state, 0);
  const probabilities = gateProbabilities(state);
  assert.ok(Math.abs(probabilities[0] - 0.5) < 1e-12);
  assert.ok(Math.abs(probabilities[2] - 0.5) < 1e-12);
});

test("CZ applies a minus sign only to |11>", () => {
  const state = createBasisState(3);
  applyCZ(state);
  assert.ok(Math.abs(state[3][0] + 1) < 1e-12);
  assert.ok(Math.abs(state[3][1]) < 1e-12);
  assert.deepEqual(state[0], [0, 0]);
});

test("gate measurement samples from the state distribution", () => {
  const state = createGateState();
  for (const step of BELL_CIRCUIT) applyGateStep(state, step);
  const result = measureGateState(state, () => 0.2);
  assert.equal(result.index, 0);
  assert.deepEqual(result.bits, [0, 0]);
  const other = measureGateState(state, () => 0.8);
  assert.equal(other.index, 3);
  assert.deepEqual(other.bits, [1, 1]);
});
