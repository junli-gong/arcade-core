import { SIZE, DIRECTIONS, assertBoard, assertDirection, lineCoordinates } from './board.js';

function slideLine(tiles) {
  const occupied = tiles.filter((tile) => tile !== null);
  const result = [];

  for (let index = 0; index < occupied.length; index += 1) {
    const tile = occupied[index];
    const next = occupied[index + 1];
    if (next && tile.value === next.value) {
      result.push({ id: tile.id, value: tile.value * 2, merged: true });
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
  for (let line = 0; line < SIZE; line += 1) {
    const coordinates = lineCoordinates(direction, line);
    const moved = slideLine(coordinates.map(([row, column]) => board[row][column]));
    coordinates.forEach(([row, column], index) => {
      result[row][column] = moved[index];
    });
  }
  return result;
}

function changed(board, next) {
  return board.some((row, rowIndex) => row.some((tile, column) => {
    const moved = next[rowIndex][column];
    return tile?.id !== moved?.id || tile?.value !== moved?.value;
  }));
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
  return changed(board, moveUnchecked(board, direction));
}

/** Whether at least one of the four directions can change the board. */
export function hasMoves(board) {
  assertBoard(board);
  return DIRECTIONS.some((direction) => changed(board, moveUnchecked(board, direction)));
}
