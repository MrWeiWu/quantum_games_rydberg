function neighbors(config, index) {
  const row = Math.floor(index / config.targetCols);
  const col = index % config.targetCols;
  const result = [];
  if (col > 0) result.push(index - 1);
  if (col + 1 < config.targetCols) result.push(index + 1);
  if (row > 0) result.push(index - config.targetCols);
  if (row + 1 < config.targetRows) result.push(index + config.targetCols);
  return result;
}

export function runClassicalWalk(config) {
  const count = config.targetRows * config.targetCols;
  const blocked = new Set(config.walls);
  const rate = Array.from({ length: count }, () => new Array(count).fill(0));

  for (let index = 0; index < count; index += 1) {
    if (blocked.has(index)) continue;
    const connected = neighbors(config, index).filter((neighbor) => !blocked.has(neighbor));
    rate[index][index] = -config.J_MHz * connected.length;
    for (const neighbor of connected) {
      rate[index][neighbor] += config.J_MHz;
    }
  }

  let probabilities = new Array(count).fill(0);
  probabilities[config.startIndex] = 1;
  const duration = config.T_us;

  if (duration > 0) {
    const maxRate = Math.max(
      1,
      ...rate.map((row) => row.reduce((sum, value) => sum + Math.abs(value), 0)),
    );
    const steps = Math.max(
      120,
      Math.min(2000, Math.ceil((2 * Math.PI * maxRate * duration) / 0.45)),
    );
    const step = duration / steps;
    const rhs = (source) => {
      const derivative = new Array(count).fill(0);
      for (let row = 0; row < count; row += 1) {
        let value = 0;
        for (let column = 0; column < count; column += 1) {
          if (rate[row][column] !== 0) value += rate[row][column] * source[column];
        }
        derivative[row] = value;
      }
      return derivative;
    };

    for (let iteration = 0; iteration < steps; iteration += 1) {
      const k1 = rhs(probabilities);
      const mid1 = probabilities.map((value, index) => value + 0.5 * step * k1[index]);
      const k2 = rhs(mid1);
      const mid2 = probabilities.map((value, index) => value + 0.5 * step * k2[index]);
      const k3 = rhs(mid2);
      const end = probabilities.map((value, index) => value + step * k3[index]);
      const k4 = rhs(end);
      probabilities = probabilities.map(
        (value, index) =>
          value +
          (step / 6) * (k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]),
      );
    }
  }

  const total = probabilities.reduce((sum, value) => sum + value, 0);
  if (total > 0) {
    probabilities = probabilities.map((value) => value / total);
  }
  return {
    probabilities,
    hitProbability: probabilities[config.goalIndex] ?? 0,
    cellCount: count,
  };
}
