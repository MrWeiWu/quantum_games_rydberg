import assert from "node:assert/strict";
import test from "node:test";

import {
  SURFACE_DISTANCE,
  SURFACE_LOGICAL_X_SUPPORT,
  SURFACE_LOGICAL_Z_SUPPORT,
  createSurfaceState,
  decodeSurfaceState,
  injectSurfaceError,
  injectSurfaceLogicalX,
  injectSurfaceLogicalZ,
  measureSurfaceSyndrome,
  surfaceLogicalReadout,
} from "../src/surfacecode.js";

test("distance-3 surface patch corrects every single X and Z data error", () => {
  assert.equal(SURFACE_DISTANCE, 3);
  for (const pauli of ["X", "Z"]) {
    for (let data = 0; data < 9; data += 1) {
      const state = createSurfaceState();
      injectSurfaceError(state, pauli, data);
      const syndrome = measureSurfaceSyndrome(state);
      assert.notEqual(syndrome.xChecks | syndrome.zChecks, 0);
      decodeSurfaceState(state);
      assert.equal(state.xErrors, 0);
      assert.equal(state.zErrors, 0);
      const readout = surfaceLogicalReadout(state);
      assert.equal(readout.logicalX, 0);
      assert.equal(readout.logicalZ, 0);
    }
  }
});

test("surface logical operators have weight 3, no syndrome, and flip readout", () => {
  assert.equal(SURFACE_LOGICAL_X_SUPPORT.toString(2).replaceAll("0", "").length, 3);
  assert.equal(SURFACE_LOGICAL_Z_SUPPORT.toString(2).replaceAll("0", "").length, 3);
  const xState = createSurfaceState();
  injectSurfaceLogicalX(xState);
  assert.deepEqual(measureSurfaceSyndrome(xState), { xChecks: 0, zChecks: 0 });
  decodeSurfaceState(xState);
  assert.equal(surfaceLogicalReadout(xState).logicalZ, 1);

  const zState = createSurfaceState();
  injectSurfaceLogicalZ(zState);
  assert.deepEqual(measureSurfaceSyndrome(zState), { xChecks: 0, zChecks: 0 });
  decodeSurfaceState(zState);
  assert.equal(surfaceLogicalReadout(zState).logicalX, 1);
});
