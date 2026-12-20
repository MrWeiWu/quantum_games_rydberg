# Neutral-Atom Game Lab — v0.18

A dependency-free browser prototype for the full neutral-atom experiment loop, with a
simulated lab camera on the left and a Player/Program game interface on the right.

It currently has nine experiments, plus classical comparison twins. Experiment
names use one consistent `ID · Name` format throughout the UI and README:

- **A · Quantum walk** — a single-excitation continuous-time quantum walk on the
  final target array.
- **B · Quantum tic-tac-toe** — per-move qubits, cycle collapse, and original QTTT
  choice collapse, plus a Born-measurement postselected mode.
- **C · Atom calculator (0–10)** — an exact classical reversible 0–10
  addition/subtraction circuit on a 4×4 active patch, with optional Lindblad
  trajectory noise and selectable A state preparation.
- **D · Exact density calculator (0–5)** — an 8-qubit, 0–5 addition/subtraction
  calculator that stores the full 256×256 Lindblad density matrix.
- **E · Surface-code patch** — a code-level distance-3 surface-code patch with
  syndrome extraction, minimum-weight decoding, and logical readout.
- **F · Gate lab (Bell pair via CZ)** — a Bell pair via CZ using two active qubits on
  the same target array.
- **G · CHSH Bell duel** — a quantum Bell-pair strategy vs a classical shared-bit
  strategy.
- **H · BB84 quantum detective** — sifting and eavesdropper detection, compared
  with a classical copyable-bit channel.
- **I · Quantum battleship** — a one-ship qubit toy over two candidate cells, vs
  a classical hidden-bit ship.

| ID | Experiment | Primary model |
|---|---|---|
| A | Quantum walk | 16×16 density matrix, single excitation |
| B | Quantum tic-tac-toe | per-move density matrices + collapse models |
| C | Atom calculator (0–10) | 12-qubit statevector + optional trajectories |
| D | Exact density calculator (0–5) | 8-qubit, 256×256 full density matrix |
| E | Surface-code patch | code-level stabilizer/decoder abstraction |
| F | Gate lab (Bell pair via CZ) | two-qubit Lindblad pulse model |
| G | CHSH Bell duel | Bell-pair vs shared-bit strategies |
| H | BB84 quantum detective | single-qubit BB84 + intercept-resend Eve |
| I | Quantum battleship | one ship qubit vs classical hidden bit |

## Run

```bash
npm start
```

Open <http://127.0.0.1:5173>.

No install step is needed: the app uses plain ES modules, Canvas 2D, and a tiny
Node static server.

## Deploy to GitHub Pages

The browser app is fully static, so `server.js` is only for local development.
The repository includes `.github/workflows/pages.yml` for GitHub Pages:

1. Push `main`.
2. In the repository, open **Settings → Pages → Build and deployment**.
3. Set **Source** to **GitHub Actions**.
4. The workflow deploys the site; the project URL is
   `https://mrweiwu.github.io/quantum_games_rydberg/`.

The configured custom domain is `https://atoms.weiwu.org/`. The repository
contains `CNAME` with `atoms.weiwu.org`; GitHub Pages will redirect the
`mrweiwu.github.io` project URL to this custom domain once DNS is configured.

### Cloudflare DNS

This project uses the subdomain `atoms.weiwu.org`.

1. In Cloudflare DNS, add `CNAME` `atoms` → `mrweiwu.github.io`.
2. Start with the proxy set to **DNS only** (grey cloud) so GitHub Pages can
   issue its certificate and verify the domain.
3. After GitHub reports the domain is verified and HTTPS is available, enable
   **Enforce HTTPS** in GitHub Pages.
4. Optionally turn the Cloudflare proxy back on and set SSL/TLS to
   **Full (strict)**. Do not use **Flexible**.

## Project layout

- `index.html` — shell, experiment selector, and A–I panels.
- `styles.css` — panel, camera, calculator, and surface-patch styling.
- `src/main.js` — experiment dispatch, animation loops, UI state, and terminal.
- `src/config.js`, `random.js`, `rearrange.js`, `camera.js` — shared lab model.
- `src/walk.js`, `classicalwalk.js` — A · Quantum walk and classical twin.
- `src/qttt.js`, `bornmeasure.js`, `classicalttt.js` — B · Quantum tic-tac-toe.
- `src/calculator.js` — C · Atom calculator and Lindblad trajectories.
- `src/densitycalculator.js` — D · Exact density calculator (0–5).
- `src/surfacecode.js` — E · Surface-code patch decoder model.
- `src/gatelab.js`, `pulse.js`, `lindblad.js` — F · Gate lab pulse/noise models.
- `src/chsh.js`, `bb84.js`, `battleship.js` — G/H/I experiments.
- `tests/` — Node model tests, one file per module/experiment family.
- `scripts/check.sh` — test and syntax check entry point.
- `server.js` — dependency-free static HTTP server.

