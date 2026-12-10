(() => {
  'use strict';

  const directions = [
    { id: 'north', x: 0, y: -1, wall: 1, opposite: 4, label: 'up', icon: 'm5 12 7-7 7 7m-7-7v14' },
    { id: 'east', x: 1, y: 0, wall: 2, opposite: 8, label: 'right', icon: 'm12 5 7 7-7 7m7-7H5' },
    { id: 'south', x: 0, y: 1, wall: 4, opposite: 1, label: 'down', icon: 'm5 12 7 7 7-7m-7 7V5' },
    { id: 'west', x: -1, y: 0, wall: 8, opposite: 2, label: 'left', icon: 'm12 5-7 7 7 7m-7-7h14' }
  ];
  const keys = { ArrowUp: 0, w: 0, ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3 };
  const allWalls = 15;
  const levelCount = 200;
  const cache = new Map();
  const instruction = 'Swipe, tap a tile, or use the arrows to guide the goat home.';

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dimensions(level) {
    if (level <= 18) return [5 + Number(level >= 9), 6 + Number(level >= 16)];
    if (level <= 50) return [6 + Number(level >= 34), 7 + Number(level >= 29)];
    if (level <= 81) return [8, 9];
    if (level <= 112) return [9, 10];
    if (level <= 125) return [10, 11];
    if (level <= 150) return [11, 12];
    if (level <= 175) return [12, 13];
    return [13, 14];
  }

  function adjacent(cell, direction, columns, rows) {
    const x = cell % columns + direction.x;
    const y = Math.floor(cell / columns) + direction.y;
    return x >= 0 && x < columns && y >= 0 && y < rows ? y * columns + x : -1;
  }

  const positionOf = (cell, columns) => ({ x: cell % columns, y: Math.floor(cell / columns) });

  function carve(columns, rows, start, rng, depthBias) {
    const walls = new Uint8Array(columns * rows).fill(allWalls);
    const active = [start];
    while (active.length) {
      const slot = rng() < depthBias ? active.length - 1 : Math.floor(rng() * active.length);
      const cell = active[slot];
      const choices = [];
      for (const direction of directions) {
        const next = adjacent(cell, direction, columns, rows);
        if (next >= 0 && walls[next] === allWalls) choices.push([direction, next]);
      }
      if (!choices.length) {
        active.splice(slot, 1);
        continue;
      }
      const [direction, next] = choices[Math.floor(rng() * choices.length)];
      walls[cell] &= ~direction.wall;
      walls[next] &= ~direction.opposite;
      active.push(next);
    }
    return walls;
  }

  function distances(maze, origin) {
    const result = new Int16Array(maze.walls.length).fill(-1);
    const queue = [origin];
    result[origin] = 0;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      for (const direction of directions) {
        if (maze.walls[cell] & direction.wall) continue;
        const next = adjacent(cell, direction, maze.columns, maze.rows);
        if (result[next] < 0) {
          result[next] = result[cell] + 1;
          queue.push(next);
        }
      }
    }
    return result;
  }

  function towardHome(maze, cell, homeDistances) {
    return directions.findIndex(direction => !(maze.walls[cell] & direction.wall) &&
      homeDistances[adjacent(cell, direction, maze.columns, maze.rows)] === homeDistances[cell] - 1);
  }

  function getLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > levelCount) throw new RangeError('Choose a maze from level 1 to 200');
    if (cache.has(level)) return cache.get(level);

    const [columns, rows] = dimensions(level);
    const rng = random(Math.imul(level, 0x7f4a7c15) + 0x4cbe83);
    const depthBias = level <= 50 ? 0.61 : level <= 125 ? 0.8 : 0.94;
    const target = level <= 50 ? 8 + Math.floor(level * 0.25) :
      level <= 125 ? 25 + Math.floor((level - 50) * 0.36) : 56 + Math.floor((level - 125) * 0.43);
    let best;

    for (let attempt = 0; attempt < 10; attempt++) {
      const margin = Math.max(1, Math.floor(columns / 3));
      const startX = level % 2 ? Math.floor(rng() * margin) : columns - 1 - Math.floor(rng() * margin);
      const start = (rows - 1) * columns + startX;
      const walls = carve(columns, rows, start, rng, depthBias);
      const fromStart = distances({ columns, rows, walls }, start);
      for (let home = 0; home < columns; home++) {
        const length = fromStart[home];
        const openings = directions.filter(direction => !(walls[home] & direction.wall)).length;
        const oppositeSide = startX < columns / 2 ? home : columns - 1 - home;
        const score = Math.abs(length - target) * 3 + (openings - 1) * 1.6 - oppositeSide * 0.75 + rng();
        if (!best || score < best.score) best = { walls, start, home, score };
      }
    }

    const maze = { columns, rows, walls: Object.freeze(Array.from(best.walls)) };
    const homeDistances = distances(maze, best.home);
    const solution = [];
    for (let cell = best.start; cell !== best.home;) {
      const direction = directions[towardHome(maze, cell, homeDistances)];
      solution.push(direction.id);
      cell = adjacent(cell, direction, columns, rows);
    }
    const layout = Object.freeze({
      ...maze,
      start: Object.freeze(positionOf(best.start, columns)),
      home: Object.freeze(positionOf(best.home, columns)),
      solution: Object.freeze(solution)
    });
    cache.set(level, layout);
    return layout;
  }

  function ellipse(ctx, x, y, width, height, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function line(ctx, x, y, toX, toY, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  }

  function polygon(ctx, points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let index = 1; index < points.length; index++) ctx.lineTo(...points[index]);
    ctx.closePath();
    ctx.fill();
  }

  function drawBarn(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ellipse(ctx, 0.52, 0.82, 0.44, 0.125, '#4a542b40');
    ellipse(ctx, 0.5, 0.79, 0.39, 0.13, '#ead295');
    const paint = ctx.createLinearGradient(0.19, 0.3, 0.83, 0.72);
    paint.addColorStop(0, '#cc674b');
    paint.addColorStop(1, '#923e33');
    ctx.fillStyle = paint;
    ctx.fillRect(0.19, 0.35, 0.62, 0.44);
    for (let offset = 0.25; offset < 0.8; offset += 0.09) {
      line(ctx, offset, 0.37, offset, 0.76, 0.014, '#71332e55');
    }
    polygon(ctx, [[0.11, 0.4], [0.34, 0.12], [0.68, 0.12], [0.89, 0.4], [0.87, 0.45], [0.12, 0.45]], '#6c312b');
    polygon(ctx, [[0.1, 0.39], [0.34, 0.1], [0.68, 0.1], [0.9, 0.39], [0.82, 0.42], [0.17, 0.42]], '#aa4939');
    polygon(ctx, [[0.13, 0.36], [0.34, 0.1], [0.68, 0.1], [0.84, 0.32], [0.18, 0.38]], '#c86c51');
    line(ctx, 0.33, 0.15, 0.68, 0.15, 0.019, '#f0a380');
    line(ctx, 0.25, 0.245, 0.75, 0.245, 0.019, '#88413355');
    line(ctx, 0.19, 0.334, 0.8, 0.334, 0.019, '#88413355');
    ctx.fillStyle = '#f7d5a2';
    ctx.fillRect(0.36, 0.46, 0.28, 0.33);
    ctx.fillStyle = '#462b28';
    ctx.fillRect(0.395, 0.486, 0.21, 0.304);
    ctx.fillStyle = '#f0b76c';
    ctx.fillRect(0.432, 0.515, 0.134, 0.191);
    line(ctx, 0.5, 0.52, 0.5, 0.71, 0.016, '#684034');
    line(ctx, 0.44, 0.611, 0.56, 0.611, 0.016, '#684034');
    line(ctx, 0.385, 0.8, 0.615, 0.8, 0.035, '#f7e2b4');
    ctx.restore();
  }

  function drawHedge(ctx, x, y, horizontal, rng) {
    ctx.save();
    ctx.translate(x, y);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    line(ctx, 0.02, 0.062, 0.98, 0.062, 0.2, '#49452d3d');
    line(ctx, 0.018, 0, 0.982, 0, 0.206, '#3e5839');
    line(ctx, 0.04, -0.033, 0.96, -0.033, 0.14, '#658250');
    for (let index = 0; index < 5; index++) {
      const mid = index * 0.2 + 0.08 + rng() * 0.065;
      const crest = -0.037 - rng() * 0.035;
      ellipse(ctx, mid, crest, 0.09 + rng() * 0.04, 0.047 + rng() * 0.021, index % 2 ? '#78965b' : '#6b8c53');
      ellipse(ctx, mid - 0.025, crest - 0.01, 0.027, 0.012, '#a9b87677');
    }
    ctx.restore();
  }

  function drawMeadow(ctx, maze, level) {
    const { columns, rows, walls, start, home } = maze;
    const rng = random(level * 22679 + 1397);
    const light = ctx.createLinearGradient(0, 0, columns * 0.7, rows);
    light.addColorStop(0, '#c3ce8a');
    light.addColorStop(0.65, '#aab976');
    light.addColorStop(1, '#95ab6d');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, columns, rows);
    const dirt = ctx.createLinearGradient(0, 0, columns * 0.9, rows);
    dirt.addColorStop(0, '#f5dfae');
    dirt.addColorStop(0.48, '#eed5a2');
    dirt.addColorStop(1, '#e9c78f');
    const walks = new Path2D();
    for (let cell = 0; cell < walls.length; cell++) {
      const { x, y } = positionOf(cell, columns);
      for (const direction of [directions[1], directions[2]]) {
        if (walls[cell] & direction.wall) continue;
        walks.moveTo(x + 0.5, y + 0.5);
        walks.lineTo(x + 0.5 + direction.x, y + 0.5 + direction.y);
      }
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.translate(0, 0.025);
    ctx.lineWidth = 0.765;
    ctx.strokeStyle = '#77784a40';
    ctx.stroke(walks);
    ctx.translate(0, -0.025);
    ctx.lineWidth = 0.712;
    ctx.strokeStyle = '#deb984';
    ctx.stroke(walks);
    ctx.lineWidth = 0.644;
    ctx.strokeStyle = dirt;
    ctx.stroke(walks);
    ctx.restore();

    for (let cell = 0; cell < walls.length; cell++) {
      const { x, y } = positionOf(cell, columns);
      for (let index = 0; index < 5; index++) {
        ellipse(ctx, x + 0.22 + rng() * 0.56, y + 0.2 + rng() * 0.58, 0.014 + rng() * 0.021, 0.009 + rng() * 0.01,
          index % 2 ? '#c6a26a66' : '#fff0c475');
      }
      if (rng() < 0.38) {
        const flowerX = x + 0.18 + rng() * 0.13;
        const flowerY = y + 0.10 + rng() * 0.15;
        line(ctx, flowerX, flowerY - 0.01, flowerX - 0.012, flowerY + 0.058, 0.014, '#5b7546');
        ellipse(ctx, flowerX, flowerY - 0.014, 0.043, 0.036, rng() < 0.55 ? '#fbefa9' : '#e9a68a');
        ellipse(ctx, flowerX, flowerY - 0.014, 0.015, 0.013, '#bd7d48');
      }
      if (walls[cell] & 1) drawHedge(ctx, x, y, true, rng);
      if (walls[cell] & 8) drawHedge(ctx, x, y, false, rng);
      if (x === columns - 1) drawHedge(ctx, x + 1, y, false, rng);
      if (y === rows - 1) drawHedge(ctx, x, y + 1, true, rng);
    }
    ellipse(ctx, start.x + 0.5, start.y + 0.5, 0.28, 0.24, '#ece1b8');
    ellipse(ctx, start.x + 0.5, start.y + 0.5, 0.225, 0.185, '#aec381');
    drawBarn(ctx, home.x, home.y);
  }

  function drawGoat(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width, canvas.height);
    const ivory = '#fffae8';
    const wool = ctx.createLinearGradient(0, 0.38, 0, 0.76);
    wool.addColorStop(0, ivory);
    wool.addColorStop(1, '#d6ccb3');
    ellipse(ctx, 0.51, 0.857, 0.375, 0.077, '#3c41285c');
    line(ctx, 0.32, 0.59, 0.28, 0.77, 0.096, '#b2a38a');
    line(ctx, 0.65, 0.57, 0.68, 0.77, 0.087, '#b2a38a');
    line(ctx, 0.28, 0.76, 0.28, 0.805, 0.083, '#544c45');
    line(ctx, 0.68, 0.75, 0.685, 0.797, 0.077, '#544c45');
    line(ctx, 0.23, 0.53, 0.123, 0.397, 0.073, '#eee0c6');
    ellipse(ctx, 0.438, 0.545, 0.294, 0.193, '#8f7f68');
    ellipse(ctx, 0.44, 0.526, 0.289, 0.186, wool);
    ellipse(ctx, 0.322, 0.506, 0.086, 0.075, '#f6ebd0');
    ellipse(ctx, 0.398, 0.465, 0.079, 0.052, '#fff8e3');
    line(ctx, 0.253, 0.648, 0.23, 0.791, 0.096, '#f6ebd4');
    line(ctx, 0.592, 0.63, 0.602, 0.795, 0.091, '#f6ebd4');
    line(ctx, 0.23, 0.781, 0.226, 0.824, 0.085, '#4f4743');
    line(ctx, 0.603, 0.782, 0.604, 0.825, 0.082, '#4f4743');
    line(ctx, 0.591, 0.558, 0.681, 0.423, 0.067, '#bd6b45');
    ellipse(ctx, 0.64, 0.55, 0.042, 0.044, '#dec080');
    polygon(ctx, [[0.744, 0.493], [0.807, 0.512], [0.766, 0.654], [0.727, 0.583]], '#e9dbc3');
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.051;
    ctx.strokeStyle = '#826450';
    ctx.beginPath();
    ctx.moveTo(0.647, 0.298);
    ctx.quadraticCurveTo(0.61, 0.239, 0.626, 0.166);
    ctx.moveTo(0.737, 0.255);
    ctx.quadraticCurveTo(0.707, 0.192, 0.733, 0.125);
    ctx.stroke();
    ellipse(ctx, 0.613, 0.329, 0.088, 0.046, '#d7a394');
    ellipse(ctx, 0.74, 0.391, 0.133, 0.147, ivory);
    ellipse(ctx, 0.835, 0.453, 0.091, 0.071, '#d9b7a3');
    ellipse(ctx, 0.881, 0.44, 0.025, 0.019, '#674e45');
    ellipse(ctx, 0.76, 0.372, 0.023, 0.029, '#443b36');
    ellipse(ctx, 0.767, 0.36, 0.007, 0.009, '#fffdf0');
  }

  function mount(container, options) {
    const { level, onMove, onSolved, onWin, onStatus, sound } = options;
    const maze = getLevel(level);
    const { columns, rows, walls, start, home } = maze;
    const startCell = start.y * columns + start.x;
    const homeCell = home.y * columns + home.x;
    const homeDistances = distances(maze, homeCell);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.createElement('div');
    root.className = 'goat-maze';
    root.style.setProperty('--maze-columns', columns);
    root.style.setProperty('--maze-rows', rows);
    root.innerHTML = `
      <div class="goat-field" tabindex="0" role="group" aria-label="Maze board" aria-describedby="goat-keyboard-help">
        <canvas class="goat-terrain" aria-hidden="true"></canvas>
        <canvas class="goat-trail" aria-hidden="true"></canvas>
        <span class="goat-hint" aria-hidden="true" hidden></span>
        <div class="goat-avatar" aria-hidden="true"><canvas width="144" height="144"></canvas></div>
      </div>
      <div class="goat-commands" role="group" aria-label="Move the goat">
        ${[directions[3], directions[0], directions[2], directions[1]].map(direction =>
          `<button class="goat-command" type="button" data-direction="${direction.id}" aria-label="Move ${direction.label}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${direction.icon}"/></svg>
          </button>`).join('')}
      </div>
      <span class="goat-screen-reader" id="goat-keyboard-help">Use the arrow keys or W, A, S, and D to take a step. The barn is in row ${home.y + 1}, column ${home.x + 1}.</span>
      <span class="goat-screen-reader goat-position" aria-live="polite" aria-atomic="true"></span>`;
    container.replaceChildren(root);

    const field = root.querySelector('.goat-field');
    const avatar = root.querySelector('.goat-avatar');
    const sprite = avatar.querySelector('canvas');
    const marker = root.querySelector('.goat-hint');
    const live = root.querySelector('.goat-position');
    const terrain = root.querySelector('.goat-terrain');
    const steps = root.querySelector('.goat-trail');
    const terrainContext = terrain.getContext('2d');
    const trailContext = steps.getContext('2d');
    const commands = [...root.querySelectorAll('.goat-command')];
    drawGoat(sprite);

    let position = startCell;
    let traversed = [startCell];
    let moves = [];
    let pending = [];
    let facing = start.x < columns / 2 ? 1 : -1;
    let frame = 0;
    let winTimer = 0;
    let flight;
    let bump;
    let touch;
    let arrived = false;
    let dead = false;
    let wantsHint = false;
    let lastStatus;
    let lastStepSound = -Infinity;

    function report(message) {
      if (message === lastStatus) return;
      lastStatus = message;
      onStatus?.(message);
    }

    function positionNode(element, x, y) {
      element.style.left = `${x / columns * 100}%`;
      element.style.top = `${y / rows * 100}%`;
    }

    function drawAvatar(x, y, lift = 0, lean = 0) {
      positionNode(avatar, x + 0.5, y + 0.5 - lift);
      sprite.style.transform = `scaleX(${facing}) rotate(${lean}deg)`;
    }

    function clearHint() {
      marker.hidden = true;
      delete root.dataset.hint;
    }

    function readPosition(announce = true) {
      const { x, y } = positionOf(position, columns);
      root.dataset.column = x;
      root.dataset.row = y;
      if (!announce) return;
      const openings = directions.filter(direction => !(walls[position] & direction.wall)).map(direction => direction.id);
      live.textContent = arrived ? 'The goat is home.' : `Row ${y + 1}, column ${x + 1}. Open paths ${openings.join(', ')}.`;
    }

    function paintTrail(partial) {
      trailContext.clearRect(0, 0, columns, rows);
      if (traversed.length < 2 && !partial) return;
      const nodes = traversed.map(cell => positionOf(cell, columns));
      if (partial) nodes.push(partial);
      trailContext.beginPath();
      trailContext.moveTo(nodes[0].x + 0.5, nodes[0].y + 0.523);
      for (let index = 1; index < nodes.length; index++) {
        trailContext.lineTo(nodes[index].x + 0.5, nodes[index].y + 0.523);
      }
      trailContext.lineCap = 'round';
      trailContext.lineJoin = 'round';
      trailContext.strokeStyle = '#97563890';
      trailContext.lineWidth = 0.093;
      trailContext.stroke();
      trailContext.strokeStyle = '#f5e7b8da';
      trailContext.lineWidth = 0.036;
      trailContext.setLineDash([0.066, 0.09]);
      trailContext.stroke();
      trailContext.setLineDash([]);
    }

    function fit() {
      const { clientWidth, clientHeight } = field;
      if (!clientWidth || !clientHeight) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(clientWidth * ratio);
      const height = Math.round(clientHeight * ratio);
      if (terrain.width === width && terrain.height === height && terrain.dataset.painted) return;
      terrain.width = steps.width = width;
      terrain.height = steps.height = height;
      terrain.dataset.painted = 'true';
      terrainContext.setTransform(width / columns, 0, 0, height / rows, 0, 0);
      trailContext.setTransform(width / columns, 0, 0, height / rows, 0, 0);
      drawMeadow(terrainContext, maze, level);
      paintTrail();
    }

    function trace(cell) {
      if (traversed.at(-2) === cell) traversed.pop();
      else traversed.push(cell);
    }

    function settleAvatar() {
      const { x, y } = positionOf(position, columns);
      drawAvatar(x, y);
      paintTrail();
    }

    function finishStep(next) {
      flight = undefined;
      moves.push(position);
      position = next;
      trace(position);
      arrived = position === homeCell;
      root.dataset.phase = arrived ? 'arrived' : 'idle';
      settleAvatar();
      readPosition();
      onMove?.(moves.length);
      if (arrived) {
        pending = [];
        commands.forEach(button => { button.disabled = true; });
        report('The goat is home!');
        sound?.('goat-home');
        onSolved?.(moves.length);
        const finish = () => {
          if (dead || !arrived) return;
          root.dataset.phase = 'won';
          onWin?.(moves.length);
        };
        if (reduced) finish();
        else winTimer = window.setTimeout(finish, 230);
      } else if (wantsHint) {
        wantsHint = false;
        hint();
      } else {
        stepPending();
      }
    }

    function animateStep(time) {
      const { origin, direction, next, started } = flight;
      const elapsed = Math.min(1, (time - started) / 145);
      const travel = elapsed * (2 - elapsed);
      const bounce = Math.sin(elapsed * Math.PI);
      const x = origin.x + direction.x * travel;
      const y = origin.y + direction.y * travel;
      drawAvatar(x, y, bounce * 0.14, direction.x * -9 * bounce);
      paintTrail({ x, y });
      if (elapsed < 1) frame = requestAnimationFrame(animateStep);
      else finishStep(next);
    }

    function stepPending() {
      if (dead || arrived || flight || !pending.length) return;
      const direction = pending.shift();
      clearHint();
      if (direction.x) facing = direction.x;
      const next = adjacent(position, direction, columns, rows);
      if (next < 0 || (walls[position] & direction.wall)) {
        pending = [];
        report('A hedge blocks that way.');
        sound?.('goat-bump');
        settleAvatar();
        if (!reduced) {
          bump?.cancel();
          bump = sprite.animate([
            { translate: '0 0' },
            { translate: `${direction.x * 11}% ${direction.y * 11}%` },
            { translate: '0 0' }
          ], { duration: 145, easing: 'ease-out' });
        }
        return;
      }
      report(instruction);
      const now = performance.now();
      if (now - lastStepSound > 65) {
        sound?.('goat-step');
        lastStepSound = now;
      }
      bump?.cancel();
      if (reduced) {
        finishStep(next);
        return;
      }
      flight = { origin: positionOf(position, columns), direction, next, started: now };
      root.dataset.phase = 'moving';
      frame = requestAnimationFrame(animateStep);
    }

    function request(direction, count = 1) {
      if (dead || arrived) return;
      pending = Array(count).fill(direction);
      wantsHint = false;
      stepPending();
    }

    function keyboard(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = directions[keys[event.key] ?? keys[event.key.toLowerCase()]];
      if (!direction) return;
      event.preventDefault();
      request(direction);
    }

    function tap(event) {
      const rect = field.getBoundingClientRect();
      const targetX = Math.floor((event.clientX - rect.left - field.clientLeft) / field.clientWidth * columns);
      const targetY = Math.floor((event.clientY - rect.top - field.clientTop) / field.clientHeight * rows);
      if (targetX < 0 || targetX >= columns || targetY < 0 || targetY >= rows) return;
      const { x, y } = positionOf(flight?.next ?? position, columns);
      const dx = targetX - x;
      const dy = targetY - y;
      if (!dx && !dy) return;
      if (dx && dy) {
        report('Tap a tile in the same row or column as the goat.');
        return;
      }
      const direction = directions.find(option => option.x === Math.sign(dx) && option.y === Math.sign(dy));
      request(direction, Math.abs(dx || dy));
    }

    function pointerDown(event) {
      if (!event.isPrimary || event.button !== 0 || arrived) return;
      field.focus({ preventScroll: true });
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
      field.setPointerCapture(event.pointerId);
    }

    function pointerUp(event) {
      if (event.pointerId !== touch?.id) return;
      const dx = event.clientX - touch.x;
      const dy = event.clientY - touch.y;
      touch = undefined;
      const threshold = Math.min(18, field.clientWidth / columns * 0.45);
      if (Math.hypot(dx, dy) < threshold) {
        tap(event);
      } else if (Math.abs(dx) >= Math.abs(dy)) {
        request(directions[dx < 0 ? 3 : 1]);
      } else {
        request(directions[dy < 0 ? 0 : 2]);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      window.clearTimeout(winTimer);
      bump?.cancel();
      flight = undefined;
      pending = [];
      wantsHint = false;
      touch = undefined;
    }

    function undo() {
      if (dead || arrived || (!moves.length && !flight)) return;
      const wasMoving = Boolean(flight);
      stop();
      if (!wasMoving) {
        position = moves.pop();
        trace(position);
      }
      sound?.('undo');
      clearHint();
      settleAvatar();
      readPosition();
      root.dataset.phase = 'idle';
      onMove?.(moves.length);
      report(instruction);
    }

    function restart() {
      if (dead) return;
      stop();
      position = startCell;
      traversed = [startCell];
      moves = [];
      arrived = false;
      facing = start.x < columns / 2 ? 1 : -1;
      commands.forEach(button => { button.disabled = false; });
      sound?.('restart');
      clearHint();
      settleAvatar();
      readPosition();
      root.dataset.phase = 'idle';
      onMove?.(0);
      report(instruction);
    }

    function hint() {
      if (dead || arrived) return;
      if (flight) {
        wantsHint = true;
        pending = [];
        return;
      }
      const index = towardHome(maze, position, homeDistances);
      const direction = directions[index];
      const { x, y } = positionOf(position, columns);
      positionNode(marker, x + 0.5 + 0.48 * direction.x, y + 0.5 + 0.48 * direction.y);
      marker.style.rotate = `${index * 90}deg`;
      marker.hidden = false;
      root.dataset.hint = direction.id;
      sound?.('hint');
      report(`Head ${direction.label} on the next path.`);
    }

    const observer = new ResizeObserver(fit);
    observer.observe(field);
    commands.forEach(button => {
      const direction = directions.find(item => item.id === button.dataset.direction);
      button.addEventListener('click', () => request(direction));
    });
    root.addEventListener('keydown', keyboard);
    field.addEventListener('pointerdown', pointerDown);
    field.addEventListener('pointerup', pointerUp);
    field.addEventListener('pointercancel', () => { touch = undefined; });
    root.dataset.phase = 'idle';
    fit();
    settleAvatar();
    readPosition();
    report(instruction);
    onMove?.(0);

    return {
      undo, restart, hint,
      destroy() {
        if (dead) return;
        dead = true;
        stop();
        observer.disconnect();
        root.remove();
      }
    };
  }

  globalThis.GoatHome = { count: levelCount, getLevel, mount };
})();
