import { formatCell, normalizeConfig, targetRegion } from "./config.js";
import { mulberry32, sampleIndex, sampleOccupancy, sampleOtherIndex } from "./random.js";
import { countOccupied, planRearrangement } from "./rearrange.js";
import { runWalk } from "./walk.js";
import { runClassicalWalk } from "./classicalwalk.js";
import { createClassicalTtt, placeClassicalTtt } from "./classicalttt.js";
import {
  CHSH_BOUNDS,
  chshClassicalRound,
  chshQuantumRound,
  recordChshResult,
  runChshBatch,
} from "./chsh.js";
import { runBb84Comparison } from "./bb84.js";
import {
  CALCULATOR_ACTIVE_TARGETS,
  CALCULATOR_QUBIT_LABELS,
  applyCalculatorStateGate,
  buildCalculatorProgram,
  calculatorBDistribution,
  calculatorGateTargets,
  calculatorMinPurity,
  calculatorQubitProbabilityOne,
  createCalculatorState,
  describeCalculatorGate,
  measureCalculatorQubit,
  postselectedPrepProgram,
  runPostselectedPreparation,
  sampleCalculatorB,
  applyCalculatorTrajectoryNoise,
} from "./calculator.js";
import {
  SMALL_ACTIVE_TARGETS,
  SMALL_QUBIT_LABELS,
  applySmallGate,
  applySmallNoise,
  applySmallReadout,
  buildSmallProgram,
  createSmallDensity,
  describeSmallGate,
  runSmallDensity,
  smallGateTargets,
  smallQubitProbabilityOne,
  smallResultDistribution,
} from "./densitycalculator.js";
import {
  SURFACE_ACTIVE_TARGETS,
  SURFACE_ANCILLA_POSITIONS,
  SURFACE_DATA_POSITIONS,
  SURFACE_DISTANCE,
  SURFACE_PHYSICAL_COUNT,
  SURFACE_QUBIT_LABELS,
  createSurfaceState,
  decodeSurfaceState,
  injectSurfaceError,
  injectSurfaceLogicalX,
  injectSurfaceLogicalZ,
  measureSurfaceSyndrome,
  surfaceLogicalReadout,
  surfaceStateErrors,
} from "./surfacecode.js";
import {
  createClassicalBattleship,
  createQuantumBattleship,
  fireBattleship,
} from "./battleship.js";
import { CameraRenderer } from "./camera.js";
import {
  BELL_CIRCUIT,
} from "./gatelab.js";
import {
  createGame,
  placeMove,
  resolveCollapse,
} from "./qttt.js";
import {
  DEFAULT_PULSE_CONFIG,
  czPulseSimulation,
  hadamardFidelity,
} from "./pulse.js";
import { runBornParityCheck } from "./bornmeasure.js";
import {
  applyCZPulseDensity,
  applyHadamardRegisterPulseDensity,
  applySingleQubitPulseDensity,
  createGateDensity,
  createQubitDensity,
  czLindbladFidelity,
  densityMarginals,
  densityProbabilities,
  hadamardLindbladFidelity,
  idealCZDensity,
  idealHadamardDensity,
  idealHadamardRegisterDensity,
  measureDensity,
  samplePureQubit,
} from "./lindblad.js";

const $ = (id) => document.getElementById(id);

const STAGE_LABELS = {
  mot: "MOT on",
  reset: "Reset",
  load: "ODT loading",
  image: "Array image",
  rearrange: "Rearrangement",
  spinPrep: "Spin preparation",
  rydbergPrep: "Rydberg π gate",
  gate: "Gate operations",
  evolve: "Evolution",
  measure: "Measurement",
  bPlay: "Tic-tac-toe",
  bCollapse: "Collapse choice",
  battleshipPlay: "Battleship",
  calculator: "Calculator ready",
  calculatorPrep: "State preparation",
  calculatorGate: "Calculator gates",
  calculatorMeasure: "Readout",
  small: "Density ready",
  smallMeasure: "Density readout",
  surface: "Surface patch ready",
  surfaceMeasure: "Syndrome measurement",
  result: "Result",
};

const dom = {
  shotCount: $("shotCount"),
  stagePill: $("stagePill"),
  runButton: $("runButton"),
  experimentSelect: $("experimentSelect"),
  cameraTitle: $("cameraTitle"),
  cameraHudStage: $("cameraHudStage"),
  cameraHudClock: $("cameraHudClock"),
  cameraStatus: $("cameraStatus"),
  cameraProgressText: $("cameraProgressText"),
  cameraProgress: $("cameraProgress"),
  cameraCanvas: $("cameraCanvas"),
  overlayToggle: $("overlayToggle"),
  stateToggle: $("stateToggle"),
  playerTab: $("playerTab"),
  programTab: $("programTab"),
  gameStatus: $("gameStatus"),
  gameBoard: $("gameBoard"),
  playerControls: $("playerControls"),
  programControls: $("programControls"),
  playerT: $("playerT"),
  playerTOut: $("playerTOut"),
  playerResult: $("playerResult"),
  sourceRowsInput: $("sourceRowsInput"),
  sourceColsInput: $("sourceColsInput"),
  targetRowsInput: $("targetRowsInput"),
  targetColsInput: $("targetColsInput"),
  loadProbability: $("loadProbability"),
  loadProbabilityOut: $("loadProbabilityOut"),
  loadWaitMs: $("loadWaitMs"),
  loadWaitOut: $("loadWaitOut"),
  moveLoss: $("moveLoss"),
  moveLossOut: $("moveLossOut"),
  readoutError: $("readoutError"),
  readoutErrorOut: $("readoutErrorOut"),
  walkT: $("walkT"),
  walkTOut: $("walkTOut"),
  walkJ: $("walkJ"),
  walkJOut: $("walkJOut"),
  walkT2: $("walkT2"),
  walkT2Out: $("walkT2Out"),
  walkT2Spread: $("walkT2Spread"),
  walkT2SpreadOut: $("walkT2SpreadOut"),
  walkTwinToggle: $("walkTwinToggle"),
  walkCompare: $("walkCompare"),
  walkTwinSection: $("walkTwinSection"),
  classicalBoard: $("classicalBoard"),
  programText: $("programText"),
  aPanel: $("aPanel"),
  gatePanel: $("gatePanel"),
  gateStatus: $("gateStatus"),
  gateCircuit: $("gateCircuit"),
  gateControlSelect: $("gateControlSelect"),
  gateTargetSelect: $("gateTargetSelect"),
  gateState: $("gateState"),
  gateProgramText: $("gateProgramText"),
  pulseEnabled: $("pulseEnabled"),
  pulseOmega: $("pulseOmega"),
  pulseDetuning: $("pulseDetuning"),
  pulseHDuration: $("pulseHDuration"),
  pulseT1: $("pulseT1"),
  pulseT2: $("pulseT2"),
  pulseBlockade: $("pulseBlockade"),
  pulseRydbergLifetime: $("pulseRydbergLifetime"),
  pulseFidelity: $("pulseFidelity"),
  bPanel: $("bPanel"),
  bStatus: $("bStatus"),
  bBoard: $("bBoard"),
  bCollapseChoice: $("bCollapseChoice"),
  bCollapseTitle: $("bCollapseTitle"),
  bChoice0: $("bChoice0"),
  bChoice1: $("bChoice1"),
  bResult: $("bResult"),
  bTurn: $("bTurn"),
  bMoves: $("bMoves"),
  bProgramText: $("bProgramText"),
  bPulseEnabled: $("bPulseEnabled"),
  bPulseFidelity: $("bPulseFidelity"),
  bCollapseMode: $("bCollapseMode"),
  bBadge: $("bBadge"),
  bMode: $("bMode"),
  chshPanel: $("chshPanel"),
  chshStatus: $("chshStatus"),
  chshMode: $("chshMode"),
  chshRounds: $("chshRounds"),
  chshRoundsOut: $("chshRoundsOut"),
  chshScore: $("chshScore"),
  chshLast: $("chshLast"),
  chshStep: $("chshStep"),
  chshProgramText: $("chshProgramText"),
  bb84Panel: $("bb84Panel"),
  bb84Status: $("bb84Status"),
  bb84Rounds: $("bb84Rounds"),
  bb84RoundsOut: $("bb84RoundsOut"),
  bb84Eve: $("bb84Eve"),
  bb84Score: $("bb84Score"),
  bb84Last: $("bb84Last"),
  bb84Step: $("bb84Step"),
  bb84ProgramText: $("bb84ProgramText"),
  battleshipPanel: $("battleshipPanel"),
  battleshipStatus: $("battleshipStatus"),
  battleshipBoard: $("battleshipBoard"),
  battleshipResult: $("battleshipResult"),
  battleshipMode: $("battleshipMode"),
  battleshipState: $("battleshipState"),
  battleshipShots: $("battleshipShots"),
  battleshipProgramText: $("battleshipProgramText"),
  calculatorPanel: $("calculatorPanel"),
  calculatorStatus: $("calculatorStatus"),
  calculatorExpr: $("calculatorExpr"),
  calculatorResult: $("calculatorResult"),
  calculatorBits: $("calculatorBits"),
  calculatorA: $("calculatorA"),
  calculatorB: $("calculatorB"),
  calculatorOp: $("calculatorOp"),
  calculatorMode: $("calculatorMode"),
  calculatorPrep: $("calculatorPrep"),
  calculatorNoise: $("calculatorNoise"),
  calculatorShots: $("calculatorShots"),
  calculatorT1: $("calculatorT1"),
  calculatorT2: $("calculatorT2"),
  calculatorGateTime: $("calculatorGateTime"),
  calculatorReadout: $("calculatorReadout"),
  calculatorCompute: $("calculatorCompute"),
  calculatorStep: $("calculatorStep"),
  calculatorGate: $("calculatorGate"),
  calculatorRegisters: $("calculatorRegisters"),
  calculatorResource: $("calculatorResource"),
  calculatorProgramText: $("calculatorProgramText"),
  smallPanel: $("smallPanel"),
  smallStatus: $("smallStatus"),
  smallExpr: $("smallExpr"),
  smallResult: $("smallResult"),
  smallHistogram: $("smallHistogram"),
  smallA: $("smallA"),
  smallB: $("smallB"),
  smallOp: $("smallOp"),
  smallNoise: $("smallNoise"),
  smallT1: $("smallT1"),
  smallT2: $("smallT2"),
  smallGateTime: $("smallGateTime"),
  smallReadout: $("smallReadout"),
  smallCompute: $("smallCompute"),
  smallRegisters: $("smallRegisters"),
  smallResource: $("smallResource"),
  surfacePanel: $("surfacePanel"),
  surfaceStatus: $("surfaceStatus"),
  surfaceGrid: $("surfaceGrid"),
  surfaceSyndrome: $("surfaceSyndrome"),
  surfaceReadout: $("surfaceReadout"),
  surfacePauli: $("surfacePauli"),
  surfaceLogicalX: $("surfaceLogicalX"),
  surfaceLogicalZ: $("surfaceLogicalZ"),
  surfaceMeasure: $("surfaceMeasure"),
  surfaceDecode: $("surfaceDecode"),
  surfaceReset: $("surfaceReset"),
  surfaceResource: $("surfaceResource"),
  calculatorHistogram: $("calculatorHistogram"),
  terminalLog: $("terminalLog"),
  terminalClear: $("terminalClear"),
};
const bQuantumBlocks = document.querySelectorAll(".b-quantum-only");

let config = normalizeConfig({});
let mode = "player";
let tool = "start";
let overlay = true;
let stage = "mot";
let motOn = true;
let odtOn = false;
let occupancy = [];
let movingAtoms = [];
let measurement = null;
let result = null;
let running = false;
let shot = 0;
let wins = 0;
let walkShots = 0;
let progress = 0;
let cameraClock = 0;
let sourceAtomCount = 0;
let rearrangeIndex = 0;
let rearrangeTotal = 0;
let lastSeed = 0;
let stateOverlay = true;
let excitedIndex = null;
let gateIndex = null;
let gateActive = false;
let pumpActive = false;
let readoutActive = false;
let walkProbabilities = null;
let experiment = "walk";
let gateState = createGateDensity();
let gateControlIndex = 0;
let gateTargetIndex = 1;
let gateStep = -1;
let gateMeasurement = null;
let gateCounts = [0, 0, 0, 0];
let gateProbabilitiesArray = null;
let gateExcitedIndexes = [];
let gateAddressingIndexes = [];
let gateBlockadePair = null;
let gateEntangledPair = null;
let gateMeasuredIndexes = [];
let bGame = createGame();
let bActive = false;
let bBusy = false;
let bSelected = [];
let bQubitStates = [];
let bAddressingIndexes = [];
let bMeasuredIndexes = [];
let pulseConfig = { ...DEFAULT_PULSE_CONFIG };
let bRandom = mulberry32(1);
let pulseFidelities = { h: 1, cz: 1 };
let bCollapseMode = "choice";
let bBornAttempts = 0;
let bLastBorn = null;
let walkTwin = false;
let classicalWalk = runClassicalWalk(config);
let bMode = "quantum";
let bClassicalGame = createClassicalTtt();
let chshMode = "quantum";
let chshRounds = 1000;
let chshStats = null;
let chshBellDensity = null;
let chshRandom = mulberry32(1);
let bb84Rounds = 1000;
let bb84Eve = true;
let bb84Stats = null;
let bb84Random = mulberry32(1);
let battleshipMode = "quantum";
let battleshipGame = null;
let battleshipActive = false;
let battleshipRandom = mulberry32(1);
let calculatorA = 0;
let calculatorB = 0;
let calculatorOp = "+";
let calculatorMode = "classical";
let calculatorPrep = "h";
let calculatorProgram = [];
let calculatorState = createCalculatorState();
let calculatorGateIndex = 0;
let calculatorResult = null;
let calculatorDistribution = new Array(32).fill(0);
let calculatorPurity = 1;
let calculatorCurrentGate = null;
let calculatorPrepared = false;
let calculatorPostselectedReady = false;
let calculatorPrepAttempts = 0;
let calculatorRandom = mulberry32(1);
let calculatorNoise = false;
let calculatorShots = 32;
let calculatorT1Us = 10000;
let calculatorT2Us = 5000;
let calculatorGateTimeUs = 0.2;
let calculatorReadoutError = 0.01;
let smallPrepared = false;
let smallDensity = null;
let smallDistribution = new Array(16).fill(0);
let smallResult = null;
let smallInvalid = null;
let smallNoise = true;
let smallT1Us = 10000;
let smallT2Us = 5000;
let smallGateTimeUs = 0.2;
let smallReadoutError = 0.01;
let smallA = 0;
let smallB = 0;
let smallOp = "+";
let smallProgram = [];
let smallCurrentGate = null;
let smallGateIndex = 0;
let surfacePrepared = false;
let surfaceState = createSurfaceState();
let surfaceSyndrome = null;
let surfaceCorrection = null;
let surfaceReadout = null;
let surfacePauli = "X";
let surfaceActiveCheckPosition = null;
let surfaceCheckProgress = 0;
let terminalLines = [];
const sessionSeed = randomSeed();
let walk = runWalk(config);

const camera = new CameraRenderer(dom.cameraCanvas);

function emptyOccupancy() {
  return new Array(config.sourceRows * config.sourceCols).fill(false);
}

function randomSeed() {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    globalThis.crypto.getRandomValues(values);
    return values[0];
  }
  return (Math.random() * 0xffffffff) >>> 0;
}

function seedForShot(index) {
  return (sessionSeed ^ Math.imul(index, 0x85ebca6b)) >>> 0;
}

function sleep(milliseconds) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