## Current pipeline

1. **MOT**: the page starts with the MOT cloud on and the ODT array off.
2. **ODT loading**: pressing `Run shot` turns the ODT array on and waits the
   configured loading time (default **200 ms**).
3. **MOT off**: the cloud is removed; the camera switches from the MOT camera to
   the high-NA array camera. Only trapped atoms remain.
4. **Array image**: occupancy is detected from an 8×8 source array. Each site
   is sampled independently, **50%** by default; the page draws a fresh
   session seed and changes the shot seed, so the occupancy pattern changes.
5. **Rearrangement**: atoms are assigned to a centered target array
   (default 4×4). The source array is a reservoir; `target == source` has no
   reservoir and is warned about. The AOD moves **one atom at a time**; the
   status line shows `move i/N`. Each atom visibly travels from its source site
   to the correct target site and then parks there; per-move loss is configurable.
6. **State preparation**: global optical pumping puts all target atoms in
   `|0>`. A local π gate on the start cell then prepares one Rydberg
   excitation. This is the single-qubit gate in the current A flow.
7. **Evolution**: continuous-time nearest-neighbor walk with hopping `J`,
   evolution time `T`, high-detuning wall cells, and 16 independent site
   dephasing channels (`T2` plus a site-to-site spread) on a 16×16 density
   matrix. The state overlay shows the Rydberg probability
   distribution spreading across the target array.
8. **Measurement**: one site is sampled by state-selective fluorescence;
   readout error is configurable and the game uses the detected outcome. The
   camera keeps showing the true dark site, so a readout error can make the
   camera and the game interface disagree.
9. **Reset**: the next shot releases the atoms, reloads the MOT, and starts
   again. The reset is the end of a shot, not a separate mid-run button.

## F · Gate lab (Bell pair via CZ)

The top-bar `Experiment` selector switches between the experiments. The gate
lab uses the same MOT/loading/rearrangement pipeline and then runs:

`H(q0) → H(q1) → CZ(q0,q1) → H(q1) → measure q0,q1`

with active qubits selectable from the target array. H gates use local addressing
beams; CZ is shown as a Rydberg pulse on both atoms, with a blockade envelope and
local beams. The ideal final state is `(|00> + |11>)/√2`. Measurement dark spots
mark `|1>` outcomes; `00` and `11` counts are accumulated in the gate-lab panel.

## B · Quantum tic-tac-toe

The `B` experiment loads the same 4×4 target array and uses nine move registers
`q0–q8` (the 3×3 block) plus seven ancillas. Each move is a fresh move-qubit H
pulse; the two chosen squares are the logical `|0>`/`|1>` endpoints. The 3×3 board
is logical: a move appears as two spooky marks there, not as two physical cell
occupations.

The game follows original QTTT:

- a move in two non-classical squares creates two linked spooky marks;
- a cycle in the unresolved-move graph triggers a collapse of that connected
  component;
- the next player chooses one of the two consistent collapse outcomes (a game
  rule, not a Born measurement);
- collapsed moves become classical marks; three-in-a-row of classical marks ends
  the game, with the lower-maximum-subscript rule for simultaneous lines.

The B panel has a `Collapse rule` selector:

- **Original QTTT** — the next player chooses one of the two valid outcomes.
- **Born (postselected)** — an ancilla parity-check circuit measures the
  component. The parity checks use CNOTs implemented as `H–CZ–H`; if any parity
  check fails, the attempt is discarded and repeated. Measuring one cycle move
  then selects one of the two valid outcomes. The panel reports the number of
  attempts and the theoretical success probability `2^(1-L)` for a component of
  `L` moves.

The B panel shows the board, two collapse previews, move history, and physical
mapping. Move qubits receive local H pulses in the array; collapse readout is
shown as mid-circuit dark spots on the physical move registers. The B reset is a
new game, not a per-move reset.

