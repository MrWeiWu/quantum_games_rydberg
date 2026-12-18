export const CALCULATOR_QUBIT_LABELS = {
  0: "A0",
  1: "A1",
  2: "A2",
  3: "A3",
  4: "A4",
  5: "B0",
  6: "B1",
  7: "B2",
  8: "B3",
  9: "B4",
  10: "C",
  11: "H",
};

export const CALCULATOR_ACTIVE_TARGETS = Object.keys(CALCULATOR_QUBIT_LABELS).map(Number);
const QUBIT_COUNT = 12;
const AMPLITUDE_COUNT = 1 << QUBIT_COUNT;
const INV_SQRT2 = Math.SQRT1_2;
const T_PHASE_REAL = INV_SQRT2;
const T_PHASE_IMAG = INV_SQRT2;

function gate(type, fields = {}) {
  return { type, ...fields };
}

function majGates(x, y, z) {
  return [
    gate("cx", { control: z, target: y }),
    gate("cx", { control: z, target: x }),
    gate("ccx", { controls: [x, y], target: z }),
  ];
}

function umaGates(x, y, z) {
  return [
    gate("x", { target: y }),
    gate("cx", { control: x, target: y }),
    gate("ccx", { controls: [x, y], target: z }),
    gate("x", { target: y }),
    gate("cx", { control: z, target: x }),
    gate("cx", { control: z, target: y }),
  ];
}

// Standard 15-gate Toffoli decomposition: 2 H, 7 T/T†, 6 CNOT.
function toffoliDecomposition(x, y, z) {
  return [
    gate("h", { target: z }),
    gate("cx", { control: y, target: z }),
    gate("tdg", { target: z }),
    gate("cx", { control: x, target: z }),
    gate("t", { target: z }),
    gate("cx", { control: y, target: z }),
    gate("t", { target: y }),
    gate("tdg", { target: z }),
    gate("cx", { control: x, target: z }),
    gate("cx", { control: x, target: y }),
    gate("t", { target: z }),
    gate("h", { target: z }),
    gate("t", { target: x }),
    gate("tdg", { target: y }),
    gate("cx", { control: x, target: y }),
  ];
}

