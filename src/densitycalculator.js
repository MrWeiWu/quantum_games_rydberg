export const SMALL_QUBIT_LABELS = {
  0: "A0",
  1: "A1",
  2: "A2",
  3: "B0",
  4: "B1",
  5: "B2",
  6: "C",
  7: "H",
};

export const SMALL_ACTIVE_TARGETS = Object.keys(SMALL_QUBIT_LABELS).map(Number);
const QUBIT_COUNT = 8;
const DIMENSION = 1 << QUBIT_COUNT;
const MATRIX_SIZE = DIMENSION * DIMENSION;
const INV_SQRT2 = Math.SQRT1_2;
const T_PHASE = INV_SQRT2;

const C = (real = 0, imaginary = 0) => [real, imaginary];

function gate(type, fields = {}) {
  return { type, ...fields };
}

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

export function buildSmallProgram(inputA, inputB, operation) {
  const a = Math.max(0, Math.min(5, Math.round(inputA)));
  const b = Math.max(0, Math.min(5, Math.round(inputB)));
  const gates = [];
  for (let bit = 0; bit < 3; bit += 1) {
    if ((a >> bit) & 1) gates.push(gate("x", { target: bit }));
  }
  if (operation === "+") {
    for (let bit = 0; bit < 3; bit += 1) {
      if ((b >> bit) & 1) gates.push(gate("x", { target: 3 + bit }));
    }
  } else {
    for (let bit = 0; bit < 3; bit += 1) {
      if (!((b >> bit) & 1)) gates.push(gate("x", { target: 3 + bit }));
    }
    gates.push(gate("x", { target: 6 }));
  }

  const logical = [];
  for (let bit = 0; bit < 3; bit += 1) {
    const x = bit === 0 ? 6 : bit - 1;
    const y = 3 + bit;
    const z = bit;
    logical.push(...majGates(x, y, z));
  }
  logical.push(gate("cx", { control: 2, target: 7 }));
  for (let bit = 2; bit >= 0; bit -= 1) {
    const x = bit === 0 ? 6 : bit - 1;
    const y = 3 + bit;
    const z = bit;
    logical.push(...umaGates(x, y, z));
  }
  for (const item of logical) {
    if (item.type === "ccx") gates.push(...toffoliDecomposition(...item.controls, item.target));
    else gates.push(item);
  }
  if (operation === "-") {
    // In the n=3 Cuccaro subtraction the high bit is the carry; inverting it
    // turns the 4-bit pair (H, B0..B2) into the signed two's-complement result.
    gates.push(gate("x", { target: 7 }));
  }
  return {
    valid: true,
    gates,
    inputA: a,
    inputB: b,
    operation,
    logicalToffoliCount: logical.filter((item) => item.type === "ccx").length,
    gateCount: gates.length,
  };
}

export function createSmallDensity() {
  const real = new Float64Array(MATRIX_SIZE);
  const imag = new Float64Array(MATRIX_SIZE);
  real[0] = 1;
  return { real, imag };
}

function applySingleQubitDensity(density, qubit, unitary) {
  const { real, imag } = density;
  const mask = 1 << qubit;
  const u00 = unitary[0][0];
  const u01 = unitary[0][1];
  const u10 = unitary[1][0];
  const u11 = unitary[1][1];
  // Left multiplication: U rho
  for (let base = 0; base < DIMENSION; base += 1) {
    if (base & mask) continue;
    const other = base | mask;
    for (let column = 0; column < DIMENSION; column += 1) {
      const i0 = base * DIMENSION + column;
      const i1 = other * DIMENSION + column;
      const aReal = real[i0];
      const aImag = imag[i0];
      const bReal = real[i1];
      const bImag = imag[i1];
      real[i0] = u00[0] * aReal - u00[1] * aImag + u01[0] * bReal - u01[1] * bImag;
      imag[i0] = u00[0] * aImag + u00[1] * aReal + u01[0] * bImag + u01[1] * bReal;
      real[i1] = u10[0] * aReal - u10[1] * aImag + u11[0] * bReal - u11[1] * bImag;
      imag[i1] = u10[0] * aImag + u10[1] * aReal + u11[0] * bImag + u11[1] * bReal;
    }
  }
  // Right multiplication: ... U†
  for (let row = 0; row < DIMENSION; row += 1) {
    for (let base = 0; base < DIMENSION; base += 1) {
      if (base & mask) continue;
      const other = base | mask;
      const i0 = row * DIMENSION + base;
      const i1 = row * DIMENSION + other;
      const aReal = real[i0];
      const aImag = imag[i0];
      const bReal = real[i1];
      const bImag = imag[i1];
      // row vector * U†: [a,b] * [[u00*,u10*],[u01*,u11*]]
      real[i0] = aReal * u00[0] + aImag * u00[1] + bReal * u01[0] + bImag * u01[1];
      imag[i0] = aImag * u00[0] - aReal * u00[1] + bImag * u01[0] - bReal * u01[1];
      real[i1] = aReal * u10[0] + aImag * u10[1] + bReal * u11[0] + bImag * u11[1];
      imag[i1] = aImag * u10[0] - aReal * u10[1] + bImag * u11[0] - bReal * u11[1];
    }
  }
}

