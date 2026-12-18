import { DEFAULT_PULSE_CONFIG, buildPulseHamiltonian } from "./pulse.js";

const C = (real = 0, imaginary = 0) => [real, imaginary];

function cadd(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}
function csub(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}
function cmul(a, b) {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cscale(a, scale) {
  return [a[0] * scale, a[1] * scale];
}
function cconj(a) {
  return [a[0], -a[1]];
}
function cabs2(a) {
  return a[0] * a[0] + a[1] * a[1];
}

function zeros(size) {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => C(0, 0)));
}

function addMatrices(a, b) {
  return a.map((row, r) => row.map((value, c) => cadd(value, b[r][c])));
}

function scaleMatrix(matrix, scale) {
  return matrix.map((row) => row.map((value) => cscale(value, scale)));
}

function multiplyMatrices(a, b) {
  const size = a.length;
  const result = zeros(size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      let value = C(0, 0);
      for (let inner = 0; inner < size; inner += 1) {
        value = cadd(value, cmul(a[row][inner], b[inner][column]));
      }
      result[row][column] = value;
    }
  }
  return result;
}

function dagger(matrix) {
  const size = matrix.length;
  return matrix.map((row, r) => row.map((_, c) => cconj(matrix[c][r])));
}

export function lindbladDerivative(density, hamiltonian, jumps) {
  const size = density.length;
  const comm = addMatrices(
    multiplyMatrices(hamiltonian, density),
    scaleMatrix(multiplyMatrices(density, hamiltonian), -1),
  );
  let derivative = scaleMatrix(comm, -2 * Math.PI); // -i * i? see below
  const imaginaryComm = comm.map((row) =>
    row.map((value) => [-value[1], value[0]]),
  );
  derivative = scaleMatrix(imaginaryComm, -2 * Math.PI);

  for (const jump of jumps) {
    const jumpDagger = dagger(jump);
    const lRhoL = multiplyMatrices(multiplyMatrices(jump, density), jumpDagger);
    const lDaggerL = multiplyMatrices(jumpDagger, jump);
    const anti = addMatrices(
      multiplyMatrices(lDaggerL, density),
      multiplyMatrices(density, lDaggerL),
    );
    derivative = addMatrices(derivative, addMatrices(lRhoL, scaleMatrix(anti, -0.5)));
  }
  return derivative;
}

export function evolveLindblad(density, hamiltonian, jumps, durationUs, steps = 80) {
  const size = density.length;
  const step = durationUs / steps;
  let current = density.map((row) => row.map((value) => C(value[0], value[1])));
  for (let iteration = 0; iteration < steps; iteration += 1) {
    const k1 = lindbladDerivative(current, hamiltonian, jumps);
    const mid1 = current.map((row, r) =>
      row.map((value, c) => cadd(value, cscale(k1[r][c], 0.5 * step))),
    );
    const k2 = lindbladDerivative(mid1, hamiltonian, jumps);
    const mid2 = current.map((row, r) =>
      row.map((value, c) => cadd(value, cscale(k2[r][c], 0.5 * step))),
    );
    const k3 = lindbladDerivative(mid2, hamiltonian, jumps);
    const end = current.map((row, r) =>
      row.map((value, c) => cadd(value, cscale(k3[r][c], step))),
    );
    const k4 = lindbladDerivative(end, hamiltonian, jumps);
    current = current.map((row, r) =>
      row.map((value, c) =>
        cadd(
          value,
          cscale(
            cadd(
              cadd(k1[r][c], cscale(k2[r][c], 2)),
              cadd(cscale(k3[r][c], 2), k4[r][c]),
            ),
            step / 6,
          ),
        ),
      ),
    );
  }
  return current;
}

export function pureStateMatrix(vector) {
  return vector.map((a) =>
    vector.map((b) => {
      const product = cmul(a, cconj(b));
      return C(product[0], product[1]);
    }),
  );
}

function stateFidelity(density, idealVector) {
  let fidelity = 0;
  for (let row = 0; row < idealVector.length; row += 1) {
    for (let column = 0; column < idealVector.length; column += 1) {
      const product = cmul(cconj(idealVector[row]), cmul(density[row][column], idealVector[column]));
      fidelity += product[0];
    }
  }
  return fidelity;
}

