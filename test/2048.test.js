import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/index.js';

const { move, spawn, canMove, hasMoves } = api;
const directions = ['up', 'down', 'left', 'right'];

function board(rows = []) {
  let id = 0;
  return Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => {
    const value = rows[r]?.[c] ?? 0;
    return value ? { id: ++id, value } : null;
  }));
}

const values = (value) => value.map((row) => row.map((tile) => tile?.value ?? 0));
const gained = (value) => value.flat().reduce((sum, tile) => sum + (tile?.merged ? tile.value : 0), 0);
const total = (value) => value.flat().reduce((sum, tile) => sum + (tile?.value ?? 0), 0);

function freezeBoard(value) {
  value.forEach((row) => { row.forEach((tile) => tile && Object.freeze(tile)); Object.freeze(row); });
  return Object.freeze(value);
}

function assertFresh(input, output) {
  assert.notEqual(output, input);
  output.forEach((row, r) => assert.notEqual(row, input[r]));
  const originals = input.flat().filter(Boolean);
  output.flat().filter(Boolean).forEach((tile) => assert.equal(originals.includes(tile), false));
}

test('the ESM entry exports exactly four functions and works in pure Node', () => {
  assert.deepEqual(Object.keys(api).sort(), ['canMove', 'hasMoves', 'move', 'spawn']);
  assert.equal(typeof document, 'undefined');
  assert.equal(typeof window, 'undefined');
});

for (const [input, output, score] of [
  [[2, 2, 2, 2], [4, 4, 0, 0], 8],
  [[4, 4, 8, 0], [8, 8, 0, 0], 8],
  [[2, 0, 2, 0], [4, 0, 0, 0], 4],
  [[2, 2, 0, 2], [4, 2, 0, 0], 4],
  [[0, 0, 0, 2], [2, 0, 0, 0], 0],
  [[2, 4, 8, 16], [2, 4, 8, 16], 0],
  [[4, 4, 4, 4], [8, 8, 0, 0], 16],
  [[2, 4, 4, 8], [2, 8, 8, 0], 8],
  [[0, 0, 0, 0], [0, 0, 0, 0], 0]
]) {
  test(`left ${input.join(',')} → ${output.join(',')} earns ${score}`, () => {
    const inputBoard = freezeBoard(board([input]));
    const moved = move(inputBoard, 'left');
    assert.deepEqual(values(moved)[0], output);
    assert.equal(gained(moved), score);
    assertFresh(inputBoard, moved);
  });
}

test('right merges the destination-most pair and preserves its id', () => {
  const input = board([[2, 2, 2, 0]]);
  const output = move(input, 'right');
  assert.deepEqual(values(output)[0], [0, 0, 2, 4]);
  assert.deepEqual(output[0][3], { id: 3, value: 4, merged: true });
  assert.equal(output[0][2].id, 1);
});

