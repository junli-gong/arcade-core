import { assertBoard, copyBoard } from './board.js';

function sample(rng) {
  const value = rng();
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('rng must return a finite number in [0, 1)');
  }
  return value;
}

/** Add a 2 (90%) or 4 (10%) to a random empty cell in a fresh board. */
export function spawn(board, rng = Math.random) {
  assertBoard(board);
  if (typeof rng !== 'function') throw new TypeError('rng must be a function');
  const result = copyBoard(board);
  const empty = [];
  let greatestId = 0;

  board.forEach((row, rowIndex) => row.forEach((tile, column) => {
    if (tile === null) empty.push([rowIndex, column]);
    else greatestId = Math.max(greatestId, tile.id);
  }));

  if (empty.length === 0) return result;
  if (greatestId === Number.MAX_SAFE_INTEGER) {
    throw new RangeError('cannot allocate another safe integer tile id');
  }

  const [row, column] = empty[Math.floor(sample(rng) * empty.length)];
  const value = sample(rng) < 0.9 ? 2 : 4;
  result[row][column] = { id: greatestId + 1, value, merged: false };
  return result;
}
