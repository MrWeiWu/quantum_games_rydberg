export function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleOccupancy(config, random) {
  const count = config.sourceRows * config.sourceCols;
  const occupancy = new Array(count).fill(false);
  for (let index = 0; index < count; index += 1) {
    occupancy[index] = random() < config.loadProbability;
  }
  return occupancy;
}

export function sampleIndex(probabilities, random) {
  let total = 0;
  for (const probability of probabilities) total += probability;
  if (!(total > 0)) return 0;

  let threshold = random() * total;
  for (let index = 0; index < probabilities.length; index += 1) {
    threshold -= probabilities[index];
    if (threshold <= 0) return index;
  }
  return probabilities.length - 1;
}

export function sampleOtherIndex(count, excludedIndex, random) {
  if (count <= 1) return 0;
  let index = Math.floor(random() * (count - 1));
  if (index >= excludedIndex) index += 1;
  return index;
}
