function buildHamiltonian(config) {
  const count = config.targetRows * config.targetCols;
  const hamiltonian = Array.from({ length: count }, () => new Float64Array(count));

  for (let row = 0; row < config.targetRows; row += 1) {
    for (let col = 0; col < config.targetCols; col += 1) {
      const index = row * config.targetCols + col;
      if (col + 1 < config.targetCols) {
        const neighbor = index + 1;
        hamiltonian[index][neighbor] += config.J_MHz;
        hamiltonian[neighbor][index] += config.J_MHz;
      }
      if (row + 1 < config.targetRows) {
        const neighbor = index + config.targetCols;
        hamiltonian[index][neighbor] += config.J_MHz;
        hamiltonian[neighbor][index] += config.J_MHz;
      }
    }
  }

  for (const wall of config.walls) hamiltonian[wall][wall] += config.wallDetuning_MHz;
  return hamiltonian;
}

function evolve(hamiltonian, initialIndex, durationUs) {
  const count = hamiltonian.length;
  let real = new Float64Array(count);
  let imaginary = new Float64Array(count);
  real[initialIndex] = 1;

  let maxDiagonal = 0;
  for (let index = 0; index < count; index += 1) {
    maxDiagonal = Math.max(maxDiagonal, Math.abs(hamiltonian[index][index]));
    for (let other = 0; other < count; other += 1) {
      if (hamiltonian[index][other] !== 0) {
        maxDiagonal = Math.max(maxDiagonal, Math.abs(hamiltonian[index][other]));
      }
    }
  }

  if (durationUs > 0) {
    const steps = Math.max(
      120,
      Math.min(6000, Math.ceil((2 * Math.PI * Math.max(1, maxDiagonal) * durationUs) / 0.45)),
    );
    const step = durationUs / steps;

    const rhs = (sourceReal, sourceImaginary) => {
      const derivativeReal = new Float64Array(count);
      const derivativeImaginary = new Float64Array(count);
      for (let row = 0; row < count; row += 1) {
        let hTimesImaginary = 0;
        let hTimesReal = 0;
        for (let col = 0; col < count; col += 1) {
          const coefficient = hamiltonian[row][col];
          if (coefficient !== 0) {
            hTimesImaginary += coefficient * sourceImaginary[col];
            hTimesReal += coefficient * sourceReal[col];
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
  }

  const probabilities = new Array(count).fill(0);
  let total = 0;
  for (let index = 0; index < count; index += 1) {
    probabilities[index] = real[index] ** 2 + imaginary[index] ** 2;
    total += probabilities[index];
  }
  if (total > 0) {
    for (let index = 0; index < count; index += 1) probabilities[index] /= total;
  }

  return probabilities;
}

export function walkSiteT2Values(config) {
  const count = config.targetRows * config.targetCols;
  const values = new Array(count);
  for (let index = 0; index < count; index += 1) {
    const pattern = ((index * 37 + 11) % 17) / 16;
    const factor = 1 + config.walkT2Spread * (pattern * 2 - 1);
    values[index] = config.walkT2Us * factor;
  }
  return values;
}

function evolveDensity(hamiltonian, initialIndex, durationUs, siteRates) {
  const count = hamiltonian.length;
  let real = Array.from({ length: count }, () => new Float64Array(count));
  let imaginary = Array.from({ length: count }, () => new Float64Array(count));
  real[initialIndex][initialIndex] = 1;

  let maxElement = 0;
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      maxElement = Math.max(maxElement, Math.abs(hamiltonian[row][column]));
    }
  }

  const steps = Math.max(
    120,
    Math.min(2000, Math.ceil((2 * Math.PI * Math.max(1, maxElement) * durationUs) / 0.45)),
  );
  const step = durationUs / steps;
  const gamma = siteRates;

  const rhs = (sourceReal, sourceImaginary) => {
    const derivativeReal = Array.from({ length: count }, () => new Float64Array(count));
    const derivativeImaginary = Array.from({ length: count }, () => new Float64Array(count));
    for (let row = 0; row < count; row += 1) {
      for (let column = 0; column < count; column += 1) {
        let commutatorReal = 0;
        let commutatorImaginary = 0;
        for (let inner = 0; inner < count; inner += 1) {
          commutatorReal +=
            hamiltonian[row][inner] * sourceReal[inner][column] -
            sourceReal[row][inner] * hamiltonian[inner][column];
          commutatorImaginary +=
            hamiltonian[row][inner] * sourceImaginary[inner][column] -
            sourceImaginary[row][inner] * hamiltonian[inner][column];
        }
        // Exact sum of 16 independent site jump operators L_i = sqrt(gamma_i)|i><i|:
        // off-diagonal decay is (gamma_i + gamma_j)/2; diagonal populations are unchanged.
        const dephasing =
          row === column ? 0 : 0.5 * (gamma[row] + gamma[column]);
        derivativeReal[row][column] =
          2 * Math.PI * commutatorImaginary - dephasing * sourceReal[row][column];
        derivativeImaginary[row][column] =
          -2 * Math.PI * commutatorReal - dephasing * sourceImaginary[row][column];
      }
    }
    return [derivativeReal, derivativeImaginary];
  };

  for (let iteration = 0; iteration < steps; iteration += 1) {
    const [k1Real, k1Imaginary] = rhs(real, imaginary);
    const mid1Real = real.map((row, r) =>
      Float64Array.from(row, (value, c) => value + 0.5 * step * k1Real[r][c]),
    );
    const mid1Imaginary = imaginary.map((row, r) =>
      Float64Array.from(row, (value, c) => value + 0.5 * step * k1Imaginary[r][c]),
    );
    const [k2Real, k2Imaginary] = rhs(mid1Real, mid1Imaginary);
    const mid2Real = real.map((row, r) =>
      Float64Array.from(row, (value, c) => value + 0.5 * step * k2Real[r][c]),
    );
    const mid2Imaginary = imaginary.map((row, r) =>
      Float64Array.from(row, (value, c) => value + 0.5 * step * k2Imaginary[r][c]),
    );
    const [k3Real, k3Imaginary] = rhs(mid2Real, mid2Imaginary);
    const endReal = real.map((row, r) =>
      Float64Array.from(row, (value, c) => value + step * k3Real[r][c]),
    );
    const endImaginary = imaginary.map((row, r) =>
      Float64Array.from(row, (value, c) => value + step * k3Imaginary[r][c]),
    );
    const [k4Real, k4Imaginary] = rhs(endReal, endImaginary);
    real = real.map((row, r) =>
      Float64Array.from(
        row,
        (value, c) =>
          value +
          (step / 6) *
            (k1Real[r][c] + 2 * k2Real[r][c] + 2 * k3Real[r][c] + k4Real[r][c]),
      ),
    );
    imaginary = imaginary.map((row, r) =>
      Float64Array.from(
        row,
        (value, c) =>
          value +
          (step / 6) *
            (k1Imaginary[r][c] +
              2 * k2Imaginary[r][c] +
              2 * k3Imaginary[r][c] +
              k4Imaginary[r][c]),
      ),
    );
  }

  const probabilities = new Array(count).fill(0);
  let trace = 0;
  for (let index = 0; index < count; index += 1) {
    probabilities[index] = real[index][index];
    trace += probabilities[index];
  }
  if (trace > 0) {
    for (let index = 0; index < count; index += 1) probabilities[index] /= trace;
  }
  return { probabilities, real, imaginary };
}

export function runWalk(config) {
  const hamiltonian = buildHamiltonian(config);
  const siteRates = walkSiteT2Values(config).map((value) =>
    1 / Math.max(1e-9, value),
  );
  const result = evolveDensity(
    hamiltonian,
    config.startIndex,
    config.T_us,
    siteRates,
  );
  return {
    probabilities: result.probabilities,
    densityReal: result.real,
    densityImaginary: result.imaginary,
    startIndex: config.startIndex,
    goalIndex: config.goalIndex,
    cellCount: result.probabilities.length,
  };
}
