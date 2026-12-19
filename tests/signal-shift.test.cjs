const test = require('node:test');
const assert = require('node:assert/strict');
const { move, spawn, noMoves } = require('../games/signal-shift/engine.js');
const filled = (first = []) => [...first, ...Array(16 - first.length).fill(0)];

test('each tile merges only once and scores its result', () => {
  for (const [direction, expected] of [['left', [4, 4, 0, 0]], ['right', [0, 0, 4, 4]]]) {
    const board = filled([2, 2, 2, 2]);
    assert.deepEqual(move(board, direction), { board: filled(expected), points: 8, changed: true });
    assert.deepEqual(board, filled([2, 2, 2, 2]));
  }
  assert.deepEqual(move(filled([2, 2, 4]), 'left').board, filled([4, 4]));
});

test('vertical moves merge and score correctly, including a winning tile', () => {
  const board = filled([1024, 0, 0, 0, 0, 0, 0, 0, 1024]);
  assert.equal(move(board, 'up').board[0], 2048);
  assert.equal(move(board, 'up').points, 2048);
  assert.equal(move(board, 'down').board[12], 2048);
  assert.equal(move(filled([2]), 'up').changed, false);
});

test('spawn uses an empty slot and full blocked boards have no moves', () => {
  const board = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  assert.equal(noMoves(board), true);
  assert.equal(spawn(board, () => 0), null);
  board[15] = 0;
  assert.equal(noMoves(board), false);
  assert.equal(spawn(board, () => 0), 15);
  assert.equal(board[15], 2);
});
