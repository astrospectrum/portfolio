// Both action games use the same 320 × 240 playfield, independent of CSS scaling.
export const width = 320,
  height = 240;
export type Result = "playing" | "won" | "lost";
export type Direction = "left" | "right" | "up" | "down";
export type Point = { x: number; y: number };

const delta: Record<Direction, Point> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
export const cell = 16;
const columns = width / cell,
  rows = height / cell;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export class Snake {
  body = [
    { x: 8, y: 7 },
    { x: 7, y: 7 },
    { x: 6, y: 7 },
    { x: 5, y: 7 },
  ];
  fruit = { x: 13, y: 7 };
  score = 0;
  direction: Direction = "right";
  private turns: Direction[] = [];
  private elapsed = 0;

  turn(next: Direction) {
    const last = this.turns.at(-1) ?? this.direction;
    if (
      this.turns.length < 2 &&
      Math.abs(delta[last].x) !== Math.abs(delta[next].x)
    )
      this.turns.push(next);
  }

  tick(seconds: number): Result {
    this.elapsed += seconds;
    const interval = Math.max(0.075, 0.185 - 0.004 * this.score);
    if (this.elapsed < interval) return "playing";
    this.elapsed -= interval;
    this.direction = this.turns.shift() ?? this.direction;
    const d = delta[this.direction],
      head = this.body[0];
    const next = { x: head.x + d.x, y: head.y + d.y };
    const eating = same(next, this.fruit);
    // The tail vacates its square on the same tick unless the snake grows.
    if (
      next.x < 0 ||
      next.x >= columns ||
      next.y < 0 ||
      next.y >= rows ||
      this.body.some(
        (p, i) => (eating || i < this.body.length - 1) && same(p, next),
      )
    )
      return "lost";
    this.body.unshift(next);
    if (!eating) this.body.pop();
    else {
      this.score++;
      const occupied = new Set(this.body.map((p) => p.y * columns + p.x));
      const free = Array.from({ length: rows * columns }, (_, i) => i).filter(
        (i) => !occupied.has(i),
      );
      if (!free.length) return "won";
      const slot = free[Math.floor(Math.random() * free.length)];
      this.fruit = { x: slot % columns, y: Math.floor(slot / columns) };
    }
    return "playing";
  }
}

export const paddleWidth = 62,
  paddleY = 218,
  radius = 4;
export const brickWidth = 34,
  brickHeight = 12;
export class Bricks {
  score = 0;
  lives = 3;
  level = 1;
  paddle = width / 2;
  ball = { x: width / 2, y: paddleY - 8 };
  vx = 97;
  vy = -152;
  blocks = this.makeBlocks();
  waiting = true;

  private makeBlocks() {
    return Array.from({ length: (3 + this.level) * 8 }, (_, i) => ({
      x: 10 + (i % 8) * 38,
      y: 20 + Math.floor(i / 8) * 16,
    }));
  }

  move(center: number) {
    this.paddle = Math.min(
      width - paddleWidth / 2,
      Math.max(paddleWidth / 2, center),
    );
    if (this.waiting) this.ball.x = this.paddle;
  }

  private resetBall() {
    this.waiting = true;
    this.paddle = this.ball.x = width / 2;
    this.ball.y = paddleY - 8;
    this.vx = 97 + 12 * (this.level - 1);
    this.vy = -152 - 20 * (this.level - 1);
  }

  // The caller steps at 120 Hz so the ball moves less than one radius per step.
  tick(seconds: number): Result {
    if (this.waiting) return "playing";
    const b = this.ball,
      oldY = b.y;
    b.x += this.vx * seconds;
    b.y += this.vy * seconds;
    if (b.x < radius || b.x > width - radius) {
      this.vx *= -1;
      b.x = Math.max(radius, Math.min(width - radius, b.x));
    }
    if (b.y < radius) {
      b.y = radius;
      this.vy = Math.abs(this.vy);
    }
    if (
      oldY + radius <= paddleY &&
      b.y + radius >= paddleY &&
      Math.abs(b.x - this.paddle) <= paddleWidth / 2 + radius
    ) {
      const speed = Math.hypot(this.vx, this.vy);
      const angle = ((b.x - this.paddle) / (paddleWidth / 2 + radius)) * 1.12;
      this.vx = speed * Math.sin(angle);
      this.vy = -speed * Math.cos(angle);
      b.y = paddleY - radius;
    }
    if (b.y > height + radius) {
      if (--this.lives === 0) return "lost";
      this.resetBall();
      return "playing";
    }
    const hit = this.blocks.findIndex(
      (p) =>
        b.x + radius > p.x &&
        b.x - radius < p.x + brickWidth &&
        b.y + radius > p.y &&
        b.y - radius < p.y + brickHeight,
    );
    if (hit !== -1) {
      const [block] = this.blocks.splice(hit, 1);
      if (oldY + radius <= block.y || oldY - radius >= block.y + brickHeight)
        this.vy *= -1;
      else this.vx *= -1;
      this.score += 10;
      if (!this.blocks.length) {
        if (this.level === 3) return "won";
        this.level++;
        this.blocks = this.makeBlocks();
        this.resetBall();
      }
    }
    return "playing";
  }
}

export class Pairs {
  deck = Array.from({ length: 12 }, (_, i) => i % 6);
  matched = new Set<number>();
  open: number[] = [];
  moves = 0;
  constructor() {
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
  }

  flip(i: number) {
    if (this.open.length === 2 || this.matched.has(i) || this.open.includes(i))
      return;
    this.open.push(i);
    if (this.open.length === 2) {
      this.moves++;
      if (this.deck[this.open[0]] === this.deck[i]) {
        this.open.forEach((n) => this.matched.add(n));
        this.open = [];
      }
    }
  }
}
