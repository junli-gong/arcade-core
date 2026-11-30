export const size = 10;
export const fleet = [
  ['carrier', 5],
  ['battleship', 4],
  ['cruiser', 3],
  ['submarine', 3],
  ['destroyer', 2]
];

export function createRandomBoard(random = Math.random) {
  const occupied = new Set();
  const ships = fleet.map(([name, length]) => {
    const placements = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (const [dx, dy] of [
          [1, 0],
          [0, 1]
        ]) {
          if (x + dx * (length - 1) >= size || y + dy * (length - 1) >= size) continue;
          const cells = Array.from({ length }, (_, i) => ({ x: x + i * dx, y: y + i * dy }));
          if (cells.every((cell) => !occupied.has(cell.y * size + cell.x))) placements.push(cells);
        }
      }
    }
    const sample = random();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
      throw new RangeError('random must return a number from 0 up to, but excluding, 1');
    }
    const cells = placements[Math.floor(sample * placements.length)];
    for (const cell of cells) occupied.add(cell.y * size + cell.x);
    return { name, length, cells };
  });
  return { size, ships, shots: Array.from({ length: size }, () => Array(size).fill(null)) };
}