The B panel also has a `Board mode` selector. `Classical TTT twin` plays ordinary
tic-tac-toe on the same 3×3 board, so the one-mark-per-turn classical game can be
compared directly with the move-qubit QTTT game.

## C · Atom calculator (0–10)

The calculator uses 12 logical qubits in a 4×4 patch (16 atoms; 4 idle):

- A0–A4: 5-bit input A (0–10), preserved;
- B0–B4: 5-bit input B (0–10), overwritten by the low result bits;
- C: initial carry / initial carry-in;
- H: carry-out / overflow bit.

Addition uses a Cuccaro ripple-carry adder built from MAJ/UMA blocks and logical
X, CNOT and Toffoli gates. Each logical Toffoli is expanded into 2 H + 7 T/T† +
6 CNOT primitive gates. Subtraction complements B and sets the initial carry,
computing A − B modulo 32; results 16–31 are displayed as negative 5-bit
two's-complement values.

The right-hand calculator inputs are decimal; the left array shows the 12 active
atoms, labels, probability halos, gate addressing, the current gate, register
probabilities and readout. `Compute` runs the whole circuit; `Step` executes one
gate at a time. The resource card reports primitive gate counts, expanded
Toffoli count, gate index, minimum qubit purity and mode.

The calculator has two modes:

- **Classical reversible**: basis-state inputs and outputs; the H/T/CNOT Toffoli
  expansion produces transient superposition, but with basis controls the state
  remains a product state (minimum qubit purity stays 1).
- **Quantum superposition**: A is prepared as |+⟩^3 over 0–7 (three H gates), as
  the exact uniform 0–10 state using a deterministic UCRy tree on A0–A3, or as
  a postselected 0–10 state: H on A0–A3, an ancilla comparator flags A≥11,
  measure the flag, retry on 1, uncompute on 0. B is a computational-basis input;
  the final B register is a probability distribution and the state is genuinely
  entangled.

A `Lindblad trajectories` panel adds optional gate-level noise: after each
primitive gate, amplitude damping (T1), dephasing (T2), and final readout bit
flips are sampled. `Shots` accumulates an empirical B histogram. Postselected
state preparation is treated as ideal before the noisy arithmetic run; the
12-qubit trajectory is an ensemble unraveling, not a 12-qubit density matrix.
The first trajectory is animated gate-by-gate on the atom array; remaining shots
are sampled silently.

D animates every density-matrix gate on its 8 active atoms, and E animates the
eight surface-code syndrome extractions and the decode/readout on its 17 active
qubits.

The left statevector is exact for 12 qubits (4096 amplitudes); the full Lindblad
density matrix for 12 qubits is not simulated. H/CZ have the pulse-level model
in F · Gate lab; T/T† are ideal virtual-Z phases here. The 100×100 and 1000×1000
array scales remain future parallel-patch or encoded-code extensions.

## D · Exact density calculator (0–5)

D uses 8 logical qubits — 3-bit A, 3-bit B, a final carry, and a high bit —
and stores the complete **256×256** density matrix. Each primitive gate is
followed by T1 amplitude-damping and T2 dephasing channels; the 4-bit result is
read with bit-flip readout error. Addition is exact for A,B∈0–5; subtraction
inverts the final carry so the result is signed two's-complement (−5…5).

The camera animates every primitive gate on the 8 active target atoms (A0–A2,
B0–B2, C, H), including the current gate label, gate index, state P(1), and the
noise-channel step. The D panel shows A/B, operation, noise parameters, resource
counts, register P(1), and the result histogram.

## E · Surface-code patch

E is a code-level distance-3 surface-code patch: 9 data qubits on a 3×3 grid,
4 X-type and 4 Z-type face checks, and 8 syndrome ancillas, for 17 physical
qubits per logical patch. It is a stabilizer/decoder abstraction, not a 17-qubit
physical statevector.

The camera shows all 17 active sites. Clicking a data cell injects the selected
X or Z error; `Measure syndrome` and `Measure & decode` then run the 8 syndrome
checks, highlight the active ancillas and errored data qubits, decode with a
minimum-weight single-error decoder, and report logical X/Z readout. Logical X
and logical Z operators have zero syndrome and flip the corresponding readout,
which demonstrates the code-distance boundary.

## Operation terminal

