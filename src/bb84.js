const C = (real = 0, imaginary = 0) => [real, imaginary];
const INV_SQRT2 = Math.SQRT1_2;

function applyHadamard(state) {
  return [
    C(INV_SQRT2 * (state[0][0] + state[1][0]), INV_SQRT2 * (state[0][1] + state[1][1])),
    C(INV_SQRT2 * (state[0][0] - state[1][0]), INV_SQRT2 * (state[0][1] - state[1][1])),
  ];
}

function magnitudeSquared(value) {
  return value[0] * value[0] + value[1] * value[1];
}

export function prepareBb84State(bit, basis) {
  const state = bit === 0 ? [C(1), C(0)] : [C(0), C(1)];
  return basis === 1 ? applyHadamard(state) : state;
}

export function measureBb84State(state, basis, random) {
  const measured = basis === 1 ? applyHadamard(state) : state;
  const probabilityZero = magnitudeSquared(measured[0]);
  return random() < probabilityZero ? 0 : 1;
}

export function runBb84Comparison({ rounds, eve, random }) {
  const stats = {
    rounds,
    eve: Boolean(eve),
    quantum: { sifted: 0, errors: 0, bits: 0 },
    classical: { sifted: 0, errors: 0, bits: 0 },
  };
  let lastRound = null;

  for (let round = 0; round < rounds; round += 1) {
    const aliceBit = random() < 0.5 ? 0 : 1;
    const aliceBasis = random() < 0.5 ? 0 : 1;
    const bobBasis = random() < 0.5 ? 0 : 1;
    let state = prepareBb84State(aliceBit, aliceBasis);
    let eveBasis = null;
    let eveBit = null;

    if (eve) {
      eveBasis = random() < 0.5 ? 0 : 1;
      eveBit = measureBb84State(state, eveBasis, random);
      state = prepareBb84State(eveBit, eveBasis);
    }

    const bobBit = measureBb84State(state, bobBasis, random);
    if (aliceBasis === bobBasis) {
      stats.quantum.sifted += 1;
      if (bobBit !== aliceBit) stats.quantum.errors += 1;
    }

    // A classical bit is basis-independent and can be copied without disturbance.
    stats.classical.bits += 1;
    if (aliceBasis === bobBasis) {
      stats.classical.sifted += 1;
      if (aliceBit !== aliceBit) stats.classical.errors += 1;
    }
    lastRound = {
      aliceBit,
      aliceBasis,
      bobBasis,
      eveBasis,
      eveBit,
      bobBit,
      sifted: aliceBasis === bobBasis,
      error: aliceBasis === bobBasis && bobBit !== aliceBit,
    };
  }

  for (const mode of ["quantum", "classical"]) {
    const entry = stats[mode];
    entry.errorRate = entry.sifted ? entry.errors / entry.sifted : 0;
  }
  stats.last = lastRound;
  return stats;
}
