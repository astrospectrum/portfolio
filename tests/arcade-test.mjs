import assert from "node:assert/strict";
import test from "node:test";
import { Snake, Bricks, Pairs, height, width, cell } from "../src/os/arcade.ts";

test("Snake rejects a reversal, grows and stops at a wall", () => {
  const game = new Snake();
  game.turn("left");
  for (let i = 0; i < 5; i++) assert.equal(game.tick(0.185), "playing");
  assert.equal(game.body.length, 5);
  assert.equal(game.score, 1);
  assert.ok(
    !game.body.some((p) => p.x === game.fruit.x && p.y === game.fruit.y),
  );
  for (let i = 0; i < 6; i++) assert.equal(game.tick(0.185), "playing");
  assert.equal(game.tick(0.185), "lost");
});

test("Snake queues two turns and can move into its departing tail", () => {
  const game = new Snake();
  game.turn("up");
  game.turn("left");
  game.tick(0.185);
  game.tick(0.185);
  game.turn("down");
  assert.equal(game.tick(0.185), "playing");
  assert.deepEqual(game.body[0], { x: 7, y: 7 });
  game.body.push({ x: 6, y: 6 });
  game.turn("right");
  assert.equal(game.tick(0.185), "lost");
});

test("Filling the last square wins Snake", () => {
  const game = new Snake();
  game.body = Array.from(
    { length: (width * height) / (cell * cell) - 1 },
    (_, i) => ({ x: i % 20, y: Math.floor(i / 20) }),
  ).reverse();
  game.fruit = { x: 19, y: 14 };
  assert.equal(game.tick(0.185), "won");
});

test("Brick Break bounces off the paddle and allows three misses", () => {
  const game = new Bricks();
  game.waiting = false;
  game.vy = 180;
  game.ball.y = 213;
  game.tick(1 / 120);
  assert.ok(game.vy < 0);
  for (let i = 2; i >= 0; i--) {
    game.ball.y = height + 6;
    game.waiting = false;
    assert.equal(game.tick(1 / 120), i ? "playing" : "lost");
    assert.equal(game.lives, i);
    if (i) assert.equal(game.waiting, true);
  }
});

test("Brick Break scores each brick once and advances through all three levels", () => {
  const game = new Bricks();
  for (let level = 1; level <= 3; level++) {
    assert.equal(game.level, level);
    assert.equal(game.blocks.length, (level + 3) * 8);
    game.waiting = false;
    while (game.level === level && game.blocks.length) {
      const block = game.blocks.at(-1);
      game.ball = { x: block.x + 16, y: block.y + 17 };
      game.vy = -180;
      const result = game.tick(1 / 120);
      assert.equal(result, game.score === 1200 ? "won" : "playing");
    }
  }
  assert.equal(game.score, 1200);
});

test("Pairs locks mismatches and only counts distinct two-card attempts", () => {
  const game = new Pairs();
  game.flip(0);
  game.flip(0);
  assert.equal(game.moves, 0);
  game.flip(game.deck.findIndex((v) => v !== game.deck[0]));
  game.flip(3);
  assert.equal(game.open.length, 2);
  assert.equal(game.moves, 1);
  game.open = [];
  for (let i = 0; i < 6; i++) {
    game.flip(game.deck.indexOf(i));
    game.flip(game.deck.lastIndexOf(i));
  }
  assert.equal(game.moves, 7);
  assert.equal(game.matched.size, 12);
});
