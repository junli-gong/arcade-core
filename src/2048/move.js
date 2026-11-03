import { SIZE, DIRECTIONS, assertBoard, assertDirection, lineCoordinates } from './board.js';

function slideLine(tiles, allocateId) {
  const occupied = tiles.filter((tile) => tile !== null);
  const result = [];

  for (let index = 0; index < occupied.length; index += 1) {
    const tile = occupied[index];
    const next = occupied[index + 1];
    if (next && tile.value === next.value) {
      if (!Number.isSafeInteger(tile.value * 2)) {
        throw new RangeError('merging these tiles would exceed the safe integer value limit');
      }
      result.push({ id: allocateId(), value: tile.value * 2, merged: true });
      index += 1;
    } else {
      result.push({ id: tile.id, value: tile.value, merged: false });
    }
  }

  while (result.length < SIZE) result.push(null);
  return result;
}

function moveUnchecked(board, direction) {
  const result = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  let nextId = Math.max(0, ...board.flat().filter(Boolean).map((tile) => tile.id));
  function allocateId() {
    if (nextId === Number.MAX_SAFE_INTEGER) {
      throw new RangeError('cannot allocate another safe integer tile id');
    }
    nextId += 1;
    return nextId;
  }
  for (let line = 0; line < SIZE; line += 1) {
    const coordinates = lineCoordinates(direction, line);
    const moved = slideLine(coordinates.map(([row, column]) => board[row][column]), allocateId);
    coordinates.forEach(([row, column], index) => {
      result[row][column] = moved[index];
    });
  }
  return result;
}

function canMoveUnchecked(board, direction) {
  for (let line = 0; line < SIZE; line += 1) {
    let gap = false;
    let previous = null;
    for (const [row, column] of lineCoordinates(direction, line)) {
      const tile = board[row][column];
      if (tile === null) {
        gap = true;
      } else {
        if (gap || previous?.value === tile.value) return true;
        previous = tile;
      }
    }
  }
  return false;
}

/** Slide and merge once, without spawning a tile or modifying the input. */
export function move(board, direction) {
  assertBoard(board);
  assertDirection(direction);
  return moveUnchecked(board, direction);
}

/** Whether a move changes positions or values; merge flags are not game state. */
export function canMove(board, direction) {
  assertBoard(board);
  assertDirection(direction);
  return canMoveUnchecked(board, direction);
}

/** Whether at least one of the four directions can change the board. */
export function hasMoves(board) {
  assertBoard(board);
  return DIRECTIONS.some((direction) => canMoveUnchecked(board, direction));
}
