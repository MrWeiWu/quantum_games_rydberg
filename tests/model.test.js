import assert from "node:assert/strict";
import test from "node:test";

import { formatCell, normalizeConfig, targetRegion } from "../src/config.js";
import { mulberry32, sampleIndex, sampleOccupancy, sampleOtherIndex } from "../src/random.js";
import { planRearrangement } from "../src/rearrange.js";
import { runWalk } from "../src/walk.js";

test("defaults: 8x8 source, 4x4 target, 50% loading, 200 ms", () => {
  const config = normalizeConfig();
  assert.equal(config.sourceRows, 8);
  assert.equal(config.sourceCols, 8);
  assert.equal(config.targetRows, 4);
  assert.equal(config.targetCols, 4);
  assert.equal(config.loadProbability, 0.5);
  assert.equal(config.loadWaitMs, 200);
  assert.equal(config.startIndex, 0);
  assert.equal(config.goalIndex, 15);
});

test("normalization clamps target size and removes walls from start/goal", () => {
  const config = normalizeConfig({
    sourceRows: 8,
    sourceCols: 8,
    targetRows: 9,
    targetCols: 9,
    walls: [-1, 0, 15, 99],
  });
  assert.equal(config.targetRows, 4);
  assert.equal(config.targetCols, 4);
  assert.deepEqual(config.walls, []);
});

test("target region is centered in the source array", () => {
  const config = normalizeConfig({ sourceRows: 8, sourceCols: 8, targetRows: 4, targetCols: 4 });
  const region = targetRegion(config);
  assert.equal(region.offsetRow, 2);
  assert.equal(region.offsetCol, 2);
  assert.equal(region.cells.length, 16);
  assert.equal(region.cells[0].sourceIndex, 2 * 8 + 2);
  assert.equal(region.cells[15].sourceIndex, 5 * 8 + 5);
  assert.equal(formatCell(config, 15), "(4,4)");
});

test("occupancy respects the loading probability extremes", () => {
  const empty = normalizeConfig({ loadProbability: 0 });
  const full = normalizeConfig({ loadProbability: 1 });
  const random = mulberry32(7);
  assert.equal(sampleOccupancy(empty, random).filter(Boolean).length, 0);
  assert.equal(sampleOccupancy(full, random).filter(Boolean).length, 64);
});

test("per-site occupancy is random and changes with the shot seed", () => {
  const config = normalizeConfig({ loadProbability: 0.5 });
  const first = sampleOccupancy(config, mulberry32(1));
  const second = sampleOccupancy(config, mulberry32(2));
  assert.notDeepEqual(first, second);
  assert.ok(first.some(Boolean));
  assert.ok(first.some((value) => !value));
  assert.ok(second.some(Boolean));
  assert.ok(second.some((value) => !value));
});

test("rearrangement fills an empty target from the surrounding reservoir", () => {
  const config = normalizeConfig({
    sourceRows: 4,
    sourceCols: 4,
    targetRows: 2,
    targetCols: 2,
    moveLoss: 0,
  });
  const region = targetRegion(config);
  const occupancy = new Array(16).fill(true);
  for (const cell of region.cells) occupancy[cell.sourceIndex] = false;

  const plan = planRearrangement(config, occupancy, mulberry32(11));
  assert.equal(plan.ok, true);
  assert.equal(plan.moves.length, 4);
  assert.equal(plan.targetFilled, 4);
  for (const cell of region.cells) {
    assert.equal(plan.finalOccupancy[cell.sourceIndex], true);
  }
  const movedSources = new Set(plan.moves.map((move) => move.sourceIndex));
  assert.equal(movedSources.size, 4);
  for (const move of plan.moves) {
    const regionCell = region.cells.find((cell) => cell.targetIndex === move.targetIndex);
    assert.equal(move.targetSourceRow, regionCell.row);
    assert.equal(move.targetSourceCol, regionCell.col);
    assert.equal(
      move.targetSourceRow * config.sourceCols + move.targetSourceCol,
      move.targetSourceIndex,
    );
  }
});

test("rearrangement fails when the reservoir cannot supply the target", () => {
  const config = normalizeConfig({
    sourceRows: 4,
    sourceCols: 4,
    targetRows: 2,
    targetCols: 2,
    moveLoss: 0,
  });
  const plan = planRearrangement(config, new Array(16).fill(false), mulberry32(3));
  assert.equal(plan.ok, false);
  assert.equal(plan.moves.length, 0);
  assert.equal(plan.targetFilled, 0);
});

test("rearrangement loss can leave the target incomplete", () => {
  const config = normalizeConfig({
    sourceRows: 4,
    sourceCols: 4,
    targetRows: 2,
    targetCols: 2,
    moveLoss: 1,
  });
  const region = targetRegion(config);
  const occupancy = new Array(16).fill(true);
  for (const cell of region.cells) occupancy[cell.sourceIndex] = false;

  const plan = planRearrangement(config, occupancy, mulberry32(5));
  assert.equal(plan.ok, false);
  assert.equal(plan.moves.length, 4);
  assert.equal(plan.moves.every((move) => move.lost), true);
  assert.equal(plan.targetFilled, 0);
});

test("a fully occupied target needs no rearrangement", () => {
  const config = normalizeConfig({
    sourceRows: 4,
    sourceCols: 4,
    targetRows: 2,
    targetCols: 2,
    moveLoss: 0,
  });
  const plan = planRearrangement(config, new Array(16).fill(true), mulberry32(13));
  assert.equal(plan.ok, true);
  assert.equal(plan.moves.length, 0);
  assert.equal(plan.targetFilled, 4);
});

test("single-excitation walk is normalized and starts where expected", () => {
  const config = normalizeConfig({ targetRows: 4, targetCols: 4, T_us: 0 });
  const zeroTime = runWalk(config);
  assert.equal(zeroTime.probabilities.length, 16);
  assert.equal(zeroTime.probabilities[config.startIndex], 1);
  assert.equal(zeroTime.probabilities.reduce((sum, value) => sum + value, 0), 1);

  const evolved = runWalk(normalizeConfig({ targetRows: 4, targetCols: 4, T_us: 1.5 }));
  const total = evolved.probabilities.reduce((sum, value) => sum + value, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(evolved.probabilities.every((value) => value >= 0));
});

test("walls remain high-energy barriers in the walk", () => {
  const config = normalizeConfig({
    targetRows: 4,
    targetCols: 4,
    T_us: 2,
    startIndex: 0,
    goalIndex: 15,
    walls: [5],
    wallDetuning_MHz: 20,
  });
  const result = runWalk(config);
  assert.equal(result.probabilities.length, 16);
  assert.ok(result.probabilities[5] < 0.05);
});

test("sampling helpers select valid outcomes", () => {
  assert.equal(sampleIndex([0, 1, 0], mulberry32(1)), 1);
  assert.equal(sampleIndex([1, 0, 0], mulberry32(1)), 0);
  for (let seed = 0; seed < 20; seed += 1) {
    const picked = sampleOtherIndex(16, 4, mulberry32(seed));
    assert.notEqual(picked, 4);
    assert.ok(picked >= 0 && picked < 16);
  }
});