function clockStamp() {
  const now = new Date();
  const pad = (value, length = 2) => String(value).padStart(length, "0");
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(
    now.getSeconds(),
  )}.${pad(now.getMilliseconds(), 3)}`;
}

function updateTerminalUI() {
  dom.terminalLog.textContent = terminalLines.join("\n");
  dom.terminalLog.scrollTop = dom.terminalLog.scrollHeight;
}

function logOperation(message) {
  terminalLines.push(`[${clockStamp()}] ${message}`);
  if (terminalLines.length > 1600) {
    terminalLines = terminalLines.slice(-1600);
  }
  updateTerminalUI();
}

function animateFrame(duration, onFrame) {
  return new Promise((resolve) => {
    const start = performance.now();
    function frame(now) {
      const fraction = duration <= 0 ? 1 : Math.min(1, (now - start) / duration);
      onFrame(fraction);
      if (fraction < 1) {
        window.requestAnimationFrame(frame);
      } else {
        resolve();
      }
    }
    window.requestAnimationFrame(frame);
  });
}

function buildEvolveFrames(frameCount = 10) {
  const frames = [];
  for (let index = 0; index <= frameCount; index += 1) {
    const frameConfig = { ...config, T_us: config.T_us * (index / frameCount) };
    frames.push(runWalk(frameConfig).probabilities);
  }
  return frames;
}

function gateCellCount() {
  return config.targetRows * config.targetCols;
}

function normalizeGateQubits() {
  const count = gateCellCount();
  gateControlIndex = ((Math.trunc(gateControlIndex) % count) + count) % count;
  gateTargetIndex = ((Math.trunc(gateTargetIndex) % count) + count) % count;
  if (gateTargetIndex === gateControlIndex) {
    gateTargetIndex = (gateControlIndex + 1) % count;
  }
}

function resetGateView() {
  gateState = createGateDensity();
  gateStep = -1;
  gateMeasurement = null;
  gateProbabilitiesArray = null;
  gateExcitedIndexes = [];
  gateAddressingIndexes = [];
  gateBlockadePair = null;
  gateEntangledPair = null;
  gateMeasuredIndexes = [];
}

function buildGateProbabilityArray() {
  const count = gateCellCount();
  const probabilities = densityProbabilities(gateState);
  const marginals = densityMarginals(probabilities);
  const array = new Array(count).fill(0);
  if (gateControlIndex < count) array[gateControlIndex] = marginals.q0;
  if (gateTargetIndex < count) array[gateTargetIndex] = marginals.q1;
  return array;
}

function populateGateSelect(select, selectedIndex) {
  select.replaceChildren();
  const count = gateCellCount();
  for (let index = 0; index < count; index += 1) {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = formatCell(config, index);
    select.appendChild(option);
  }
  select.value = String(selectedIndex);
}

function gateStateText() {
  const probabilities = densityProbabilities(gateState);
  const lines = [
    `P(00) = ${(probabilities[0] * 100).toFixed(1)}%   P(01) = ${(
      probabilities[1] * 100
    ).toFixed(1)}%`,
    `P(10) = ${(probabilities[2] * 100).toFixed(1)}%   P(11) = ${(
      probabilities[3] * 100
    ).toFixed(1)}%`,
  ];
  if (gateMeasurement) {
    lines.push(`Last readout: |${gateMeasurement.bits.join("")}>`);
  }
  lines.push(
    `Counts: 00 ${gateCounts[0]} · 01 ${gateCounts[1]} · 10 ${gateCounts[2]} · 11 ${gateCounts[3]}`,
  );
  return lines.join("\n");
}

function gateProgramText() {
  return [
    "# Gate lab — Bell pair via CZ",
    `load source ${config.sourceRows}×${config.sourceCols} → target ${config.targetRows}×${config.targetCols}`,
    "spin prep: all target atoms in |0>",
    `active qubits: q0 = ${formatCell(config, gateControlIndex)}, q1 = ${formatCell(
      config,
      gateTargetIndex,
    )}`,
    "H(q0) → H(q1) → CZ(q0,q1) → H(q1)",
    "measure q0, q1; ideal state = (|00> + |11>)/√2",
    "reset: release atoms → MOT on → next shot",
  ].join("\n");
}

function updateGateCircuit() {
  dom.gateCircuit.replaceChildren();
  BELL_CIRCUIT.forEach((step, index) => {
    const chip = document.createElement("span");
    chip.className = "gate-chip";
    chip.textContent = step.label;
    if (experiment === "gate" && stage === "gate" && index === gateStep) {
      chip.classList.add("active");
    }
    dom.gateCircuit.appendChild(chip);
    if (index < BELL_CIRCUIT.length - 1) {
      const arrow = document.createElement("span");
      arrow.className = "gate-arrow";
      arrow.textContent = "→";
      dom.gateCircuit.appendChild(arrow);
    }
  });
}

function gateLabStatusText() {
  if (stage === "mot") {
    return `MOT on. Press Run shot: ODT loading → MOT off → array image → rearrange. Gate lab uses two selected qubits (q0 ${formatCell(
      config,
      gateControlIndex,
    )}, q1 ${formatCell(config, gateTargetIndex)}).`;
  }
  if (stage === "reset") return "Resetting: release atoms, reload MOT.";
  if (stage === "load") {
    return `MOT on + ODT array on. Loading atoms for ${Math.round(
      config.loadWaitMs,
    )} ms; then MOT off.`;
  }
  if (stage === "image") return "MOT off. Array image: detect occupancy.";
  if (stage === "rearrange") {
    return `Rearranging one atom at a time into the target array (${rearrangeIndex}/${rearrangeTotal}).`;
  }
  if (stage === "spinPrep") {
    return `Global optical pumping: all target atoms in |0>; active pair q0 ${formatCell(
      config,
      gateControlIndex,
    )}, q1 ${formatCell(config, gateTargetIndex)}.`;
  }
  if (stage === "gate") {
    const step = BELL_CIRCUIT[gateStep];
    return step
      ? `Applying ${step.label} (${gateStep + 1}/${BELL_CIRCUIT.length}); CZ uses Rydberg blockade.`
      : "Preparing the Bell gate sequence.";
  }
  if (stage === "measure") return "Measuring q0 and q1 with state-selective fluorescence.";
  if (stage === "result") {
    if (result?.failed) {
      return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}). Next shot will reset and reload.`;
    }
    if (gateMeasurement) {
      return `Measured |${gateMeasurement.bits.join("")}>. Bell counts: 00 ${gateCounts[0]} · 11 ${gateCounts[3]}.`;
    }
    return "Shot complete.";
  }
  return "";
}

function updateGateLabUI() {
  dom.gateStatus.textContent = gateLabStatusText();
  dom.gateState.textContent = gateStateText();
  dom.gateProgramText.textContent = gateProgramText();
  dom.pulseFidelity.textContent = `H pulse fidelity ${(pulseFidelities.h * 100).toFixed(
    2,
  )}% · CZ pulse fidelity ${(pulseFidelities.cz * 100).toFixed(
    2,
  )}% · Lindblad H ${(pulseFidelities.lindbladH * 100).toFixed(
    2,
  )}% · Lindblad CZ ${(pulseFidelities.lindbladCZ * 100).toFixed(2)}%`;
  updateGateCircuit();
}

function clampPulseNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function normalizePulseConfig(input) {
  const config = { ...DEFAULT_PULSE_CONFIG, ...input };
  config.enabled = Boolean(config.enabled);
  config.omegaMHz = clampPulseNumber(config.omegaMHz, 0.1, 2, 1);
  config.detuningMHz = clampPulseNumber(config.detuningMHz, 0, 2, 1);
  config.hDurationUs = clampPulseNumber(config.hDurationUs, 0.05, 1, 1 / (2 * Math.SQRT2));
  config.t1Us = clampPulseNumber(config.t1Us, 1, 100000, 10000);
  config.t2Us = clampPulseNumber(config.t2Us, 1, 50000, 5000);
  config.czDetuningMHz = clampPulseNumber(config.czDetuningMHz, 0, 2, 0);
  config.czBlockadeMHz = clampPulseNumber(config.czBlockadeMHz, 1, 1000, 100);
  config.rydbergLifetimeUs = clampPulseNumber(config.rydbergLifetimeUs, 1, 10000, 1000);
  return config;
}

function refreshPulseFidelities() {
  pulseFidelities = {
    h: hadamardFidelity(pulseConfig),
    cz: czPulseSimulation(pulseConfig).fidelity,
    lindbladH: hadamardLindbladFidelity(pulseConfig),
    lindbladCZ: czLindbladFidelity(pulseConfig),
  };
}

function syncPulseInputs() {
  dom.pulseEnabled.checked = pulseConfig.enabled;
  dom.bPulseEnabled.checked = pulseConfig.enabled;
  dom.pulseOmega.value = String(pulseConfig.omegaMHz);
  dom.pulseDetuning.value = String(pulseConfig.detuningMHz);
  dom.pulseHDuration.value = String(pulseConfig.hDurationUs.toFixed(4));
  dom.pulseT1.value = String(pulseConfig.t1Us);
  dom.pulseT2.value = String(pulseConfig.t2Us);
  dom.pulseBlockade.value = String(pulseConfig.czBlockadeMHz);
  dom.pulseRydbergLifetime.value = String(pulseConfig.rydbergLifetimeUs);
}

function applyPulseConfig(patch) {
  pulseConfig = normalizePulseConfig({ ...pulseConfig, ...patch });
  refreshPulseFidelities();
  syncPulseInputs();
  updateGateLabUI();
  updateBUI();
}

function qtttCellLabel(index) {
  return `(${Math.floor(index / 3) + 1},${(index % 3) + 1})`;
}

function createBQubitState() {
  return createQubitDensity();
}

function createBasisDensity(bit) {
  const density = createQubitDensity();
  density[0][0] = [0, 0];
  density[1][1] = [0, 0];
  density[bit][bit] = [1, 0];
  return density;
}

function bMoveCells() {
  const cells = [];
  for (let row = 0; row < Math.min(3, config.targetRows); row += 1) {
    for (let col = 0; col < Math.min(3, config.targetCols); col += 1) {
      cells.push(row * config.targetCols + col);
    }
  }
  return cells;
}

function resetBGame() {
  bGame = createGame();
  bClassicalGame = createClassicalTtt();
  bActive = false;
  bBusy = false;
  bSelected = [];
  bQubitStates = Array.from({ length: 9 }, createBQubitState);
  bAddressingIndexes = [];
  bMeasuredIndexes = [];
  bBornAttempts = 0;
  bLastBorn = null;
}

function bCurrentGameOver() {
  return bMode === "classical" ? bClassicalGame.gameOver : bGame.gameOver;
}

function applyBHadamard(qubitIndex) {
  const state = bQubitStates[qubitIndex];
  bQubitStates[qubitIndex] = pulseConfig.enabled
    ? applySingleQubitPulseDensity(state, pulseConfig)
    : idealHadamardDensity(state);
}

function bQubitP1(state) {
  return state[1][1][0];
}

function bProbabilitiesArray() {
  const array = new Array(config.targetRows * config.targetCols).fill(0);
  const cells = bMoveCells();
  for (const move of bGame.quantumMoves) {
    const cell = cells[move.qubitIndex];
    if (cell === undefined) continue;
    array[cell] = bQubitP1(bQubitStates[move.qubitIndex]);
  }
  return array;
}

function bResultText() {
  if (bMode === "classical") {
    if (!bActive) return "Classical TTT not started.";
    if (bClassicalGame.gameOver) {
      if (!bClassicalGame.result.winner) return "Draw (classical TTT).";
      return `${bClassicalGame.result.winner} wins (classical TTT).`;
    }
    return `${bClassicalGame.player} to move · move ${bClassicalGame.turn}.`;
  }
  if (!bActive) return "Game not started.";
  if (bGame.gameOver && bGame.result) {
    const { result } = bGame;
    if (!result.winner) {
      return `Draw (${result.reason}). Scores: X ${result.scores.X} · O ${result.scores.O}.`;
    }
    return `${result.winner} wins — X ${result.scores.X} · O ${result.scores.O} (${result.reason}).`;
  }
  if (bGame.pendingCollapse) {
    return bCollapseMode === "born"
      ? "Born measurement pending — postselecting a valid assignment."
      : `Collapse pending — ${bGame.pendingCollapse.chooser} must choose an outcome.`;
  }
  if (bLastBorn) {
    return `${bLastBorn.attempts} Born measurement attempts; last outcome was valid after postselection.`;
  }
  return "Game in progress.";
}

function bStatusText() {
  if (running) return "Running the experimental sequence.";
  if (bMode === "classical") {
    if (!bActive && result?.failed) {
      return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}). Press Start game to retry.`;
    }
    if (!bActive) return "Press Start game to load the array, then play classical tic-tac-toe.";
    if (bClassicalGame.gameOver) return `${bResultText()} Press New game.`;
    return `${bClassicalGame.player} to move (classical TTT, move ${bClassicalGame.turn}). Click an empty square.`;
  }
  if (!bActive && result?.failed) {
    return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}). Press Start game to retry.`;
  }
  if (!bActive) return "Press Start game to load the array, then play QTTT.";
  if (bBusy) return "Applying the move / readout...";
  if (bGame.gameOver) return `${bResultText()} Press New game.`;
  if (bGame.pendingCollapse) {
    if (bCollapseMode === "born") {
      return "Born measurement: measuring the component and postselecting on a valid assignment.";
    }
    return `${bGame.pendingCollapse.chooser} chooses one of the two collapse outcomes (QTTT game rule).`;
  }
  return `${bGame.player} to move (move ${bGame.turn}). Click two squares without classical marks.`;
}

function bProgramText() {
  if (bMode === "classical") {
    return [
      "# B — classical tic-tac-toe twin",
      "one classical mark per turn; X moves first",
      "three-in-a-row of the same mark wins; full board is a draw",
      "classical TTT is a solved draw under perfect play",
      "switch Board mode to Quantum QTTT for the move-qubit game",
    ].join("\n");
  }
  return [
    "# B — quantum tic-tac-toe (per-move encoding)",
    `source ${config.sourceRows}×${config.sourceCols} → target ${config.targetRows}×${config.targetCols}`,
    "physical: q0–q8 are move registers; 7 other target atoms are ancillas",
    "each move: local H pulse on a fresh move qubit (|0> = first square, |1> = second)",
    "cycle: collapse the connected component; next player chooses one of two valid outcomes",
    "classical marks replace the collapsed moves; three-in-a-row wins",
    "choice mode: original QTTT — next player chooses one of two valid outcomes",
    "Born mode: ancilla parity checks via CNOT (H–CZ–H), postselected; then measure a cycle move",
  ].join("\n");
}

function renderCollapsePreview(outcome) {
  const preview = document.createElement("div");
  preview.className = "collapse-preview";
  const marks = bGame.classical.map((mark) =>
    mark ? { player: mark.player, turn: mark.turn } : null,
  );
  const moveById = new Map(bGame.allMoves.map((move) => [move.id, move]));
  for (const [moveId, cell] of Object.entries(outcome)) {
    const move = moveById.get(Number(moveId));
    if (move) marks[Number(cell)] = { player: move.player, turn: move.turn };
  }

  for (let cell = 0; cell < 9; cell += 1) {
    const element = document.createElement("div");
    element.className = "collapse-preview-cell";
    const mark = marks[cell];
    if (mark) {
      element.classList.add(mark.player);
      element.textContent = `${mark.player}${mark.turn}`;
    }
    preview.appendChild(element);
  }
  return preview;
}

function updateBClassicalUI() {
  dom.bBadge.textContent = "3×3 · classical TTT";
  bQuantumBlocks.forEach((block) => {
    block.hidden = true;
  });
  dom.bMode.value = bMode;
  dom.bMode.disabled = bBusy || running;
  dom.bCollapseChoice.hidden = true;
  dom.bCollapseMode.disabled = true;
  dom.bBoard.replaceChildren();

  const turnByCell = new Map(
    bClassicalGame.history.map((move) => [move.cell, move.turn]),
  );
  for (let cell = 0; cell < 9; cell += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "qttt-cell";
    button.dataset.cell = String(cell);
    button.setAttribute("aria-label", `square ${qtttCellLabel(cell)}`);
    const mark = bClassicalGame.board[cell];
    if (mark) {
      button.classList.add("classical");
      const label = document.createElement("span");
      label.className = `classical-mark ${mark}`;
      label.textContent = mark;
      button.appendChild(label);
      const subscript = document.createElement("span");
      subscript.className = "classical-subscript";
      subscript.textContent = String(turnByCell.get(cell) ?? "");
      button.appendChild(subscript);
    }
    button.disabled = !bActive || bClassicalGame.gameOver || running;
    dom.bBoard.appendChild(button);
  }

  if (!bActive) {
    dom.bTurn.textContent = "—";
  } else if (bClassicalGame.gameOver) {
    dom.bTurn.textContent = "Game over";
  } else {
    dom.bTurn.textContent = `${bClassicalGame.player} to move · move ${bClassicalGame.turn}`;
  }
  dom.bMoves.textContent =
    bClassicalGame.history
      .map(
        (move) =>
          `${move.player}${move.turn}: ${qtttCellLabel(move.cell)}`,
      )
      .join("\n") || "—";
  dom.bResult.textContent = bResultText();
  dom.bProgramText.textContent = bProgramText();
  dom.bPulseFidelity.textContent = "Classical twin — no qubit pulses.";
  dom.bStatus.textContent = bStatusText();
}

function updateBUI() {
  dom.bMode.value = bMode;
  dom.bMode.disabled = bBusy || running;
  if (bMode === "classical") {
    updateBClassicalUI();
    return;
  }
  dom.bBadge.textContent = "3×3 · per-move qubits";
  bQuantumBlocks.forEach((block) => {
    block.hidden = false;
  });
  dom.bBoard.replaceChildren();
  for (let cell = 0; cell < 9; cell += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "qttt-cell";
    button.dataset.cell = String(cell);
    button.setAttribute("aria-label", `square ${qtttCellLabel(cell)}`);
    const classical = bGame.classical[cell];
    if (classical) {
      button.classList.add("classical");
      const mark = document.createElement("span");
      mark.className = `classical-mark ${classical.player}`;
      mark.textContent = classical.player;
      const subscript = document.createElement("span");
      subscript.className = "classical-subscript";
      subscript.textContent = String(classical.turn);
      button.appendChild(mark);
      button.appendChild(subscript);
    } else {
      const spooky = bGame.quantumMoves.filter((move) => move.cells.includes(cell));
      if (spooky.length) {
        const list = document.createElement("div");
        list.className = "spooky-list";
        for (const move of spooky) {
          const mark = document.createElement("span");
          mark.className = `spooky-mark ${move.player}`;
          mark.textContent = `${move.player}${move.turn}`;
          list.appendChild(mark);
        }
        button.appendChild(list);
      }
    }
    if (bSelected.includes(cell)) button.classList.add("selected");
    button.disabled =
      !bActive || bGame.gameOver || Boolean(bGame.pendingCollapse) || bBusy || running;
    dom.bBoard.appendChild(button);
  }

  const pending = bActive && bGame.pendingCollapse && bCollapseMode === "choice";
  dom.bCollapseChoice.hidden = !pending;
  dom.bCollapseMode.disabled = bBusy || running;
  if (pending) {
    dom.bCollapseTitle.textContent = `${pending.chooser} chooses the collapse outcome (QTTT game rule).`;
    [dom.bChoice0, dom.bChoice1].forEach((button, index) => {
      button.replaceChildren();
      const label = document.createElement("span");
      label.className = "collapse-option-label";
      label.textContent = `Outcome ${index + 1}`;
      button.appendChild(label);
      button.appendChild(renderCollapsePreview(pending.outcomes[index]));
      button.disabled = bBusy;
    });
  }

  if (!bActive) {
    dom.bTurn.textContent = "—";
  } else if (bGame.gameOver) {
    dom.bTurn.textContent = "Game over";
  } else if (bGame.pendingCollapse) {
    dom.bTurn.textContent =
      bCollapseMode === "born"
        ? "Born measurement"
        : `${bGame.pendingCollapse.chooser} · collapse choice`;
  } else {
    dom.bTurn.textContent = `${bGame.player} to move · move ${bGame.turn}`;
  }

  dom.bMoves.textContent =
    bGame.allMoves
      .map((move) => {
        const destination = move.collapsed
          ? qtttCellLabel(move.collapsedCell)
          : "quantum";
        return `${move.player}${move.turn}: ${qtttCellLabel(move.cells[0])} ↔ ${qtttCellLabel(
          move.cells[1],
        )} → ${destination}`;
      })
      .join("\n") || "—";
  dom.bResult.textContent =
    bResultText() +
    (bLastBorn
      ? `\nLast Born collapse: ${bLastBorn.attempts} attempt(s), success probability 2^(${1 - bLastBorn.componentLength}).`
      : "");
  dom.bProgramText.textContent = bProgramText();
  dom.bPulseFidelity.textContent = `H pulse fidelity ${(pulseFidelities.h * 100).toFixed(
    2,
  )}% · Lindblad H ${(pulseFidelities.lindbladH * 100).toFixed(2)}%`;
  dom.bStatus.textContent = bStatusText();
}

