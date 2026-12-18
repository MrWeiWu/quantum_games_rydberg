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

function cconj(a) {
  return [a[0], -a[1]];
}

const HADAMARD = [
  [C(Math.SQRT1_2), C(Math.SQRT1_2)],
  [C(Math.SQRT1_2), C(-Math.SQRT1_2)],
];

const CZ_IDEAL = [
  [C(1), C(0), C(0), C(0)],
  [C(0), C(1), C(0), C(0)],
  [C(0), C(0), C(1), C(0)],
  [C(0), C(0), C(0), C(-1)],
];

export const DEFAULT_PULSE_CONFIG = Object.freeze({
  enabled: true,
  omegaMHz: 1,
  detuningMHz: 1,
  hDurationUs: 1 / (2 * Math.SQRT2),
  t1Us: 10000,
  t2Us: 5000,
  czDetuningMHz: 0,
  czBlockadeMHz: 100,
  rydbergLifetimeUs: 1000,
});

function identity2() {
  return [
    [C(1), C(0)],
    [C(0), C(1)],
  ];
}

export function pulseUnitary({
  omegaMHz = 1,
  detuningMHz = 0,
  durationUs = 1,
  phaseRad = 0,
}) {
  const vx = omegaMHz * Math.cos(phaseRad);
  const vy = omegaMHz * Math.sin(phaseRad);
  const vz = detuningMHz;
  const norm = Math.hypot(vx, vy, vz);
  if (norm < 1e-12) return identity2();
  const nx = vx / norm;
  const ny = vy / norm;
  const nz = vz / norm;
  const angle = Math.PI * norm * durationUs;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [
    [C(cosine, -sine * nz), C(-sine * ny, -sine * nx)],
    [C(sine * ny, -sine * nx), C(cosine, sine * nz)],
  ];
}

export function hadamardPulseUnitary(config = DEFAULT_PULSE_CONFIG) {
  return pulseUnitary({
    omegaMHz: config.omegaMHz,
    detuningMHz: config.detuningMHz,
    durationUs: config.hDurationUs,
    phaseRad: 0,
  });
}

export function apply2x2(unitary, vector) {
  return [
    cadd(cmul(unitary[0][0], vector[0]), cmul(unitary[0][1], vector[1])),
    cadd(cmul(unitary[1][0], vector[0]), cmul(unitary[1][1], vector[1])),
  ];
}

export function applyToQubit(state, qubit, unitary) {
  if (state.length === 2) {
    return apply2x2(unitary, state);
  }
  const next = state.map((amplitude) => C(amplitude[0], amplitude[1]));
  if (qubit === 0) {
    for (const suffix of [0, 1]) {
      const low = next[suffix];
      const high = next[suffix + 2];
      next[suffix] = cadd(cmul(unitary[0][0], low), cmul(unitary[0][1], high));
      next[suffix + 2] = cadd(cmul(unitary[1][0], low), cmul(unitary[1][1], high));
    }
  } else {
    for (const prefix of [0, 2]) {
      const zero = next[prefix];
      const one = next[prefix + 1];
      next[prefix] = cadd(cmul(unitary[0][0], zero), cmul(unitary[0][1], one));
      next[prefix + 1] = cadd(cmul(unitary[1][0], zero), cmul(unitary[1][1], one));
    }
  }
  return next;
}

export function applyCZUnitary(state, unitary = CZ_IDEAL) {
  const next = new Array(4);
  for (let row = 0; row < 4; row += 1) {
    let value = C(0, 0);
    for (let column = 0; column < 4; column += 1) {
      value = cadd(value, cmul(unitary[row][column], state[column]));
    }
    next[row] = value;
  }
  return next;
}

function frobeniusTrace(first, second) {
  let value = C(0, 0);
  for (let row = 0; row < first.length; row += 1) {
    for (let column = 0; column < first[row].length; column += 1) {
      value = cadd(value, cmul(cconj(first[row][column]), second[row][column]));
    }
  }
  return value;
}

export function averageGateFidelity(unitary, ideal) {
  const dimension = ideal.length;
  const trace = frobeniusTrace(ideal, unitary);
  return (cabs2(trace) + dimension) / (dimension * (dimension + 1));
}

