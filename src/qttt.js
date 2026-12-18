export const PLAYER_X = "X";
export const PLAYER_O = "O";

export const LINES = Object.freeze([
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]);

export function createGame() {
  return {
    turn: 1,
    player: PLAYER_X,
    quantumMoves: [],
    allMoves: [],
    classical: new Array(9).fill(null),
    pendingCollapse: null,
    gameOver: false,
    result: null,
    nextQubitIndex: 0,
    lastCollapse: null,
  };
}

export function otherPlayer(player) {
  return player === PLAYER_X ? PLAYER_O : PLAYER_X;
}

export function legalCells(game) {
  const cells = [];
  for (let cell = 0; cell < 9; cell += 1) {
    if (!game.classical[cell]) cells.push(cell);
  }
  return cells;
}

function areConnected(moves, firstCell, secondCell) {
  const visited = new Set([firstCell]);
  const queue = [firstCell];
  while (queue.length) {
    const current = queue.shift();
    for (const move of moves) {
      if (!move.cells.includes(current)) continue;
      for (const next of move.cells) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }
  return visited.has(secondCell);
}

export function findComponent(moves, startCell) {
  const component = [];
  const visitedEdges = new Set();
  const visitedVertices = new Set([startCell]);
  const queue = [startCell];

  while (queue.length) {
    const current = queue.shift();
    for (const move of moves) {
      if (visitedEdges.has(move.id) || !move.cells.includes(current)) continue;
      visitedEdges.add(move.id);
      component.push(move);
      for (const cell of move.cells) {
        if (!visitedVertices.has(cell)) {
          visitedVertices.add(cell);
          queue.push(cell);
        }
      }
    }
  }
  return component;
}

export function collapseOutcomes(componentMoves) {
  const vertices = new Set();
  for (const move of componentMoves) {
    for (const cell of move.cells) vertices.add(cell);
  }

  const outcomes = [];
  const totalAssignments = 1 << componentMoves.length;
  for (let mask = 0; mask < totalAssignments; mask += 1) {
    const counts = new Map();
    const assignment = {};
    for (let index = 0; index < componentMoves.length; index += 1) {
      const move = componentMoves[index];
      const cell = move.cells[(mask >> index) & 1];
      assignment[move.id] = cell;
      counts.set(cell, (counts.get(cell) ?? 0) + 1);
    }
    let valid = true;
    for (const vertex of vertices) {
      if (counts.get(vertex) !== 1) {
        valid = false;
        break;
      }
    }
    if (valid) outcomes.push(assignment);
  }
  return outcomes;
}

export function placeMove(game, cells) {
  if (game.gameOver) throw new Error("The game is over.");
  if (game.pendingCollapse) throw new Error("Resolve the pending collapse first.");
  if (!Array.isArray(cells) || cells.length !== 2) throw new Error("A move needs two cells.");
  const [first, second] = cells.map(Number);
  if (!Number.isInteger(first) || !Number.isInteger(second)) throw new Error("Invalid cell.");
  if (first === second) throw new Error("Two different cells are required.");
  if (first < 0 || first > 8 || second < 0 || second > 8) throw new Error("Cell out of range.");
  if (game.classical[first] || game.classical[second]) {
    throw new Error("A classical square cannot receive new spooky marks.");
  }

  const player = game.player;
  const move = {
    id: game.turn,
    player,
    turn: game.turn,
    cells: [first, second],
    qubitIndex: game.nextQubitIndex,
    collapsed: false,
    bit: null,
    collapsedCell: null,
  };
  const quantumMoves = [...game.quantumMoves, move];
  const allMoves = [...game.allMoves, { ...move }];
  const cycle = areConnected(game.quantumMoves, first, second);
  const next = {
    ...game,
    turn: game.turn + 1,
    player: otherPlayer(player),
    quantumMoves,
    allMoves,
    nextQubitIndex: game.nextQubitIndex + 1,
    pendingCollapse: null,
    result: null,
    gameOver: false,
    lastCollapse: null,
  };

  if (cycle) {
    const component = findComponent(quantumMoves, first);
    const outcomes = collapseOutcomes(component);
    if (outcomes.length !== 2) {
      throw new Error(`Expected two collapse outcomes, got ${outcomes.length}.`);
    }
    next.pendingCollapse = {
      componentMoveIds: component.map((componentMove) => componentMove.id),
      outcomes,
      chooser: otherPlayer(player),
      cycleMoveId: move.id,
    };
  } else if (legalCells(next).length < 2) {
    next.gameOver = true;
    next.result = {
      winner: null,
      scores: { X: 0, O: 0 },
      reason: "no legal move",
      lines: { X: [], O: [] },
      bestTurns: { X: null, O: null },
    };
  }
  return next;
}

export function evaluateGame(game) {
  const lines = { X: [], O: [] };
  const bestTurns = { X: null, O: null };

  for (const player of [PLAYER_X, PLAYER_O]) {
    for (const line of LINES) {
      const marks = line.map((cell) => game.classical[cell]);
      if (marks.every((mark) => mark && mark.player === player)) {
        lines[player].push(line);
        const maximumTurn = Math.max(...marks.map((mark) => mark.turn));
        if (bestTurns[player] === null || maximumTurn < bestTurns[player]) {
          bestTurns[player] = maximumTurn;
        }
      }
    }
  }

  const xWins = lines.X.length > 0;
  const oWins = lines.O.length > 0;
  if (!xWins && !oWins) return null;

  if (xWins && !oWins) {
    return {
      winner: PLAYER_X,
      scores: { X: 1, O: 0 },
      reason: "line",
      lines,
      bestTurns,
    };
  }
  if (oWins && !xWins) {
    return {
      winner: PLAYER_O,
      scores: { X: 0, O: 1 },
      reason: "line",
      lines,
      bestTurns,
    };
  }

  if (bestTurns.X < bestTurns.O) {
    return {
      winner: PLAYER_X,
      scores: { X: 1, O: 0.5 },
      reason: "simultaneous",
      lines,
      bestTurns,
    };
  }
  if (bestTurns.O < bestTurns.X) {
    return {
      winner: PLAYER_O,
      scores: { X: 0.5, O: 1 },
      reason: "simultaneous",
      lines,
      bestTurns,
    };
  }
  return {
    winner: null,
    scores: { X: 0.5, O: 0.5 },
    reason: "simultaneous-tie",
    lines,
    bestTurns,
  };
}

export function resolveCollapse(game, outcomeIndex) {
  if (!game.pendingCollapse) throw new Error("No collapse is pending.");
  if (outcomeIndex !== 0 && outcomeIndex !== 1) throw new Error("Outcome index must be 0 or 1.");

  const pending = game.pendingCollapse;
  const outcome = pending.outcomes[outcomeIndex];
  const componentIds = new Set(pending.componentMoveIds);
  const classical = game.classical.map((mark) => (mark ? { ...mark } : null));

  const allMoves = game.allMoves.map((move) => {
    if (!componentIds.has(move.id)) return move;
    const cell = outcome[move.id];
    const bit = cell === move.cells[0] ? 0 : 1;
    classical[cell] = { player: move.player, turn: move.turn, moveId: move.id };
    return { ...move, collapsed: true, bit, collapsedCell: cell };
  });

  const quantumMoves = game.quantumMoves.filter((move) => !componentIds.has(move.id));
  const next = {
    ...game,
    quantumMoves,
    allMoves,
    classical,
    pendingCollapse: null,
    lastCollapse: {
      componentMoveIds: [...pending.componentMoveIds],
      outcomeIndex,
      outcome,
      chooser: pending.chooser,
    },
  };

  const result = evaluateGame(next);
  if (result) {
    next.gameOver = true;
    next.result = result;
  } else if (legalCells(next).length < 2) {
    next.gameOver = true;
    next.result = {
      winner: null,
      scores: { X: 0, O: 0 },
      reason: "no legal move",
      lines: { X: [], O: [] },
      bestTurns: { X: null, O: null },
    };
  }
  return next;
}