function handleBCellClick(cell) {
  if (bMode === "classical") {
    if (!bActive || running || bClassicalGame.gameOver || bClassicalGame.board[cell]) {
      return;
    }
    bClassicalGame = placeClassicalTtt(bClassicalGame, cell);
    if (bClassicalGame.gameOver) {
      stage = "result";
      result = bClassicalGame.result;
    } else {
      stage = "bPlay";
    }
    renderAll();
    return;
  }
  if (!bActive || bBusy || running || bGame.gameOver || bGame.pendingCollapse) return;
  if (bGame.classical[cell]) return;
  if (bSelected.includes(cell)) {
    bSelected = bSelected.filter((selected) => selected !== cell);
    updateBUI();
    return;
  }
  bSelected = [...bSelected, cell];
  if (bSelected.length === 2) {
    const cells = [...bSelected];
    bSelected = [];
    void placeBMove(cells);
  } else {
    updateBUI();
  }
}

async function placeBMove(cells) {
  if (bBusy || !bActive || bGame.gameOver || bGame.pendingCollapse) return;
  bBusy = true;
  bSelected = [];
  bLastBorn = null;
  const qubitIndex = bGame.nextQubitIndex;
  const physicalCell = bMoveCells()[qubitIndex];
  logOperation(
    `QTTT ${bGame.player} move on ${qtttCellLabel(cells[0])} ↔ ${qtttCellLabel(
      cells[1],
    )}: local H on move qubit ${qubitIndex}.`,
  );
  bAddressingIndexes = physicalCell === undefined ? [] : [physicalCell];
  applyBHadamard(qubitIndex);
  renderAll();
  await sleep(320);

  bAddressingIndexes = [];
  try {
    bGame = placeMove(bGame, cells);
  } catch {
    bBusy = false;
    renderAll();
    return;
  }
  if (bGame.gameOver) {
    stage = "result";
    result = bGame.result;
  } else if (bGame.pendingCollapse) {
    stage = "bCollapse";
  } else {
    stage = "bPlay";
  }
  bBusy = false;
  renderAll();
  if (bGame.pendingCollapse && bCollapseMode === "born") {
    await runBBornCollapse();
  }
}

async function chooseBCollapse(outcomeIndex) {
  if (bBusy || !bGame.pendingCollapse) return;
  bBusy = true;
  logOperation(`QTTT collapse: player chooses outcome ${outcomeIndex + 1}; readout move registers.`);
  const pending = bGame.pendingCollapse;
  const outcome = pending.outcomes[outcomeIndex];
  const moveById = new Map(bGame.allMoves.map((move) => [move.id, move]));
  const physicalCells = bMoveCells();
  bMeasuredIndexes = [];

  for (const moveId of pending.componentMoveIds) {
    const move = moveById.get(moveId);
    if (!move) continue;
    const cell = outcome[moveId];
    const bit = cell === move.cells[0] ? 0 : 1;
    bQubitStates[move.qubitIndex] = createBasisDensity(bit);
    if (bit === 1) {
      const physicalCell = physicalCells[move.qubitIndex];
      if (physicalCell !== undefined) bMeasuredIndexes.push(physicalCell);
    }
  }

  readoutActive = true;
  stage = "bCollapse";
  renderAll();
  await sleep(520);

  readoutActive = false;
  bMeasuredIndexes = [];
  bGame = resolveCollapse(bGame, outcomeIndex);
  bSelected = [];
  if (bGame.gameOver) {
    stage = "result";
    result = bGame.result;
  } else {
    stage = "bPlay";
  }
  bBusy = false;
  renderAll();
}

async function runBBornCollapse() {
  if (bBusy || !bGame.pendingCollapse) return;
  bBusy = true;
  logOperation("QTTT Born collapse: ancilla parity-check circuit with postselection.");
  const pending = bGame.pendingCollapse;
  const moveById = new Map(bGame.allMoves.map((move) => [move.id, move]));
  const componentMoves = pending.componentMoveIds
    .map((moveId) => moveById.get(moveId))
    .filter(Boolean);
  const maximumAttempts = 200000;
  let attempts = 0;
  let validIndex = -1;

  while (attempts < maximumAttempts && validIndex < 0) {
    attempts += 1;
    const moveStates = componentMoves.map((move) =>
      samplePureQubit(bQubitStates[move.qubitIndex], bRandom),
    );
    const outcomeIndex = runBornParityCheck(
      moveStates,
      componentMoves,
      pending.outcomes,
      bRandom,
    );
    if (outcomeIndex !== null) validIndex = outcomeIndex;
  }

  bBornAttempts = attempts;
  bLastBorn = {
    attempts,
    componentLength: pending.componentMoveIds.length,
  };
  if (validIndex < 0) validIndex = 0;

  const outcome = pending.outcomes[validIndex];
  const physicalCells = bMoveCells();
  bMeasuredIndexes = [];
  for (const move of componentMoves) {
    const cell = outcome[move.id];
    const bit = cell === move.cells[0] ? 0 : 1;
    bQubitStates[move.qubitIndex] = createBasisDensity(bit);
    if (bit === 1) {
      const physicalCell = physicalCells[move.qubitIndex];
      if (physicalCell !== undefined) bMeasuredIndexes.push(physicalCell);
    }
  }

  readoutActive = true;
  stage = "bCollapse";
  renderAll();
  await sleep(520);
  readoutActive = false;
  bMeasuredIndexes = [];
  bGame = resolveCollapse(bGame, validIndex);
  bSelected = [];
  if (bGame.gameOver) {
    stage = "result";
    result = bGame.result;
  } else {
    stage = "bPlay";
  }
  bBusy = false;
  renderAll();
}

async function startBGame() {
  logOperation(`B game start (${bMode === "classical" ? "classical TTT twin" : "quantum QTTT"}).`);
  if (bMode === "classical") {
    stage = "bPlay";
    measurement = null;
    result = null;
    readoutActive = false;
    bBusy = false;
    bSelected = [];
    bGame = createGame();
    bClassicalGame = createClassicalTtt();
    bActive = true;
    bBusy = false;
    bAddressingIndexes = [];
    bMeasuredIndexes = [];
    running = false;
    renderAll();
    return;
  }
  stage = "spinPrep";
  measurement = null;
  result = null;
  readoutActive = false;
  bBusy = false;
  bSelected = [];
  resetBGame();
  pumpActive = true;
  renderAll();
  await sleep(450);
  pumpActive = false;
  bGame = createGame();
  bActive = true;
  bBusy = false;
  bSelected = [];
  bQubitStates = Array.from({ length: 9 }, createBQubitState);
  bAddressingIndexes = [];
  bMeasuredIndexes = [];
  bRandom = mulberry32(lastSeed);
  stage = "bPlay";
  running = false;
  renderAll();
}

function chshProgramText() {
  return [
    "# CHSH — Bell duel",
    "referee sends random x,y in {0,1}; Alice outputs a, Bob outputs b",
    "win iff a XOR b = x AND y",
    "classical bound: 75.0% (shared random bit; both answer the shared bit)",
    "quantum bound: cos^2(pi/8) = 85.4%",
    "quantum strategy: |Phi+> Bell pair; Alice measures X/Z by x; Bob measures (X±Z)/sqrt(2) by y",
    "each round uses an independent copy of the prepared Bell density matrix",
  ].join("\n");
}

function chshStatusText() {
  if (running) return "Running the Bell preparation and CHSH rounds...";
  if (result?.failed) {
    return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}).`;
  }
  if (!chshStats) {
    return `Press Run shot to load the array and run ${chshRounds} CHSH rounds in ${
      chshMode === "quantum" ? "quantum Bell" : "classical shared-bit"
    } mode.`;
  }
  return `Batch complete: ${chshStats.wins}/${chshStats.rounds} wins (${(
    chshStats.rate * 100
  ).toFixed(1)}%). Switch mode or press Next shot for another batch.`;
}

function renderChshCard(last) {
  if (!last) {
    dom.chshLast.textContent = "—";
    return;
  }
  const aliceBasis = last.x === 0 ? "Z" : "X";
  const bobBasis = last.y === 0 ? "(X+Z)/√2" : "(X−Z)/√2";
  dom.chshLast.innerHTML = `
    <div class="round-grid">
      <div class="round-player">
        <div class="round-role">Alice</div>
        <div class="round-line">x = ${last.x} · measure <code>${aliceBasis}</code></div>
        <div class="round-bit">a = ${last.a}</div>
      </div>
      <div class="round-link">⟨Φ⁺⟩</div>
      <div class="round-player">
        <div class="round-role">Bob</div>
        <div class="round-line">y = ${last.y} · measure <code>${bobBasis}</code></div>
        <div class="round-bit">b = ${last.b}</div>
      </div>
    </div>
    <div class="round-verdict ${last.win ? "win" : "lose"}">
      ${last.win ? "WIN" : "LOSE"} — a ⊕ b = x ∧ y
    </div>
  `;
}

function updateChshUI() {
  dom.chshMode.value = chshMode;
  dom.chshRounds.value = String(chshRounds);
  dom.chshRoundsOut.textContent = String(chshRounds);
  dom.chshStep.disabled =
    running || !chshStats || (chshMode === "quantum" && !chshBellDensity);
  dom.chshStatus.textContent = chshStatusText();
  if (!chshStats) {
    dom.chshScore.textContent = [
      "Not run yet.",
      `Classical bound: ${(CHSH_BOUNDS.classical * 100).toFixed(1)}%`,
      `Quantum bound: ${(CHSH_BOUNDS.quantum * 100).toFixed(1)}%`,
    ].join("\n");
    renderChshCard(null);
  } else {
    dom.chshScore.textContent = [
      `Mode: ${chshStats.mode === "quantum" ? "Quantum — Bell pair" : "Classical — shared bit"}`,
      `Rounds: ${chshStats.rounds}`,
      `Wins: ${chshStats.wins}`,
      `Win rate: ${(chshStats.rate * 100).toFixed(2)}%`,
      `Classical bound: ${(CHSH_BOUNDS.classical * 100).toFixed(1)}%`,
      `Quantum bound: ${(CHSH_BOUNDS.quantum * 100).toFixed(1)}%`,
    ].join("\n");
    renderChshCard(chshStats.last);
  }
  dom.chshProgramText.textContent = chshProgramText();
}

async function runChsh(random) {
  chshStats = null;
  chshBellDensity = null;
  result = null;
  measurement = null;
  readoutActive = false;
  resetGateView();
  gateControlIndex = 0;
  gateTargetIndex = 1;
  normalizeGateQubits();
  chshRandom = random;

  if (chshMode === "quantum") {
    stage = "spinPrep";
    pumpActive = true;
    renderAll();
    await sleep(450);
    pumpActive = false;

    stage = "gate";
    for (let index = 0; index < BELL_CIRCUIT.length; index += 1) {
      const step = BELL_CIRCUIT[index];
      gateStep = index;
      if (step.type === "CZ") {
        gateAddressingIndexes = [gateControlIndex, gateTargetIndex];
        gateBlockadePair = [gateControlIndex, gateTargetIndex];
        gateExcitedIndexes = [gateControlIndex, gateTargetIndex];
        gateProbabilitiesArray = null;
      } else {
        const addressed = step.qubit === 0 ? gateControlIndex : gateTargetIndex;
        gateAddressingIndexes = [addressed];
        gateBlockadePair = null;
        gateExcitedIndexes = [];
      }
      if (pulseConfig.enabled) {
        gateState =
          step.type === "H"
            ? applyHadamardRegisterPulseDensity(gateState, step.qubit, pulseConfig)
            : applyCZPulseDensity(gateState, pulseConfig);
      } else {
        gateState =
          step.type === "H"
            ? idealHadamardRegisterDensity(gateState, step.qubit)
            : idealCZDensity(gateState);
      }
      if (step.type !== "CZ") gateProbabilitiesArray = buildGateProbabilityArray();
      gateEntangledPair = null;
      logOperation(`CHSH Bell prep ${step.label} (${index + 1}/${BELL_CIRCUIT.length}).`);
      renderAll();
      await sleep(step.type === "CZ" ? 600 : 360);
    }
    gateAddressingIndexes = [];
    gateBlockadePair = null;
    gateExcitedIndexes = [];
    gateProbabilitiesArray = buildGateProbabilityArray();
    gateEntangledPair = [gateControlIndex, gateTargetIndex];
    renderAll();
    await sleep(300);
    chshBellDensity = gateState.map((row) => row.map((value) => [value[0], value[1]]));
  }

  chshStats = runChshBatch({
    rounds: Math.max(1, Math.round(chshRounds)),
    mode: chshMode,
    random,
    bellDensity: chshBellDensity,
  });
  logOperation(
    `CHSH batch: ${chshStats.wins}/${chshStats.rounds} wins (${(
      chshStats.rate * 100
    ).toFixed(1)}%, ${chshMode} mode).`,
  );
  result = { failed: false, chsh: chshStats };
  stage = "result";
  running = false;
  renderAll();
}

function runChshSingle() {
  if (running || !chshStats || !chshRandom) return;
  if (chshMode === "quantum" && !chshBellDensity) return;
  const x = chshRandom() < 0.5 ? 0 : 1;
  const y = chshRandom() < 0.5 ? 0 : 1;
  const result =
    chshMode === "quantum"
      ? chshQuantumRound(chshBellDensity, x, y, chshRandom)
      : chshClassicalRound(x, y, chshRandom() < 0.5 ? 0 : 1);
  recordChshResult(chshStats, result);
  renderAll();
}

function bb84ProgramText() {
  return [
    "# BB84 — quantum detective",
    "Alice: random bit, random basis (Z or X); sends the prepared qubit",
    "Bob: random basis; only matching-basis rounds enter the sifted key",
    "Eve (optional): intercept in a random basis, measure, and resend the collapsed state",
    "quantum no Eve: sifted error rate 0%",
    "quantum with intercept-resend Eve: sifted error rate about 25%",
    "classical bit twin: Eve can copy the bit without disturbing it; error rate 0%",
  ].join("\n");
}

function updateBb84UI() {
  dom.bb84Rounds.value = String(bb84Rounds);
  dom.bb84RoundsOut.textContent = String(bb84Rounds);
  dom.bb84Eve.checked = bb84Eve;
  dom.bb84Step.disabled = running || !bb84Stats || !bb84Random;
  dom.bb84ProgramText.textContent = bb84ProgramText();
  if (running) {
    dom.bb84Status.textContent = "Running the BB84 comparison...";
  } else if (result?.failed) {
    dom.bb84Status.textContent = `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}).`;
  } else if (!bb84Stats) {
    dom.bb84Status.textContent = `Press Run shot to send ${bb84Rounds} BB84 rounds and compare with a classical bit channel.`;
  } else {
    dom.bb84Status.textContent = `Batch complete: ${bb84Stats.rounds} rounds with Eve ${
      bb84Stats.eve ? "ON" : "OFF"
    }.`;
  }
  if (!bb84Stats) {
    dom.bb84Score.textContent = "Not run yet.";
    renderBb84Card(null);
    return;
  }
  const quantum = bb84Stats.quantum;
  const classical = bb84Stats.classical;
  const detected = bb84Stats.eve && quantum.errorRate > 0.11;
  dom.bb84Score.textContent = [
    `Quantum: sifted ${quantum.sifted}, errors ${quantum.errors}, error rate ${(
      quantum.errorRate * 100
    ).toFixed(2)}%`,
    `Classical: sifted ${classical.sifted}, errors ${classical.errors}, error rate ${(
      classical.errorRate * 100
    ).toFixed(2)}%`,
    `Eve: ${bb84Stats.eve ? "ON" : "OFF"} · detection threshold 11%`,
    detected ? "Eve detected in the sifted key." : "No eavesdropper detected above threshold.",
  ].join("\n");
  renderBb84Card(bb84Stats.last);
}

function renderBb84Card(last) {
  if (!last) {
    dom.bb84Last.textContent = "—";
    return;
  }
  const basis = (value) => (value === 0 ? "Z" : "X");
  const eve =
    last.eveBasis === null
      ? "off"
      : `${basis(last.eveBasis)} → bit ${last.eveBit}`;
  dom.bb84Last.innerHTML = `
    <div class="round-grid bb84-round">
      <div class="round-player">
        <div class="round-role">Alice</div>
        <div class="round-line">bit ${last.aliceBit} · basis <code>${basis(
          last.aliceBasis,
        )}</code></div>
        <div class="round-bit">sends a qubit</div>
      </div>
      <div class="round-link">→</div>
      <div class="round-player">
        <div class="round-role">Eve</div>
        <div class="round-line">${eve}</div>
        <div class="round-bit">intercept-resend</div>
      </div>
      <div class="round-link">→</div>
      <div class="round-player">
        <div class="round-role">Bob</div>
        <div class="round-line">basis <code>${basis(last.bobBasis)}</code> → bit ${
          last.bobBit
        }</div>
        <div class="round-bit">${
          last.sifted ? (last.error ? "SIFTED · ERROR" : "SIFTED · OK") : "discarded"
        }</div>
      </div>
    </div>
    <div class="round-verdict ${last.sifted ? (last.error ? "lose" : "win") : ""}">
      ${
        last.sifted
          ? last.error
            ? "Basis match — Bob got the wrong bit"
            : "Basis match — Bob got the right bit"
          : "Bases differ — round discarded"
      }
    </div>
  `;
}

function mergeBb84Stats(target, addition) {
  target.rounds += addition.rounds;
  target.eve = addition.eve;
  for (const mode of ["quantum", "classical"]) {
    target[mode].sifted += addition[mode].sifted;
    target[mode].errors += addition[mode].errors;
    target[mode].bits += addition[mode].bits;
    target[mode].errorRate = target[mode].sifted
      ? target[mode].errors / target[mode].sifted
      : 0;
  }
  target.last = addition.last;
}

async function runBb84(random) {
  bb84Random = random;
  bb84Stats = runBb84Comparison({
    rounds: Math.max(1, Math.round(bb84Rounds)),
    eve: bb84Eve,
    random,
  });
  logOperation(
    `BB84 batch: ${bb84Stats.rounds} rounds, Eve ${bb84Stats.eve ? "ON" : "OFF"}; quantum sifted error ${(
      bb84Stats.quantum.errorRate * 100
    ).toFixed(1)}%.`,
  );
  result = { failed: false, bb84: bb84Stats };
  stage = "result";
  running = false;
  renderAll();
}

function runBb84Single() {
  if (running || !bb84Stats || !bb84Random) return;
  const addition = runBb84Comparison({
    rounds: 1,
    eve: bb84Eve,
    random: bb84Random,
  });
  mergeBb84Stats(bb84Stats, addition);
  renderAll();
}

function resetBattleshipGame() {
  battleshipGame = null;
  battleshipActive = false;
}

function battleshipProgramText() {
  return [
    "# Quantum battleship — one-ship qubit toy",
    "classical twin: the ship is a hidden bit in one of two candidate cells",
    "quantum twin: one ship qubit in |+> = (|first cell> + |second cell>)/sqrt(2)",
    "firing at a candidate cell measures the ship qubit; a miss collapses it to the other cell",
    "firing outside the pair is a miss and does not change the qubit",
    "this toy demonstrates measurement collapse; a single hidden bit has the same shot statistics",
  ].join("\n");
}

function battleshipStatusText() {
  if (running) return "Running the experimental sequence.";
  if (!battleshipActive && result?.failed) {
    return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}).`;
  }
  if (!battleshipActive) {
    return "Press Run shot to load the array, then fire at a candidate cell.";
  }
  if (battleshipGame.gameOver) {
    return `Ship sunk in ${battleshipGame.shots.length} shot(s). Press New game.`;
  }
  if (battleshipMode === "classical") {
    return "Classical ship: a hidden bit in one of the two Q cells. Fire at either Q cell.";
  }
  return `Ship qubit prepared over the two Q cells. Fire at either Q cell to measure; other cells are misses.`;
}

