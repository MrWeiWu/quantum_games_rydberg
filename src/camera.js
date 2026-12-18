import { targetRegion } from "./config.js";

export class CameraRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.pixelRatio = 1;
    this.noiseCanvas = this.createNoiseCanvas();
    this.resize = this.resize.bind(this);
  }

  createNoiseCanvas() {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 160;
    const context = canvas.getContext("2d");
    const image = context.createImageData(canvas.width, canvas.height);
    for (let index = 0; index < image.data.length; index += 4) {
      const value = Math.floor(Math.random() * 255);
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = Math.floor(Math.random() * 40);
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }

  resize() {
    const rectangle = this.canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rectangle.width || 600));
    const height = Math.max(280, Math.round(rectangle.height || width));
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.width = width;
    this.height = height;
    this.pixelRatio = ratio;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  render(snapshot) {
    if (!this.width) this.resize();
    const { context, width, height, pixelRatio } = this;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#01030a";
    context.fillRect(0, 0, width, height);

    if (snapshot.motOn) {
      this.drawMOTCloud(context, width, height);
    } else {
      this.drawArray(context, width, height, snapshot);
    }

    context.save();
    context.globalCompositeOperation = "screen";
    context.globalAlpha = 0.13;
    context.drawImage(this.noiseCanvas, 0, 0, width, height);
    context.restore();

    this.drawVignette(context, width, height);
  }

  drawMOTCloud(context, width, height) {
    const centerX = width * 0.5;
    const centerY = height * 0.49;
    const radius = Math.min(width, height) * 0.42;

    context.save();
    context.globalCompositeOperation = "lighter";

    const outer = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    outer.addColorStop(0, "rgba(255, 241, 214, 0.9)");
    outer.addColorStop(0.08, "rgba(255, 194, 118, 0.72)");
    outer.addColorStop(0.28, "rgba(255, 130, 58, 0.3)");
    outer.addColorStop(0.62, "rgba(190, 70, 24, 0.09)");
    outer.addColorStop(1, "rgba(40, 10, 4, 0)");
    context.fillStyle = outer;
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.fill();

    const core = context.createRadialGradient(
      centerX - radius * 0.05,
      centerY + radius * 0.04,
      0,
      centerX,
      centerY,
      radius * 0.42,
    );
    core.addColorStop(0, "rgba(255, 255, 245, 0.95)");
    core.addColorStop(0.35, "rgba(255, 225, 170, 0.5)");
    core.addColorStop(1, "rgba(255, 150, 70, 0)");
    context.fillStyle = core;
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.42, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }

  drawArray(context, width, height, snapshot) {
    const {
      config,
      occupancy,
      movingAtoms = [],
      measurement,
      measuredIndexes,
      showOverlay,
      stateOverlay = true,
    } = snapshot;
    const rows = config.sourceRows;
    const cols = config.sourceCols;
    const margin = Math.min(width, height) * 0.085;
    const pitch = Math.min((width - 2 * margin) / cols, (height - 2 * margin) / rows);
    const gridWidth = pitch * cols;
    const gridHeight = pitch * rows;
    const originX = (width - gridWidth) / 2;
    const originY = (height - gridHeight) / 2;
    const position = (row, col) => ({
      x: originX + pitch * (col + 0.5),
      y: originY + pitch * (row + 0.5),
    });
    const region = targetRegion(config);
    const targetIndexBySource = new Map(
      region.cells.map((cell) => [cell.sourceIndex, cell.targetIndex]),
    );
    const spotRadius = Math.max(1.7, pitch * 0.115);
    const targetCells = region.cells;
    const minRow = Math.min(...targetCells.map((cell) => cell.row));
    const maxRow = Math.max(...targetCells.map((cell) => cell.row));
    const minCol = Math.min(...targetCells.map((cell) => cell.col));
    const maxCol = Math.max(...targetCells.map((cell) => cell.col));
    const topLeft = position(minRow, minCol);
    const bottomRight = position(maxRow, maxCol);
    const targetRect = {
      x: topLeft.x - pitch / 2,
      y: topLeft.y - pitch / 2,
      width: bottomRight.x - topLeft.x + pitch,
      height: bottomRight.y - topLeft.y + pitch,
    };
    const measured =
      measuredIndexes ?? (measurement ? [measurement.trueIndex] : []);

    context.save();
    context.globalCompositeOperation = "lighter";

    if (showOverlay) {
      context.save();
      context.strokeStyle = "rgba(104, 204, 255, 0.45)";
      context.setLineDash([5, 5]);
      context.lineWidth = 1;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const { x, y } = position(row, col);
          context.strokeRect(x - pitch / 2, y - pitch / 2, pitch, pitch);
        }
      }
      context.restore();
      context.save();
      context.strokeStyle = "rgba(104, 204, 255, 0.8)";
      context.setLineDash([6, 4]);
      context.lineWidth = 1.4;
      context.strokeRect(
        targetRect.x,
        targetRect.y,
        targetRect.width,
        targetRect.height,
      );
      context.restore();
    }

    for (let sourceIndex = 0; sourceIndex < occupancy.length; sourceIndex += 1) {
      if (!occupancy[sourceIndex]) continue;
      const targetIndex = targetIndexBySource.get(sourceIndex);
      if (targetIndex !== undefined && measured.includes(targetIndex)) {
        continue;
      }
      const row = Math.floor(sourceIndex / cols);
      const col = sourceIndex % cols;
      const { x, y } = position(row, col);
      const brightness = 0.72 + 0.28 * (((sourceIndex * 37) % 11) / 10);
      this.drawSpot(context, x, y, spotRadius, brightness);
    }

    for (const atom of movingAtoms) {
      const destinationRow = atom.targetSourceRow ?? atom.targetRow;
      const destinationCol = atom.targetSourceCol ?? atom.targetCol;
      const row = atom.sourceRow + (destinationRow - atom.sourceRow) * atom.progress;
      const col = atom.sourceCol + (destinationCol - atom.sourceCol) * atom.progress;
      const x = originX + pitch * (col + 0.5);
      const y = originY + pitch * (row + 0.5);
      const fade = atom.lost ? Math.max(0, 1 - atom.progress) : 1;
      this.drawSpot(context, x, y, spotRadius, 0.95, fade);
    }

    if (stateOverlay) {
      this.drawStateOverlay(
        context,
        snapshot,
        region,
        position,
        pitch,
        spotRadius,
        targetRect,
      );
    }

    context.restore();
  }

  drawStateOverlay(context, snapshot, region, position, pitch, spotRadius, targetRect) {
    const {
      excitedIndex,
      excitedIndexes,
      walkProbabilities,
      gateIndex,
      gateActive,
      gateIndexes,
      pumpActive,
      readoutActive,
      blockadePair,
      entangledPair,
      activeQubits,
      qubitLabels,
    } = snapshot;
    const addressing = Array.isArray(gateIndexes)
      ? gateIndexes
      : gateActive && gateIndex !== null
        ? [gateIndex]
        : [];
    const excited = Array.isArray(excitedIndexes)
      ? excitedIndexes
      : excitedIndex !== null && excitedIndex !== undefined
        ? [excitedIndex]
        : [];

    context.save();
    context.globalCompositeOperation = "lighter";

    if (pumpActive) {
      const pump = context.createRadialGradient(
        targetRect.x + targetRect.width / 2,
        targetRect.y + targetRect.height / 2,
        0,
        targetRect.x + targetRect.width / 2,
        targetRect.y + targetRect.height / 2,
        Math.max(targetRect.width, targetRect.height) * 0.72,
      );
      pump.addColorStop(0, "rgba(70, 150, 255, 0.16)");
      pump.addColorStop(1, "rgba(70, 150, 255, 0)");
      context.fillStyle = pump;
      context.fillRect(targetRect.x, targetRect.y, targetRect.width, targetRect.height);
    }

    if (readoutActive) {
      const readout = context.createRadialGradient(
        targetRect.x + targetRect.width / 2,
        targetRect.y + targetRect.height / 2,
        0,
        targetRect.x + targetRect.width / 2,
        targetRect.y + targetRect.height / 2,
        Math.max(targetRect.width, targetRect.height) * 0.7,
      );
      readout.addColorStop(0, "rgba(190, 232, 255, 0.18)");
      readout.addColorStop(1, "rgba(190, 232, 255, 0)");
      context.fillStyle = readout;
      context.fillRect(targetRect.x, targetRect.y, targetRect.width, targetRect.height);
    }

    for (const cell of region.cells) {
      const { x, y } = position(cell.row, cell.col);

      if (walkProbabilities) {
        const probability = walkProbabilities[cell.targetIndex] ?? 0;
        if (probability > 0.004) {
          this.drawRydbergHalo(
            context,
            x,
            y,
            spotRadius,
            Math.min(1, 0.14 + Math.sqrt(probability)),
          );
        }
      } else if (excited.includes(cell.targetIndex)) {
        this.drawRydbergHalo(context, x, y, spotRadius, 1);
      }

      if (addressing.includes(cell.targetIndex)) {
        this.drawGateBeam(context, x, y, pitch, spotRadius);
      }

      if (activeQubits && activeQubits.includes(cell.targetIndex)) {
        const label = qubitLabels?.[cell.targetIndex] ?? `q${activeQubits.indexOf(cell.targetIndex)}`;
        this.drawActiveQubit(context, x, y, label, pitch, spotRadius);
      }
    }

    if (blockadePair) {
      this.drawBlockadePair(context, blockadePair, region, position, pitch);
    }

    if (entangledPair) {
      this.drawEntanglementLink(context, entangledPair, region, position, pitch);
    }

    context.restore();
  }

  drawActiveQubit(context, x, y, label, pitch, radius) {
    context.save();
    context.strokeStyle = "rgba(120, 220, 255, 0.62)";
    context.lineWidth = 1.1;
    context.beginPath();
    context.arc(x, y, Math.max(radius * 2.3, pitch * 0.33), 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "rgba(180, 235, 255, 0.92)";
    context.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    context.textAlign = "center";
    context.fillText(label, x, y - Math.max(radius * 3.2, pitch * 0.43));
    context.restore();
  }

  drawBlockadePair(context, pair, region, position, pitch) {
    const firstCell = region.cells.find((cell) => cell.targetIndex === pair[0]);
    const secondCell = region.cells.find((cell) => cell.targetIndex === pair[1]);
    if (!firstCell || !secondCell) return;
    const first = position(firstCell.row, firstCell.col);
    const second = position(secondCell.row, secondCell.col);
    const centerX = (first.x + second.x) / 2;
    const centerY = (first.y + second.y) / 2;
    const radius = Math.hypot(first.x - second.x, first.y - second.y) / 2 + pitch * 0.62;
    context.save();
    context.strokeStyle = "rgba(255, 205, 120, 0.5)";
    context.fillStyle = "rgba(255, 205, 120, 0.045)";
    context.setLineDash([5, 5]);
    context.lineWidth = 1.2;
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.restore();
  }

  drawEntanglementLink(context, pair, region, position, pitch) {
    const firstCell = region.cells.find((cell) => cell.targetIndex === pair[0]);
    const secondCell = region.cells.find((cell) => cell.targetIndex === pair[1]);
    if (!firstCell || !secondCell) return;
    const first = position(firstCell.row, firstCell.col);
    const second = position(secondCell.row, secondCell.col);
    context.save();
    context.globalCompositeOperation = "lighter";
    context.strokeStyle = "rgba(255, 128, 232, 0.18)";
    context.lineWidth = Math.max(5, pitch * 0.2);
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.stroke();
    context.strokeStyle = "rgba(255, 150, 240, 0.82)";
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.stroke();
    context.restore();
  }

  drawRydbergHalo(context, x, y, radius, alpha) {
    context.save();
    context.globalAlpha = alpha;
    const halo = context.createRadialGradient(x, y, 0, x, y, radius * 4.2);
    halo.addColorStop(0, "rgba(255, 220, 255, 0.95)");
    halo.addColorStop(0.18, "rgba(255, 130, 230, 0.75)");
    halo.addColorStop(0.5, "rgba(225, 75, 210, 0.26)");
    halo.addColorStop(1, "rgba(130, 30, 160, 0)");
    context.fillStyle = halo;
    context.beginPath();
    context.arc(x, y, radius * 4.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawGateBeam(context, x, y, pitch, radius) {
    context.save();
    const beam = context.createLinearGradient(x, 0, x, y);
    beam.addColorStop(0, "rgba(255, 220, 130, 0)");
    beam.addColorStop(0.55, "rgba(255, 220, 130, 0.1)");
    beam.addColorStop(1, "rgba(255, 235, 180, 0.48)");
    context.strokeStyle = beam;
    context.lineWidth = Math.max(2, pitch * 0.38);
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, y);
    context.stroke();

    context.strokeStyle = "rgba(255, 224, 150, 0.92)";
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(x, y, Math.max(radius * 2.4, pitch * 0.34), 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  drawSpot(context, x, y, radius, brightness = 1, alpha = 1) {
    context.save();
    context.globalAlpha = alpha;
    const halo = context.createRadialGradient(x, y, 0, x, y, radius * 3.1);
    halo.addColorStop(0, `rgba(235, 249, 255, ${0.92 * brightness})`);
    halo.addColorStop(0.18, `rgba(172, 224, 255, ${0.62 * brightness})`);
    halo.addColorStop(0.52, `rgba(86, 154, 255, ${0.17 * brightness})`);
    halo.addColorStop(1, "rgba(40, 90, 200, 0)");
    context.fillStyle = halo;
    context.beginPath();
    context.arc(x, y, radius * 3.1, 0, Math.PI * 2);
    context.fill();

    const core = context.createRadialGradient(x, y, 0, x, y, radius);
    core.addColorStop(0, `rgba(255, 255, 255, ${0.98 * brightness})`);
    core.addColorStop(1, `rgba(210, 238, 255, ${0.35 * brightness})`);
    context.fillStyle = core;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawVignette(context, width, height) {
    const gradient = context.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.2,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72,
    );
    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(0.72, "rgba(0, 0, 0, 0.12)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0.72)");
    context.save();
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.restore();
  }
}