function applyQubitX(density, qubit) {
  const { real, imag } = density;
  const mask = 1 << qubit;
  for (let base = 0; base < DIMENSION; base += 1) {
    if (base & mask) continue;
    const other = base | mask;
    for (let column = 0; column < DIMENSION; column += 1) {
      const i0 = base * DIMENSION + column;
      const i1 = other * DIMENSION + column;
      [real[i0], real[i1]] = [real[i1], real[i0]];
      [imag[i0], imag[i1]] = [imag[i1], imag[i0]];
    }
  }
  for (let row = 0; row < DIMENSION; row += 1) {
    for (let base = 0; base < DIMENSION; base += 1) {
      if (base & mask) continue;
      const other = base | mask;
      const i0 = row * DIMENSION + base;
      const i1 = row * DIMENSION + other;
      [real[i0], real[i1]] = [real[i1], real[i0]];
      [imag[i0], imag[i1]] = [imag[i1], imag[i0]];
    }
  }
}

function applyCNOTDensity(density, control, target) {
  const { real, imag } = density;
  const controlMask = 1 << control;
  const targetMask = 1 << target;
  for (let row = 0; row < DIMENSION; row += 1) {
    if (!(row & controlMask) || row & targetMask) continue;
    const other = row | targetMask;
    for (let column = 0; column < DIMENSION; column += 1) {
      const i0 = row * DIMENSION + column;
      const i1 = other * DIMENSION + column;
      [real[i0], real[i1]] = [real[i1], real[i0]];
      [imag[i0], imag[i1]] = [imag[i1], imag[i0]];
    }
  }
  for (let column = 0; column < DIMENSION; column += 1) {
    if (!(column & controlMask) || column & targetMask) continue;
    const other = column | targetMask;
    for (let row = 0; row < DIMENSION; row += 1) {
      const i0 = row * DIMENSION + column;
      const i1 = row * DIMENSION + other;
      [real[i0], real[i1]] = [real[i1], real[i0]];
      [imag[i0], imag[i1]] = [imag[i1], imag[i0]];
    }
  }
}

const H_GATE = [
  [C(INV_SQRT2), C(INV_SQRT2)],
  [C(INV_SQRT2), C(-INV_SQRT2)],
];
const T_GATE = [
  [C(1), C(0)],
  [C(0), C(T_PHASE, T_PHASE)],
];
const TDG_GATE = [
  [C(1), C(0)],
  [C(0), C(T_PHASE, -T_PHASE)],
];

export function applySmallGate(density, item) {
  if (item.type === "x") applyQubitX(density, item.target);
  else if (item.type === "h") applySingleQubitDensity(density, item.target, H_GATE);
  else if (item.type === "t") applySingleQubitDensity(density, item.target, T_GATE);
  else if (item.type === "tdg") applySingleQubitDensity(density, item.target, TDG_GATE);
  else if (item.type === "cx") applyCNOTDensity(density, item.control, item.target);
  return density;
}

export function smallGateTargets(item) {
  if (item.type === "cx") return [item.control, item.target];
  if (item.type === "ccx") return [...item.controls, item.target];
  return [item.target];
}

export function describeSmallGate(item) {
  const label = (index) => SMALL_QUBIT_LABELS[index] ?? `q${index}`;
  if (item.type === "x") return `X(${label(item.target)})`;
  if (item.type === "h") return `H(${label(item.target)})`;
  if (item.type === "t") return `T(${label(item.target)})`;
  if (item.type === "tdg") return `T†(${label(item.target)})`;
  if (item.type === "cx") return `CNOT(${label(item.control)} → ${label(item.target)})`;
  if (item.type === "ccx") {
    return `Toffoli(${label(item.controls[0])}, ${label(item.controls[1])} → ${label(item.target)})`;
  }
  return item.type;
}

