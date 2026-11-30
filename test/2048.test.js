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

test('the ESM entry exports the 2048 and Battleship functions and works in pure Node', () => {
  assert.deepEqual(Object.keys(api).sort(), ['canMove', 'createRandomBoard', 'hasMoves', 'isGameComplete', 'isValidShot', 'move', 'spawn', 'updateBoard']);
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

test('right merges the destination-most pair into a fresh id', () => {
  const input = board([[2, 2, 2, 0]]);
  const output = move(input, 'right');
  assert.deepEqual(values(output)[0], [0, 0, 2, 4]);
  assert.deepEqual(output[0][3], { id: 4, value: 4, merged: true });
  assert.equal(output[0][2].id, 1);
});

test('up and down merge by column with deterministic fresh ids', () => {
  const input = freezeBoard(board([[2, 4], [2, 0], [2, 4], [0, 8]]));
  const up = move(input, 'up');
  const down = move(input, 'down');
  assert.deepEqual(values(up), [[4, 8, 0, 0], [2, 8, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  assert.deepEqual(values(down), [[0, 0, 0, 0], [0, 0, 0, 0], [2, 8, 0, 0], [4, 8, 0, 0]]);
  assert.equal(up[0][0].id, 7);
  assert.equal(down[3][0].id, 7);
  assert.equal(up[0][1].id, 8);
  assert.equal(down[2][1].id, 8);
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
  assert.deepEqual(output[0][0], { id: 3, value: 4, merged: false });
  assert.deepEqual(output[0][1], { id: 4, value: 2, merged: false });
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

test('a merged highest id is never reused by the next spawned tile', () => {
  const input = board([[2, 2]]);
  const moved = move(input, 'left');
  const output = spawn(moved, () => 0);
  assert.equal(moved[0][0].id, 3);
  assert.equal(output[0][1].id, 4);
  assert.ok(output.flat().filter(Boolean).every((tile) => tile.id > 2));
});

test('merge id exhaustion throws without modifying input', () => {
  const input = board([[2, 2]]);
  input[0][1].id = Number.MAX_SAFE_INTEGER;
  freezeBoard(input);
  assert.equal(canMove(input, 'left'), true);
  assert.throws(() => move(input, 'left'), RangeError);
});

test('canMove matches actual value/id changes in every direction', () => {
  for (const input of [board(), board([[2]]), board([[2, 2, 4, 8], [0, 2]]), board([[2, 4, 8, 16], [4, 8, 16, 32], [8, 16, 32, 64], [16, 32, 64, 128]])]) {
    for (const direction of directions) {
      assert.equal(canMove(input, direction), JSON.stringify(values(input)) !== JSON.stringify(values(move(input, direction))));
    }
  }
});

test('large non-powers are rejected even when Math.log2 rounds to an integer', () => {
  const input = board([[2]]);
  input[0][0].value = 2 ** 52 - 1;
  assert.equal(Math.log2(input[0][0].value), 52);
  assert.throws(() => move(input, 'left'), TypeError);
  assert.throws(() => spawn(input), TypeError);
});

test('merge overflow throws before returning an invalid board or changing input', () => {
  const input = freezeBoard(board([[2 ** 52, 2 ** 52]]));
  assert.equal(canMove(input, 'left'), true);
  assert.equal(hasMoves(input), true);
  assert.throws(() => move(input, 'left'), RangeError);
  assert.equal(input[0][0].value, 2 ** 52);
  assert.equal(input[0][1].value, 2 ** 52);
});

test('a bad second RNG sample and caller exceptions propagate without modifying input', () => {
  const input = freezeBoard(board([[2]]));
  const samples = [0, 1];
  assert.throws(() => spawn(input, () => samples.shift()), RangeError);
  const expected = new Error('generator failed');
  assert.throws(() => spawn(input, () => { throw expected; }), (error) => error === expected);
  assert.equal(input.flat().filter(Boolean).length, 1);
});

function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const flipColumns = (input) => input.map((row) => row.toReversed());
const transpose = (input) => input[0].map((_, column) => input.map((row) => row[column]));

test('every four-cell row has symmetric left/right and transposed up/down behavior', () => {
  const choices = [0, 2, 4, 8];
  for (let encoded = 0; encoded < 256; encoded += 1) {
    const row = Array.from({ length: 4 }, (_, index) => choices[(encoded >> (index * 2)) & 3]);
    const input = board([row]);
    const left = move(input, 'left');
    assert.deepEqual(flipColumns(move(flipColumns(input), 'right')), left);
    assert.deepEqual(transpose(move(transpose(input), 'up')), left);
    assert.deepEqual(transpose(flipColumns(move(flipColumns(transpose(input)), 'right'))), move(input, 'up'));
  }
});

test('1,000 deterministic random boards preserve mass, ids, and immutable move contracts', () => {
  const rng = generator(2048);
  for (let example = 0; example < 1000; example += 1) {
    const input = freezeBoard(board(Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => (
      rng() < 0.35 ? 0 : 2 ** (1 + Math.floor(rng() * 8))
    )))));
    const snapshot = JSON.stringify(input);
    let anyChange = false;
    for (const direction of directions) {
      const output = move(input, direction);
      const occupied = output.flat().filter(Boolean);
      const originalIds = new Set(input.flat().filter(Boolean).map((tile) => tile.id));
      const marked = occupied.filter((tile) => tile.merged);
      const countBefore = input.flat().filter(Boolean).length;
      const didChange = JSON.stringify(values(input)) !== JSON.stringify(values(output));
      anyChange ||= didChange;
      assert.equal(total(output), total(input));
      assert.equal(new Set(occupied.map((tile) => tile.id)).size, occupied.length);
      assert.equal(countBefore - occupied.length, marked.length);
      const maximumOriginalId = Math.max(0, ...originalIds);
      assert.ok(occupied.every((tile) => tile.merged ? tile.id > maximumOriginalId : originalIds.has(tile.id)));
      assert.equal(canMove(input, direction), didChange);
      assertFresh(input, output);
      assert.equal(JSON.stringify(input), snapshot);
    }
    assert.equal(hasMoves(input), anyChange);
  }
});

test('seeded complete game sequences stay valid, reproducible, and spawn only after legal actions', () => {
  function play(seed) {
    const rng = generator(seed);
    let input = spawn(spawn(board(), rng), rng);
    let score = 0;
    let turns = 0;
    while (hasMoves(input) && turns < 2000) {
      const valid = directions.filter((direction) => canMove(input, direction));
      const direction = valid[Math.floor(rng() * valid.length)];
      const snapshot = JSON.stringify(input);
      const moved = move(input, direction);
      score += gained(moved);
      const beforeSpawn = total(moved);
      const output = spawn(moved, rng);
      assert.ok([2, 4].includes(total(output) - beforeSpawn));
      assert.equal(JSON.stringify(input), snapshot);
      assert.equal(gained(output), 0);
      assert.equal(new Set(output.flat().filter(Boolean).map((tile) => tile.id)).size, output.flat().filter(Boolean).length);
      input = output;
      turns += 1;
    }
    assert.ok(turns > 10);
    assert.equal(hasMoves(input), false);
    return { values: values(input), score, turns };
  }

  for (const seed of [0, 1, 42, 2048, 4294967295]) {
    assert.deepEqual(play(seed), play(seed));
  }
});