function uniformRangeStatePrep(maxValue, qubitCount = 4) {
  const size = 1 << qubitCount;
  const probabilities = new Array(size).fill(0);
  for (let value = 0; value <= maxValue; value += 1) probabilities[value] = 1 / (maxValue + 1);
  const gates = [];

  for (let level = qubitCount - 1; level >= 0; level -= 1) {
    const controls = [];
    for (let bit = qubitCount - 1; bit > level; bit -= 1) controls.push(bit);
    const angles = new Array(1 << controls.length).fill(0);
    for (let pattern = 0; pattern < 1 << controls.length; pattern += 1) {
      let total = 0;
      let zero = 0;
      for (let value = 0; value < size; value += 1) {
        let matches = true;
        for (let controlIndex = 0; controlIndex < controls.length; controlIndex += 1) {
          const bit = (value >> controls[controlIndex]) & 1;
          if (bit !== ((pattern >> controlIndex) & 1)) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
        total += probabilities[value];
        if (((value >> level) & 1) === 0) zero += probabilities[value];
      }
      if (total > 0 && zero > 0 && zero < total) {
        angles[pattern] = 2 * Math.acos(Math.sqrt(zero / total));
      }
    }
    gates.push(gate("ucry", { controls, target: level, angles }));
  }
  return gates;
}

function logicalCalculatorGates(inputA, inputB, operation, options = {}) {
  const a = Math.max(0, Math.min(10, Math.round(inputA)));
  const b = Math.max(0, Math.min(10, Math.round(inputB)));
  const gates = [];
  const statePrep =
    options.statePrep ?? (options.superpositionA ? "h" : "basis");
  const superpositionA = statePrep !== "basis";

  if (statePrep === "h") {
    // |+> on A0,A1,A2 prepares the uniform superposition of 0..7.
    gates.push(gate("h", { target: 0 }));
    gates.push(gate("h", { target: 1 }));
    gates.push(gate("h", { target: 2 }));
  } else if (statePrep === "deterministic10") {
    gates.push(...uniformRangeStatePrep(10, 4));
  } else {
    for (let bit = 0; bit < 5; bit += 1) {
      if ((a >> bit) & 1) gates.push(gate("x", { target: bit }));
    }
  }

  if (operation === "+") {
    for (let bit = 0; bit < 5; bit += 1) {
      if ((b >> bit) & 1) gates.push(gate("x", { target: 5 + bit }));
    }
  } else {
    for (let bit = 0; bit < 5; bit += 1) {
      if (!((b >> bit) & 1)) gates.push(gate("x", { target: 5 + bit }));
    }
    gates.push(gate("x", { target: 10 }));
  }

  for (let bit = 0; bit < 5; bit += 1) {
    const x = bit === 0 ? 10 : bit - 1;
    const y = 5 + bit;
    const z = bit;
    gates.push(...majGates(x, y, z));
  }
  gates.push(gate("cx", { control: 4, target: 11 }));
  for (let bit = 4; bit >= 0; bit -= 1) {
    const x = bit === 0 ? 10 : bit - 1;
    const y = 5 + bit;
    const z = bit;
    gates.push(...umaGates(x, y, z));
  }

  return {
    gates,
    inputA: a,
    inputB: b,
    operation,
    superpositionA,
    statePrep,
    logicalToffoliCount: gates.filter((item) => item.type === "ccx").length,
  };
}

export function buildCalculatorProgram(inputA, inputB, operation, options = {}) {
  const logical = logicalCalculatorGates(inputA, inputB, operation, options);
  const gates = [];
  for (const item of logical.gates) {
    if (item.type === "ccx") {
      gates.push(...toffoliDecomposition(...item.controls, item.target));
    } else {
      gates.push(item);
    }
  }
  const count = (type) => gates.filter((item) => item.type === type).length;
  return {
    ...logical,
    gates,
    gateCount: gates.length,
    hCount: count("h"),
    tCount: count("t") + count("tdg"),
    cnotCount: count("cx"),
    xCount: count("x"),
  };
}

function amplitudeSquared(real, imag) {
  return real * real + imag * imag;
}

export function createCalculatorState() {
  const real = new Float64Array(AMPLITUDE_COUNT);
  const imag = new Float64Array(AMPLITUDE_COUNT);
  real[0] = 1;
  return { real, imag };
}

function swapPair(real, imag, i, j) {
  const temporaryReal = real[i];
  const temporaryImag = imag[i];
  real[i] = real[j];
  imag[i] = imag[j];
  real[j] = temporaryReal;
  imag[j] = temporaryImag;
}

export function applyCalculatorStateGate(state, item) {
  const { real, imag } = state;
  if (item.type === "ucry") {
    const targetMask = 1 << item.target;
    const controlBits = item.controls ?? [];
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & targetMask) continue;
      const other = index | targetMask;
      let pattern = 0;
      for (let controlIndex = 0; controlIndex < controlBits.length; controlIndex += 1) {
        if ((index >> controlBits[controlIndex]) & 1) {
          pattern |= 1 << controlIndex;
        }
      }
      const angle = item.angles[pattern];
      const cosine = Math.cos(angle / 2);
      const sine = Math.sin(angle / 2);
      const aReal = real[index];
      const aImag = imag[index];
      const bReal = real[other];
      const bImag = imag[other];
      real[index] = cosine * aReal - sine * bReal;
      imag[index] = cosine * aImag - sine * bImag;
      real[other] = sine * aReal + cosine * bReal;
      imag[other] = sine * aImag + cosine * bImag;
    }
    return state;
  }
  if (item.type === "x") {
    const mask = 1 << item.target;
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if ((index & mask) === 0) swapPair(real, imag, index, index | mask);
    }
    return state;
  }
  if (item.type === "cx") {
    const controlMask = 1 << item.control;
    const targetMask = 1 << item.target;
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if ((index & controlMask) && !(index & targetMask)) {
        swapPair(real, imag, index, index | targetMask);
      }
    }
    return state;
  }
  if (item.type === "h") {
    const mask = 1 << item.target;
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & mask) continue;
      const other = index | mask;
      const aReal = real[index];
      const aImag = imag[index];
      const bReal = real[other];
      const bImag = imag[other];
      real[index] = INV_SQRT2 * (aReal + bReal);
      imag[index] = INV_SQRT2 * (aImag + bImag);
      real[other] = INV_SQRT2 * (aReal - bReal);
      imag[other] = INV_SQRT2 * (aImag - bImag);
    }
    return state;
  }
  if (item.type === "t" || item.type === "tdg") {
    const mask = 1 << item.target;
    const sign = item.type === "t" ? 1 : -1;
    const phaseReal = INV_SQRT2;
    const phaseImag = sign * INV_SQRT2;
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (!(index & mask)) continue;
      const oldReal = real[index];
      const oldImag = imag[index];
      real[index] = oldReal * phaseReal - oldImag * phaseImag;
      imag[index] = oldReal * phaseImag + oldImag * phaseReal;
    }
    return state;
  }
  if (item.type === "ccx") {
    const firstMask = 1 << item.controls[0];
    const secondMask = 1 << item.controls[1];
    const targetMask = 1 << item.target;
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if ((index & firstMask) && (index & secondMask) && !(index & targetMask)) {
        swapPair(real, imag, index, index | targetMask);
      }
    }
    return state;
  }
  return state;
}

