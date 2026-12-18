const INV_SQRT_2 = 1 / Math.SQRT2;
const C = (real = 0, imaginary = 0) => [real, imaginary];

function cadd(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}

function cmul(a, b) {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}

function cscale(a, scale) {
  return [a[0] * scale, a[1] * scale];
}

function cabs2(a) {
  return a[0] * a[0] + a[1] * a[1];
}

export const BELL_CIRCUIT = Object.freeze([
  { type: "H", qubit: 0, label: "H(q0)" },
  { type: "H", qubit: 1, label: "H(q1)" },
  { type: "CZ", label: "CZ(q0,q1)" },
  { type: "H", qubit: 1, label: "H(q1)" },
]);

export function createGateState() {
  return [C(1), C(0), C(0), C(0)];
}

export function createBasisState(index) {
  const state = [C(0), C(0), C(0), C(0)];
  state[index] = C(1);
  return state;
}

export function applyH(state, qubit) {
  if (qubit === 0) {
    for (const target of [0, 1]) {
      const low = state[target];
      const high = state[target + 2];
      state[target] = cscale(cadd(low, high), INV_SQRT_2);
      state[target + 2] = cscale([low[0] - high[0], low[1] - high[1]], INV_SQRT_2);
    }
    return;
  }

  for (const control of [0, 2]) {
    const zero = state[control];
    const one = state[control + 1];
    state[control] = cscale(cadd(zero, one), INV_SQRT_2);
    state[control + 1] = cscale([zero[0] - one[0], zero[1] - one[1]], INV_SQRT_2);
  }
}

export function applyCZ(state) {
  state[3] = cscale(state[3], -1);
}

export function applyGateStep(state, step) {
  if (step.type === "H") {
    applyH(state, step.qubit);
    return;
  }
  if (step.type === "CZ") {
    applyCZ(state);
  }
}

export function gateProbabilities(state) {
  const probabilities = new Array(4);
  for (let index = 0; index < 4; index += 1) probabilities[index] = cabs2(state[index]);
  return probabilities;
}

export function qubitMarginals(probabilities) {
  return {
    q0: probabilities[2] + probabilities[3],
    q1: probabilities[1] + probabilities[3],
  };
}

export function measureGateState(state, random) {
  const probabilities = gateProbabilities(state);
  let threshold = random();
  let index = 3;
  for (let candidate = 0; candidate < 4; candidate += 1) {
    threshold -= probabilities[candidate];
    if (threshold <= 0) {
      index = candidate;
      break;
    }
  }
  return {
    index,
    bits: [(index >> 1) & 1, index & 1],
    probabilities,
  };
}