export function applyAmplitudeDampingDensity(density, qubit, probability) {
  if (probability <= 0) return;
  const { real, imag } = density;
  const mask = 1 << qubit;
  const scale = Math.sqrt(Math.max(0, 1 - probability));
  for (let row = 0; row < DIMENSION; row += 1) {
    if (row & mask) continue;
    const rowOther = row | mask;
    for (let column = 0; column < DIMENSION; column += 1) {
      if (column & mask) continue;
      const colOther = column | mask;
      const i00 = row * DIMENSION + column;
      const i01 = row * DIMENSION + colOther;
      const i10 = rowOther * DIMENSION + column;
      const i11 = rowOther * DIMENSION + colOther;
      const aR = real[i00];
      const aI = imag[i00];
      const dR = real[i11];
      const dI = imag[i11];
      real[i00] = aR + probability * dR;
      imag[i00] = aI + probability * dI;
      real[i01] = scale * real[i01];
      imag[i01] = scale * imag[i01];
      real[i10] = scale * real[i10];
      imag[i10] = scale * imag[i10];
      real[i11] = (1 - probability) * dR;
      imag[i11] = (1 - probability) * dI;
    }
  }
}

export function applyDephasingDensity(density, qubit, probability) {
  if (probability <= 0) return;
  const { real, imag } = density;
  const mask = 1 << qubit;
  const scale = 1 - probability;
  for (let row = 0; row < DIMENSION; row += 1) {
    for (let column = 0; column < DIMENSION; column += 1) {
      const rowBit = (row & mask) !== 0;
      const columnBit = (column & mask) !== 0;
      if (rowBit !== columnBit) {
        const index = row * DIMENSION + column;
        real[index] *= scale;
        imag[index] *= scale;
      }
    }
  }
}

export function applySmallNoise(density, config) {
  const amplitude = 1 - Math.exp(-config.gateDurationUs / Math.max(1e-9, config.t1Us));
  const dephasing = 1 - Math.exp(-config.gateDurationUs / Math.max(1e-9, config.t2Us));
  for (const qubit of SMALL_ACTIVE_TARGETS) {
    applyAmplitudeDampingDensity(density, qubit, amplitude);
    applyDephasingDensity(density, qubit, dephasing);
  }
  return density;
}

export function smallResultDistribution(density, operation) {
  const distribution = new Array(16).fill(0);
  for (let basis = 0; basis < DIMENSION; basis += 1) {
    const probability = density.real[basis * DIMENSION + basis];
    if (probability <= 0) continue;
    const low = ((basis >> 3) & 0b111);
    const high = (basis >> 7) & 1;
    const value = low + (high << 3);
    distribution[value] += probability;
  }
  return distribution;
}

export function smallQubitProbabilityOne(density, qubit) {
  const mask = 1 << qubit;
  let probability = 0;
  for (let basis = 0; basis < DIMENSION; basis += 1) {
    if (basis & mask) probability += density.real[basis * DIMENSION + basis];
  }
  return probability;
}

export function applySmallReadout(distribution, readoutError) {
  if (!readoutError) return distribution;
  const result = new Array(16).fill(0);
  for (let value = 0; value < distribution.length; value += 1) {
    const probability = distribution[value];
    if (probability === 0) continue;
    const moves = 1 << 4;
    for (let mask = 0; mask < moves; mask += 1) {
      let flipped = value;
      let factor = 1;
      for (let bit = 0; bit < 4; bit += 1) {
        if ((mask >> bit) & 1) {
          flipped ^= 1 << bit;
          factor *= readoutError;
        } else {
          factor *= 1 - readoutError;
        }
      }
      result[flipped] += probability * factor;
    }
  }
  return result;
}

export function runSmallDensity(inputA, inputB, operation, config = {}) {
  const program = buildSmallProgram(inputA, inputB, operation);
  if (!program.valid) return program;
  const density = createSmallDensity();
  for (const item of program.gates) {
    applySmallGate(density, item);
    if (config.noise) {
      applySmallNoise(density, config);
    }
  }
  let distribution = smallResultDistribution(density, operation);
  distribution = applySmallReadout(distribution, config.readoutError ?? 0);
  return {
    ...program,
    density,
    distribution,
    result: distribution.reduce(
      (best, value, index) => (value > distribution[best] ? index : best),
      0,
    ),
  };
}
