import assert from "node:assert/strict";
import test from "node:test";

import {
  createGame,
  evaluateGame,
  placeMove,
  resolveCollapse,
} from "../src/qttt.js";

test("a move creates two spooky marks and switches the player", () => {
  const game = createGame();
  const next = placeMove(game, [0, 1]);
  assert.equal(next.quantumMoves.length, 1);
  assert.equal(next.allMoves.length, 1);
  assert.equal(next.allMoves[0].player, "X");
  assert.equal(next.allMoves[0].qubitIndex, 0);
  assert.equal(next.player, "O");
  assert.equal(next.turn, 2);
  assert.equal(next.pendingCollapse, null);
});

test("a path does not trigger collapse", () => {
  let game = createGame();
  game = placeMove(game, [0, 1]);
  game = placeMove(game, [1, 2]);
  assert.equal(game.pendingCollapse, null);
  assert.equal(game.player, "X");
  assert.equal(game.turn, 3);
});

test("a triangle creates a two-outcome collapse component", () => {
  let game = createGame();
  game = placeMove(game, [0, 1]);
  game = placeMove(game, [1, 2]);
  game = placeMove(game, [2, 0]);

  assert.equal(game.player, "O");
  assert.equal(game.turn, 4);
  assert.ok(game.pendingCollapse);
  assert.equal(game.pendingCollapse.chooser, "O");
  assert.equal(game.pendingCollapse.componentMoveIds.length, 3);
  assert.equal(game.pendingCollapse.outcomes.length, 2);
  for (const outcome of game.pendingCollapse.outcomes) {
    const counts = new Map();
    for (const cell of Object.values(outcome)) {
      counts.set(cell, (counts.get(cell) ?? 0) + 1);
    }
    assert.equal(counts.size, 3);
    for (const count of counts.values()) assert.equal(count, 1);
  }
});

test("resolving a collapse turns the component classical and removes it from the quantum graph", () => {
  let game = createGame();
  game = placeMove(game, [0, 1]);
  game = placeMove(game, [1, 2]);
  game = placeMove(game, [2, 0]);
  const resolved = resolveCollapse(game, 0);

  assert.equal(resolved.pendingCollapse, null);
  assert.equal(resolved.quantumMoves.length, 0);
  assert.equal(resolved.classical.filter(Boolean).length, 3);
  assert.equal(resolved.player, "O");
  assert.equal(resolved.turn, 4);
  assert.ok(resolved.lastCollapse);
});

test("a classical line ends the game", () => {
  const game = createGame();
  game.classical[0] = { player: "X", turn: 1, moveId: 1 };
  game.classical[1] = { player: "X", turn: 3, moveId: 3 };
  game.classical[2] = { player: "X", turn: 5, moveId: 5 };
  const result = evaluateGame(game);
  assert.equal(result.winner, "X");
  assert.deepEqual(result.scores, { X: 1, O: 0 });
  assert.equal(result.lines.X.length, 1);
});

test("simultaneous lines use the lower maximum subscript", () => {
  const game = createGame();
  game.classical[0] = { player: "X", turn: 1, moveId: 1 };
  game.classical[1] = { player: "X", turn: 3, moveId: 3 };
  game.classical[2] = { player: "X", turn: 5, moveId: 5 };
  game.classical[3] = { player: "O", turn: 2, moveId: 2 };
  game.classical[4] = { player: "O", turn: 4, moveId: 4 };
  game.classical[5] = { player: "O", turn: 6, moveId: 6 };
  const result = evaluateGame(game);
  assert.equal(result.winner, "X");
  assert.deepEqual(result.scores, { X: 1, O: 0.5 });
});
