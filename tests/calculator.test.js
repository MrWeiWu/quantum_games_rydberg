import assert from "node:assert/strict";
import test from "node:test";

import {
  CALCULATOR_ACTIVE_TARGETS,
  applyCalculatorStateGate,
  buildCalculatorProgram,
  applyCalculatorTrajectoryNoise,
  calculatorMinPurity,
  calculatorRegisterDistribution,
  calculatorGateTargets,
  calculatorQubitProbabilityOne,
  createCalculatorState,
  runCalculatorClassical,
  runCalculatorStatevector,
  runPostselectedPreparation,
  sampleCalculatorB,
} from "../src/calculator.js";
import { mulberry32 } from "../src/random.js";

test("the 5-bit Cuccaro calculator handles 0-10 addition and subtraction", () => {
  for (let a = 0; a <= 10; a += 1) {
    for (let b = 0; b <= 10; b += 1) {
      assert.equal(runCalculatorClassical(a, b, "+").result, a + b);
      assert.equal(runCalculatorClassical(a, b, "-").result, a - b);
    }
  }
});

test("the statevector circuit with expanded Toffoli decomposition matches the calculator", () => {
  const cases = [
    [7, 8, "+", 15],
    [3, 5, "-", -2],
    [10, 10, "+", 20],
    [0, 10, "-", -10],
  ];
  for (const [a, b, operation, expected] of cases) {
    const result = runCalculatorStatevector(a, b, operation);
    assert.equal(result.result, expected);
    assert.ok(result.minPurity > 0.999);
    assert.equal(result.gates.some((item) => item.type === "ccx"), false);
  }
});

test("the calculator preserves A and leaves the 12 active targets", () => {
  const result = runCalculatorClassical(7, 8, "+");
  const aValue = result.bits.slice(0, 5).reduce((sum, bit, index) => sum | (bit << index), 0);
  assert.equal(aValue, 7);
  assert.equal(CALCULATOR_ACTIVE_TARGETS.length, 12);
  assert.ok(result.toffoliCount > 0);
  const expanded = buildCalculatorProgram(7, 8, "+");
  const firstToffoli = expanded.gates.find((item) => item.type === "t");
  assert.ok(firstToffoli);
  assert.ok(calculatorGateTargets(firstToffoli).length > 0);
});

test("quantum mode prepares a superposition and outputs a B distribution", () => {
  const result = runCalculatorStatevector(0, 3, "+", { superpositionA: true });
  assert.equal(result.result, null);
  assert.ok(result.minPurity < 0.6);
  assert.ok(result.distribution[3] > 0.12);
  assert.ok(result.distribution[10] > 0.12);
  assert.ok(result.distribution[2] < 1e-9);
});

test("deterministic UCRy state preparation gives a uniform 0-10 distribution", () => {
  const result = runCalculatorStatevector(0, 0, "+", { statePrep: "deterministic10" });
  assert.equal(result.statePrep, "deterministic10");
  assert.equal(result.result, null);
  for (let value = 0; value <= 10; value += 1) {
    assert.ok(Math.abs(result.distribution[value] - 1 / 11) < 1e-9);
  }
  assert.ok(result.distribution.slice(11).every((value) => value < 1e-9));
  assert.ok(result.minPurity < 0.6);
});

test("postselected preparation retries until A is uniform over 0-10", () => {
  let totalAttempts = 0;
  for (let sample = 0; sample < 40; sample += 1) {
    const prepared = runPostselectedPreparation(mulberry32(100 + sample));
    assert.ok(prepared.state);
    totalAttempts += prepared.attempts;
    const distribution = calculatorRegisterDistribution(prepared.state, 0, 5);
    for (let value = 0; value <= 10; value += 1) {
      assert.ok(Math.abs(distribution[value] - 1 / 11) < 1e-8);
    }
    assert.ok(distribution.slice(11).every((value) => value < 1e-9));
    assert.ok(calculatorQubitProbabilityOne(prepared.state, 4) < 1e-9);
  }
  assert.ok(totalAttempts / 40 > 1.1);
  assert.ok(totalAttempts / 40 < 2.0);
});

test("the expanded Toffoli creates superposition without entangling basis inputs", () => {
  const program = buildCalculatorProgram(7, 8, "+");
  const state = createCalculatorState();
  let minimumPurity = 1;
  let sawSuperposition = false;
  for (const item of program.gates) {
    applyCalculatorStateGate(state, item);
    minimumPurity = Math.min(minimumPurity, calculatorMinPurity(state));
    const probabilities = Array.from({ length: 12 }, (_, qubit) =>
      calculatorQubitProbabilityOne(state, qubit),
    );
    if (probabilities.some((value) => value > 0.01 && value < 0.99)) {
      sawSuperposition = true;
    }
  }
  assert.equal(sawSuperposition, true);
  assert.ok(minimumPurity > 0.999);
  assert.ok(calculatorMinPurity(state) > 0.999);
});

test("invalid calculator inputs clamp to 0-10", () => {
  const program = buildCalculatorProgram(99, -4, "+");
  assert.equal(program.inputA, 10);
  assert.equal(program.inputB, 0);
});

test("Lindblad trajectories include T1 damping and readout sampling", () => {
  const random = mulberry32(77);
  let damped = 0;
  for (let shot = 0; shot < 200; shot += 1) {
    const state = createCalculatorState();
    applyCalculatorStateGate(state, { type: "x", target: 0 });
    applyCalculatorTrajectoryNoise(
      state,
      { t1Us: 1, t2Us: 100000, gateDurationUs: 1 },
      random,
    );
    if (calculatorQubitProbabilityOne(state, 0) < 0.5) damped += 1;
  }
  assert.ok(damped > 80);
  assert.ok(damped < 180);
  const zeroState = createCalculatorState();
  assert.equal(sampleCalculatorB(zeroState, random), 0);
});