export function calculatorGateTargets(item) {
  if (item.type === "ucry") return [...(item.controls ?? []), item.target];
  if (item.type === "x" || item.type === "h" || item.type === "t" || item.type === "tdg") {
    return [item.target];
  }
  if (item.type === "cx") return [item.control, item.target];
  if (item.type === "ccx") return [...item.controls, item.target];
  return [];
}

export function describeCalculatorGate(item) {
  const label = (index) => CALCULATOR_QUBIT_LABELS[index] ?? `q${index}`;
  if (item.type === "x") return `X(${label(item.target)})`;
  if (item.type === "h") return `H(${label(item.target)})`;
  if (item.type === "t") return `T(${label(item.target)})`;
  if (item.type === "tdg") return `T†(${label(item.target)})`;
  if (item.type === "cx") {
    return `CNOT(${label(item.control)} → ${label(item.target)})`;
  }
  if (item.type === "ccx") {
    return `Toffoli(${label(item.controls[0])}, ${label(item.controls[1])} → ${label(
      item.target,
    )})`;
  }
  if (item.type === "ucry") {
    const controls = (item.controls ?? []).map(label);
    return controls.length
      ? `UCRy(${controls.join(",")} → ${label(item.target)})`
      : `Ry(${label(item.target)})`;
  }
  return item.type;
}

export function calculatorQubitProbabilityOne(state, qubit) {
  const mask = 1 << qubit;
  let total = 0;
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    if (index & mask) total += amplitudeSquared(state.real[index], state.imag[index]);
  }
  return total;
}

export function calculatorRegisterDistribution(state, start, length) {
  const distribution = new Array(1 << length).fill(0);
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    const value = (index >> start) & ((1 << length) - 1);
    distribution[value] += amplitudeSquared(state.real[index], state.imag[index]);
  }
  return distribution;
}

export function measureCalculatorQubit(state, qubit, random) {
  const mask = 1 << qubit;
  let probabilityOne = 0;
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    if (index & mask) probabilityOne += amplitudeSquared(state.real[index], state.imag[index]);
  }
  const outcome = random() < probabilityOne ? 1 : 0;
  let norm = 0;
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    if (((index & mask) !== 0 ? 1 : 0) !== outcome) {
      state.real[index] = 0;
      state.imag[index] = 0;
    } else {
      norm += amplitudeSquared(state.real[index], state.imag[index]);
    }
  }
  if (norm > 0) {
    const scale = 1 / Math.sqrt(norm);
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      state.real[index] *= scale;
      state.imag[index] *= scale;
    }
  }
  return outcome;
}

