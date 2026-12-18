export const DEFAULT_CONFIG = Object.freeze({
  sourceRows: 8,
  sourceCols: 8,
  targetRows: 4,
  targetCols: 4,
  loadProbability: 0.5,
  loadWaitMs: 200,
  moveLoss: 0.01,
  readoutError: 0.01,
  startIndex: 0,
  goalIndex: 15,
  walls: [],
  J_MHz: 1,
  T_us: 3,
  wallDetuning_MHz: 20,
  walkT2Us: 100,
  walkT2Spread: 0.25,
});

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function clampInteger(value, min, max, fallback) {
  return Math.round(clampNumber(value, min, max, fallback));
}

export function normalizeConfig(input = {}) {
  const config = { ...DEFAULT_CONFIG, ...input };

  config.sourceRows = clampInteger(config.sourceRows, 4, 8, 8);
  config.sourceCols = clampInteger(config.sourceCols, 4, 8, 8);
  config.targetRows = clampInteger(config.targetRows, 2, 4, 4);
  config.targetCols = clampInteger(config.targetCols, 2, 4, 4);
  config.targetRows = Math.min(config.targetRows, config.sourceRows);
  config.targetCols = Math.min(config.targetCols, config.sourceCols);

  config.loadProbability = clampNumber(config.loadProbability, 0, 1, 0.5);
  config.loadWaitMs = clampNumber(config.loadWaitMs, 0, 2000, 200);
  config.moveLoss = clampNumber(config.moveLoss, 0, 1, 0.01);
  config.readoutError = clampNumber(config.readoutError, 0, 1, 0.01);
  config.J_MHz = clampNumber(config.J_MHz, 0.05, 10, 1);
  config.T_us = clampNumber(config.T_us, 0, 20, 3);
  config.wallDetuning_MHz = clampNumber(config.wallDetuning_MHz, 0, 100, 20);
  config.walkT2Us = clampNumber(config.walkT2Us, 0.1, 100000, 100);
  config.walkT2Spread = clampNumber(config.walkT2Spread, 0, 0.9, 0.25);

  const cellCount = config.targetRows * config.targetCols;
  config.startIndex = clampInteger(config.startIndex, 0, cellCount - 1, 0);
  config.goalIndex = clampInteger(config.goalIndex, 0, cellCount - 1, Math.min(1, cellCount - 1));
  if (cellCount > 1 && config.startIndex === config.goalIndex) {
    config.goalIndex = (config.goalIndex + 1) % cellCount;
  }

  const wallSet = new Set();
  if (Array.isArray(config.walls)) {
    for (const wall of config.walls) {
      const index = Number(wall);
      if (Number.isInteger(index) && index >= 0 && index < cellCount) wallSet.add(index);
    }
  }
  wallSet.delete(config.startIndex);
  wallSet.delete(config.goalIndex);
  config.walls = [...wallSet].sort((a, b) => a - b);

  return config;
}

export function targetRegion(configInput) {
  const config = normalizeConfig(configInput);
  const offsetRow = Math.floor((config.sourceRows - config.targetRows) / 2);
  const offsetCol = Math.floor((config.sourceCols - config.targetCols) / 2);
  const cells = [];

  for (let targetRow = 0; targetRow < config.targetRows; targetRow += 1) {
    for (let targetCol = 0; targetCol < config.targetCols; targetCol += 1) {
      const row = offsetRow + targetRow;
      const col = offsetCol + targetCol;
      cells.push({
        targetIndex: targetRow * config.targetCols + targetCol,
        targetRow,
        targetCol,
        row,
        col,
        sourceIndex: row * config.sourceCols + col,
      });
    }
  }

  return { offsetRow, offsetCol, cells };
}

export function formatCell(config, targetIndex) {
  const row = Math.floor(targetIndex / config.targetCols) + 1;
  const col = (targetIndex % config.targetCols) + 1;
  return `(${row},${col})`;
}
