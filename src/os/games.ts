import {
  Bricks,
  Snake,
  Pairs,
  brickHeight,
  brickWidth,
  cell,
  height,
  paddleWidth,
  paddleY,
  radius,
  width,
  type Direction,
} from "./arcade";
import { icon, glyph } from "./icons";
import { names, read, save } from "./system";
import "./games.css";

const library = {
  snake: {
    title: "Snake",
    description: "Collect apples without hitting the walls or your tail.",
    controls: "Swipe or use the arrow keys to turn.",
  },
  bricks: {
    title: "Brick Break",
    description: "Clear three walls with three lives.",
    controls: "Move with ← → or drag the paddle.",
  },
  pairs: {
    title: "Pairs",
    description: "Find six matching pairs in as few moves as possible.",
    controls: "Flip two cards to find a match.",
  },
};
type Game = keyof typeof library;
const cards = [
  "music",
  "photos",
  "games",
  "shelf",
  "notes",
  "terminal",
] as const;
const colors = [
  "#ff8173",
  "#ffb377",
  "#ffe38c",
  "#72e6bc",
  "#79bfff",
  "#ba9aff",
];
const keys: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};
const bestKey = (id: Game) => "games-" + id;
const best = (id: Game) => Number(read(bestKey(id))) || 0;

function paint(ctx: CanvasRenderingContext2D, game: Snake | Bricks) {
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  rect(0, 0, width, height, "#10132b");
  if (game instanceof Snake) {
    for (let y = 0; y < height; y += cell)
      for (let x = 0; x < width; x += cell)
        if ((x + y) % (cell * 2)) rect(x, y, cell, cell, "#161c36");
    game.body.forEach((part, i) => {
      const x = part.x * cell,
        y = part.y * cell;
      rect(x + 1, y + 1, 15, 15, i === 0 ? "#cafb94" : "#62dba3");
      rect(x + 1, y + 13, 15, 3, "#258b87");
      if (i === 0) {
        const vertical = game.direction === "up" || game.direction === "down";
        const offset =
          game.direction === "up" || game.direction === "left" ? 3 : 10;
        for (const eye of [3, 10])
          rect(
            x + (vertical ? eye : offset),
            y + (vertical ? offset : eye),
            3,
            3,
            "#142339",
          );
      }
    });
    const x = game.fruit.x * cell,
      y = game.fruit.y * cell;
    rect(x + 4, y + 4, 9, 11, "#c73959");
    rect(x + 2, y + 5, 13, 8, "#ff625a");
    rect(x + 4, y + 6, 3, 3, "#ffd2ad");
    rect(x + 8, y + 1, 5, 3, "#abec72");
  } else {
    for (let i = 1; i < 57; i++)
      rect((i * 71) % width, (i * 47) % height, i % 4 ? 1 : 2, 1, "#545081");
    for (const block of game.blocks) {
      rect(
        block.x,
        block.y,
        brickWidth,
        brickHeight,
        colors[(block.y - 20) / 16],
      );
      rect(block.x, block.y, brickWidth, 2, "#ffffff70");
      rect(block.x, block.y + brickHeight - 3, brickWidth, 3, "#26155250");
    }
    rect(game.paddle - paddleWidth / 2, paddleY, paddleWidth, 8, "#9b8aff");
    rect(game.paddle - paddleWidth / 2, paddleY, paddleWidth, 3, "#f2ddff");
    const { x, y } = game.ball;
    rect(x - radius, y - 2, 8, 4, "#fffbed");
    rect(x - 2, y - radius, 4, 8, "#fffbed");
  }
}

function preview(id: Game) {
  if (id === "pairs")
    return `<div class="mini-cards">${[0, 1, 0].map((i) => `<span>${icon(cards[i])}</span>`).join("")}</div>`;
  // A small, hand-drawn label for each cartridge.
  const art =
    id === "snake"
      ? `<path d="M-3 41h19V18h22v23h20V29h11" stroke="#277378" stroke-width="9" fill="none"/>
    <path d="M-3 39h19V16h22v23h20V27h11" stroke="#8befac" stroke-width="8" fill="none"/>
    <path d="M61 21h12v12H61z" fill="#cef98d"/><path d="M68 23h3v3h-3zm0 6h3v3h-3z" fill="#162049"/>
    <path d="M83 23h9v9h-9z" fill="#ff6961"/><path d="M88 20h4v3h-4z" fill="#bbec71"/>`
      : `${colors
          .slice(0, 4)
          .map(
            (color, row) =>
              `<path fill="${color}" d="${Array.from({ length: 7 }, (_, i) => (i === 4 && row >= 2 ? "" : `M${i * 15} ${5 + row * 7}h13v5h-13z`)).join("")}"/>`,
          )
          .join("")}
    <path fill="#fff" d="M62 36h5v5h-5z"/><path fill="#a596ff" d="M28 49h34v5H28z"/>`;
  return `<svg viewBox="0 0 103 59" shape-rendering="crispEdges" aria-hidden="true">${art}</svg>`;
}

