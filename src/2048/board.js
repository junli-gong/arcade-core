export const SIZE = 4;
export const DIRECTIONS = ['up', 'down', 'left', 'right'];

export function assertBoard(board) {
  if (!Array.isArray(board) || board.length !== SIZE) {
    throw new TypeError('board must be a 4 × 4 array');
  }

  const ids = new Set();
  for (const row of board) {
    if (!Array.isArray(row) || row.length !== SIZE) {
      throw new TypeError('board must be a 4 × 4 array');
    }
    for (const tile of row) {
      if (tile === null) continue;
      if (typeof tile !== 'object' || tile === undefined || Array.isArray(tile)) {
        throw new TypeError('each cell must be null or a tile object');
      }
      if (!Number.isSafeInteger(tile.id) || tile.id < 1 || ids.has(tile.id)) {
        throw new TypeError('tile ids must be unique positive safe integers');
      }
      if (!Number.isSafeInteger(tile.value) || tile.value < 2 || 2 ** Math.round(Math.log2(tile.value)) !== tile.value) {
        throw new TypeError('tile values must be safe integer powers of two, starting at 2');
      }
      if (tile.merged !== undefined && typeof tile.merged !== 'boolean') {
        throw new TypeError('tile.merged must be a boolean when provided');
      }
      ids.add(tile.id);
    }
  }
}

export function assertDirection(direction) {
  if (!DIRECTIONS.includes(direction)) {
    throw new TypeError('direction must be up, down, left, or right');
  }
}

export function copyBoard(board) {
  return board.map((row) => row.map((tile) => tile && {
    id: tile.id,
    value: tile.value,
    merged: false
  }));
}

// Visit the destination edge first to implement direction-dependent merge priority.
export function lineCoordinates(direction, index) {
  return Array.from({ length: SIZE }, (_, offset) => {
    if (direction === 'left') return [index, offset];
    if (direction === 'right') return [index, SIZE - 1 - offset];
    if (direction === 'up') return [offset, index];
    return [SIZE - 1 - offset, index];
  });
}