export function postselectedPrepProgram() {
  return {
    setGates: [
      gate("h", { target: 0 }),
      gate("h", { target: 1 }),
      gate("h", { target: 2 }),
      gate("h", { target: 3 }),
      // temp1 (H) = A1 & A0
      gate("ccx", { controls: [1, 0], target: 11 }),
      // temp2 (A4) = A2 OR temp1
      gate("cx", { control: 2, target: 4 }),
      gate("cx", { control: 11, target: 4 }),
      gate("ccx", { controls: [2, 11], target: 4 }),
      // flag (C) = A3 & temp2
      gate("ccx", { controls: [3, 4], target: 10 }),
    ],
    uncomputeGates: [
      gate("ccx", { controls: [2, 11], target: 4 }),
      gate("cx", { control: 11, target: 4 }),
      gate("cx", { control: 2, target: 4 }),
      gate("ccx", { controls: [1, 0], target: 11 }),
    ],
    flagTarget: 10,
    successProbability: 11 / 16,
  };
}

export function runPostselectedPreparation(random, maximumAttempts = 10000) {
  const program = postselectedPrepProgram();
  for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
    const state = createCalculatorState();
    for (const item of program.setGates) applyCalculatorStateGate(state, item);
    const flag = measureCalculatorQubit(state, program.flagTarget, random);
    if (flag === 0) {
      for (const item of program.uncomputeGates) applyCalculatorStateGate(state, item);
      return { state, attempts: attempt };
    }
  }
  return { state: null, attempts: maximumAttempts };
}

export function calculatorPurity(state, qubit) {
  const mask = 1 << qubit;
  let rho00 = 0;
  let rho11 = 0;
  let rho01Real = 0;
  let rho01Imag = 0;
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    if (index & mask) continue;
    const other = index | mask;
    const aReal = state.real[index];
    const aImag = state.imag[index];
    const bReal = state.real[other];
    const bImag = state.imag[other];
    rho00 += amplitudeSquared(aReal, aImag);
    rho11 += amplitudeSquared(bReal, bImag);
    // rho01 = sum a * conj(b)
    rho01Real += aReal * bReal + aImag * bImag;
    rho01Imag += aImag * bReal - aReal * bImag;
  }
  return (
    rho00 * rho00 +
    rho11 * rho11 +
    2 * (rho01Real * rho01Real + rho01Imag * rho01Imag)
  );
}

export function calculatorMinPurity(state) {
  let minimum = 1;
  for (const qubit of CALCULATOR_ACTIVE_TARGETS) {
    const purity = calculatorPurity(state, qubit);
    if (purity < minimum) minimum = purity;
  }
  return minimum;
}

export function calculatorBDistribution(state) {
  const distribution = new Array(32).fill(0);
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    const b = (index >> 5) & 0b11111;
    distribution[b] += amplitudeSquared(state.real[index], state.imag[index]);
  }
  return distribution;
}

export function sampleCalculatorB(state, random) {
  const distribution = calculatorBDistribution(state);
  let threshold = random();
  for (let value = 0; value < distribution.length; value += 1) {
    threshold -= distribution[value];
    if (threshold <= 0) return value;
  }
  return distribution.length - 1;
}