export function games(host: HTMLElement) {
  const win = host.closest<HTMLElement>(".window")!;
  let stop = () => {};
  win.addEventListener("dispose", () => stop(), { once: true });

  function menu() {
    stop();
    host.innerHTML = `<div class="cartridges">${(Object.keys(library) as Game[])
      .map((id) => {
        const { title, description } = library[id];
        const record = best(id);
        return `<button data-game="${id}" aria-label="Play ${title}">
        <span class="cartridge-art">${preview(id)}</span>
        <span class="cartridge-name"><strong>${title}</strong><span>${description}</span>
        ${record ? `<small>Best ${record}${id === "pairs" ? " moves" : ""}</small>` : ""}</span>
        ${glyph("play")}</button>`;
      })
      .join("")}</div>`;
    host
      .querySelectorAll<HTMLButtonElement>("[data-game]")
      .forEach((button) => {
        button.onclick = () => play(button.dataset.game as Game);
      });
    win.focus({ preventScroll: true });
  }

  function play(id: Game) {
    stop();
    const controller = new AbortController();
    const { signal } = controller;
    const info = library[id];
    const model =
      id === "snake"
        ? new Snake()
        : id === "bricks"
          ? new Bricks()
          : new Pairs();
    let frame = 0,
      timeout = 0,
      running = false,
      finished = false;
    let record = best(id);
    const held = new Set<Direction>();
    stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      controller.abort();
    };
    host.innerHTML = `<div class="arcade">
      <div class="game-bar">
        <button class="library" aria-label="Back to games">← Games</button>
        <h2>${info.title}</h2>
        <button class="restart">Restart</button>
      </div>
      <div class="game-field">
        <div class="board">
          ${model instanceof Pairs ? '<div class="pairs-grid"></div>' : '<canvas tabindex="0" width="320" height="240"></canvas>'}
          <div class="intermission" hidden><strong role="status"></strong><button></button></div>
        </div>
      </div>
      <div class="scoreboard"><span></span><span></span></div>
      <div class="game-foot">
        <span>${info.controls}</span>
        ${id === "pairs" ? "" : '<button class="pause">Pause</button>'}
      </div>
      ${id === "snake" ? `<div class="steer">${(["left", "up", "down", "right"] as const).map((d, i) => `<button data-dir="${d}" aria-label="Turn ${d}">${["←", "↑", "↓", "→"][i]}</button>`).join("")}</div>` : ""}
    </div>`;
    host.scrollTop = 0;
    const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
      host.querySelector<T>(selector)!;
    get(".library").onclick = () => {
      menu();
      get(`[data-game="${id}"]`).focus();
    };
    get(".restart").onclick = () => play(id);
    const panel = get(".intermission"),
      action = get<HTMLButtonElement>(".intermission button");
    const [score, personal] =
      host.querySelectorAll<HTMLElement>(".scoreboard span");
    function stats() {
      const memory = model instanceof Pairs;
      const value = memory ? model.moves : model.score;
      if (
        value &&
        (memory ? finished && (!record || value < record) : value > record)
      ) {
        record = value;
        save(bestKey(id), String(record));
      }
      score.textContent = memory
        ? `${model.matched.size / 2}/6 pairs · ${value} moves`
        : model instanceof Bricks
          ? `${value} pts · L${model.level} · ♥ ${model.lives}`
          : `Score ${value}`;
      personal.textContent = "Best " + (record || "—");
    }
    function overlay(message: string, label: string) {
      running = false;
      held.clear();
      cancelAnimationFrame(frame);
      panel.hidden = false;
      get(".intermission strong").textContent = message;
      action.textContent = label;
      const pause = host.querySelector<HTMLButtonElement>(".pause");
      if (pause) pause.disabled = true;
    }
    function end(won: boolean) {
      finished = true;
      stats();
      overlay(
        model instanceof Pairs
          ? `All pairs in ${model.moves} moves`
          : `${won ? "You won" : "Game over"} · ${model.score} pts`,
        "Play again",
      );
      action.onclick = () => play(id);
      action.focus({ preventScroll: true });
    }
    stats();

    if (model instanceof Pairs) {
      const grid = get(".pairs-grid");
      const buttons = model.deck.map((_, i) => {
        const button = document.createElement("button");
        grid.append(button);
        button.onclick = () => {
          if (finished || model.open.length === 2) return;
          model.flip(i);
          refresh();
          if (model.matched.size === model.deck.length) {
            grid.inert = true;
            end(true);
          } else if (model.open.length === 2) {
            timeout = window.setTimeout(() => {
              model.open = [];
              refresh();
            }, 740);
          }
        };
        return button;
      });
      const refresh = () => {
        buttons.forEach((button, i) => {
          const matched = model.matched.has(i);
          const visible = matched || model.open.includes(i);
          const symbol = cards[model.deck[i]];
          button.innerHTML = visible ? icon(symbol) : "?";
          button.classList.toggle("flipped", visible);
          button.classList.toggle("matched", matched);
          button.setAttribute(
            "aria-label",
            `Card ${i + 1}, ${visible ? names[symbol] : "face down"}${matched ? ", matched" : ""}`,
          );
          button.setAttribute("aria-disabled", String(visible));
        });
        stats();
      };
      grid.onkeydown = (e) => {
        const direction = keys[e.key];
        if (!direction) return;
        e.preventDefault();
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const columns = Number(
          getComputedStyle(grid).getPropertyValue("--columns"),
        );
        buttons[
          (i +
            { left: -1, right: 1, up: -columns, down: columns }[direction] +
            12) %
            12
        ].focus();
      };
      refresh();
      buttons[0].focus({ preventScroll: true });
      return;
    }

    const game = model;
    const canvas = get<HTMLCanvasElement>("canvas");
    canvas.setAttribute("aria-label", info.title + ". " + info.controls);
    const ctx = canvas.getContext("2d")!;
    const pauseButton = get<HTMLButtonElement>(".pause");
    let last = 0,
      remainder = 0;
    function loop(now: number) {
      if (!running) return;
      if (
        !win.classList.contains("front") ||
        document.hidden ||
        document.querySelector("dialog[open],#popup:not([hidden])")
      ) {
        pause();
        return;
      }
      remainder += Math.min(0.08, (now - last) / 1000);
      last = now;
      const step = 1 / 120;
      const old = game.score;
      while (remainder >= step) {
        remainder -= step;
        if (game instanceof Bricks)
          game.move(
            game.paddle +
              (Number(held.has("right")) - Number(held.has("left"))) *
                260 *
                step,
          );
        const result = game.tick(step);
        if (result !== "playing") {
          paint(ctx, game);
          end(result === "won");
          return;
        }
        if (game instanceof Bricks && game.waiting) {
          stats();
          paint(ctx, game);
          overlay(
            game.score !== old ? `Level ${game.level}` : "Ball lost",
            "Launch",
          );
          return;
        }
      }
      if (old !== game.score) stats();
      paint(ctx, game);
      frame = requestAnimationFrame(loop);
    }
    function resume() {
      if (running || finished) return;
      if (game instanceof Bricks) game.waiting = false;
      panel.hidden = true;
      pauseButton.disabled = false;
      canvas.focus({ preventScroll: true });
      running = true;
      remainder = 0;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
    function pause() {
      if (!running) return;
      overlay("Paused", "Resume");
    }
    pauseButton.onclick = () => {
      pause();
      action.focus({ preventScroll: true });
    };
    action.onclick = resume;
    win.addEventListener("deactivate", pause, { signal });
    window.addEventListener("blur", pause, { signal });
    document.addEventListener("visibilitychange", pause, { signal });
    function turn(d: Direction) {
      if (game instanceof Snake && running) game.turn(d);
    }
    host.querySelectorAll<HTMLButtonElement>("[data-dir]").forEach((button) => {
      button.onclick = () => {
        turn(button.dataset.dir as Direction);
        canvas.focus({ preventScroll: true });
      };
    });
    win.addEventListener(
      "keydown",
      (e) => {
        if (
          e.altKey ||
          e.metaKey ||
          e.ctrlKey ||
          finished ||
          !win.classList.contains("front")
        )
          return;
        if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (!e.repeat) running ? pause() : resume();
          return;
        }
        const d = keys[e.key];
        if (!d) return;
        e.preventDefault();
        if (!e.repeat) turn(d);
        held.add(d);
      },
      { signal },
    );
    window.addEventListener("keyup", (e) => held.delete(keys[e.key]), {
      signal,
    });
    let touch: { x: number; y: number } | undefined;
    function paddle(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      if (game instanceof Bricks && running)
        game.move(((e.clientX - rect.left) * width) / rect.width);
    }
    // A finger can slide just below the board without covering the paddle.
    const field = get(".game-field");
    field.onpointerdown = (e) => {
      if (!running) return;
      canvas.focus({ preventScroll: true });
      field.setPointerCapture(e.pointerId);
      touch = { x: e.clientX, y: e.clientY };
      paddle(e);
    };
    field.onpointermove = (e) => {
      if (!touch && e.pointerType !== "mouse") return;
      paddle(e);
      if (!touch || !(game instanceof Snake)) return;
      const dx = e.clientX - touch.x,
        dy = e.clientY - touch.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
      turn(
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up",
      );
      touch = { x: e.clientX, y: e.clientY };
    };
    field.onlostpointercapture = () => {
      touch = undefined;
    };
    paint(ctx, game);
    overlay(info.description, id === "bricks" ? "Launch" : "Start");
    action.focus({ preventScroll: true });
  }
  menu();
}