function updateBattleshipUI() {
  dom.battleshipMode.value = battleshipMode;
  dom.battleshipMode.disabled = battleshipActive || running;
  dom.battleshipStatus.textContent = battleshipStatusText();
  dom.battleshipProgramText.textContent = battleshipProgramText();
  dom.battleshipBoard.replaceChildren();

  const cellCount = config.targetRows * config.targetCols;
  const pair = battleshipGame?.pair ?? [];
  for (let index = 0; index < cellCount; index += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "qttt-cell";
    button.dataset.cell = String(index);
    button.setAttribute("aria-label", `cell ${formatCell(config, index)}`);
    if (pair.includes(index)) button.classList.add("pair");
    if (battleshipGame?.shots.includes(index)) {
      const hit = battleshipGame.gameOver && battleshipGame.result?.hit && battleshipGame.shots.at(-1) === index;
      button.classList.add(hit ? "hit" : "miss");
    }
    button.disabled = !battleshipActive || battleshipGame?.gameOver || running;
    dom.battleshipBoard.appendChild(button);
  }

  if (!battleshipGame) {
    dom.battleshipState.textContent = "—";
    dom.battleshipShots.textContent = "—";
    dom.battleshipResult.textContent = "Not started.";
    return;
  }
  if (battleshipMode === "quantum") {
    const p0 = battleshipGame.shipDensity[0][0][0];
    const p1 = battleshipGame.shipDensity[1][1][0];
    const [first, second] = battleshipGame.pair;
    dom.battleshipState.innerHTML = `
      <div class="qubit-bar-row">
        <span>|0⟩ → ${formatCell(config, first)}</span>
        <div class="qubit-bar"><div style="width:${Math.round(p0 * 100)}%"></div></div>
        <span>${(p0 * 100).toFixed(1)}%</span>
      </div>
      <div class="qubit-bar-row">
        <span>|1⟩ → ${formatCell(config, second)}</span>
        <div class="qubit-bar"><div style="width:${Math.round(p1 * 100)}%"></div></div>
        <span>${(p1 * 100).toFixed(1)}%</span>
      </div>
    `;
  } else {
    dom.battleshipState.textContent =
      "Classical ship: hidden bit in one of the two Q cells. The hidden bit is not displayed.";
  }
  dom.battleshipShots.textContent =
    battleshipGame.shots
      .map((cell) => {
        const hit =
          battleshipGame.result?.hit && battleshipGame.shots.at(-1) === cell;
        return `${formatCell(config, cell)}: ${hit ? "HIT" : "MISS"}`;
      })
      .join("\n") || "—";
  if (!battleshipGame.result) {
    dom.battleshipResult.textContent = "Fire at one of the Q cells.";
  } else if (battleshipGame.gameOver) {
    dom.battleshipResult.textContent = `HIT — ship sunk in ${battleshipGame.shots.length} shot(s).`;
  } else if (battleshipGame.result.reason === "outside-pair") {
    dom.battleshipResult.textContent = "MISS — no ship qubit at that cell.";
  } else {
    dom.battleshipResult.textContent =
      battleshipMode === "classical"
        ? "MISS — the classical ship is at the other Q cell."
        : "MISS — the qubit collapsed; the ship is now at the other Q cell.";
  }
}

async function startBattleshipGame(random) {
  logOperation(`Battleship start (${battleshipMode} mode).`);
  battleshipRandom = random;
  result = null;
  measurement = null;
  battleshipGame =
    battleshipMode === "quantum"
      ? createQuantumBattleship(config.targetRows, config.targetCols, random)
      : createClassicalBattleship(config.targetRows, config.targetCols, random);
  battleshipActive = true;
  stage = "battleshipPlay";
  running = false;
  renderAll();
}

function handleBattleshipCellClick(cell) {
  if (!battleshipActive || running || battleshipGame.gameOver) return;
  battleshipGame = fireBattleship(battleshipGame, cell, battleshipRandom);
  logOperation(
    `Battleship fire at ${formatCell(config, cell)}: ${
      battleshipGame.result?.hit ? "HIT" : "MISS"
    } (${battleshipMode} mode).`,
  );
  if (battleshipGame.gameOver) {
    stage = "result";
    result = battleshipGame.result;
  } else {
    stage = "battleshipPlay";
  }
  renderAll();
}

function resetCalculatorState() {
  calculatorProgram = [];
  calculatorState = createCalculatorState();
  calculatorGateIndex = 0;
  calculatorResult = null;
  calculatorDistribution = new Array(32).fill(0);
  calculatorPurity = 1;
  calculatorCurrentGate = null;
  calculatorPrepared = false;
  calculatorPostselectedReady = false;
  calculatorPrepAttempts = 0;
}

function prepareCalculatorArray() {
  resetCalculatorState();
  occupancy = emptyOccupancy();
  const region = targetRegion(config);
  for (const cell of region.cells) occupancy[cell.sourceIndex] = true;
  sourceAtomCount = region.cells.length;
  motOn = false;
  odtOn = true;
  stage = "calculator";
  measurement = null;
  result = null;
  readoutActive = false;
  calculatorPrepared = true;
  calculatorRandom = mulberry32((sessionSeed ^ 0x9e3779b9) >>> 0);
  logOperation("Array prepared: 16 atoms in the 4×4 patch; 12 active calculator qubits.");
  renderAll();
}

function prepareSmallArray() {
  occupancy = emptyOccupancy();
  const region = targetRegion(config);
  for (const cell of region.cells) occupancy[cell.sourceIndex] = true;
  sourceAtomCount = region.cells.length;
  motOn = false;
  odtOn = true;
  stage = "small";
  measurement = null;
  result = null;
  readoutActive = false;
  smallPrepared = true;
  smallDensity = null;
  smallDistribution = new Array(16).fill(0);
  smallResult = null;
  smallInvalid = null;
  smallProgram = [];
  smallCurrentGate = null;
  smallGateIndex = 0;
  logOperation("Array prepared: 16 atoms in the 4×4 patch; 8 active density-calculator qubits.");
  renderAll();
}

function prepareSurfaceArray() {
  occupancy = emptyOccupancy();
  const region = targetRegion(config);
  for (const cell of region.cells) occupancy[cell.sourceIndex] = true;
  sourceAtomCount = region.cells.length;
  motOn = false;
  odtOn = true;
  stage = "surface";
  measurement = null;
  result = null;
  readoutActive = false;
  surfacePrepared = true;
  surfaceState = createSurfaceState();
  surfaceSyndrome = null;
  surfaceCorrection = null;
  surfaceReadout = null;
  surfaceActiveCheckPosition = null;
  surfaceCheckProgress = 0;
  logOperation("Array prepared: 25 atoms in the 5×5 patch; 17 active surface-code qubits (9 data + 8 ancillas).");
  renderAll();
}

function calculatorProgramForInputs() {
  if (calculatorPrep === "postselected10" && calculatorMode === "quantum") {
    return buildCalculatorProgram(0, calculatorB, calculatorOp, { statePrep: "basis" });
  }
  return buildCalculatorProgram(calculatorA, calculatorB, calculatorOp, {
    statePrep:
      calculatorMode === "quantum"
        ? calculatorPrep === "deterministic10"
          ? "deterministic10"
          : "h"
        : "basis",
  });
}

function calculatorRegisterText() {
  const probability = (target) =>
    calculatorQubitProbabilityOne(calculatorState, target).toFixed(2);
  return [
    `A0–A4 P(1): ${[0, 1, 2, 3, 4].map(probability).join(" ")}`,
    `B0–B4 P(1): ${[5, 6, 7, 8, 9].map(probability).join(" ")}`,
    `C P(1)=${probability(10)} · H P(1)=${probability(11)}`,
    `B result distribution: ${
      calculatorDistribution.some((value) => value > 1e-7)
        ? calculatorDistribution
            .map((value, index) => (value > 1e-7 ? `${index}:${value.toFixed(3)}` : null))
            .filter(Boolean)
            .join(" ")
        : "—"
    }`,
  ].join("\n");
}

function calculatorResourceText() {
  const program = calculatorProgramForInputs();
  return [
    "Logical qubits: 12 (A0–A4, B0–B4, C, H)",
    "Active atoms: 12 / 16 in this 4×4 patch",
    `Mode: ${calculatorMode === "quantum" ? "Quantum superposition" : "Classical reversible"}`,
    `A preparation: ${
      calculatorMode === "quantum"
        ? calculatorPrep === "postselected10"
          ? `postselected 0–10 (attempts ${calculatorPrepAttempts}, success 11/16, ancillas A4/C/H)`
          : calculatorPrep === "deterministic10"
            ? "uniform 0–10 via UCRy tree"
            : "|+>^3 over 0–7"
        : "computational basis"
    }`,
    `Primitive gates: ${program.gateCount} (X ${program.xCount}, CNOT ${program.cnotCount}, H ${program.hCount}, T/T† ${program.tCount})`,
    `Logical Toffoli: ${program.logicalToffoliCount} → H/T/CNOT expansion`,
    `Gate index: ${calculatorGateIndex} / ${program.gateCount}`,
    `Entanglement now: ${calculatorPurity < 0.9999 ? "yes" : "no"} (min qubit purity ${calculatorPurity.toFixed(3)})`,
    `Noise: ${calculatorNoise ? `on (${calculatorShots} shots, T1 ${calculatorT1Us} µs, T2 ${calculatorT2Us} µs, readout ${(calculatorReadoutError * 100).toFixed(1)}%)` : "off"}`,
    "Scale: 100×100 / 1000×1000 arrays can host parallel patches later",
  ].join("\n");
}

function calculatorProgramText() {
  const program = calculatorProgramForInputs();
  return [
    "# C — atom calculator: Cuccaro adder, Toffoli expanded to H/T/CNOT",
    `A = ${calculatorA} (5-bit${
      calculatorMode === "quantum"
        ? calculatorPrep === "postselected10"
          ? ", prepared by postselected ancilla comparison"
          : calculatorPrep === "deterministic10"
            ? ", prepared uniformly over 0–10 by a UCRy tree"
            : ", prepared as |+>^3 over 0–7"
        : ""
    }), B = ${calculatorB} (5-bit), operation = ${calculatorOp}`,
    ...(calculatorMode === "quantum" && calculatorPrep === "postselected10"
      ? [
          "A state prep: H on A0–A3; ancilla comparator (A4,H,C) flags A≥11;",
          "measure C; retry on 1; on 0 uncompute comparator and continue.",
        ]
      : []),
    "A is preserved; B is overwritten by the low 5 bits of the result.",
    "subtraction: complement B and carry-in = 1; result is interpreted as 5-bit two's complement.",
    "each logical Toffoli = 2 H + 7 T/T† + 6 CNOT (15 primitive gates).",
    ...program.gates.map(
      (gate, index) => `${String(index + 1).padStart(3, " ")}. ${describeCalculatorGate(gate)}`,
    ),
  ].join("\n");
}

function calculatorStatusText() {
  if (running) {
    if (calculatorNoise) {
      return calculatorCurrentGate
        ? `Shot 1/${calculatorShots} trajectory: gate ${calculatorGateIndex}/${calculatorProgram.length} — ${describeCalculatorGate(calculatorCurrentGate)} + T1/T2.`
        : `Running ${calculatorShots} Lindblad trajectories with gate-level T1/T2/readout noise...`;
    }
    if (stage === "calculatorPrep") {
      return calculatorMode === "quantum"
        ? calculatorPrep === "postselected10"
          ? `Postselection attempt ${calculatorPrepAttempts}: comparing A against 11 and measuring the flag ancilla.`
          : calculatorPrep === "deterministic10"
            ? "Preparing A in the exact uniform 0–10 state with a UCRy tree; B in the computational basis."
            : "Preparing A in |+>^3 (uniform 0–7); B in the computational basis."
        : "Preparing input registers with X gates.";
    }
    if (stage === "calculatorGate") {
      const gate = calculatorCurrentGate;
      return `Applying gate ${calculatorGateIndex}/${calculatorProgram.length}: ${
        gate ? describeCalculatorGate(gate) : "—"
      }`;
    }
    if (stage === "calculatorMeasure") return "Reading the B result distribution.";
    return "Computing...";
  }
  if (!calculatorPrepared) {
    return "Press Compute to prepare the 4×4 atom patch and run the calculator.";
  }
  if (calculatorMode === "classical" && calculatorResult !== null) {
    return `Computed ${calculatorA} ${calculatorOp === "+" ? "+" : "−"} ${calculatorB} = ${
      calculatorResult
    }. Final state is a product state (minimum qubit purity ${calculatorPurity.toFixed(
      3,
    )}); Toffoli decomposition creates transient superposition but remains a product
    state for basis inputs.`;
  }
  if (calculatorMode === "quantum" && calculatorDistribution.some((value) => value > 1e-7)) {
    return `Quantum mode: A is ${
      calculatorPrep === "postselected10"
        ? "postselected to uniform 0–10"
        : calculatorPrep === "deterministic10"
          ? "uniform 0–10"
          : "in |+>^3 (0–7)"
    }, B = ${calculatorB}; the B output is a probability distribution.`;
  }
  if (calculatorNoise && calculatorDistribution.some((value) => value > 1e-7)) {
    return `Noise ensemble (${calculatorShots} trajectories): B output is an empirical distribution.`;
  }
  return "Enter A and B (0–10), choose + or −, then press Compute or Step. Quantum mode can prepare A over 0–7, deterministic 0–10, or postselected 0–10.";
}

function renderCalculatorHistogram() {
  dom.calculatorHistogram.replaceChildren();
  const visible = calculatorDistribution
    .map((probability, value) => ({ probability, value }))
    .filter((entry) => entry.probability > 1e-7);
  if (visible.length === 0) {
    dom.calculatorHistogram.textContent = "—";
    return;
  }
  const maximum = Math.max(...visible.map((entry) => entry.probability), 0.0001);
  for (const entry of visible) {
    const column = document.createElement("div");
    column.className = "histogram-column";
    const bar = document.createElement("div");
    bar.className = "histogram-bar";
    bar.style.height = `${Math.max(3, (entry.probability / maximum) * 100)}%`;
    bar.title = `P(B=${entry.value}) = ${(entry.probability * 100).toFixed(2)}%`;
    const label = document.createElement("span");
    label.className = "histogram-label";
    label.textContent = String(entry.value);
    column.appendChild(bar);
    column.appendChild(label);
    dom.calculatorHistogram.appendChild(column);
  }
}

function updateCalculatorUI() {
  dom.calculatorA.value = String(calculatorA);
  dom.calculatorB.value = String(calculatorB);
  dom.calculatorOp.value = calculatorOp;
  dom.calculatorMode.value = calculatorMode;
  dom.calculatorPrep.value = calculatorPrep;
  dom.calculatorMode.disabled = running;
  dom.calculatorPrep.disabled = running || calculatorMode !== "quantum";
  dom.calculatorA.disabled = running || calculatorMode === "quantum";
  dom.calculatorNoise.checked = calculatorNoise;
  dom.calculatorNoise.disabled = running;
  dom.calculatorShots.value = String(calculatorShots);
  dom.calculatorT1.value = String(calculatorT1Us);
  dom.calculatorT2.value = String(calculatorT2Us);
  dom.calculatorGateTime.value = String(calculatorGateTimeUs);
  dom.calculatorReadout.value = String(calculatorReadoutError);
  dom.calculatorCompute.disabled = running || !calculatorPrepared;
  dom.calculatorStep.disabled = running || !calculatorPrepared || calculatorNoise;
  dom.calculatorStatus.textContent = calculatorStatusText();
  dom.calculatorExpr.textContent =
    calculatorMode === "quantum"
      ? `A ∈ ${
          calculatorPrep === "postselected10"
            ? "0–10 (postselected)"
            : calculatorPrep === "deterministic10"
              ? "0–10 (UCRy)"
              : "0–7 (|+>^3)"
        } ${calculatorOp === "+" ? "+" : "−"} B = ${calculatorB}`
      : `${calculatorA} ${calculatorOp === "+" ? "+" : "−"} ${calculatorB}`;
  dom.calculatorResult.textContent =
    calculatorResult !== null
      ? String(calculatorResult).replace("-", "−")
      : calculatorDistribution.some((value) => value > 1e-7)
        ? "P(B)"
        : "—";
  dom.calculatorBits.textContent =
    calculatorMode === "quantum"
      ? `A: uniform superposition over ${
          calculatorPrep === "postselected10"
            ? "0–10 (postselected)"
            : calculatorPrep === "deterministic10"
              ? "0–10 (UCRy)"
              : "0–7 (3 H)"
        } · B: computational basis`
      : `A = ${calculatorA} · B = ${calculatorB}`;
  dom.calculatorGate.textContent = calculatorCurrentGate
    ? describeCalculatorGate(calculatorCurrentGate)
    : "—";
  dom.calculatorRegisters.textContent = calculatorRegisterText();
  dom.calculatorResource.textContent = calculatorResourceText();
  dom.calculatorProgramText.textContent = calculatorProgramText();
  renderCalculatorHistogram();
}

function resetSmallComputation() {
  if (running) return;
  smallDensity = null;
  smallDistribution = new Array(16).fill(0);
  smallResult = null;
  smallInvalid = null;
  smallProgram = [];
  smallCurrentGate = null;
  smallGateIndex = 0;
  if (experiment === "density" && smallPrepared) stage = "small";
  renderAll();
}

function smallDisplayValue(value) {
  return smallOp === "-" && value >= 8 ? value - 16 : value;
}

