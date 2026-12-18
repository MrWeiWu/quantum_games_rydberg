import {
  applyUnitaryToDensity,
  densityProbabilities,
  measureDensity,
} from "./lindblad.js";

const C = (real = 0, imaginary = 0) => [real, imaginary];

function cmul(a, b) {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}

function kron2(a, b) {
  const result = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => C(0, 0)),
  );
  for (let rowA = 0; rowA < 2; rowA += 1) {
    for (let colA = 0; colA < 2; colA += 1) {
      for (let rowB = 0; rowB < 2; rowB += 1) {
        for (let colB = 0; colB < 2; colB += 1) {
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

function applyLocalUnitary(density, qubit, unitary) {
  const identity = [
    [C(1), C(0)],
    [C(0), C(1)],
  ];
  return applyUnitaryToDensity(
    density,
    qubit === 0 ? kron2(unitary, identity) : kron2(identity, unitary),
  );
}

function rotationY(angle) {
  const cosine = Math.cos(angle / 2);
  const sine = Math.sin(angle / 2);
  return [
    [C(cosine), C(-sine)],
    [C(sine), C(cosine)],
  ];
}

function aliceUnitary(question) {
  // x = 0 measures Z; x = 1 measures X.
  return question === 0 ? [
    [C(1), C(0)],
    [C(0), C(1)],
  ] : rotationY(-Math.PI / 2);
}

function bobUnitary(question) {
  // y = 0 measures (X + Z)/sqrt(2); y = 1 measures (X - Z)/sqrt(2).
  return question === 0 ? rotationY(-Math.PI / 4) : rotationY(Math.PI / 4);
}

export const CHSH_BOUNDS = {
  classical: 0.75,
  quantum: Math.cos(Math.PI / 8) ** 2,
};

export function idealBellDensity() {
  const density = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => C(0, 0)),
  );
  density[0][0] = C(0.5);
  density[0][3] = C(0.5);
  density[3][0] = C(0.5);
  density[3][3] = C(0.5);
  return density;
}

export function chshQuantumRound(bellDensity, questionX, questionY, random) {
  let density = applyLocalUnitary(bellDensity, 0, aliceUnitary(questionX));
  density = applyLocalUnitary(density, 1, bobUnitary(questionY));
  const measurement = measureDensity(density, random);
  const a = (measurement.index >> 1) & 1;
  const b = measurement.index & 1;
  return {
    x: questionX,
    y: questionY,
    a,
    b,
    win: (a ^ b) === (questionX & questionY),
  };
}

export function chshClassicalRound(questionX, questionY, sharedBit = 0) {
  // Optimal shared-randomness classical strategy: both answer the shared bit.
  return {
    x: questionX,
    y: questionY,
    a: sharedBit,
    b: sharedBit,
    win: (questionX & questionY) === 0,
  };
}

export function runChshBatch({ rounds, mode, random, bellDensity }) {
  const stats = {
    rounds: 0,
    wins: 0,
    last: null,
    history: [],
    mode,
  };
  for (let index = 0; index < rounds; index += 1) {
    const x = random() < 0.5 ? 0 : 1;
    const y = random() < 0.5 ? 0 : 1;
    const result =
      mode === "quantum"
        ? chshQuantumRound(bellDensity, x, y, random)
        : chshClassicalRound(x, y, random() < 0.5 ? 0 : 1);
    recordChshResult(stats, result);
  }
  stats.rate = stats.rounds ? stats.wins / stats.rounds : 0;
  return stats;
}

export function recordChshResult(stats, result) {
  stats.rounds += 1;
  if (result.win) stats.wins += 1;
  stats.last = result;
  stats.history = [...(stats.history ?? []), result].slice(-8);
  stats.rate = stats.rounds ? stats.wins / stats.rounds : 0;
  return stats;
}

export function chshProbabilityText(bellDensity) {
  const probabilities = densityProbabilities(bellDensity);
  return `P(00)=${(probabilities[0] * 100).toFixed(1)}% P(01)=${(
    probabilities[1] * 100
  ).toFixed(1)}% P(10)=${(probabilities[2] * 100).toFixed(1)}% P(11)=${(
    probabilities[3] * 100
  ).toFixed(1)}%`;
}
