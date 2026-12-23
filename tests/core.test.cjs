const { test } = require('node:test');
const assert = require('node:assert/strict');
const TTT = require('../src/core.ts');

test('legal moves, turns and game outcomes', () => {
  const board = TTT.play(TTT.EMPTY, 4, 'X');
  assert.equal(TTT.toMove(board), 'O');
  assert.deepEqual(TTT.moves(board), [0, 1, 2, 3, 5, 6, 7, 8]);
  assert.equal(TTT.result(board), null);
  assert.equal(TTT.result('XXXOO....'), 'X');
  assert.equal(TTT.result('OX.OX.O.X'), 'O');
  assert.equal(TTT.result('XOXXOOOXX'), 'D');
});

test('learning penalizes a missed block and carries over to mirrored boards', () => {
  const brain = new TTT.Brain();
  const board = 'XX.OO....';
  assert.equal(brain.value(board), 0.5);
  brain.learn(['X........', 'X..O.....', 'XX.O.....', board, 'XXXOO....']);
  assert.equal(brain.value(board), 0);
  assert.equal(brain.value('.XX.OO...'), 0);
  assert.equal(brain.choose(board), 2);
});

test('practice updates memory, saves round-trip and skill checks leave it intact', () => {
  const brain = new TTT.Brain();
  TTT.selfPlay(brain);
  assert.equal(brain.games, 1);
  assert.ok(brain.size() > 0);
  const saved = JSON.parse(JSON.stringify(brain));
  const restored = new TTT.Brain(saved);
  TTT.check(restored, 10);
  assert.deepEqual(restored.toJSON(), saved);
});

test('policy audit checks both sides without training the player', () => {
  const brain = new TTT.Brain();
  assert.equal(TTT.unbeatable(brain), false);
  let seed = 23;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const choose = board => brain.choose(board, .15, random);
  for (let i = 0; i < 5000; i++) brain.learn(TTT.game(choose, choose).boards);
  const before = brain.toJSON();
  assert.equal(TTT.unbeatable(brain), true);
  assert.deepEqual(brain.toJSON(), before);
});