The bottom terminal records atom-array actions with local wall-clock
timestamps. It logs MOT/ODT/image/rearrangement stages, A/B/gate operations,
calculator state preparation, each expanded H/T/CNOT gate, readout and batch
summaries. Use `Clear` to empty the local log.

## Comparison games

- **A · Quantum walk classical twin**: the A panel has a `Classical random-walk twin` toggle.
  The classical twin solves a continuous-time classical random walk on the same
  graph and shows its probability distribution beside the quantum walk.
- **B · Quantum tic-tac-toe classical twin**: the B panel's `Board mode` switches to ordinary
  tic-tac-toe; all quantum-only controls are hidden in that mode.
- **G · CHSH Bell duel**: the panel prepares a Bell pair with the same H/CZ pulse model, then
  runs a batch of CHSH rounds. The scoreboard reports the observed win rate and
  the classical (`75.0%`) and quantum (`85.4%`) bounds. Switching the mode to
  `Classical — shared bit` runs the same rounds with a classical strategy.
- **H · BB84 quantum detective**: the panel runs Alice/Bob rounds with optional intercept-resend Eve,
  reports sifted-key error rates for the quantum and classical channels, and
  flags an eavesdropper above an 11% quantum error threshold.
- **I · Quantum battleship**: the panel plays a one-ship qubit toy. The two
  candidate cells are marked `Q`; firing at one measures the ship qubit and a
  miss collapses it to the other cell. The classical twin is a hidden bit in one
  of the same two cells. This toy demonstrates collapse; a single hidden bit has
  the same shot statistics.

Each experiment panel includes an open `Model & rules` card with the game rules,
the physical model, and what to watch. CHSH and BB84 also expose a `Run 1 round`
button after a batch: the last round is drawn as a visual player/basis/outcome
card, and the scoreboard accumulates the additional rounds. I · Quantum battleship
shows the ship-qubit probabilities as two bars over the candidate cells.

## Pulse-level noise

F · Gate lab and B · Quantum tic-tac-toe share a pulse-level model:

- single-qubit H pulses use the two-level Hamiltonian with `Ω`, detuning, and
  pulse duration; T1/T2 decay is modeled with Lindblad amplitude-damping and
  dephasing jumps;
- CZ uses a three-level atom model on two atoms with a `π–2π–π` Rydberg sequence
  and blockade; Rydberg decay is modeled with Lindblad jump operators.
- F · Gate lab and B · Quantum tic-tac-toe keep density matrices and evolve them with the Lindblad master
  equation. The A walk uses a 16×16 density matrix and 16 independent site
  dephasing jump operators `L_i = sqrt(γ_i)|i><i|`; the equal-rate limit is the
  familiar uniform off-diagonal decay.

The F · Gate lab `Pulse noise` panel exposes the pulse parameters and shows the
computed H and CZ fidelities. B exposes the same enable/disable switch and H
fidelity; detailed pulse parameters are in F · Gate lab. Set `Enable pulse-level
noise` off for ideal gates.

## Controls

- **Player**: click a cell to choose the goal, set `T`, then run. The
  probability distribution is hidden.
- **Experiment**: switch between A–I; the selector uses the same `ID · Name`
  labels as this README.
- **Program**: edit source/target dimensions, loading probability, loading
  time, loss, readout error, `T`, `J`, and start/goal/wall cells. The probability
  heat map and generated program text are visible.
- **State**: false-color overlay on the array: magenta = Rydberg / excitation
  amplitude, amber = local addressing beam, blue wash = pumping / readout.
- **Grid**: shows the source grid and target-array outline. Turn both overlays
  off for a raw camera view.
- **B**: click two squares to place a move; if a cycle forms, the next player
  chooses one of the two collapse previews.
- **G · CHSH / H · BB84**: choose the mode/rounds (and Eve for BB84), then press `Run
  shot` to run a batch.
- **I · Quantum battleship**: press `Run shot` to load the array, then fire at the
  two `Q` candidate cells.
- **C · Atom calculator**: enter A and B (0–10), choose `+`/`−`, then use `Compute`
  or `Step`; the left array shows the active 12-qubit patch and the current gate.
- **D · Exact density calculator**: enter A and B (0–5), choose `+`/`−`, and
  press `Compute density`; the left array animates the 8 active qubits gate by
  gate. Noise is a full density-matrix channel.
- **E · Surface-code patch**: click a data cell to inject X or Z, then use
  `Measure syndrome`, `Decode & correct`, or the top `Measure & decode` action.