export function hadamardLindbladFidelity(config = DEFAULT_PULSE_CONFIG) {
  const omega = config.omegaMHz;
  const detuning = config.detuningMHz;
  const hamiltonian = [
    [C(detuning / 2), C(omega / 2)],
    [C(omega / 2), C(-detuning / 2)],
  ];
  const gammaPhi = Math.max(0, 1 / config.t2Us - 1 / (2 * config.t1Us));
  const jumps = [
    [
      [C(0), C(Math.sqrt(1 / config.t1Us))],
      [C(0), C(0)],
    ],
    [
      [C(Math.sqrt(gammaPhi / 2)), C(0)],
      [C(0), C(-Math.sqrt(gammaPhi / 2))],
    ],
  ];
  const states = [
    [C(1), C(0)],
    [C(0), C(1)],
    [C(Math.SQRT1_2), C(Math.SQRT1_2)],
    [C(Math.SQRT1_2), C(0, Math.SQRT1_2)],
  ];
  const ideal = [
    [C(Math.SQRT1_2), C(Math.SQRT1_2)],
    [C(Math.SQRT1_2), C(-Math.SQRT1_2)],
  ];
  let average = 0;
  for (const state of states) {
    const density = pureStateMatrix(state);
    const evolved = evolveLindblad(density, hamiltonian, jumps, config.hDurationUs);
    const idealState = [
      cadd(cmul(ideal[0][0], state[0]), cmul(ideal[0][1], state[1])),
      cadd(cmul(ideal[1][0], state[0]), cmul(ideal[1][1], state[1])),
    ];
    average += stateFidelity(evolved, idealState);
  }
  return average / states.length;
}

function rydbergHamiltonianFor(atom, config) {
  const real = buildPulseHamiltonian(atom, config);
  return real.map((row) => Array.from(row).map((value) => C(value, 0)));
}

function rydbergJumps(config) {
  const rate = Math.sqrt(1 / config.rydbergLifetimeUs);
  const jumps = [];
  for (const atom of [0, 1]) {
    const jump = zeros(9);
    for (let other = 0; other < 3; other += 1) {
      const target = atom === 0 ? other + 3 : other * 3 + 1;
      const source = atom === 0 ? other + 6 : other * 3 + 2;
      jump[target][source] = C(rate, 0);
    }
    jumps.push(jump);
  }
  return jumps;
}

export function czLindbladFidelity(config = DEFAULT_PULSE_CONFIG) {
  const piUs = 0.5 / config.omegaMHz;
  const twoPiUs = 1 / config.omegaMHz;
  const control = rydbergHamiltonianFor(0, config);
  const target = rydbergHamiltonianFor(1, config);
  const jumps = rydbergJumps(config);
  let average = 0;

  for (let input = 0; input < 4; input += 1) {
    const density = zeros(9);
    density[input][input] = C(1, 0);
    let current = evolveLindblad(density, control, jumps, piUs, 80);
    current = evolveLindblad(current, target, jumps, twoPiUs, 80);
    current = evolveLindblad(current, control, jumps, piUs, 80);
    const idealInput = [C(0), C(0), C(0), C(0)];
    idealInput[input] = C(1, 0);
    const idealOutput = idealInput.map((value, index) =>
      index === input ? cscale(value, index === 3 ? -1 : 1) : C(0, 0),
    );
    const projected = zeros(4);
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const rowSign = (row & 1) === (row >> 1 & 1) ? 1 : -1;
        const columnSign = (column & 1) === (column >> 1 & 1) ? 1 : -1;
        projected[row][column] = cscale(
          current[row][column],
          rowSign * columnSign,
        );
      }
    }
    average += stateFidelity(projected, idealOutput);
  }
  return average / 4;
}

function kron2(a, b) {
  const result = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => C(0, 0)));
  for (let rowA = 0; rowA < 2; rowA += 1) {
    for (let colA = 0; colA < 2; colA += 1) {
      for (let rowB = 0; rowB < 2; rowB += 1) {
        for (let colB = 0; colB < 2; colB += 1) {
          result[rowA * 2 + rowB][colA * 2 + colB] = a[rowA][colA];
          result[rowA * 2 + rowB][colA * 2 + colB] = cmul(
            a[rowA][colA],
            b[rowB][colB],
          );
        }
      }
    }
  }
  return result;
}

function hadamardHamiltonian2(config) {
  const omega = config.omegaMHz;
  const detuning = config.detuningMHz;
  return [
    [C(detuning / 2), C(omega / 2)],
    [C(omega / 2), C(-detuning / 2)],
  ];
}

function hadamardJumps2(config) {
  const gammaPhi = Math.max(0, 1 / config.t2Us - 1 / (2 * config.t1Us));
  return [
    [
      [C(0), C(Math.sqrt(1 / config.t1Us))],
      [C(0), C(0)],
    ],
    [
      [C(Math.sqrt(gammaPhi / 2)), C(0)],
      [C(0), C(-Math.sqrt(gammaPhi / 2))],
    ],
  ];
}

function identity2Density() {
  return [
    [C(1), C(0)],
    [C(0), C(1)],
  ];
}

const HADAMARD_2 = [
  [C(Math.SQRT1_2), C(Math.SQRT1_2)],
  [C(Math.SQRT1_2), C(-Math.SQRT1_2)],
];

export function applyUnitaryToDensity(density, unitary) {
  return multiplyMatrices(multiplyMatrices(unitary, density), dagger(unitary));
}

export function idealHadamardDensity(density) {
  return applyUnitaryToDensity(density, HADAMARD_2);
}