function renderSmallHistogram() {
  dom.smallHistogram.replaceChildren();
  const visible = smallDistribution
    .map((probability, value) => ({ probability, value }))
    .filter((entry) => entry.probability > 1e-8);
  if (visible.length === 0) {
    dom.smallHistogram.textContent = "—";
    return;
  }
  const maximum = Math.max(...visible.map((entry) => entry.probability), 1e-6);
  for (const entry of visible) {
    const column = document.createElement("div");
    column.className = "histogram-column";
    const bar = document.createElement("div");
    bar.className = "histogram-bar";
    bar.style.height = `${Math.max(3, (entry.probability / maximum) * 100)}%`;
    bar.title = `P(result=${smallDisplayValue(entry.value)}) = ${(entry.probability * 100).toFixed(2)}%`;
    const label = document.createElement("span");
    label.className = "histogram-label";
    label.textContent = String(smallDisplayValue(entry.value));
    column.appendChild(bar);
    column.appendChild(label);
    dom.smallHistogram.appendChild(column);
  }
}

function smallStatusText() {
  if (running) {
    return smallCurrentGate
      ? `Density gate ${smallGateIndex}/${smallProgram.length}: ${describeSmallGate(smallCurrentGate)}${
          smallNoise ? " + T1/T2 channels" : ""
        }`
      : "Running the full 256×256 density-matrix calculation...";
  }
  if (!smallPrepared) return "Press Compute density to prepare the 4×4 patch with 8 active qubits.";
  if (smallInvalid) return smallInvalid;
  if (smallDensity) {
    return `Full density result: top outcome ${smallDisplayValue(smallResult)}, ${
      smallNoise
        ? `T1 ${smallT1Us} µs, T2 ${smallT2Us} µs, readout ${(smallReadoutError * 100).toFixed(1)}%.`
        : "noise off."
    }`;
  }
  return "Enter A and B from 0 to 5; subtraction requires A ≥ B. The 8-qubit density is exact.";
}

function smallRegisterText() {
  if (!smallDensity) return "Full density not computed yet.";
  return [
    `A0–A2 P(1): ${[0, 1, 2].map((target) => smallQubitProbabilityOne(smallDensity, target).toFixed(3)).join(" ")}`,
    `B0–B2 P(1): ${[3, 4, 5].map((target) => smallQubitProbabilityOne(smallDensity, target).toFixed(3)).join(" ")}`,
    `C P(1)=${smallQubitProbabilityOne(smallDensity, 6).toFixed(3)} · H P(1)=${smallQubitProbabilityOne(smallDensity, 7).toFixed(3)}`,
    `Result distribution: ${smallDistribution
      .map((value, index) => (value > 1e-7 ? `${smallDisplayValue(index)}:${value.toFixed(3)}` : null))
      .filter(Boolean)
      .join(" ")}`,
  ].join("\n");
}

function smallResourceText() {
  return [
    "Logical qubits: 8 (A0–A2, B0–B2, C, H)",
    "Active atoms: 8 / 16 in this 4×4 patch",
    "Density matrix: 256 × 256 complex entries (65,536 total)",
    "Arithmetic: 3-bit Cuccaro adder; Toffoli expanded to H/T/T†/CNOT",
    `Noise: ${smallNoise ? `full density channels (T1 ${smallT1Us} µs, T2 ${smallT2Us} µs, gate ${smallGateTimeUs} µs, readout ${(smallReadoutError * 100).toFixed(1)}%)` : "off"}`,
    "Subtraction: 4-bit two's complement (signed values -5…5)",
    `Gate index: ${smallGateIndex} / ${smallProgram.length}`,
    smallDensity ? "Gate program: exact density evolution" : "Gate program: not run",
  ].join("\n");
}

function updateSmallUI() {
  dom.smallPanel.hidden = experiment !== "density";
  dom.smallA.value = String(smallA);
  dom.smallB.value = String(smallB);
  dom.smallOp.value = smallOp;
  dom.smallStatus.textContent = smallStatusText();
  dom.smallExpr.textContent = `${smallA} ${smallOp === "+" ? "+" : "−"} ${smallB}`;
  dom.smallResult.textContent = smallInvalid
    ? "—"
    : smallResult !== null
      ? String(smallDisplayValue(smallResult)).replace("-", "−")
      : "—";
  dom.smallRegisters.textContent = smallRegisterText();
  dom.smallResource.textContent = smallResourceText();
  dom.smallNoise.checked = smallNoise;
  dom.smallT1.value = String(smallT1Us);
  dom.smallT2.value = String(smallT2Us);
  dom.smallGateTime.value = String(smallGateTimeUs);
  dom.smallReadout.value = String(smallReadoutError);
  dom.smallCompute.disabled = running;
  renderSmallHistogram();
}

function readSmallInputs() {
  if (running) return;
  smallA = Math.max(0, Math.min(5, Math.round(Number(dom.smallA.value) || 0)));
  smallB = Math.max(0, Math.min(5, Math.round(Number(dom.smallB.value) || 0)));
  smallOp = dom.smallOp.value === "-" ? "-" : "+";
  smallNoise = dom.smallNoise.checked;
  smallT1Us = Math.min(100000, Math.max(1, Number(dom.smallT1.value) || 10000));
  smallT2Us = Math.min(50000, Math.max(1, Number(dom.smallT2.value) || 5000));
  smallGateTimeUs = Math.min(5, Math.max(0.01, Number(dom.smallGateTime.value) || 0.2));
  smallReadoutError = Math.min(0.3, Math.max(0, Number(dom.smallReadout.value) || 0.01));
  resetSmallComputation();
}

async function runSmallDensityShot() {
  if (running) return;
  readSmallInputs();
  if (!smallPrepared) prepareSmallArray();
  const program = buildSmallProgram(smallA, smallB, smallOp);
  running = true;
  stage = "small";
  smallInvalid = null;
  smallDensity = createSmallDensity();
  smallDistribution = new Array(16).fill(0);
  smallResult = null;
  smallProgram = program.gates;
  smallGateIndex = 0;
  smallCurrentGate = null;
  logOperation(
    `Density calculator start: ${smallA} ${smallOp} ${smallB}; ${smallProgram.length} primitive gates on the full 8-qubit density matrix.`,
  );
  renderAll();
  await sleep(160);
  for (let index = 0; index < smallProgram.length; index += 1) {
    const gate = smallProgram[index];
    applySmallGate(smallDensity, gate);
    if (smallNoise) {
      applySmallNoise(smallDensity, {
        t1Us: smallT1Us,
        t2Us: smallT2Us,
        gateDurationUs: smallGateTimeUs,
      });
    }
    smallCurrentGate = gate;
    smallGateIndex = index + 1;
    stage = "small";
    logOperation(
      `DENSITY ${describeSmallGate(gate)}${smallNoise ? " + T1/T2 channels" : ""}`,
    );
    renderAll();
    await sleep(Math.max(5, Math.min(26, 2600 / Math.max(1, smallProgram.length))));
  }
  smallCurrentGate = null;
  smallDistribution = applySmallReadout(
    smallResultDistribution(smallDensity, smallOp),
    smallReadoutError,
  );
  smallResult = smallDistribution.reduce(
    (best, value, index) => (value > smallDistribution[best] ? index : best),
    0,
  );
  stage = "smallMeasure";
  readoutActive = true;
  renderAll();
  await sleep(260);
  readoutActive = false;
  stage = "result";
  running = false;
  logOperation(
    `Density result: top ${smallDisplayValue(smallResult)}; distribution ${smallDistribution
      .map((value, index) => (value > 1e-7 ? `${smallDisplayValue(index)}:${value.toFixed(3)}` : null))
      .filter(Boolean)
      .join(" ")}.`,
  );
  renderAll();
}

function surfaceStatusText() {
  if (running) {
    return stage === "surfaceMeasure"
      ? `Measuring stabilizer checks: ${surfaceCheckProgress}/8...`
      : "Processing surface-code patch...";
  }
  if (!surfacePrepared) return "Press Compute to prepare the code-level surface patch.";
  if (surfaceReadout) {
    return `Decoded: logical Z readout ${surfaceReadout.logicalZ}, logical X readout ${surfaceReadout.logicalX}.`;
  }
  if (surfaceSyndrome) {
    return "Syndrome measured. Decode to apply the minimum-weight correction.";
  }
  return "Click a data qubit to inject X or Z, then measure syndromes and decode.";
}

function surfaceReadoutText() {
  if (!surfaceReadout) return "—";
  const errors = surfaceStateErrors(surfaceState);
  return [
    `Logical Z readout: ${surfaceReadout.logicalZ}`,
    `Logical X readout: ${surfaceReadout.logicalX}`,
    `Residual X errors: ${
      errors.x.map((value, index) => (value ? `D${index}` : null)).filter(Boolean).join(" ") || "none"
    }`,
    `Residual Z errors: ${
      errors.z.map((value, index) => (value ? `D${index}` : null)).filter(Boolean).join(" ") || "none"
    }`,
  ].join("\n");
}

function surfaceResourceText() {
  const errors = surfaceStateErrors(surfaceState);
  return [
    `Code distance: d = ${SURFACE_DISTANCE}`,
    "Patch: 9 data qubits + 8 syndrome ancillas",
    `Physical qubits per logical patch: ${SURFACE_PHYSICAL_COUNT}`,
    "8 logical patches: 8 × 17 = 136 physical qubits",
    "Simulation level: stabilizer/decoder abstraction (not 2^17 amplitudes)",
    `Current data errors: X ${errors.x.filter(Boolean).length}, Z ${errors.z.filter(Boolean).length}`,
    "Logical X: X on top row · Logical Z: Z on left column",
  ].join("\n");
}

function renderSurfaceGrid() {
  dom.surfaceGrid.replaceChildren();
  const errors = surfaceStateErrors(surfaceState);
  for (let data = 0; data < 9; data += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "surface-cell";
    if (errors.x[data] || errors.z[data]) button.classList.add("error");
    button.disabled = running;
    button.setAttribute("aria-label", `data qubit D${data}`);
    const qubit = document.createElement("span");
    qubit.className = "surface-qubit";
    qubit.textContent = `D${data}`;
    const error = document.createElement("span");
    error.className = "surface-error";
    error.textContent = `${errors.x[data] ? "X" : ""}${errors.z[data] ? "Z" : ""}`;
    button.appendChild(qubit);
    button.appendChild(error);
    button.addEventListener("click", () => {
      if (running) return;
      surfacePauli = dom.surfacePauli.value === "Z" ? "Z" : "X";
      injectSurfaceError(surfaceState, surfacePauli, data);
      surfaceSyndrome = null;
      surfaceCorrection = null;
      surfaceReadout = null;
      logOperation(`SURFACE inject ${surfacePauli} error on D${data}.`);
      renderAll();
    });
    dom.surfaceGrid.appendChild(button);
  }
}

function updateSurfaceUI() {
  dom.surfacePanel.hidden = experiment !== "surface";
  dom.surfaceStatus.textContent = surfaceStatusText();
  if (surfaceSyndrome) {
    dom.surfaceSyndrome.textContent = [
      `X checks (detect Z): ${surfaceSyndrome.xChecks.toString(2).padStart(4, "0")}`,
      `Z checks (detect X): ${surfaceSyndrome.zChecks.toString(2).padStart(4, "0")}`,
    ].join("\n");
  } else {
    dom.surfaceSyndrome.textContent = "—";
  }
  dom.surfaceReadout.textContent = surfaceReadoutText();
  dom.surfaceResource.textContent = surfaceResourceText();
  dom.surfacePauli.value = surfacePauli;
  dom.surfaceLogicalX.disabled = running;
  dom.surfaceLogicalZ.disabled = running;
  dom.surfaceMeasure.disabled = running;
  dom.surfaceDecode.disabled = running;
  dom.surfaceReset.disabled = running;
  dom.surfacePauli.disabled = running;
  renderSurfaceGrid();
}

function surfaceSyndromePositions(syndrome) {
  if (!syndrome) return [];
  const positions = [];
  for (let index = 0; index < 4; index += 1) {
    if ((syndrome.xChecks >> index) & 1) positions.push(SURFACE_ANCILLA_POSITIONS[index]);
    if ((syndrome.zChecks >> index) & 1) positions.push(SURFACE_ANCILLA_POSITIONS[4 + index]);
  }
  return positions;
}

function measureSurfaceForUI() {
  if (running) return;
  surfaceSyndrome = measureSurfaceSyndrome(surfaceState);
  surfaceCorrection = null;
  surfaceReadout = null;
  surfaceActiveCheckPosition = null;
  surfaceCheckProgress = 8;
  stage = "surfaceMeasure";
  logOperation(
    `SURFACE measure syndrome: X checks ${surfaceSyndrome.xChecks.toString(2).padStart(4, "0")}, Z checks ${surfaceSyndrome.zChecks.toString(2).padStart(4, "0")}.`,
  );
  renderAll();
}

function decodeSurfaceForUI() {
  if (running) return;
  surfaceSyndrome = measureSurfaceSyndrome(surfaceState);
  surfaceCorrection = decodeSurfaceState(surfaceState);
  surfaceReadout = surfaceLogicalReadout(surfaceState);
  surfaceActiveCheckPosition = null;
  surfaceCheckProgress = 8;
  stage = "result";
  logOperation(
    `SURFACE decode: X correction 0b${surfaceCorrection.correctionX.toString(2)}, Z correction 0b${surfaceCorrection.correctionZ.toString(2)}; logical Z=${surfaceReadout.logicalZ}, logical X=${surfaceReadout.logicalX}.`,
  );
  renderAll();
}

async function runSurfaceDecode() {
  if (running) return;
  if (!surfacePrepared) prepareSurfaceArray();
  running = true;
  stage = "surfaceMeasure";
  logOperation("SURFACE run: measure syndromes, decode, and read the logical patch.");
  renderAll();
  await sleep(180);
  const fullSyndrome = measureSurfaceSyndrome(surfaceState);
  surfaceSyndrome = { xChecks: 0, zChecks: 0 };
  surfaceCorrection = null;
  surfaceReadout = null;
  for (let check = 0; check < 8; check += 1) {
    const isXCheck = check < 4;
    const bit = isXCheck ? (fullSyndrome.xChecks >> check) & 1 : (fullSyndrome.zChecks >> (check - 4)) & 1;
    if (bit) {
      if (isXCheck) surfaceSyndrome.xChecks |= 1 << check;
      else surfaceSyndrome.zChecks |= 1 << (check - 4);
    }
    surfaceActiveCheckPosition = SURFACE_ANCILLA_POSITIONS[check];
    surfaceCheckProgress = check + 1;
    logOperation(
      `SURFACE check ${check + 1}/8 (${isXCheck ? "X-type" : "Z-type"}) = ${bit}.`,
    );
    renderAll();
    await sleep(95);
  }
  surfaceActiveCheckPosition = null;
  renderAll();
  await sleep(160);
  surfaceCorrection = decodeSurfaceState(surfaceState);
  surfaceReadout = surfaceLogicalReadout(surfaceState);
  stage = "result";
  running = false;
  logOperation(
    `SURFACE readout: logical Z=${surfaceReadout.logicalZ}, logical X=${surfaceReadout.logicalX}.`,
  );
  renderAll();
}

async function finishCalculatorReadout() {
  calculatorDistribution = calculatorBDistribution(calculatorState);
  calculatorPurity = calculatorMinPurity(calculatorState);
  if (calculatorMode === "classical") {
    const finalB = calculatorDistribution.reduce(
      (best, value, index) => (value > calculatorDistribution[best] ? index : best),
      0,
    );
    calculatorResult =
      calculatorOp === "+" ? finalB : finalB >= 16 ? finalB - 32 : finalB;
  } else {
    calculatorResult = null;
  }
  stage = "calculatorMeasure";
  readoutActive = true;
  logOperation(
    `READOUT B: ${
      calculatorMode === "quantum"
        ? `distribution ${calculatorDistribution
            .map((value, index) =>
              value > 1e-7 ? `${index}:${(value * 100).toFixed(1)}%` : null,
            )
            .filter(Boolean)
            .join(" ")}`
        : `result = ${calculatorResult}`
    }`,
  );
  renderAll();
  await sleep(550);
  readoutActive = false;
  calculatorCurrentGate = null;
  result = {
    failed: false,
    calculator: {
      a: calculatorA,
      b: calculatorB,
      operation: calculatorOp,
      result: calculatorResult,
    },
  };
  stage = "result";
  running = false;
  renderAll();
}

async function runPostselectedPreparationAnimated() {
  const program = postselectedPrepProgram();
  calculatorPostselectedReady = false;
  for (let attempt = 1; attempt <= 1000; attempt += 1) {
    calculatorPrepAttempts = attempt;
    calculatorState = createCalculatorState();
    calculatorCurrentGate = null;
    calculatorPurity = 1;
    calculatorDistribution = new Array(32).fill(0);
    stage = "calculatorPrep";
    logOperation(`CALC POSTSELECT attempt ${attempt} — prepare A over 0–15 and compare against 11.`);
    renderAll();
    for (const item of program.setGates) {
      calculatorState = applyCalculatorStateGate(calculatorState, item);
      calculatorCurrentGate = item;
      calculatorPurity = calculatorMinPurity(calculatorState);
      stage = "calculatorPrep";
      logOperation(`CALC PREP ${describeCalculatorGate(item)}`);
      renderAll();
      await sleep(25);
    }
    readoutActive = true;
    logOperation("CALC MEASURE flag C (A ≥ 11?)");
    renderAll();
    await sleep(180);
    const flag = measureCalculatorQubit(
      calculatorState,
      program.flagTarget,
      calculatorRandom,
    );
    readoutActive = false;
    calculatorCurrentGate = null;
    if (flag === 1) {
      logOperation(`CALC POSTSELECT rejected (flag=1), retry ${attempt + 1}.`);
      renderAll();
      await sleep(60);
      continue;
    }
    logOperation("CALC POSTSELECT accepted (flag=0); uncompute ancillas.");
    for (const item of program.uncomputeGates) {
      calculatorState = applyCalculatorStateGate(calculatorState, item);
      calculatorCurrentGate = item;
      calculatorPurity = calculatorMinPurity(calculatorState);
      logOperation(`CALC PREP ${describeCalculatorGate(item)}`);
      renderAll();
      await sleep(20);
    }
    calculatorPostselectedReady = true;
    calculatorCurrentGate = null;
    return true;
  }
  return false;
}

function flipCalculatorReadout(value, random) {
  let detected = value;
  for (let bit = 0; bit < 5; bit += 1) {
    if (random() < calculatorReadoutError) detected ^= 1 << bit;
  }
  return detected;
}

