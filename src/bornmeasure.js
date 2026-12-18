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

const H = [
  [C(Math.SQRT1_2), C(Math.SQRT1_2)],
  [C(Math.SQRT1_2), C(-Math.SQRT1_2)],
];

const X = [
  [C(0), C(1)],
  [C(1), C(0)],
];

function applySingle(state, qubit, matrix) {
  const mask = 1 << qubit;
  for (let base = 0; base < state.length; base += 1) {
    if (base & mask) continue;
    const other = base | mask;
    const low = state[base];
    const high = state[other];
    state[base] = cadd(cmul(matrix[0][0], low), cmul(matrix[0][1], high));
    state[other] = cadd(cmul(matrix[1][0], low), cmul(matrix[1][1], high));
  }
}

function applyCZ(state, control, target) {
  const controlMask = 1 << control;
  const targetMask = 1 << target;
  for (let index = 0; index < state.length; index += 1) {
    if ((index & controlMask) && (index & targetMask)) {
      state[index] = cscale(state[index], -1);
    }
  }
}

function applyCNOT(state, control, target) {
  applySingle(state, target, H);
  applyCZ(state, control, target);
  applySingle(state, target, H);
}

function measureQubit(state, qubit, random) {
  const mask = 1 << qubit;
  let probabilityOne = 0;
  for (let index = 0; index < state.length; index += 1) {
    if (index & mask) probabilityOne += cabs2(state[index]);
  }
  const outcome = random() < probabilityOne ? 1 : 0;
  for (let index = 0; index < state.length; index += 1) {
    const bit = (index & mask) !== 0 ? 1 : 0;
    if (bit !== outcome) {
      state[index] = C(0, 0);
    }
  }
  const norm = Math.sqrt(
    state.reduce((sum, amplitude) => sum + cabs2(amplitude), 0),
  );
  if (norm > 0) {
    for (let index = 0; index < state.length; index += 1) {
      state[index] = cscale(state[index], 1 / norm);
    }
  }
  return outcome;
}

function buildProductState(moveStates) {
  const moveCount = moveStates.length;
  const qubitCount = moveCount + 1;
  const state = new Array(1 << qubitCount).fill(C(0, 0));
  for (let index = 0; index < 1 << moveCount; index += 1) {
    let amplitude = C(1, 0);
    for (let move = 0; move < moveCount; move += 1) {
      const bit = (index >> move) & 1;
      amplitude = cmul(amplitude, moveStates[move][bit]);
    }
    state[index] = amplitude;
  }
  return { state, qubitCount, ancilla: moveCount };
}

export function runBornParityCheck(moveStates, componentMoves, outcomes, random) {
  const { state, qubitCount, ancilla } = buildProductState(moveStates);
  const vertices = [...new Set(componentMoves.flatMap((move) => move.cells))];

  for (const vertex of vertices.slice(0, -1)) {
    for (let moveIndex = 0; moveIndex < componentMoves.length; moveIndex += 1) {
      const move = componentMoves[moveIndex];
      if (!move.cells.includes(vertex)) continue;
      const complemented = move.cells[0] === vertex;
      if (complemented) applySingle(state, moveIndex, X);
      applyCNOT(state, moveIndex, ancilla);
      if (complemented) applySingle(state, moveIndex, X);
    }
    const parity = measureQubit(state, ancilla, random);
    if (parity !== 1) return null;
    applySingle(state, ancilla, X);
  }

  const cycleMove = componentMoves.findIndex(
    (move) => outcomes[0][move.id] !== outcomes[1][move.id],
  );
  if (cycleMove < 0) return null;
  const bit = measureQubit(state, cycleMove, random);
  const chosenCell = componentMoves[cycleMove].cells[bit];
  for (let outcomeIndex = 0; outcomeIndex < outcomes.length; outcomeIndex += 1) {
    if (Number(outcomes[outcomeIndex][componentMoves[cycleMove].id]) === chosenCell) {
      return outcomeIndex;
    }
  }
  return null;
}
