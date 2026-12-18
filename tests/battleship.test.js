import assert from "node:assert/strict";
import test from "node:test";

import {
  battleshipStateText,
  createClassicalBattleship,
  createQuantumBattleship,
  fireBattleship,
} from "../src/battleship.js";
import { mulberry32 } from "../src/random.js";

test("quantum battleship collapses on a candidate-cell shot", () => {
  let game = createQuantumBattleship(4, 4, mulberry32(5));
  const first = game.pair[0];
  const after = fireBattleship(game, first, mulberry32(9));
  assert.equal(after.result.reason, "quantum-measurement");
  assert.ok(after.collapsedPosition === 0 || after.collapsedPosition === 1);
  assert.match(battleshipStateText(after), /P\(ship/);
});

test("classical battleship has a hidden bit that can be hit", () => {
  let game = createClassicalBattleship(4, 4, mulberry32(5));
  game = fireBattleship(game, game.pair[game.shipPosition], mulberry32(9));
  assert.equal(game.result.hit, true);
  assert.equal(game.gameOver, true);
});