export function hadamardFidelity(config = DEFAULT_PULSE_CONFIG) {
  return averageGateFidelity(hadamardPulseUnitary(config), HADAMARD);
}

export function buildPulseHamiltonian(atom, config) {
  const hamiltonian = Array.from({ length: 9 }, () => new Float64Array(9));
  const rydberg = 2;
  const omega = config.omegaMHz;
  const detuning = config.czDetuningMHz ?? 0;
  const blockade = config.czBlockadeMHz;

  for (let first = 0; first < 3; first += 1) {
    for (let second = 0; second < 3; second += 1) {
      const index = first * 3 + second;
      if (first === rydberg) hamiltonian[index][index] += detuning;
      if (second === rydberg) hamiltonian[index][index] += detuning;
      if (first === rydberg && second === rydberg) hamiltonian[index][index] += blockade;
    }
  }

  if (atom === 0) {
    for (let second = 0; second < 3; second += 1) {
      const one = 1 * 3 + second;
      const r = 2 * 3 + second;
      hamiltonian[one][r] += omega / 2;
      hamiltonian[r][one] += omega / 2;
    }
  } else {
    for (let first = 0; first < 3; first += 1) {
      const one = first * 3 + 1;
      const r = first * 3 + 2;
      hamiltonian[one][r] += omega / 2;
      hamiltonian[r][one] += omega / 2;
    }
  }
  return hamiltonian;
}

function evolvePulseState(initial, hamiltonian, durationUs, steps = 120) {
  let real = initial.map((value) => value[0]);
  let imaginary = initial.map((value) => value[1]);
  const count = 9;
  const step = durationUs / steps;

  const rhs = (sourceReal, sourceImaginary) => {
    const derivativeReal = new Float64Array(count);
    const derivativeImaginary = new Float64Array(count);
    for (let row = 0; row < count; row += 1) {
      let hTimesImaginary = 0;
      let hTimesReal = 0;
      for (let column = 0; column < count; column += 1) {
        const coefficient = hamiltonian[row][column];
        if (coefficient !== 0) {
          hTimesImaginary += coefficient * sourceImaginary[column];
          hTimesReal += coefficient * sourceReal[column];
        }
      }
      derivativeReal[row] = 2 * Math.PI * hTimesImaginary;
      derivativeImaginary[row] = -2 * Math.PI * hTimesReal;
    }
    return [derivativeReal, derivativeImaginary];
  };

  for (let iteration = 0; iteration < steps; iteration += 1) {
    const [k1Real, k1Imaginary] = rhs(real, imaginary);
    const midReal = new Float64Array(count);
    const midImaginary = new Float64Array(count);
    for (let index = 0; index < count; index += 1) {
      midReal[index] = real[index] + 0.5 * step * k1Real[index];
      midImaginary[index] = imaginary[index] + 0.5 * step * k1Imaginary[index];
    }
    const [k2Real, k2Imaginary] = rhs(midReal, midImaginary);
    for (let index = 0; index < count; index += 1) {
      midReal[index] = real[index] + 0.5 * step * k2Real[index];
      midImaginary[index] = imaginary[index] + 0.5 * step * k2Imaginary[index];
    }
    const [k3Real, k3Imaginary] = rhs(midReal, midImaginary);
    const endReal = new Float64Array(count);
    const endImaginary = new Float64Array(count);
    for (let index = 0; index < count; index += 1) {
      endReal[index] = real[index] + step * k3Real[index];
      endImaginary[index] = imaginary[index] + step * k3Imaginary[index];
    }
    const [k4Real, k4Imaginary] = rhs(endReal, endImaginary);
    for (let index = 0; index < count; index += 1) {
      real[index] +=
        (step / 6) * (k1Real[index] + 2 * k2Real[index] + 2 * k3Real[index] + k4Real[index]);
      imaginary[index] +=
        (step / 6) *
        (k1Imaginary[index] + 2 * k2Imaginary[index] + 2 * k3Imaginary[index] + k4Imaginary[index]);
    }
  }

  return real.map((value, index) => [value, imaginary[index]]);
}