test('up and down merge by column, preserving the destination-most id', () => {
  const input = freezeBoard(board([[2, 4], [2, 0], [2, 4], [0, 8]]));
  const up = move(input, 'up');
  const down = move(input, 'down');
  assert.deepEqual(values(up), [[4, 8, 0, 0], [2, 8, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  assert.deepEqual(values(down), [[0, 0, 0, 0], [0, 0, 0, 0], [2, 8, 0, 0], [4, 8, 0, 0]]);
  assert.equal(up[0][0].id, input[0][0].id);
  assert.equal(down[3][0].id, input[2][0].id);
  assert.equal(gained(up), 12);
  assert.equal(gained(down), 12);
});

test('old merged flags reset, and a previous merge may merge on the next move', () => {
  const first = move(board([[2, 2, 4, 0]]), 'left');
  assert.deepEqual(values(first)[0], [4, 4, 0, 0]);
  assert.equal(gained(first), 4);
  const second = move(first, 'left');
  assert.deepEqual(values(second)[0], [8, 0, 0, 0]);
  assert.equal(gained(second), 8);
  const third = move(second, 'left');
  assert.equal(gained(third), 0);
  assert.equal(canMove(second, 'left'), false);
});

test('hasMoves handles empty, sparse, full stuck, and full mergeable boards', () => {
  assert.equal(hasMoves(board()), false);
  assert.equal(hasMoves(board([[2]])), true);
  assert.equal(hasMoves(board([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]])), false);
  assert.equal(hasMoves(board([[2, 2, 8, 16], [4, 8, 16, 32], [8, 16, 32, 64], [16, 32, 64, 128]])), true);
});

test('spawn consumes exactly two samples, selects row-major empty slots, then chooses 2 or 4', () => {
  const input = freezeBoard(board([[2, 0, 8, 0], [0, 4]]));
  const sequence = [0.5, 0.9];
  let calls = 0;
  const output = spawn(input, () => sequence[calls++]);
  const empties = input.flatMap((row, r) => row.map((tile, c) => tile === null ? [r, c] : null).filter(Boolean));
  const [r, c] = empties[Math.floor(empties.length * 0.5)];
  assert.deepEqual(output[r][c], { id: 4, value: 4, merged: false });
  assert.equal(calls, 2);
  assert.equal(total(output), total(input) + 4);
  assertFresh(input, output);
});

test('spawn thresholds are 90% two and 10% four, with edge RNG values supported', () => {
  for (const sample of [0, 0.1, 0.89999999, 0.9, 0.99999999]) {
    const output = spawn(board(), () => sample);
    const tiles = output.flat().filter(Boolean);
    assert.equal(tiles.length, 1);
    assert.equal(tiles[0].value, sample < 0.9 ? 2 : 4);
  }
});

test('a full-board spawn clones and resets flags without calling RNG', () => {
  const input = board(Array.from({ length: 4 }, () => [2, 4, 8, 16]));
  input[0][0].merged = true;
  freezeBoard(input);
  const output = spawn(input, () => assert.fail('rng must not be called'));
  assert.deepEqual(values(output), values(input));
  assert.equal(output[0][0].merged, false);
  assertFresh(input, output);
});

test('spawn chooses a unique id after the largest live id, including gaps', () => {
  const input = board([[2, 4]]);
  input[0][1].id = 80;
  assert.equal(spawn(input, () => 0)[0][2].id, 81);
  assert.equal(spawn(board(), () => 0)[0][0].id, 1);
});

test('spawn resets old merge markers and does not overwrite an occupied cell', () => {
  const input = move(board([[2, 2]]), 'left');
  const output = spawn(input, () => 0);
  assert.deepEqual(output[0][0], { id: 1, value: 4, merged: false });
  assert.deepEqual(output[0][1], { id: 2, value: 2, merged: false });
  assert.equal(input[0][0].merged, true);
});

for (const direction of ['', 'north', 'Left', null, 1, undefined]) {
  test(`invalid direction ${String(direction)} throws`, () => {
    assert.throws(() => move(board(), direction), TypeError);
    assert.throws(() => canMove(board(), direction), TypeError);
  });
}

const badBoards = [null, [], Array(4).fill(null), [[null]], Array.from({ length: 4 }, () => Array(4)), board([[3]])];
for (const [label, mutate] of [
  ['duplicate id', (b) => { b[0][1].id = b[0][0].id; }],
  ['zero id', (b) => { b[0][0].id = 0; }],
  ['fractional id', (b) => { b[0][0].id = 1.5; }],
  ['unsafe id', (b) => { b[0][0].id = Number.MAX_SAFE_INTEGER + 1; }],
  ['zero tile', (b) => { b[0][0] = 0; }],
  ['undefined cell', (b) => { b[0][0] = undefined; }],
  ['zero value', (b) => { b[0][0].value = 0; }],
  ['invalid value', (b) => { b[0][0].value = 3; }],
  ['non-boolean marker', (b) => { b[0][0].merged = 'yes'; }]
]) {
  const value = board([[2, 4]]);
  mutate(value);
  test(`${label} is rejected by every board API`, () => {
    for (const fn of [() => move(value, 'left'), () => canMove(value, 'left'), () => hasMoves(value), () => spawn(value)]) {
      assert.throws(fn, TypeError);
    }
  });
}

for (const [index, input] of badBoards.entries()) {
  test(`malformed board ${index} is rejected`, () => {
    for (const fn of [() => move(input, 'left'), () => canMove(input, 'left'), () => hasMoves(input), () => spawn(input)]) {
      assert.throws(fn, TypeError);
    }
  });
}

for (const sample of [-1, 1, NaN, Infinity, undefined, '0']) {
  test(`invalid RNG result ${String(sample)} is rejected without mutation`, () => {
    const input = freezeBoard(board([[2]]));
    assert.throws(() => spawn(input, () => sample), RangeError);
  });
}

test('spawn validates RNG type and protects the tile-id limit', () => {
  assert.throws(() => spawn(board(), 0), TypeError);
  const input = board([[2]]);
  input[0][0].id = Number.MAX_SAFE_INTEGER;
  assert.throws(() => spawn(input, () => 0), RangeError);
});

test('canMove matches actual value/id changes in every direction', () => {
  for (const input of [board(), board([[2]]), board([[2, 2, 4, 8], [0, 2]]), board([[2, 4, 8, 16], [4, 8, 16, 32], [8, 16, 32, 64], [16, 32, 64, 128]])]) {
    for (const direction of directions) {
      assert.equal(canMove(input, direction), JSON.stringify(values(input)) !== JSON.stringify(values(move(input, direction))));
    }
  }
});
