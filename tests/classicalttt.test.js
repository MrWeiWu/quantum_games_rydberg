import assert from "node:assert/strict";
import test from "node:test";

import { createClassicalTtt, placeClassicalTtt } from "../src/classicalttt.js";

test("classical tic-tac-toe detects a line", () => {
  let game = createClassicalTtt();
  game = placeClassicalTtt(game, 0);
  game = placeClassicalTtt(game, 3);
  game = placeClassicalTtt(game, 1);
  game = placeClassicalTtt(game, 4);
  game = placeClassicalTtt(game, 2);
  assert.equal(game.gameOver, true);
  assert.equal(game.result.winner, "X");
  assert.deepEqual(game.result.line, [0, 1, 2]);
});
