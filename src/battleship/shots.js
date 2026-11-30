import { size, fleet } from './fleet.js';

const inBounds = (value) => Number.isInteger(value) && value >= 0 && value < size;

export function isValidShot(board, x, y) {
  return inBounds(x) && inBounds(y) && board?.shots?.[y]?.[x] === null;
}

export function updateBoard(board, x, y) {
  if (!isValidShot(board, x, y)) throw new RangeError('Choose an untried square on the board.');
  if (
    !Array.isArray(board.ships) ||
    board.ships.length !== fleet.length ||
    !board.ships.every((ship) => ship.cells?.length === ship.length)
  ) {
    throw new TypeError('Updating a board requires its complete fleet.');
  }
  const hit = board.ships.some((ship) => ship.cells.some((cell) => cell.x === x && cell.y === y));
  const shots = board.shots.slice();
  shots[y] = shots[y].slice();
  shots[y][x] = hit ? 'hit' : 'miss';
  return { ...board, shots };
}

export function isGameComplete(board) {
  return (
    board?.ships?.length === fleet.length &&
    board.ships.every(
      (ship) =>
        ship.cells?.length === ship.length &&
        ship.cells.length > 0 &&
        ship.cells.every(({ x, y }) => board.shots[y][x] === 'hit')
    )
  );
}
