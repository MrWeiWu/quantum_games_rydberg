// Code-level distance-3 surface-code patch.
// 9 data qubits on a 3x3 grid, 4 X-type face checks and 4 Z-type face checks.
// This simulates the stabilizer/decoder layer, not the 17-qubit physical state.
export const SURFACE_DATA_COUNT = 9;
export const SURFACE_ANCILLA_COUNT = 8;
export const SURFACE_PHYSICAL_COUNT = 17;
export const SURFACE_DISTANCE = 3;

export const SURFACE_FACE_SUPPORTS = [
  [0, 1, 3, 4],
  [1, 2, 4, 5],
  [3, 4, 6, 7],
  [4, 5, 7, 8],
];

// Logical X = X on the top row; logical Z = Z on the left column.
export const SURFACE_LOGICAL_X_SUPPORT = (1 << 0) | (1 << 1) | (1 << 2);
export const SURFACE_LOGICAL_Z_SUPPORT = (1 << 0) | (1 << 3) | (1 << 6);
export const SURFACE_LOGICAL_X_MASK = SURFACE_LOGICAL_X_SUPPORT;
export const SURFACE_LOGICAL_Z_MASK = SURFACE_LOGICAL_Z_SUPPORT;

export const SURFACE_DATA_POSITIONS = [0, 2, 4, 10, 12, 14, 20, 22, 24];
export const SURFACE_ANCILLA_POSITIONS = [6, 8, 16, 18, 1, 3, 21, 23];
export const SURFACE_ACTIVE_TARGETS = [
  ...SURFACE_DATA_POSITIONS,
  ...SURFACE_ANCILLA_POSITIONS,
];

export const SURFACE_QUBIT_LABELS = Object.fromEntries([
  ...SURFACE_DATA_POSITIONS.map((position, index) => [position, `D${index}`]),
  ...SURFACE_ANCILLA_POSITIONS.map((position, index) => [
    position,
    index < 4 ? `AX${index}` : `AZ${index - 4}`,
  ]),
]);

function parity(value) {
  let bits = 0;
  let remaining = value;
  while (remaining) {
    bits ^= remaining & 1;
    remaining >>>= 1;
  }
  return bits;
}

export function surfaceSyndrome(errorMask) {
  let syndrome = 0;
  for (let face = 0; face < SURFACE_FACE_SUPPORTS.length; face += 1) {
    let intersection = 0;
    for (const qubit of SURFACE_FACE_SUPPORTS[face]) {
      if ((errorMask >> qubit) & 1) intersection ^= 1;
    }
    if (intersection) syndrome |= 1 << face;
  }
  return syndrome;
}

let decoderTable = null;

function decodedMaskForSyndrome(syndrome) {
  if (!decoderTable) {
    decoderTable = new Array(16).fill(0);
    for (let mask = 0; mask < 1 << SURFACE_DATA_COUNT; mask += 1) {
      const target = surfaceSyndrome(mask);
      const weight = mask.toString(2).replaceAll("0", "").length;
      if (weight < (decoderTable[target]?.weight ?? Infinity)) {
        decoderTable[target] = { mask, weight };
      }
    }
    for (let index = 0; index < 16; index += 1) {
      decoderTable[index] = decoderTable[index]?.mask ?? 0;
    }
  }
  return decoderTable[syndrome] ?? 0;
}

export function createSurfaceState() {
  return { xErrors: 0, zErrors: 0 };
}

export function injectSurfaceError(state, pauli, dataIndex) {
  if (dataIndex < 0 || dataIndex >= SURFACE_DATA_COUNT) return state;
  if (pauli === "Z") state.zErrors ^= 1 << dataIndex;
  else state.xErrors ^= 1 << dataIndex;
  return state;
}

export function injectSurfaceLogicalX(state) {
  state.xErrors ^= SURFACE_LOGICAL_X_MASK;
  return state;
}

export function injectSurfaceLogicalZ(state) {
  state.zErrors ^= SURFACE_LOGICAL_Z_MASK;
  return state;
}

export function measureSurfaceSyndrome(state) {
  return {
    // X-type checks detect Z errors; Z-type checks detect X errors.
    xChecks: surfaceSyndrome(state.zErrors),
    zChecks: surfaceSyndrome(state.xErrors),
  };
}

export function decodeSurfaceState(state) {
  const xChecks = surfaceSyndrome(state.zErrors);
  const zChecks = surfaceSyndrome(state.xErrors);
  const correctionX = decodedMaskForSyndrome(zChecks);
  const correctionZ = decodedMaskForSyndrome(xChecks);
  state.xErrors ^= correctionX;
  state.zErrors ^= correctionZ;
  return { xChecks, zChecks, correctionX, correctionZ };
}

export function surfaceLogicalReadout(state) {
  return {
    logicalX: parity(state.zErrors & SURFACE_LOGICAL_X_MASK),
    logicalZ: parity(state.xErrors & SURFACE_LOGICAL_Z_MASK),
  };
}

export function surfaceStateErrors(state) {
  return {
    x: Array.from({ length: SURFACE_DATA_COUNT }, (_, index) => Boolean(state.xErrors & (1 << index))),
    z: Array.from({ length: SURFACE_DATA_COUNT }, (_, index) => Boolean(state.zErrors & (1 << index))),
  };
}