async function runCalculatorNoiseEnsemble() {
  if (running) return;
  if (!calculatorPrepared) prepareCalculatorArray();
  running = true;
  calculatorResult = null;
  calculatorDistribution = new Array(32).fill(0);
  calculatorPurity = 1;
  calculatorGateIndex = 0;
  calculatorCurrentGate = null;
  calculatorPrepAttempts = 0;
  const postselected =
    calculatorMode === "quantum" && calculatorPrep === "postselected10";
  const program = calculatorProgramForInputs();
  calculatorProgram = program.gates;
  const shots = Math.max(1, Math.round(calculatorShots));
  const noiseConfig = {
    t1Us: calculatorT1Us,
    t2Us: calculatorT2Us,
    gateDurationUs: calculatorGateTimeUs,
  };
  logOperation(
    `CALC noise ensemble: ${shots} shots, T1=${calculatorT1Us} µs, T2=${calculatorT2Us} µs, readout error=${(calculatorReadoutError * 100).toFixed(1)}%.`,
  );
  stage = "calculatorPrep";
  renderAll();
  let lastState = calculatorState;
  for (let shot = 1; shot <= shots; shot += 1) {
    let state;
    if (shot === 1) {
      if (postselected) {
        const prepared = await runPostselectedPreparationAnimated();
        if (!prepared) continue;
      } else {
        calculatorState = createCalculatorState();
        calculatorGateIndex = 0;
        calculatorCurrentGate = null;
        calculatorPurity = 1;
      }
      for (let index = 0; index < calculatorProgram.length; index += 1) {
        const gate = calculatorProgram[index];
        calculatorState = applyCalculatorStateGate(calculatorState, gate);
        calculatorState = applyCalculatorTrajectoryNoise(
          calculatorState,
          noiseConfig,
          calculatorRandom,
        );
        calculatorCurrentGate = gate;
        calculatorGateIndex = index + 1;
        calculatorPurity = calculatorMinPurity(calculatorState);
        stage = "calculatorGate";
        logOperation(`CALC ${describeCalculatorGate(gate)} + T1/T2 trajectory`);
        renderAll();
        await sleep(Math.max(2, Math.min(12, 1800 / Math.max(1, calculatorProgram.length))));
      }
      state = calculatorState;
      lastState = state;
      const sampled = sampleCalculatorB(state, calculatorRandom);
      const detected = flipCalculatorReadout(sampled, calculatorRandom);
      calculatorDistribution[detected] += 1 / shots;
      calculatorCurrentGate = null;
      continue;
    }
    if (postselected) {
      const prepared = runPostselectedPreparation(calculatorRandom);
      if (!prepared.state) continue;
      state = prepared.state;
      calculatorPrepAttempts = prepared.attempts;
    } else {
      state = createCalculatorState();
    }
    for (const gate of calculatorProgram) {
      state = applyCalculatorStateGate(state, gate);
      state = applyCalculatorTrajectoryNoise(state, noiseConfig, calculatorRandom);
    }
    const sampled = sampleCalculatorB(state, calculatorRandom);
    const detected = flipCalculatorReadout(sampled, calculatorRandom);
    calculatorDistribution[detected] += 1 / shots;
    lastState = state;
    if (shot % 4 === 0) {
      calculatorPurity = calculatorMinPurity(state);
      calculatorState = state;
      renderAll();
      await sleep(0);
    }
  }
  calculatorState = lastState;
  calculatorPurity = calculatorMinPurity(lastState);
  calculatorCurrentGate = null;
  calculatorGateIndex = calculatorProgram.length;
  stage = "calculatorMeasure";
  readoutActive = true;
  renderAll();
  await sleep(400);
  readoutActive = false;
  result = {
    failed: false,
    calculator: {
      a: calculatorA,
      b: calculatorB,
      operation: calculatorOp,
      distribution: [...calculatorDistribution],
      noise: true,
      shots,
    },
  };
  stage = "result";
  running = false;
  logOperation(
    `CALC noise result: B distribution ${calculatorDistribution
      .map((value, index) => (value > 0 ? `${index}:${(value * 100).toFixed(1)}%` : null))
      .filter(Boolean)
      .join(" ")}.`,
  );
  renderAll();
}

async function runCalculatorShot() {
  if (running) return;
  if (calculatorNoise) {
    await runCalculatorNoiseEnsemble();
    return;
  }
  if (!calculatorPrepared) {
    prepareCalculatorArray();
  }
  running = true;
  calculatorResult = null;
  calculatorDistribution = new Array(32).fill(0);
  calculatorPurity = 1;
  calculatorCurrentGate = null;
  calculatorGateIndex = 0;
  calculatorPrepAttempts = 0;
  calculatorPostselectedReady = false;
  const postselected =
    calculatorMode === "quantum" && calculatorPrep === "postselected10";
  if (postselected) {
    calculatorProgram = [];
    logOperation("Calculator start: postselected A 0–10 preparation.");
    renderAll();
    const prepared = await runPostselectedPreparationAnimated();
    if (!prepared) {
      logOperation("CALC POSTSELECT failed after 1000 attempts.");
      running = false;
      stage = "calculator";
      renderAll();
      return;
    }
  } else {
    const program = calculatorProgramForInputs();
    calculatorProgram = program.gates;
    calculatorState = createCalculatorState();
    stage = "calculatorPrep";
    logOperation(
      `Calculator start: ${calculatorA} ${calculatorOp} ${calculatorB} (${
        calculatorMode === "quantum" ? "quantum superposition" : "classical basis"
      }).`,
    );
    renderAll();
    await sleep(300);
  }
  if (postselected) {
    const program = calculatorProgramForInputs();
    calculatorProgram = program.gates;
    calculatorGateIndex = 0;
    calculatorCurrentGate = null;
    stage = "calculatorGate";
    logOperation("CALC arithmetic begins after postselected A 0–10.");
    renderAll();
    await sleep(80);
  }

  for (let index = 0; index < calculatorProgram.length; index += 1) {
    const gate = calculatorProgram[index];
    calculatorState = applyCalculatorStateGate(calculatorState, gate);
    calculatorCurrentGate = gate;
    calculatorGateIndex = index + 1;
    calculatorPurity = calculatorMinPurity(calculatorState);
    logOperation(`CALC ${describeCalculatorGate(gate)}`);
    stage = "calculatorGate";
    renderAll();
    await sleep(Math.max(6, Math.min(30, 3200 / Math.max(1, calculatorProgram.length))));
  }
  await finishCalculatorReadout();
}

async function stepCalculator() {
  if (running || !calculatorPrepared) return;
  const postselected =
    calculatorMode === "quantum" && calculatorPrep === "postselected10";
  if (
    postselected &&
    (!calculatorPostselectedReady ||
      calculatorProgram.length === 0 ||
      calculatorGateIndex >= calculatorProgram.length)
  ) {
    running = true;
    calculatorResult = null;
    calculatorDistribution = new Array(32).fill(0);
    renderAll();
    const prepared = await runPostselectedPreparationAnimated();
    if (!prepared) {
      running = false;
      stage = "calculator";
      renderAll();
      return;
    }
    calculatorProgram = calculatorProgramForInputs().gates;
    calculatorGateIndex = 0;
    calculatorCurrentGate = null;
    calculatorResult = null;
    calculatorDistribution = new Array(32).fill(0);
    running = false;
    stage = "calculatorGate";
    renderAll();
  } else if (
    calculatorProgram.length === 0 ||
    calculatorGateIndex >= calculatorProgram.length
  ) {
    calculatorProgram = calculatorProgramForInputs().gates;
    calculatorState = createCalculatorState();
    calculatorGateIndex = 0;
    calculatorResult = null;
    calculatorDistribution = new Array(32).fill(0);
    calculatorPurity = 1;
    calculatorCurrentGate = null;
    stage = "calculatorPrep";
    renderAll();
  }
  const gate = calculatorProgram[calculatorGateIndex];
  if (!gate) return;
  calculatorState = applyCalculatorStateGate(calculatorState, gate);
  calculatorCurrentGate = gate;
  calculatorGateIndex += 1;
  calculatorPurity = calculatorMinPurity(calculatorState);
  stage = "calculatorGate";
  logOperation(`CALC ${describeCalculatorGate(gate)}`);
  renderAll();
  if (calculatorGateIndex >= calculatorProgram.length) {
    running = true;
    await finishCalculatorReadout();
  }
}

function resetCalculatorComputation() {
  if (running) return;
  calculatorProgram = [];
  calculatorState = createCalculatorState();
  calculatorGateIndex = 0;
  calculatorResult = null;
  calculatorDistribution = new Array(32).fill(0);
  calculatorPurity = 1;
  calculatorCurrentGate = null;
  calculatorPostselectedReady = false;
  calculatorPrepAttempts = 0;
  result = null;
  if (experiment === "calculator" && calculatorPrepared) stage = "calculator";
  renderAll();
}

function cameraStatusText() {
  if (stage === "mot") return "MOT on — bright cloud; ODT array off.";
  if (stage === "reset") return "Release atoms; reload the MOT.";
  if (stage === "load") return "MOT on + ODT array on — loading atoms.";
  if (stage === "image") {
    return `MOT off — ${sourceAtomCount}/${
      config.sourceRows * config.sourceCols
    } trapped atoms remain.`;
  }
  if (stage === "rearrange") {
    if (rearrangeTotal === 0) return "AOD idle — no moves needed for this shot.";
    return `AOD moving one atom at a time: ${rearrangeIndex}/${rearrangeTotal}.`;
  }
  if (stage === "spinPrep")
    return "Array static — global optical pumping into |0>.";
  if (stage === "rydbergPrep")
    return "Array static — local π gate on the start atom; Rydberg excitation prepared.";
  if (stage === "gate") {
    return `Gate operations — ${
      BELL_CIRCUIT[gateStep]?.label ?? "Bell sequence"
    }; CZ uses Rydberg blockade.`;
  }
  if (stage === "evolve")
    return "Array static — the Rydberg amplitude is evolving as a quantum walk.";
  if (stage === "measure") return "State-selective fluorescence readout.";
  if (stage === "calculator") {
    return "Atom calculator ready — 12 active qubits, 16 atoms in the 4×4 patch.";
  }
  if (stage === "calculatorPrep") {
    return "Preparing A and B input bits with X gates.";
  }
  if (stage === "calculatorGate") {
    return `Calculator gate ${calculatorGateIndex}/${calculatorProgram.length}: ${
      calculatorCurrentGate ? describeCalculatorGate(calculatorCurrentGate) : "—"
    }`;
  }
  if (stage === "calculatorMeasure") {
    return "Reading the 5-bit B result register.";
  }
  if (stage === "small") {
    return smallCurrentGate
      ? `Density gate ${smallGateIndex}/${smallProgram.length}: ${describeSmallGate(smallCurrentGate)}${
          smallNoise ? " + T1/T2 channels" : ""
        }.`
      : "8-qubit exact density calculator ready — 8 active qubits, 16 atoms in the 4×4 patch.";
  }
  if (stage === "smallMeasure") {
    return "Reading the exact 4-bit result distribution from the 8-qubit density matrix.";
  }
  if (stage === "surface") {
    return "Surface-code patch ready — 9 data qubits, 8 syndrome ancillas, distance 3.";
  }
  if (stage === "surfaceMeasure") {
    return `Measuring X-type and Z-type stabilizer syndromes (${surfaceCheckProgress}/8 checks).`;
  }
  if (stage === "result" && experiment === "calculator") {
    return `Calculation complete: ${
      calculatorResult === null ? "—" : calculatorResult
    }. The array remains for the next computation.`;
  }
  if (stage === "result" && experiment === "density") {
    return `Density calculation complete: top outcome ${
      smallResult === null ? "—" : smallResult
    }.`;
  }
  if (stage === "result" && experiment === "surface") {
    return `Surface-code patch decoded: logical Z ${
      surfaceReadout?.logicalZ ?? "—"
    }, logical X ${surfaceReadout?.logicalX ?? "—"}.`;
  }
  if (stage === "result") return "Shot complete. The array remains until the next shot.";
  if (stage === "battleshipPlay") {
    return "Ship qubit is in |+> over the two Q cells; fire at a candidate cell.";
  }
  return "";
}

function gameStatusText() {
  const targetCells = config.targetRows * config.targetCols;
  const expectedAtoms = config.sourceRows * config.sourceCols * config.loadProbability;
  const warnings = [];

  if (
    config.sourceRows === config.targetRows &&
    config.sourceCols === config.targetCols
  ) {
    warnings.push("Target array equals source array: no reservoir for rearrangement.");
  }
  if (expectedAtoms < targetCells) {
    warnings.push(
      `Expected atoms (${expectedAtoms.toFixed(1)}) < target cells (${targetCells}); high failure probability.`,
    );
  }
  const warningText = warnings.length ? `\n${warnings.join(" ")}` : "";

  if (stage === "mot") {
    return `MOT on. Press Run shot: ODT array on → wait ${Math.round(
      config.loadWaitMs,
    )} ms → MOT off. Target array ${config.targetRows}×${config.targetCols}.${warningText}`;
  }
  if (stage === "reset") return "Resetting: release atoms, reload MOT.";
  if (stage === "load") {
    return `MOT on + ODT array on. Loading atoms for ${Math.round(
      config.loadWaitMs,
    )} ms; then MOT off.${warningText}`;
  }
  if (stage === "image") {
    return `MOT off. Array image: ${sourceAtomCount}/${
      config.sourceRows * config.sourceCols
    } sites loaded (per-site p = ${Math.round(
      config.loadProbability * 100,
    )}%; seed 0x${lastSeed.toString(16).padStart(8, "0")}).`;
  }
  if (stage === "rearrange") {
    if (rearrangeTotal === 0) {
      return "Rearrangement: no AOD moves needed for this shot.";
    }
    return `Rearranging one atom at a time: move ${rearrangeIndex}/${rearrangeTotal} into the target array (${config.targetRows}×${config.targetCols}).`;
  }
  if (stage === "spinPrep") {
    return "Target array ready. Global optical pumping: all target atoms in |0>.";
  }
  if (stage === "rydbergPrep") {
    return `Local π gate on start ${formatCell(
      config,
      config.startIndex,
    )}; preparing one Rydberg excitation (single-qubit gate).`;
  }
  if (stage === "evolve") {
    return `Evolving single-excitation Rydberg walk: T = ${config.T_us.toFixed(
      1,
    )} µs, J = ${config.J_MHz.toFixed(1)} MHz.`;
  }
  if (stage === "measure") {
    return "Measuring one site by state-selective fluorescence.";
  }
  if (stage === "result") {
    if (!result) return "Shot complete.";
    if (result.failed) {
      return `Shot failed: target array ${result.targetFilled}/${result.targetTotal} (${result.reason}). Next shot will reset and reload.`;
    }
    if (result.measuredIndex === undefined) return "Shot complete.";
    return `Measured ${formatCell(config, result.measuredIndex)}; goal ${formatCell(
      config,
      result.goalIndex,
    )}. ${result.win ? "WIN" : "LOSE"}.`;
  }
  return "";
}

function syncInputs() {
  normalizeGateQubits();
  dom.experimentSelect.value = experiment;
  populateGateSelect(dom.gateControlSelect, gateControlIndex);
  populateGateSelect(dom.gateTargetSelect, gateTargetIndex);
  dom.sourceRowsInput.value = String(config.sourceRows);
  dom.sourceColsInput.value = String(config.sourceCols);
  dom.targetRowsInput.value = String(config.targetRows);
  dom.targetColsInput.value = String(config.targetCols);
  dom.loadProbability.value = String(config.loadProbability);
  dom.loadProbabilityOut.textContent = `${Math.round(config.loadProbability * 100)}%`;
  dom.loadWaitMs.value = String(config.loadWaitMs);
  dom.loadWaitOut.textContent = `${Math.round(config.loadWaitMs)} ms`;
  dom.moveLoss.value = String(config.moveLoss);
  dom.moveLossOut.textContent = `${(config.moveLoss * 100).toFixed(1)}%/move`;
  dom.readoutError.value = String(config.readoutError);
  dom.readoutErrorOut.textContent = `${(config.readoutError * 100).toFixed(1)}%`;
  dom.walkT.value = String(config.T_us);
  dom.walkTOut.textContent = `${config.T_us.toFixed(1)} µs`;
  dom.playerT.value = String(config.T_us);
  dom.playerTOut.textContent = `${config.T_us.toFixed(1)} µs`;
  dom.walkJ.value = String(config.J_MHz);
  dom.walkJOut.textContent = `${config.J_MHz.toFixed(1)} MHz`;
  dom.walkT2.value = String(config.walkT2Us);
  dom.walkT2Out.textContent = `${config.walkT2Us.toFixed(0)} µs`;
  dom.walkT2Spread.value = String(config.walkT2Spread);
  dom.walkT2SpreadOut.textContent = `${Math.round(config.walkT2Spread * 100)}%`;
  dom.walkTwinToggle.checked = walkTwin;
  dom.walkTwinSection.hidden = !walkTwin;
  dom.overlayToggle.checked = overlay;
  dom.stateToggle.checked = stateOverlay;
  syncPulseInputs();

  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.classList.toggle("active", button.dataset.tool === tool);
  });
  dom.playerTab.classList.toggle("active", mode === "player");
  dom.programTab.classList.toggle("active", mode === "program");
  dom.bCollapseMode.value = bCollapseMode;
  dom.bMode.value = bMode;
  dom.chshMode.value = chshMode;
  dom.chshRounds.value = String(chshRounds);
  dom.chshRoundsOut.textContent = String(chshRounds);
  dom.bb84Rounds.value = String(bb84Rounds);
  dom.bb84RoundsOut.textContent = String(bb84Rounds);
  dom.bb84Eve.checked = bb84Eve;
  dom.battleshipMode.value = battleshipMode;
  dom.calculatorA.value = String(calculatorA);
  dom.calculatorB.value = String(calculatorB);
  dom.calculatorOp.value = calculatorOp;
  dom.calculatorMode.value = calculatorMode;
  dom.calculatorPrep.value = calculatorPrep;
  dom.calculatorNoise.checked = calculatorNoise;
  dom.calculatorShots.value = String(calculatorShots);
  dom.calculatorT1.value = String(calculatorT1Us);
  dom.calculatorT2.value = String(calculatorT2Us);
  dom.calculatorGateTime.value = String(calculatorGateTimeUs);
  dom.calculatorReadout.value = String(calculatorReadoutError);
}

