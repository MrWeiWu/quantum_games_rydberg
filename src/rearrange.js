import { targetRegion } from "./config.js";

export function countOccupied(occupancy) {
  let count = 0;
  for (const value of occupancy) if (value) count += 1;
  return count;
}

export function planRearrangement(config, occupancy, random) {
  const { cells } = targetRegion(config);
  const targetSourceIndexes = new Set(cells.map((cell) => cell.sourceIndex));
  const emptyTargets = cells.filter((cell) => !occupancy[cell.sourceIndex]);
  const outsideOccupied = [];

  for (let index = 0; index < occupancy.length; index += 1) {
    if (occupancy[index] && !targetSourceIndexes.has(index)) outsideOccupied.push(index);
  }

  if (outsideOccupied.length < emptyTargets.length) {
    const filled = cells.filter((cell) => occupancy[cell.sourceIndex]).length;
    return {
      ok: false,
      reason: "not enough atoms outside the target region",
      moves: [],
      finalOccupancy: occupancy.slice(),
      targetFilled: filled,
      targetTotal: cells.length,
      sourceAtoms: countOccupied(occupancy),
    };
  }

  const pairs = [];
  for (const target of emptyTargets) {
    for (const sourceIndex of outsideOccupied) {
      const sourceRow = Math.floor(sourceIndex / config.sourceCols);
      const sourceCol = sourceIndex % config.sourceCols;
      const distance = Math.hypot(sourceRow - target.row, sourceCol - target.col);
      pairs.push({ target, sourceIndex, distance });
    }
  }
  pairs.sort(
    (left, right) =>
      left.distance - right.distance ||
      left.target.targetIndex - right.target.targetIndex ||
      left.sourceIndex - right.sourceIndex,
  );

  const usedTargets = new Set();
  const usedSources = new Set();
  const moves = [];

  for (const pair of pairs) {
    if (moves.length === emptyTargets.length) break;
    if (usedTargets.has(pair.target.targetIndex) || usedSources.has(pair.sourceIndex)) continue;

    usedTargets.add(pair.target.targetIndex);
    usedSources.add(pair.sourceIndex);
    moves.push({
      targetIndex: pair.target.targetIndex,
      targetRow: pair.target.targetRow,
      targetCol: pair.target.targetCol,
      targetSourceRow: pair.target.row,
      targetSourceCol: pair.target.col,
      targetSourceIndex: pair.target.sourceIndex,
      sourceIndex: pair.sourceIndex,
      sourceRow: Math.floor(pair.sourceIndex / config.sourceCols),
      sourceCol: pair.sourceIndex % config.sourceCols,
      distance: pair.distance,
      lost: random() < config.moveLoss,
    });
  }

  const finalOccupancy = occupancy.slice();
  for (const move of moves) {
    finalOccupancy[move.sourceIndex] = false;
    if (!move.lost) finalOccupancy[move.targetSourceIndex] = true;
  }

  const targetFilled = cells.filter((cell) => finalOccupancy[cell.sourceIndex]).length;
  return {
    ok: targetFilled === cells.length,
    reason: targetFilled === cells.length ? null : "atom loss during rearrangement",
    moves,
    finalOccupancy,
    targetFilled,
    targetTotal: cells.length,
    sourceAtoms: countOccupied(occupancy),
  };
}