The camera is intentionally honest about what a real fluorescence camera can and
cannot see: spin preparation, gates, and the walk are invisible. During those
stages the raw array stays static; the **State** overlay is the educational
false-color layer that makes them visible. The right-hand interface and camera
HUD/status carry the rest of the story. Rydberg loss can be added later as a
visible effect.

The current A flow has no CZ/Bell gate; its only gate is the local π pulse that
prepares the Rydberg excitation. The separate F · Gate lab mode is where CZ/Bell is
shown; it is not faked inside A.

## Physics assumptions in v0.18

- Loading is an independent binomial occupancy model per tweezer; the loading
  probability is a direct parameter rather than a MOT loading curve. The seed is
  fresh per session and changes per shot.
- The MOT cloud is a phenomenological visual source, not an optical Bloch
  equation simulation.
- Rearrangement is a greedy nearest-assignment plan, animated one atom at a
  time, with per-move loss.
- The walk is a single-excitation tight-binding model with uniform nearest-
  neighbor hopping and on-site wall detunings. It uses a 16×16 density matrix
  and 16 site-dephasing jump operators; site T2 values are drawn deterministically
  from the base T2 and the configured spread. It uses RK4 integration.
- Measurement is a projective sample followed by a simple readout-error model.
- The gate lab uses a two-qubit density matrix evolved under the Lindblad H/CZ
  pulse model.
- B uses nine per-move density matrices. Its QTTT choice collapse is the
  original player-choice rule. Born mode uses a postselected ancilla parity-check
  circuit with CNOT/CZ gates; its parity check samples pure components from the
  move-qubit density matrices.
- The pulse model is a Lindblad master-equation simulation (2-level H, 9-level
  two-atom Rydberg CZ) with T1/T2 and Rydberg-decay jumps, not a calibrated
  hardware model.
- CHSH uses the prepared two-qubit Bell density matrix and local measurement
  rotations; each simulated round uses an independent copy of that prepared
  density. BB84 uses an ideal single-qubit state model with projective
  measurements and an intercept-resend eavesdropper. The battleship toy uses one
  ideal ship-qubit density.
- C uses a 12-qubit statevector for the Cuccaro adder with each Toffoli expanded
  into H/T/T†/CNOT. It reports the true minimum qubit purity; classical mode has
  a product final state, while quantum mode leaves the B register entangled and
  distributes over its supported outputs. Quantum A preparation can be 0–7 H,
  deterministic 0–10 UCRy, or postselected 0–10 with ancillas A4/C/H (success
  probability 11/16). Optional Lindblad trajectories sample T1/T2 and readout noise
  per primitive gate and accumulate empirical distributions; postselected prep
  is ideal in noisy runs. The 100×100/1000×1000 scale is not fully quantum-state
  simulated; the active 12-qubit patch is.
- D · Exact density calculator adds a separate 0–5 calculator on 8 qubits (A/B 3-bit, result 4-bit) with a
  full 256×256 Lindblad density matrix. Each primitive gate is followed by
  amplitude-damping/dephasing channels and readout bit flips. Addition is exact
  for A,B∈0–5; subtraction inverts the final carry bit so the 4-bit output is
  signed two's complement (-5…5).
- E · Surface-code patch is a code-level distance-3 surface-code patch: 9 data qubits and 4 X + 4 Z
  face checks (8 ancillas, 17 physical qubits per logical patch). It models
  stabilizer syndrome extraction, a minimum-weight single-error decoder, logical
  X/Z operators, and readout. It is not a 17-qubit physical statevector; eight
  logical patches would need 136 physical qubits.
- The state spaces are small: the MOT/ODT target array is limited to 2×2–4×4;
  E uses an internal 5×5 code-level layout for its 17 active qubits.

## Check

```bash
npm test
npm run check
```

`scripts/check.sh` runs the model tests and syntax-checks the server and all
browser modules. The camera is not covered by an automated browser test in this
slice.

## License

This project is licensed under the **MIT + NO CLAUDE License (MITNC-1.0)**,
a source-available license derived from MIT that grants MIT-style permissions
to everyone except Anthropic, PBC and its Excluded Parties. It is not an
OSI-approved open-source license. See [LICENSE](LICENSE) for the exact terms.

License text reference: [`the-shop/mitnc`](https://github.com/the-shop/mitnc).
