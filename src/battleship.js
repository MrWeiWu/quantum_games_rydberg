import { createQubitDensity, idealHadamardDensity, measureDensity } from "./lindblad.js";

function adjacentPairs(rows, cols, random) {
  const horizontal = [];
  const vertical = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;
      if (col + 1 < cols) horizontal.push([index, index + 1]);
      if (row + 1 < rows) vertical.push([index, index + cols]);
    }
  }
  const pairs = random() < 0.5 ? horizontal : vertical;
  return pairs[Math.floor(random() * pairs.length)];
}

export function createQuantumBattleship(rows, cols, random) {
  const pair = adjacentPairs(rows, cols, random);
  return {
    rows,
    cols,
    pair,
    mode: "quantum",
    shipDensity: idealHadamardDensity(createQubitDensity()),
    collapsedPosition: null,
    shipPosition: random() < 0.5 ? 0 : 1,
    shots: [],
    gameOver: false,
    result: null,
  };
}

export function createClassicalBattleship(rows, cols, random) {
  const game = createQuantumBattleship(rows, cols, random);
  game.mode = "classical";
  game.collapsedPosition = null;
  return game;
}

export function fireBattleship(game, cell, random) {
  if (game.gameOver) return game;
  const pairIndex = game.pair.indexOf(cell);
  const next = {
    ...game,
    shots: [...game.shots, cell],
  };

  if (pairIndex < 0) {
    next.result = { cell, hit: false, reason: "outside-pair" };
    return next;
  }

  if (game.mode === "classical") {
    const hit = game.shipPosition === pairIndex;
    next.result = { cell, hit, reason: "classical" };
    if (hit) {
      next.gameOver = true;
    } else {
      next.shipPosition = 1 - pairIndex;
    }
    return next;
  }

  const measurement = measureDensity(game.shipDensity, random);
  const position = measurement.index;
  const hit = position === pairIndex;
  next.shipDensity = measurement.density;
  next.collapsedPosition = position;
  next.result = { cell, hit, reason: "quantum-measurement" };
  if (hit) next.gameOver = true;
  return next;
}

export function battleshipStateText(game) {
  const density = game.shipDensity;
  return `P(ship at ${game.pair[0]}) = ${(density[0][0][0] * 100).toFixed(
    1,
  )}% · P(ship at ${game.pair[1]}) = ${(density[1][1][0] * 100).toFixed(1)}%`;
}
