import assert from "node:assert/strict";
import test from "node:test";

import { runBornParityCheck } from "../src/bornmeasure.js";
import { createGame, placeMove } from "../src/qttt.js";
import { mulberry32 } from "../src/random.js";

function triangleGame() {
  let game = createGame();
  game = placeMove(game, [0, 1]);
  game = placeMove(game, [1, 2]);
  game = placeMove(game, [2, 0]);
  return game;
}

test("Born parity checking succeeds only on the two valid triangle outcomes", () => {
  const game = triangleGame();
  const pending = game.pendingCollapse;
  const moveById = new Map(game.allMoves.map((move) => [move.id, move]));
  const componentMoves = pending.componentMoveIds.map((moveId) => moveById.get(moveId));
  const moveStates = componentMoves.map(() => [
    [Math.SQRT1_2, 0],
    [Math.SQRT1_2, 0],
  ]);
  const random = mulberry32(42);
  let successes = 0;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const result = runBornParityCheck(moveStates, componentMoves, pending.outcomes, random);
    if (result !== null) {
      successes += 1;
      assert.ok(result === 0 || result === 1);
    }
  }
  assert.ok(successes > 60);
  assert.ok(successes < 170);
});