function updateCameraHUD() {
  dom.cameraTitle.textContent = motOn ? "MOT camera" : "Array camera";
  dom.cameraHudStage.textContent = STAGE_LABELS[stage] ?? stage;
  dom.cameraHudClock.textContent =
    stage === "load"
      ? `${Math.round(cameraClock)} ms`
      : stage === "rearrange"
        ? `move ${rearrangeIndex}/${rearrangeTotal}`
        : stage === "gate"
          ? `step ${gateStep + 1}/${BELL_CIRCUIT.length}`
        : stage === "evolve"
          ? `T = ${config.T_us.toFixed(1)} µs`
          : stage === "calculatorGate"
            ? `gate ${calculatorGateIndex}/${calculatorProgram.length}`
            : stage === "calculatorMeasure"
              ? "readout"
              : stage === "small"
                ? `gate ${smallGateIndex}/${smallProgram.length}`
              : stage === "smallMeasure"
                  ? "readout"
                  : stage === "surfaceMeasure"
                    ? `check ${surfaceCheckProgress}/8`
          : "t = —";
  dom.cameraProgress.style.width =
    stage === "load" || stage === "rearrange" ? `${progress * 100}%` : "0%";
  dom.cameraProgressText.textContent =
    stage === "load"
      ? `${Math.round(cameraClock)} / ${Math.round(config.loadWaitMs)} ms`
      : stage === "rearrange"
        ? `${rearrangeIndex} / ${rearrangeTotal} atoms`
        : "";
  dom.cameraStatus.textContent = cameraStatusText();
}

function updateLabels() {
  dom.shotCount.textContent = String(shot);
  dom.stagePill.textContent = STAGE_LABELS[stage] ?? stage;
  dom.gameStatus.textContent = gameStatusText();
  dom.playerControls.hidden = mode !== "player";
  dom.programControls.hidden = mode !== "program";
  dom.aPanel.hidden = experiment !== "walk";
  dom.gatePanel.hidden = experiment !== "gate";
  dom.bPanel.hidden = experiment !== "b";
  dom.chshPanel.hidden = experiment !== "chsh";
  dom.bb84Panel.hidden = experiment !== "bb84";
  dom.battleshipPanel.hidden = experiment !== "battleship";
  dom.calculatorPanel.hidden = experiment !== "calculator";
  dom.smallPanel.hidden = experiment !== "density";
  dom.surfacePanel.hidden = experiment !== "surface";

  if (experiment === "b") {
    if (running) {
      dom.runButton.textContent = "Running…";
      dom.runButton.disabled = true;
    } else if (bActive) {
      dom.runButton.textContent = bCurrentGameOver() ? "New game" : "Game in progress";
      dom.runButton.disabled = !bCurrentGameOver();
    } else {
      dom.runButton.textContent = "Start game";
      dom.runButton.disabled = false;
    }
  } else if (experiment === "battleship") {
    if (running) {
      dom.runButton.textContent = "Running…";
      dom.runButton.disabled = true;
    } else if (battleshipActive) {
      dom.runButton.textContent = battleshipGame.gameOver ? "New game" : "Game in progress";
      dom.runButton.disabled = !battleshipGame.gameOver;
    } else {
      dom.runButton.textContent = "Start game";
      dom.runButton.disabled = false;
    }
  } else if (experiment === "calculator") {
    dom.runButton.textContent = running
      ? "Computing…"
      : stage === "result"
        ? "Compute again"
        : "Compute";
    dom.runButton.disabled = running;
  } else if (experiment === "density") {
    dom.runButton.textContent = running
      ? "Computing…"
      : stage === "result"
        ? "Compute again"
        : "Compute density";
    dom.runButton.disabled = running;
  } else if (experiment === "surface") {
    dom.runButton.textContent = running
      ? "Decoding…"
      : stage === "result"
        ? "Decode again"
        : "Measure & decode";
    dom.runButton.disabled = running;
  } else {
    dom.runButton.textContent = running
      ? "Running…"
      : stage === "result"
        ? "Next shot"
        : "Run shot";
    dom.runButton.disabled = running;
  }
}

function updateBoard() {
  const cellCount = config.targetRows * config.targetCols;
  dom.gameBoard.style.setProperty("--cols", String(config.targetCols));
  dom.gameBoard.replaceChildren();

  for (let index = 0; index < cellCount; index += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cell";
    button.dataset.cell = String(index);
    button.setAttribute("aria-label", `cell ${formatCell(config, index)}`);
    button.disabled = running;

    if (config.startIndex === index) button.classList.add("start");
    if (config.goalIndex === index) button.classList.add("goal");
    if (config.walls.includes(index)) button.classList.add("wall");
    if (measurement && measurement.detectedIndex === index) button.classList.add("measured");
    if (result && !result.failed && result.measuredIndex === index) {
      button.classList.add(result.win ? "win" : "lose");
    }

    if (mode === "program" && !config.walls.includes(index)) {
      const probability = walk.probabilities[index] ?? 0;
      button.style.backgroundColor = `rgba(62, 157, 255, ${Math.min(
        0.82,
        probability * 0.95,
      ).toFixed(3)})`;
      button.title = `P = ${(probability * 100).toFixed(1)}%`;
    }

    dom.gameBoard.appendChild(button);
  }
}

function updateProgramText() {
  const wallText = config.walls.length
    ? config.walls.map((wall) => formatCell(config, wall)).join(", ")
    : "(none)";
  const expectedAtoms = (
    config.sourceRows *
    config.sourceCols *
    config.loadProbability
  ).toFixed(1);

  dom.programText.textContent = [
    "# A — single-excitation continuous-time walk",
    `MOT: ON (cloud); ODT array: ${config.sourceRows}×${config.sourceCols}; per-site p = ${(
      config.loadProbability * 100
    ).toFixed(0)}% (independent)`,
    `ODT on → wait ${Math.round(config.loadWaitMs)} ms → MOT off`,
    `image → occupancy (expected ${expectedAtoms} atoms)`,
    `rearrange → target array ${config.targetRows}×${config.targetCols} (centered); one atom per move; loss ${(
      config.moveLoss * 100
    ).toFixed(1)}%/move`,
    "spin prep: global optical pumping; all target atoms in |0>",
    `Rydberg π gate: local π pulse on start ${formatCell(
      config,
      config.startIndex,
    )}; one Rydberg excitation (single-qubit gate)`,
    `H = J Σ_<ij>(|i><j| + h.c.) + Σ_walls Δ|i><i|; walls = ${wallText}`,
    `evolve: T = ${config.T_us.toFixed(1)} µs, J = ${config.J_MHz.toFixed(1)} MHz, T2 = ${config.walkT2Us.toFixed(0)} µs, site T2 spread = ${Math.round(config.walkT2Spread * 100)}%`,
    `measure: one site (readout error ${(config.readoutError * 100).toFixed(
      1,
    )}%); goal = ${formatCell(config, config.goalIndex)}`,
    `win if measured site == goal (${formatCell(config, config.goalIndex)})`,
    "reset: release atoms → MOT on → next shot",
  ].join("\n");
}

function updateWalkTwin() {
  dom.walkTwinSection.hidden = !walkTwin;
  if (!walkTwin) {
    dom.walkCompare.textContent = "";
    return;
  }
  const quantumHit = walk.probabilities[config.goalIndex] ?? 0;
  dom.walkCompare.textContent = `Goal probability — quantum ${(
    quantumHit * 100
  ).toFixed(1)}% · classical random walk ${(classicalWalk.hitProbability * 100).toFixed(
    1,
  )}%`;
  dom.classicalBoard.style.setProperty("--cols", String(config.targetCols));
  dom.classicalBoard.replaceChildren();
  for (let index = 0; index < config.targetRows * config.targetCols; index += 1) {
    const element = document.createElement("div");
    element.className = "cell";
    if (config.startIndex === index) element.classList.add("start");
    if (config.goalIndex === index) element.classList.add("goal");
    if (config.walls.includes(index)) element.classList.add("wall");
    const probability = classicalWalk.probabilities[index] ?? 0;
    if (!config.walls.includes(index)) {
      element.style.backgroundColor = `rgba(255, 170, 86, ${Math.min(
        0.82,
        probability * 0.95,
      ).toFixed(3)})`;
    }
    element.title = `Classical P = ${(probability * 100).toFixed(1)}%`;
    dom.classicalBoard.appendChild(element);
  }
}

function updatePlayerResult() {
  let text = `Wins ${wins} / Shots ${walkShots}`;
  if (stage === "result" && result) {
    if (result.failed) {
      text += "\nShot failed: target array incomplete.";
    } else if (result.measuredIndex === undefined) {
      text += "\nShot complete.";
    } else {
      text += `\nLast: ${result.win ? "WIN" : "LOSE"} — measured ${formatCell(
        config,
        result.measuredIndex,
      )} / goal ${formatCell(config, result.goalIndex)}`;
    }
  }
  dom.playerResult.textContent = text;
}

function setControlsDisabled() {
  document.querySelectorAll("input, select, button[data-tool]").forEach((element) => {
    element.disabled = running;
  });
  if (!running && experiment === "calculator" && calculatorMode === "quantum") {
    dom.calculatorA.disabled = true;
  }
  if (!running && experiment === "calculator" && calculatorMode !== "quantum") {
    dom.calculatorPrep.disabled = true;
  }
}

function renderAll() {
  syncInputs();
  updateLabels();
  updateCameraHUD();
  updateBoard();
  updateWalkTwin();
  updateProgramText();
  updatePlayerResult();
  updateGateLabUI();
  updateBUI();
  updateChshUI();
  updateBb84UI();
  updateBattleshipUI();
  updateCalculatorUI();
  updateSmallUI();
  updateSurfaceUI();
  setControlsDisabled();
}

function resetToMOT() {
  logOperation("MOT on — release atoms and reset the array.");
  stage = "mot";
  motOn = true;
  odtOn = false;
  occupancy = emptyOccupancy();
  movingAtoms = [];
  measurement = null;
  result = null;
  progress = 0;
  cameraClock = 0;
  sourceAtomCount = 0;
  rearrangeIndex = 0;
  rearrangeTotal = 0;
  excitedIndex = null;
  gateIndex = null;
  gateActive = false;
  pumpActive = false;
  readoutActive = false;
  walkProbabilities = null;
  resetGateView();
  resetBGame();
  resetBattleshipGame();
  resetCalculatorState();
  chshStats = null;
  chshBellDensity = null;
  bb84Stats = null;
}

function applyConfig(patch) {
  if (running) return;
  const wasResult = stage === "result";
  config = normalizeConfig({ ...config, ...patch });
  if (wasResult) resetToMOT();
  normalizeGateQubits();
  walk = runWalk(config);
  classicalWalk = runClassicalWalk(config);
  renderAll();
}

function handleCellClick(index) {
  if (running) return;

  if (mode === "player") {
    if (index === config.startIndex || config.walls.includes(index)) return;
    applyConfig({ goalIndex: index });
    return;
  }

  if (tool === "start") {
    if (index === config.goalIndex) return;
    applyConfig({ startIndex: index });
    return;
  }
  if (tool === "goal") {
    if (index === config.startIndex) return;
    applyConfig({ goalIndex: index });
    return;
  }
  if (tool === "wall") {
    if (index === config.startIndex || index === config.goalIndex) return;
    const walls = new Set(config.walls);
    if (walls.has(index)) walls.delete(index);
    else walls.add(index);
    applyConfig({ walls: [...walls] });
  }
}

async function resetStageForNextShot() {
  stage = "reset";
  motOn = false;
  odtOn = false;
  occupancy = emptyOccupancy();
  movingAtoms = [];
  measurement = null;
  result = null;
  progress = 0;
  cameraClock = 0;
  sourceAtomCount = 0;
  rearrangeIndex = 0;
  rearrangeTotal = 0;
  excitedIndex = null;
  gateIndex = null;
  gateActive = false;
  pumpActive = false;
  readoutActive = false;
  walkProbabilities = null;
  resetGateView();
  resetBGame();
  resetBattleshipGame();
  resetCalculatorState();
  chshStats = null;
  chshBellDensity = null;
  bb84Stats = null;
  renderAll();
  await sleep(350);
  stage = "mot";
  motOn = true;
  renderAll();
  await sleep(450);
}

async function loadWait() {
  const milliseconds = config.loadWaitMs;
  const realDuration = Math.max(650, Math.min(1800, milliseconds * 4));
  progress = 0;
  cameraClock = 0;
  await animateFrame(realDuration, (fraction) => {
    progress = fraction;
    cameraClock = fraction * milliseconds;
    updateCameraHUD();
  });
  progress = 0;
  cameraClock = milliseconds;
  updateCameraHUD();
}

async function rearrangeArray(plan) {
  stage = "rearrange";
  rearrangeIndex = plan.moves.length > 0 ? 1 : 0;
  rearrangeTotal = plan.moves.length;
  movingAtoms = [];
  progress = 0;
  renderAll();

  for (let index = 0; index < plan.moves.length; index += 1) {
    const move = plan.moves[index];
    rearrangeIndex = index + 1;

    occupancy[move.sourceIndex] = false;
    movingAtoms = [{ ...move, progress: 0 }];
    progress = index / plan.moves.length;
    renderAll();

    const duration = Math.max(360, Math.min(900, 360 + move.distance * 60));
    await animateFrame(duration, (fraction) => {
      movingAtoms[0].progress = fraction;
      progress = (index + fraction) / plan.moves.length;
      updateCameraHUD();
    });

    if (!move.lost) occupancy[move.targetSourceIndex] = true;
    logOperation(
      `AOD move ${rearrangeIndex}/${rearrangeTotal}: source ${move.sourceIndex + 1} → target ${
        move.targetSourceIndex + 1
      }${move.lost ? " (LOST)" : ""}.`,
    );
    movingAtoms = [];
    renderAll();
    await sleep(140);
  }

  occupancy = plan.finalOccupancy;
  movingAtoms = [];
  progress = 0;
  renderAll();
}

async function runShot() {
  if (running) return;
  if (experiment === "b" && bActive && !bCurrentGameOver()) return;
  if (
    experiment === "battleship" &&
    battleshipActive &&
    battleshipGame &&
    !battleshipGame.gameOver
  ) {
    return;
  }
  if (experiment === "calculator") {
    await runCalculatorShot();
    return;
  }
  if (experiment === "density") {
    await runSmallDensityShot();
    return;
  }
  if (experiment === "surface") {
    await runSurfaceDecode();
    return;
  }
  running = true;
  renderAll();

  if (stage === "result") {
    await resetStageForNextShot();
  } else if (stage !== "mot") {
    resetToMOT();
  }

  shot += 1;
  logOperation(`Shot ${shot} — start (${experiment}).`);
  if (experiment === "walk") walkShots += 1;
  excitedIndex = null;
  gateIndex = null;
  gateActive = false;
  pumpActive = false;
  readoutActive = false;
  walkProbabilities = null;
  resetGateView();
  resetBGame();

  if (!motOn) {
    stage = "mot";
    motOn = true;
    renderAll();
    await sleep(450);
  }

  await sleep(250);

  odtOn = true;
  stage = "load";
  progress = 0;
  cameraClock = 0;
  renderAll();
  await loadWait();
  logOperation(`ODT array on; load wait ${Math.round(config.loadWaitMs)} ms; MOT off.`);

  motOn = false;
  stage = "image";
  lastSeed = seedForShot(shot);
  const random = mulberry32(lastSeed);
  occupancy = sampleOccupancy(config, random);
  sourceAtomCount = countOccupied(occupancy);
  logOperation(
    `Array image: ${sourceAtomCount}/${config.sourceRows * config.sourceCols} atoms detected (seed 0x${lastSeed
      .toString(16)
      .padStart(8, "0")}).`,
  );
  renderAll();
  await sleep(320);

  const plan = planRearrangement(config, occupancy, random);
  await rearrangeArray(plan);

  if (!plan.ok) {
    result = {
      failed: true,
      reason: plan.reason,
      targetFilled: plan.targetFilled,
      targetTotal: plan.targetTotal,
    };
    stage = "result";
    running = false;
    renderAll();
    return;
  }
  logOperation(`Rearrangement ready: target ${plan.targetFilled}/${plan.targetTotal}.`);

  if (experiment === "gate") {
    await runGateLab(random);
    return;
  }
  if (experiment === "b") {
    await startBGame();
    return;
  }
  if (experiment === "chsh") {
    await runChsh(random);
    return;
  }
  if (experiment === "bb84") {
    await runBb84(random);
    return;
  }
  if (experiment === "battleship") {
    await startBattleshipGame(random);
    return;
  }

  stage = "spinPrep";
  measurement = null;
  pumpActive = true;
  renderAll();
  await sleep(450);

  pumpActive = false;
  logOperation("Global spin preparation: target atoms optically pumped to |0>.");
  stage = "rydbergPrep";
  gateIndex = config.startIndex;
  gateActive = true;
  renderAll();
  await sleep(350);

  gateActive = false;
  excitedIndex = config.startIndex;
  logOperation(`Local π gate on ${formatCell(config, config.startIndex)}: one Rydberg excitation.`);
  renderAll();
  await sleep(250);

  stage = "evolve";
  logOperation(`Walk evolution: T = ${config.T_us.toFixed(1)} µs, J = ${config.J_MHz.toFixed(1)} MHz.`);
  excitedIndex = null;
  const evolveFrames = buildEvolveFrames();
  walkProbabilities = evolveFrames[0];
  renderAll();
  await animateFrame(800, (fraction) => {
    const frameIndex = Math.min(
      evolveFrames.length - 1,
      Math.floor(fraction * evolveFrames.length),
    );
    walkProbabilities = evolveFrames[frameIndex];
  });
  walkProbabilities = walk.probabilities;
  renderAll();

  const measured = sampleIndex(walk.probabilities, random);
  let detected = measured;
  if (random() < config.readoutError) {
    detected = sampleOtherIndex(walk.probabilities.length, measured, random);
  }
  measurement = { trueIndex: measured, detectedIndex: detected };
  walkProbabilities = null;
  excitedIndex = null;
  stage = "measure";
  readoutActive = true;
  logOperation(
    `Readout: true ${formatCell(config, measured)}; detected ${formatCell(config, detected)} (readout error ${(
      config.readoutError * 100
    ).toFixed(1)}%).`,
  );
  renderAll();
  await sleep(550);
  readoutActive = false;

  result = {
    failed: false,
    measuredIndex: detected,
    trueIndex: measured,
    goalIndex: config.goalIndex,
    win: detected === config.goalIndex,
  };
  if (result.win) wins += 1;
  stage = "result";
  running = false;
  renderAll();
}

