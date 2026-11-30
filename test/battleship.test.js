import test from 'node:test';
import assert from 'node:assert/strict';
import { createRandomBoard, isValidShot, updateBoard, isGameComplete } from '../src/index.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const publicBoard = (board) => ({
  ...board,
  ships: board.ships.map(({ name, length, cells }) =>
    cells.every(({ x, y }) => board.shots[y][x] === 'hit')
      ? { name, length, cells }
      : { name, length }
  )
});

test('each fleet occupies 17 distinct cells in five straight, contiguous ships', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const board = createRandomBoard(seeded(seed));
    assert.deepEqual(
      board.ships.map((ship) => ship.length),
      [5, 4, 3, 3, 2]
    );
    assert.equal(board.shots.length, 10);
    assert.ok(board.shots.every((row) => row.length === 10 && row.every((cell) => cell === null)));
    const positions = new Set();
    for (const { length, cells } of board.ships) {
      assert.equal(cells.length, length);
      const dx = cells[1].x - cells[0].x,
        dy = cells[1].y - cells[0].y;
      assert.equal(Math.abs(dx) + Math.abs(dy), 1);
      cells.forEach(({ x, y }, i) => {
        assert.deepEqual([x, y], [cells[0].x + i * dx, cells[0].y + i * dy]);
        assert.ok(isValidShot(board, x, y));
        positions.add(y * 10 + x);
      });
    }
    assert.equal(positions.size, 17);
  }
  assert.deepEqual(createRandomBoard(seeded(42)), createRandomBoard(seeded(42)));
  assert.equal(createRandomBoard(() => 0).ships.length, 5);
  assert.throws(() => createRandomBoard(() => 1), RangeError);
});

test('hit and miss create fresh shot grids and reject repeat or invalid coordinates', () => {
  const start = createRandomBoard(() => 0);
  const snapshot = structuredClone(start);
  const hit = updateBoard(start, 0, 0);
  const miss = updateBoard(hit, 9, 9);
  assert.equal(hit.shots[0][0], 'hit');
  assert.equal(miss.shots[9][9], 'miss');
  assert.equal(hit.shots[9][9], null);
  assert.deepEqual(start, snapshot);
  assert.throws(() => updateBoard(hit, 0, 0), RangeError);
  for (const value of [-1, 10, 0.5, null, '0', NaN]) {
    assert.equal(isValidShot(start, value, 1), false);
    assert.equal(isValidShot(start, 1, value), false);
  }
  assert.equal(isValidShot(publicBoard(hit), 0, 0), false);
  assert.equal(isValidShot(publicBoard(hit), 9, 9), true);
  assert.throws(() => updateBoard(publicBoard(hit), 9, 9), TypeError);
});

test('full and redacted views agree about the final hit', () => {
  let board = createRandomBoard(seeded(24));
  for (const { x, y } of board.ships.flatMap((ship) => ship.cells)) {
    assert.equal(isGameComplete(board), false);
    assert.equal(isGameComplete(publicBoard(board)), false);
    board = updateBoard(board, x, y);
  }
  assert.equal(isGameComplete(board), true);
  assert.equal(isGameComplete(publicBoard(board)), true);
});