export function czPulseSimulation(config = DEFAULT_PULSE_CONFIG) {
  const piUs = 0.5 / config.omegaMHz;
  const twoPiUs = 1 / config.omegaMHz;
  const controlHamiltonian = buildPulseHamiltonian(0, config);
  const targetHamiltonian = buildPulseHamiltonian(1, config);
  const unitary = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => C(0, 0)));

  for (let input = 0; input < 4; input += 1) {
    let state = Array.from({ length: 9 }, () => C(0, 0));
    state[input] = C(1, 0);
    state = evolvePulseState(state, controlHamiltonian, piUs);
    state = evolvePulseState(state, targetHamiltonian, twoPiUs);
    state = evolvePulseState(state, controlHamiltonian, piUs);
    for (let output = 0; output < 4; output += 1) {
      let amplitude = state[output];
      if ((output & 1) === 1) amplitude = cscale(amplitude, -1);
      if ((output & 2) === 2) amplitude = cscale(amplitude, -1);
      unitary[output][input] = amplitude;
    }
  }

  const fidelity =
    unitary.reduce((sum, row, rowIndex) => {
      const ideal = CZ_IDEAL[rowIndex][rowIndex];
      return sum + cabs2(cmul(cconj(ideal), row[rowIndex]));
    }, 0) / 4;

  return {
    unitary,
    fidelity,
    piUs,
    twoPiUs,
    totalPulseUs: 2 * piUs + twoPiUs,
  };
}

export function czPulseFidelity(config = DEFAULT_PULSE_CONFIG) {
  return czPulseSimulation(config).fidelity;
}

export function amplitudeDampingProbability(durationUs, t1Us) {
  return 1 - Math.exp(-durationUs / Math.max(1e-9, t1Us));
}

export function dephasingProbability(durationUs, t2Us) {
  return 1 - Math.exp(-durationUs / Math.max(1e-9, t2Us));
}

export function applySingleQubitNoiseTo2(state, random, pRelax, pDephase) {
  let [a0, a1] = state;
  const jumpProbability = pRelax * cabs2(a1);
  if (random() < jumpProbability) {
    return [C(1, 0), C(0, 0)];
  }
  const survival = Math.sqrt(Math.max(0, 1 - pRelax));
  a1 = cscale(a1, survival);
  const norm = Math.sqrt(cabs2(a0) + cabs2(a1));
  if (norm > 0) {
    a0 = cscale(a0, 1 / norm);
    a1 = cscale(a1, 1 / norm);
  }
  if (random() < pDephase) a1 = cscale(a1, -1);
  return [a0, a1];
}

export function applyNoiseToQubit4(state, qubit, random, pRelax, pDephase) {
  let next = state.map((amplitude) => C(amplitude[0], amplitude[1]));
  const mask = qubit === 0 ? 2 : 1;
  if (pRelax > 0) {
    const jumped = Array.from({ length: 4 }, () => C(0, 0));
    for (let index = 0; index < 4; index += 1) {
      if (index & mask) {
        const target = index & ~mask;
        jumped[target] = cadd(jumped[target], next[index]);
      }
    }
    const jumpProbability = jumped.reduce((sum, amplitude) => sum + cabs2(amplitude), 0);
    if (random() < jumpProbability) {
      next = jumped.map((amplitude) =>
        jumpProbability > 0 ? cscale(amplitude, 1 / Math.sqrt(jumpProbability)) : amplitude,
      );
    } else {
      const survival = Math.sqrt(Math.max(0, 1 - pRelax));
      next = next.map((amplitude, index) => (index & mask ? cscale(amplitude, survival) : amplitude));
      const norm = Math.sqrt(next.reduce((sum, amplitude) => sum + cabs2(amplitude), 0));
      if (norm > 0) next = next.map((amplitude) => cscale(amplitude, 1 / norm));
    }
  }
  if (random() < pDephase) {
    next = next.map((amplitude, index) => (index & mask ? cscale(amplitude, -1) : amplitude));
  }
  return next;
}