function sampleAmplitudeDamping(state, qubit, probability, random) {
  if (probability <= 0) return;
  const mask = 1 << qubit;
  let probabilityOne = 0;
  for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
    if (index & mask) probabilityOne += amplitudeSquared(state.real[index], state.imag[index]);
  }
  const jump = random() < probability * probabilityOne;
  let norm = 0;
  if (jump) {
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & mask) continue;
      const other = index | mask;
      state.real[index] = state.real[other];
      state.imag[index] = state.imag[other];
      state.real[other] = 0;
      state.imag[other] = 0;
      norm += amplitudeSquared(state.real[index], state.imag[index]);
    }
  } else {
    const scale = Math.sqrt(Math.max(0, 1 - probability));
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & mask) {
        state.real[index] *= scale;
        state.imag[index] *= scale;
      }
      norm += amplitudeSquared(state.real[index], state.imag[index]);
    }
  }
  if (norm > 0) {
    const scale = 1 / Math.sqrt(norm);
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      state.real[index] *= scale;
      state.imag[index] *= scale;
    }
  }
}

function sampleDephasing(state, qubit, probability, random) {
  if (probability <= 0) return;
  const mask = 1 << qubit;
  if (random() < probability / 2) {
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & mask) {
        state.real[index] = -state.real[index];
        state.imag[index] = -state.imag[index];
      }
    }
  }
}

export function applyCalculatorTrajectoryNoise(state, config, random) {
  const gateDurationUs = config.gateDurationUs;
  const t1Us = Math.max(1e-9, config.t1Us);
  const t2Us = Math.max(1e-9, config.t2Us);
  const amplitudeProbability = 1 - Math.exp(-gateDurationUs / t1Us);
  const dephasingProbability = 1 - Math.exp(-gateDurationUs / t2Us);
  for (const qubit of CALCULATOR_ACTIVE_TARGETS) {
    sampleAmplitudeDamping(state, qubit, amplitudeProbability, random);
    sampleDephasing(state, qubit, dephasingProbability, random);
  }
  return state;
}

export function calculatorBitValue(state, start, length) {
  let value = 0;
  for (let bit = 0; bit < length; bit += 1) {
    let probabilityOne = 0;
    const mask = 1 << (start + bit);
    for (let index = 0; index < AMPLITUDE_COUNT; index += 1) {
      if (index & mask) probabilityOne += amplitudeSquared(state.real[index], state.imag[index]);
    }
    if (probabilityOne > 0.5) value |= 1 << bit;
  }
  return value;
}

export function readCalculatorResult(bits, operation) {
  let bValue = 0;
  for (let bit = 0; bit < 5; bit += 1) bValue |= bits[5 + bit] << bit;
  return operation === "+" ? bValue : bValue >= 16 ? bValue - 32 : bValue;
}

function applyLogicalBitGate(bits, item) {
  if (item.type === "x") {
    bits[item.target] ^= 1;
  } else if (item.type === "cx") {
    bits[item.target] ^= bits[item.control];
  } else if (item.type === "ccx") {
    bits[item.target] ^= bits[item.controls[0]] & bits[item.controls[1]];
  }
  return bits;
}

export function runCalculatorClassical(inputA, inputB, operation) {
  const program = logicalCalculatorGates(inputA, inputB, operation);
  const bits = new Array(16).fill(0);
  for (const item of program.gates) applyLogicalBitGate(bits, item);
  return {
    ...program,
    bits,
    result: readCalculatorResult(bits, operation),
    gateCount: program.gates.length,
    toffoliCount: program.logicalToffoliCount,
  };
}

export function runCalculatorStatevector(inputA, inputB, operation, options = {}) {
  const program = buildCalculatorProgram(inputA, inputB, operation, options);
  const state = createCalculatorState();
  for (const item of program.gates) applyCalculatorStateGate(state, item);
  const distribution = calculatorBDistribution(state);
  const minPurity = calculatorMinPurity(state);
  const finalB = distribution.reduce((best, value, index) => (value > distribution[best] ? index : best), 0);
  const result =
    program.superpositionA
      ? null
      : operation === "+"
        ? finalB
        : finalB >= 16
          ? finalB - 32
          : finalB;
  return {
    ...program,
    state,
    distribution,
    minPurity,
    result,
  };
}