async function runGateLab(random) {
  normalizeGateQubits();
  result = null;
  measurement = null;
  resetGateView();
  stage = "spinPrep";
  pumpActive = true;
  renderAll();
  await sleep(450);
  pumpActive = false;

  stage = "gate";
  for (let index = 0; index < BELL_CIRCUIT.length; index += 1) {
    const step = BELL_CIRCUIT[index];
    gateStep = index;
    if (step.type === "CZ") {
      gateAddressingIndexes = [gateControlIndex, gateTargetIndex];
      gateBlockadePair = [gateControlIndex, gateTargetIndex];
      gateExcitedIndexes = [gateControlIndex, gateTargetIndex];
      gateProbabilitiesArray = null;
    } else {
      const addressed = step.qubit === 0 ? gateControlIndex : gateTargetIndex;
      gateAddressingIndexes = [addressed];
      gateBlockadePair = null;
      gateExcitedIndexes = [];
    }
    if (pulseConfig.enabled) {
      if (step.type === "H") {
        gateState = applyHadamardRegisterPulseDensity(
          gateState,
          step.qubit,
          pulseConfig,
        );
      } else {
        gateState = applyCZPulseDensity(gateState, pulseConfig);
      }
    } else {
      gateState =
        step.type === "H"
          ? idealHadamardRegisterDensity(gateState, step.qubit)
          : idealCZDensity(gateState);
    }
    if (step.type !== "CZ") gateProbabilitiesArray = buildGateProbabilityArray();
    gateEntangledPair = null;
    logOperation(`Gate lab ${step.label} (${gateStep + 1}/${BELL_CIRCUIT.length}).`);
    renderAll();
    await sleep(step.type === "CZ" ? 600 : 360);
  }

  gateAddressingIndexes = [];
  gateBlockadePair = null;
  gateExcitedIndexes = [];
  gateProbabilitiesArray = buildGateProbabilityArray();
  gateEntangledPair = [gateControlIndex, gateTargetIndex];
  renderAll();
  await sleep(300);

  const measurementResult = measureDensity(gateState, random);
  const measuredBits = [
    (measurementResult.index >> 1) & 1,
    measurementResult.index & 1,
  ];
  gateState = measurementResult.density;
  gateMeasurement = { ...measurementResult, bits: measuredBits };
  gateMeasuredIndexes = [];
  if (measuredBits[0] === 1) gateMeasuredIndexes.push(gateControlIndex);
  if (measuredBits[1] === 1) gateMeasuredIndexes.push(gateTargetIndex);
  gateCounts[measurementResult.index] += 1;
  gateProbabilitiesArray = null;
  gateEntangledPair = null;
  stage = "measure";
  readoutActive = true;
  renderAll();
  await sleep(550);
  readoutActive = false;
  stage = "result";
  running = false;
  renderAll();
}

function setMode(nextMode) {
  mode = nextMode;
  renderAll();
}

function setExperiment(nextExperiment) {
  if (running || bBusy) {
    syncInputs();
    return;
  }
  experiment = nextExperiment;
  if (experiment === "surface") {
    config = normalizeConfig({
      ...config,
      sourceRows: 8,
      sourceCols: 8,
      targetRows: 4,
      targetCols: 4,
    });
    // A 5x5 target is needed for the 9 data + 8 ancilla patch; the normal
    // target-size clamp is 4x4, so lift it only inside the code-level mode.
    config.targetRows = 5;
    config.targetCols = 5;
    walk = runWalk(config);
    classicalWalk = runClassicalWalk(config);
  } else if (
    experiment === "b" ||
    experiment === "battleship" ||
    experiment === "calculator" ||
    experiment === "density"
  ) {
    config = normalizeConfig({ ...config, targetRows: 4, targetCols: 4 });
    walk = runWalk(config);
    classicalWalk = runClassicalWalk(config);
  }
  resetToMOT();
  if (experiment === "calculator") prepareCalculatorArray();
  if (experiment === "density") prepareSmallArray();
  if (experiment === "surface") prepareSurfaceArray();
  if (experiment === "gate") gateCounts = [0, 0, 0, 0];
  renderAll();
}

function handleGateQubitChange() {
  if (running) return;
  gateControlIndex = Number(dom.gateControlSelect.value);
  gateTargetIndex = Number(dom.gateTargetSelect.value);
  const count = gateCellCount();
  if (gateControlIndex === gateTargetIndex) {
    gateTargetIndex = (gateControlIndex + 1) % count;
  }
  if (stage === "result") resetToMOT();
  resetGateView();
  gateCounts = [0, 0, 0, 0];
  renderAll();
}

function buildCameraSnapshot() {
  const common = {
    config,
    occupancy,
    motOn,
    odtOn,
    movingAtoms,
    showOverlay: overlay,
    stateOverlay,
    pumpActive,
    readoutActive,
  };

  if (experiment === "surface") {
    const errors = surfaceStateErrors(surfaceState);
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: errors.x
        .map((value, index) => (value || errors.z[index] ? SURFACE_DATA_POSITIONS[index] : -1))
        .filter((index) => index >= 0),
      gateIndexes: [
        ...new Set([
          ...surfaceSyndromePositions(surfaceSyndrome),
          ...(surfaceActiveCheckPosition === null ? [] : [surfaceActiveCheckPosition]),
        ]),
      ],
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: [],
      activeQubits: SURFACE_ACTIVE_TARGETS,
      qubitLabels: SURFACE_QUBIT_LABELS,
      walkProbabilities: new Array(config.targetRows * config.targetCols).fill(0),
    };
  }

  if (experiment === "density") {
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: [],
      gateIndexes: smallCurrentGate ? smallGateTargets(smallCurrentGate) : [],
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: [],
      activeQubits: SMALL_ACTIVE_TARGETS,
      qubitLabels: SMALL_QUBIT_LABELS,
      walkProbabilities: (() => {
        const probabilities = new Array(config.targetRows * config.targetCols).fill(0);
        if (smallDensity) {
          for (const target of SMALL_ACTIVE_TARGETS) {
            probabilities[target] = smallQubitProbabilityOne(smallDensity, target);
          }
        }
        return probabilities;
      })(),
    };
  }

  if (experiment === "calculator") {
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: [],
      gateIndexes: calculatorCurrentGate
        ? calculatorGateTargets(calculatorCurrentGate)
        : [],
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: [],
      activeQubits: CALCULATOR_ACTIVE_TARGETS,
      qubitLabels: CALCULATOR_QUBIT_LABELS,
      walkProbabilities: (() => {
        const probabilities = new Array(config.targetRows * config.targetCols).fill(0);
        for (const target of CALCULATOR_ACTIVE_TARGETS) {
          probabilities[target] = calculatorQubitProbabilityOne(calculatorState, target);
        }
        return probabilities;
      })(),
    };
  }

  if (experiment === "gate" || experiment === "chsh") {
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: gateExcitedIndexes,
      gateIndexes: gateAddressingIndexes,
      blockadePair: gateBlockadePair,
      entangledPair: gateEntangledPair,
      measuredIndexes: gateMeasuredIndexes,
      activeQubits: [gateControlIndex, gateTargetIndex],
      walkProbabilities: gateProbabilitiesArray,
    };
  }

  if (experiment === "bb84") {
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: [],
      gateIndexes: [],
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: [],
      activeQubits: [0],
      walkProbabilities: null,
    };
  }

  if (experiment === "battleship") {
    const pair = battleshipGame?.pair ?? [];
    const count = config.targetRows * config.targetCols;
    const probabilities = new Array(count).fill(0);
    if (battleshipGame && battleshipMode === "quantum") {
      probabilities[pair[0]] = battleshipGame.shipDensity[0][0][0];
      probabilities[pair[1]] = battleshipGame.shipDensity[1][1][0];
    }
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: [],
      gateIndexes: [],
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: [],
      activeQubits: pair,
      walkProbabilities: probabilities,
    };
  }

  if (experiment === "b") {
    return {
      ...common,
      measurement: null,
      excitedIndex: null,
      gateIndex: null,
      gateActive: false,
      excitedIndexes: [],
      gateIndexes: bAddressingIndexes,
      blockadePair: null,
      entangledPair: null,
      measuredIndexes: bMeasuredIndexes,
      activeQubits: bMoveCells(),
      walkProbabilities: bProbabilitiesArray(),
    };
  }

  return {
    ...common,
    measurement,
    excitedIndex,
    gateIndex,
    gateActive,
    excitedIndexes: excitedIndex === null ? [] : [excitedIndex],
    gateIndexes: gateActive && gateIndex !== null ? [gateIndex] : [],
    blockadePair: null,
    entangledPair: null,
    measuredIndexes: measurement ? [measurement.trueIndex] : [],
    activeQubits: null,
    walkProbabilities,
  };
}

function bindNumberInput(input, key) {
  input.addEventListener("input", () => {
    applyConfig({ [key]: Number(input.value) });
  });
}

function bindRangeInput(input, key) {
  input.addEventListener("input", () => {
    applyConfig({ [key]: Number(input.value) });
  });
}

function bindPulseNumberInput(input, key) {
  input.addEventListener("change", () => {
    applyPulseConfig({ [key]: Number(input.value) });
  });
}

function init() {
  occupancy = emptyOccupancy();
  logOperation("Session ready — waiting for the first experiment.");
  camera.resize();
  window.addEventListener("resize", () => camera.resize());

  dom.runButton.addEventListener("click", () => {
    void runShot();
  });
  dom.terminalClear.addEventListener("click", () => {
    terminalLines = [];
    updateTerminalUI();
  });
  dom.overlayToggle.addEventListener("change", () => {
    overlay = dom.overlayToggle.checked;
  });
  dom.stateToggle.addEventListener("change", () => {
    stateOverlay = dom.stateToggle.checked;
  });
  dom.playerTab.addEventListener("click", () => setMode("player"));
  dom.programTab.addEventListener("click", () => setMode("program"));
  dom.experimentSelect.addEventListener("change", () => {
    setExperiment(dom.experimentSelect.value);
  });
  dom.gateControlSelect.addEventListener("change", handleGateQubitChange);
  dom.gateTargetSelect.addEventListener("change", handleGateQubitChange);
  dom.gameBoard.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-cell]");
    if (!button) return;
    handleCellClick(Number(button.dataset.cell));
  });
  dom.bBoard.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-cell]");
    if (!button) return;
    handleBCellClick(Number(button.dataset.cell));
  });
  dom.battleshipBoard.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-cell]");
    if (!button) return;
    handleBattleshipCellClick(Number(button.dataset.cell));
  });
  dom.bChoice0.addEventListener("click", () => {
    void chooseBCollapse(0);
  });
  dom.bChoice1.addEventListener("click", () => {
    void chooseBCollapse(1);
  });
  dom.bCollapseMode.addEventListener("change", () => {
    bCollapseMode = dom.bCollapseMode.value;
    if (bActive && bGame.pendingCollapse && bCollapseMode === "born" && !bBusy) {
      void runBBornCollapse();
    } else {
      renderAll();
    }
  });
  dom.bMode.addEventListener("change", () => {
    if (running || bBusy) {
      dom.bMode.value = bMode;
      return;
    }
    bMode = dom.bMode.value;
    if (bActive) resetToMOT();
    else resetBGame();
    renderAll();
  });
  dom.walkTwinToggle.addEventListener("change", () => {
    walkTwin = dom.walkTwinToggle.checked;
    renderAll();
  });
  dom.chshMode.addEventListener("change", () => {
    if (running) {
      dom.chshMode.value = chshMode;
      return;
    }
    chshMode = dom.chshMode.value;
    chshStats = null;
    chshBellDensity = null;
    renderAll();
  });
  dom.chshRounds.addEventListener("change", () => {
    chshRounds = Math.min(
      5000,
      Math.max(1, Math.round(Number(dom.chshRounds.value) || 1000)),
    );
    chshStats = null;
    chshBellDensity = null;
    renderAll();
  });
  dom.chshStep.addEventListener("click", runChshSingle);
  dom.bb84Rounds.addEventListener("change", () => {
    bb84Rounds = Math.min(
      10000,
      Math.max(1, Math.round(Number(dom.bb84Rounds.value) || 1000)),
    );
    bb84Stats = null;
    renderAll();
  });
  dom.bb84Eve.addEventListener("change", () => {
    bb84Eve = dom.bb84Eve.checked;
    bb84Stats = null;
    renderAll();
  });
  dom.bb84Step.addEventListener("click", runBb84Single);
  dom.battleshipMode.addEventListener("change", () => {
    if (running || battleshipActive) {
      dom.battleshipMode.value = battleshipMode;
      return;
    }
    battleshipMode = dom.battleshipMode.value;
    resetBattleshipGame();
    renderAll();
  });
  const readCalculatorInputs = () => {
    if (running) return;
    calculatorA = Math.min(10, Math.max(0, Math.round(Number(dom.calculatorA.value) || 0)));
    calculatorB = Math.min(10, Math.max(0, Math.round(Number(dom.calculatorB.value) || 0)));
    calculatorOp = dom.calculatorOp.value === "-" ? "-" : "+";
    calculatorMode = dom.calculatorMode.value === "quantum" ? "quantum" : "classical";
    calculatorPrep =
      dom.calculatorPrep.value === "postselected10"
        ? "postselected10"
        : dom.calculatorPrep.value === "deterministic10"
          ? "deterministic10"
          : "h";
    resetCalculatorComputation();
  };
  dom.calculatorA.addEventListener("change", readCalculatorInputs);
  dom.calculatorB.addEventListener("change", readCalculatorInputs);
  dom.calculatorOp.addEventListener("change", readCalculatorInputs);
  dom.calculatorMode.addEventListener("change", readCalculatorInputs);
  dom.calculatorPrep.addEventListener("change", readCalculatorInputs);
  const readCalculatorNoiseInputs = () => {
    if (running) return;
    calculatorNoise = dom.calculatorNoise.checked;
    calculatorShots = Math.min(256, Math.max(1, Math.round(Number(dom.calculatorShots.value) || 32)));
    calculatorT1Us = Math.min(100000, Math.max(1, Number(dom.calculatorT1.value) || 10000));
    calculatorT2Us = Math.min(50000, Math.max(1, Number(dom.calculatorT2.value) || 5000));
    calculatorGateTimeUs = Math.min(5, Math.max(0.01, Number(dom.calculatorGateTime.value) || 0.2));
    calculatorReadoutError = Math.min(0.3, Math.max(0, Number(dom.calculatorReadout.value) || 0.01));
    resetCalculatorComputation();
  };
  dom.calculatorNoise.addEventListener("change", readCalculatorNoiseInputs);
  dom.calculatorShots.addEventListener("change", readCalculatorNoiseInputs);
  dom.calculatorT1.addEventListener("change", readCalculatorNoiseInputs);
  dom.calculatorT2.addEventListener("change", readCalculatorNoiseInputs);
  dom.calculatorGateTime.addEventListener("change", readCalculatorNoiseInputs);
  dom.calculatorReadout.addEventListener("change", readCalculatorNoiseInputs);
  for (const input of [
    dom.smallA,
    dom.smallB,
    dom.smallOp,
    dom.smallNoise,
    dom.smallT1,
    dom.smallT2,
    dom.smallGateTime,
    dom.smallReadout,
  ]) {
    input.addEventListener("change", readSmallInputs);
  }
  dom.smallCompute.addEventListener("click", () => {
    runSmallDensityShot();
  });
  dom.surfacePauli.addEventListener("change", () => {
    surfacePauli = dom.surfacePauli.value === "Z" ? "Z" : "X";
  });
  dom.surfaceLogicalX.addEventListener("click", () => {
    if (running) return;
    injectSurfaceLogicalX(surfaceState);
    surfaceSyndrome = null;
    surfaceCorrection = null;
    surfaceReadout = null;
    logOperation("SURFACE inject logical X (top row) — zero syndrome expected.");
    renderAll();
  });
  dom.surfaceLogicalZ.addEventListener("click", () => {
    if (running) return;
    injectSurfaceLogicalZ(surfaceState);
    surfaceSyndrome = null;
    surfaceCorrection = null;
    surfaceReadout = null;
    logOperation("SURFACE inject logical Z (left column) — zero syndrome expected.");
    renderAll();
  });
  dom.surfaceMeasure.addEventListener("click", measureSurfaceForUI);
  dom.surfaceDecode.addEventListener("click", decodeSurfaceForUI);
  dom.surfaceReset.addEventListener("click", () => {
    if (running) return;
    surfaceState = createSurfaceState();
    surfaceSyndrome = null;
    surfaceCorrection = null;
    surfaceReadout = null;
    surfaceActiveCheckPosition = null;
    surfaceCheckProgress = 0;
    stage = "surface";
    logOperation("SURFACE reset to logical |0_L>.");
    renderAll();
  });
  dom.calculatorCompute.addEventListener("click", () => {
    void runCalculatorShot();
  });
  dom.calculatorStep.addEventListener("click", () => {
    void stepCalculator();
  });

  bindNumberInput(dom.sourceRowsInput, "sourceRows");
  bindNumberInput(dom.sourceColsInput, "sourceCols");
  bindNumberInput(dom.targetRowsInput, "targetRows");
  bindNumberInput(dom.targetColsInput, "targetCols");
  bindRangeInput(dom.loadProbability, "loadProbability");
  bindRangeInput(dom.loadWaitMs, "loadWaitMs");
  bindRangeInput(dom.moveLoss, "moveLoss");
  bindRangeInput(dom.readoutError, "readoutError");
  bindRangeInput(dom.walkT, "T_us");
  bindRangeInput(dom.playerT, "T_us");
  bindRangeInput(dom.walkJ, "J_MHz");
  bindRangeInput(dom.walkT2, "walkT2Us");
  bindRangeInput(dom.walkT2Spread, "walkT2Spread");
  dom.pulseEnabled.addEventListener("change", () => {
    applyPulseConfig({ enabled: dom.pulseEnabled.checked });
  });
  dom.bPulseEnabled.addEventListener("change", () => {
    applyPulseConfig({ enabled: dom.bPulseEnabled.checked });
  });
  bindPulseNumberInput(dom.pulseOmega, "omegaMHz");
  bindPulseNumberInput(dom.pulseDetuning, "detuningMHz");
  bindPulseNumberInput(dom.pulseHDuration, "hDurationUs");
  bindPulseNumberInput(dom.pulseT1, "t1Us");
  bindPulseNumberInput(dom.pulseT2, "t2Us");
  bindPulseNumberInput(dom.pulseBlockade, "czBlockadeMHz");
  bindPulseNumberInput(dom.pulseRydbergLifetime, "rydbergLifetimeUs");

  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.addEventListener("click", () => {
      tool = button.dataset.tool;
      syncInputs();
    });
  });

  refreshPulseFidelities();
  renderAll();

  function cameraFrame() {
    camera.render(buildCameraSnapshot());
    window.requestAnimationFrame(cameraFrame);
  }
  window.requestAnimationFrame(cameraFrame);
}

init();
