import assert from "node:assert/strict";
import test from "node:test";

import {
  czLindbladFidelity,
  hadamardLindbladFidelity,
} from "../src/lindblad.js";
import { DEFAULT_PULSE_CONFIG } from "../src/pulse.js";

test("the Lindblad master equation gives high-fidelity H and CZ gates", () => {
  const h = hadamardLindbladFidelity(DEFAULT_PULSE_CONFIG);
  const cz = czLindbladFidelity(DEFAULT_PULSE_CONFIG);
  assert.ok(h > 0.999, `H Lindblad fidelity ${h}`);
  assert.ok(cz > 0.999, `CZ Lindblad fidelity ${cz}`);
});

test("shorter T1/T2 lowers the Lindblad H fidelity", () => {
  const ideal = hadamardLindbladFidelity(DEFAULT_PULSE_CONFIG);
  const noisy = hadamardLindbladFidelity({
    ...DEFAULT_PULSE_CONFIG,
    t1Us: 2,
    t2Us: 1,
  });
  assert.ok(noisy < ideal);
});