export function idealHadamardRegisterDensity(density, qubit) {
  const unitary =
    qubit === 0 ? kron2(HADAMARD_2, identity2Density()) : kron2(identity2Density(), HADAMARD_2);
  return applyUnitaryToDensity(density, unitary);
}

export function idealCZDensity(density) {
  const signs = [1, 1, 1, -1];
  return density.map((row, r) =>
    row.map((value, c) => cscale(value, signs[r] * signs[c])),
  );
}

export function applySingleQubitPulseDensity(density, config = DEFAULT_PULSE_CONFIG) {
  return evolveLindblad(
    density,
    hadamardHamiltonian2(config),
    hadamardJumps2(config),
    config.hDurationUs,
    80,
  );
}

export function applyHadamardRegisterPulseDensity(
  density,
  qubit,
  config = DEFAULT_PULSE_CONFIG,
) {
  const hamiltonian2 = hadamardHamiltonian2(config);
  const jumps2 = hadamardJumps2(config);
  const hamiltonian =
    qubit === 0
      ? kron2(hamiltonian2, identity2Density())
      : kron2(identity2Density(), hamiltonian2);
  const jumps =
    qubit === 0
      ? jumps2.map((jump) => kron2(jump, identity2Density()))
      : jumps2.map((jump) => kron2(identity2Density(), jump));
  return evolveLindblad(density, hamiltonian, jumps, config.hDurationUs, 80);
}

function embedGroundDensity(density4) {
  const density = zeros(9);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      density[row][column] = density4[row][column];
    }
  }
  return density;
}

export function applyCZPulseDensity(density4, config = DEFAULT_PULSE_CONFIG) {
  const piUs = 0.5 / config.omegaMHz;
  const twoPiUs = 1 / config.omegaMHz;
  const control = rydbergHamiltonianFor(0, config);
  const target = rydbergHamiltonianFor(1, config);
  const jumps = rydbergJumps(config);
  let current = embedGroundDensity(density4);
  current = evolveLindblad(current, control, jumps, piUs, 80);
  current = evolveLindblad(current, target, jumps, twoPiUs, 80);
  current = evolveLindblad(current, control, jumps, piUs, 80);
  const projected = zeros(4);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      projected[row][column] = current[row][column];
    }
  }
  const signs = [1, -1, -1, 1];
  return projected.map((row, r) =>
    row.map((value, c) => cscale(value, signs[r] * signs[c])),
  );
}

export function createGateDensity() {
  const density = zeros(4);
  density[0][0] = C(1, 0);
  return density;
}

export function createQubitDensity() {
  const density = zeros(2);
  density[0][0] = C(1, 0);
  return density;
}

export function densityProbabilities(density) {
  return density.map((row, index) => row[index][0]);
}

export function densityMarginals(probabilities) {
  return {
    q0: probabilities[2] + probabilities[3],
    q1: probabilities[1] + probabilities[3],
  };
}

export function measureDensity(density, random) {
  const probabilities = densityProbabilities(density);
  let threshold = random();
  let index = probabilities.length - 1;
  for (let candidate = 0; candidate < probabilities.length; candidate += 1) {
    threshold -= probabilities[candidate];
    if (threshold <= 0) {
      index = candidate;
      break;
    }
  }
  const collapsed = zeros(probabilities.length);
  collapsed[index][index] = C(1, 0);
  return {
    index,
    probabilities,
    density: collapsed,
  };
}

function cdiv(a, b) {
  const denominator = b[0] * b[0] + b[1] * b[1];
  if (denominator === 0) return C(0, 0);
  return [
    (a[0] * b[0] + a[1] * b[1]) / denominator,
    (a[1] * b[0] - a[0] * b[1]) / denominator,
  ];
}

export function samplePureQubit(density, random) {
  const a = density[0][0][0];
  const d = density[1][1][0];
  const b = density[0][1];
  const gap = Math.sqrt(Math.max(0, (a - d) ** 2 + 4 * cabs2(b)));
  const eigenvaluePlus = Math.min(1, Math.max(0, (a + d + gap) / 2));
  const eigenvalueMinus = 1 - eigenvaluePlus;
  const usePlus = random() < eigenvaluePlus;
  const eigenvalue = usePlus ? eigenvaluePlus : eigenvalueMinus;

  if (cabs2(b) < 1e-14) {
    return a >= d ? [C(1), C(0)] : [C(0), C(1)];
  }

  let vector;
  if (Math.abs(a - eigenvalue) >= Math.sqrt(cabs2(b))) {
    const x = cdiv([-b[0], -b[1]], [a - eigenvalue, 0]);
    vector = [x, C(1)];
  } else {
    const y = cdiv([eigenvalue - a, 0], b);
    vector = [C(1), y];
  }
  const norm = Math.sqrt(cabs2(vector[0]) + cabs2(vector[1]));
  return [cscale(vector[0], 1 / norm), cscale(vector[1], 1 / norm)];
}
