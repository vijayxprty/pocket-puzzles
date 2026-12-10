(() => {
  "use strict";

  const capacity = 4;
  const hues = [
    ["Mint", "#59d4a4", "#0e8c6b", "●"],
    ["Rose", "#f68ba8", "#c33868", "◆"],
    ["Gold", "#ffcf66", "#cf7e1e", "✦"],
    ["Indigo", "#a6a0fa", "#5551ca", "▲"],
    ["Sky", "#75d8f8", "#1989bd", "✚"],
    ["Coral", "#ff9176", "#cd4b3b", "■"],
    ["Lime", "#c1eb72", "#6b9f24", "◇"],
    ["Plum", "#d996ea", "#923da2", "⬟"],
    ["Teal", "#61d8d1", "#18858a", "✿"],
    ["Cobalt", "#83b2ff", "#315bbf", "◈"],
    ["Amber", "#f8aa69", "#ba5b22", "☀"]
  ];

  const top = (tube) => tube[tube.length - 1];
  const copy = (board) => board.map((tube) => tube.slice());
  const runLength = (tube) => {
    const color = top(tube);
    let count = 0;
    while (count < tube.length && tube[tube.length - 1 - count] === color) count++;
    return count;
  };
  const sortedTube = (tube) => tube.length === capacity && runLength(tube) === capacity;
  const solved = (board) => board.every((tube) => tube.length === 0 || sortedTube(tube));

  function amount(board, from, to) {
    const source = board[from];
    const target = board[to];
    if (from === to || !source?.length || !target || target.length === capacity) return 0;
    if (target.length && top(source) !== top(target)) return 0;
    return Math.min(runLength(source), capacity - target.length);
  }

  function pour(board, from, to) {
    const count = amount(board, from, to);
    if (!count) return null;
    const next = copy(board);
    next[to].push(...next[from].splice(-count));
    return next;
  }

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  const packing = (board) => board.map((tube) => tube.join(".")).sort().join("|");
  const runs = (tube) => tube.reduce((total, color, index) =>
    total + (index === 0 || tube[index - 1] !== color ? 1 : 0), 0);

  // Every candidate is the inverse of an actual maximal pour. Leaving a
  // different color on top of the reverse donor would block the forward pour.
  function reverseCandidates(board, rng) {
    const choices = [];
    const empty = board.findIndex((tube) => tube.length === 0);
    for (let from = 0; from < board.length; from++) {
      const donor = board[from];
      if (!donor.length) continue;
      const color = top(donor);
      const run = runLength(donor);
      for (let to = 0; to < board.length; to++) {
        const receiver = board[to];
        if (from === to || receiver.length === capacity || (!receiver.length && to !== empty)) continue;
        const match = receiver.length && top(receiver) === color;
        const max = Math.min(run, capacity - receiver.length);
        for (let count = 1; count <= max; count++) {
          if (count === run && count !== donor.length) continue;
          if (match && donor.length !== capacity) continue;
          if (count === donor.length && !receiver.length) continue;
          let weight = rng() * 7;
          if (receiver.length && !match) weight += count < run || count === donor.length ? 2.1 : 0;
          if (receiver.length + count === capacity) weight += 1.1;
          if (count === donor.length) weight += 0.7;
          if (!receiver.length) weight -= 0.6;
          choices.push({ from, to, count, weight });
        }
      }
    }
    return choices.sort((a, b) => b.weight - a.weight);
  }

  const cache = new Map();
  const retrySeeds = { 7: 4408, 9: 3409, 44: 3444 };
  const lessons = [
    { board: [[0, 0], [0, 0]], solution: [[1, 0]] },
    { board: [[0, 0, 1, 1], [1, 1, 0, 0], []], solution: [[0, 2], [1, 0], [2, 1]] }
  ];

  function getLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > 200) throw new RangeError("Choose a level from 1 to 200");
    if (lessons[level - 1]) return lessons[level - 1];
    if (cache.has(level)) return cache.get(level);

    const rng = random((retrySeeds[level] ?? level) * 0x694b23 + 0xa531);
    const colors = Math.min(11, 2 + Math.floor((level + 8) / 18));
    const emptySlots = level < 12 || level > 185 ? 1 : 2;
    const steps = Math.floor(colors * 1.7 + (level % 20) * 0.27 + level / 27);
    const initial = Array.from({ length: colors }, (_, color) => Array(capacity).fill(color));
    for (let index = 0; index < emptySlots; index++) initial.push([]);
    let best;
    for (let attempt = 0; attempt < 5; attempt++) {
      let board = copy(initial);
      const path = [];
      const visited = new Set([packing(board)]);
      for (let step = 0; step < steps; step++) {
        let next;
        let move;
        for (const candidate of reverseCandidates(board, rng)) {
          const test = copy(board);
          test[candidate.to].push(...test[candidate.from].splice(-candidate.count));
          const key = packing(test);
          if (visited.has(key)) continue;
          next = test;
          move = [candidate.to, candidate.from];
          visited.add(key);
          break;
        }
        if (!next) break;
        board = next;
        path.unshift(move);
      }

      const mixed = board.reduce((total, tube) => total + Math.max(0, runs(tube) - 1), 0);
      const score = mixed * 3 + path.length;
      if (!best || score > best.score) best = { board, solution: path, score };
      if (path.length === steps && mixed >= Math.ceil(colors * 1.2)) break;
    }

    // Permute the tube positions without changing the solution.
    const positions = best.board.map((_, index) => index);
    for (let index = positions.length - 1; index > 0; index--) {
      const other = Math.floor(rng() * (index + 1));
      [positions[index], positions[other]] = [positions[other], positions[index]];
    }
    const result = {
      board: positions.map((position) => best.board[position]),
      solution: best.solution.map(([from, to]) => [positions.indexOf(from), positions.indexOf(to)])
    };
    cache.set(level, result);
    return result;
  }

  function solveHint(start, nodeLimit = 16000) {
    const visited = new Set();
    function search(board, remaining) {
      if (solved(board)) return [];
      if (!remaining || visited.size >= nodeLimit) return null;
      const key = packing(board);
      if (visited.has(key)) return null;

      visited.add(key);
      const moves = [];
      board.forEach((source, from) => {
        if (!source.length || runLength(source) === capacity) return;
        const empty = board.findIndex((tube) => tube.length === 0);
        board.forEach((target, to) => {
          if (!amount(board, from, to)) return;
          if (!target.length && (to !== empty || runLength(source) === source.length)) return;
          moves.push({ from, to, priority: Number(target.length > 0) * 4 + Number(runLength(source) === source.length) * 3 });
        });
      });
      moves.sort((a, b) => b.priority - a.priority);
      for (const { from, to } of moves) {
        const path = search(pour(board, from, to), remaining - 1);
        if (path) return [[from, to], ...path];
      }
      return null;
    }
    return search(start, 100);
  }

  const between = (start, end, progress) => start + (end - start) * progress;
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => value * value * (3 - 2 * value);
  const svg = (tag) => document.createElementNS("http://www.w3.org/2000/svg", tag);

  function cutLiquid(corners, down, height) {
    const result = [];
    const intersections = [];
    const distance = (point) => point[0] * down[0] + point[1] * down[1] - height;
    corners.forEach((end, index) => {
      const start = corners.at(index - 1);
      const a = distance(start);
      const b = distance(end);
      if ((a >= 0) !== (b >= 0)) {
        const ratio = a / (a - b);
        const cut = [between(start[0], end[0], ratio), between(start[1], end[1], ratio)];
        result.push(cut);
        intersections.push(cut);
      }
      if (b >= 0) result.push(end);
    });
    return { result, intersections };
  }

  function liquidSurface(width, height, angle) {
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    const down = [Math.sin(angle), Math.cos(angle)];
    const horizontal = width * down[0];
    const vertical = height * down[1];
    const farthest = Math.max(0, horizontal) + Math.max(0, vertical);
    const short = Math.min(Math.abs(horizontal), Math.abs(vertical));
    const long = Math.max(Math.abs(horizontal), Math.abs(vertical));
    // A horizontal waterline cuts a triangle near either corner and a trapezoid in between.
    const cornerFill = short / (2 * long);
    return (fill) => {
      let depth = long * fill + short / 2;
      if (fill < cornerFill) depth = Math.sqrt(2 * short * long * fill);
      else if (fill > 1 - cornerFill) depth = short + long - Math.sqrt(2 * short * long * (1 - fill));
      return cutLiquid(corners, down, farthest - depth);
    };
  }

  function streamSection(mouth, bend, surface, start, end) {
    const pointAt = (t, axis) => (1 - t) ** 2 * mouth[axis] + 2 * t * (1 - t) * bend[axis] + t ** 2 * surface[axis];
    const x = pointAt(start, 0);
    const y = pointAt(start, 1);
    const control = (value, axis) => value + (end - start) *
      ((1 - start) * (bend[axis] - mouth[axis]) + start * (surface[axis] - bend[axis]));
    return `M ${x} ${y} Q ${control(x, 0)} ${control(y, 1)} ${pointAt(end, 0)} ${pointAt(end, 1)}`;
  }

  function makeGlass() {
    const glass = document.createElement("span");
    glass.className = "color-glass";
    glass.setAttribute("aria-hidden", "true");
    const liquid = document.createElement("span");
    liquid.className = "color-liquid";
    glass.append(liquid);
    return { glass, liquid };
  }

  function drawUnits(liquid, tube) {
    const units = tube.map((color) => {
      const unit = document.createElement("span");
      const mark = document.createElement("span");
      const [, light, dark, symbol] = hues[color];
      unit.className = "color-unit";
      unit.style.setProperty("--unit-light", light);
      unit.style.setProperty("--unit-dark", dark);
      mark.textContent = symbol;
      unit.append(mark);
      return unit;
    });
    liquid.replaceChildren(...units);
    return units;
  }

  function drawFill(units, tube, fill) {
    units.forEach((unit, depth) => {
      const fraction = clamp01(fill - depth);
      unit.hidden = fraction < 0.002;
      unit.style.setProperty("--unit-fill", `${fraction * 25}%`);
      unit.classList.toggle("has-surface", fill <= depth + 1.001 || tube[depth + 1] !== tube[depth]);
      unit.firstElementChild.style.opacity = String(clamp01((fraction - 0.30) * 2));
    });
  }

  function mount(container, { level, onMove, onSolved, onWin, onStatus, sound }) {
    const layout = getLevel(level);
    const replays = new Map();
    let hintBoard = layout.board;
    for (const move of layout.solution) {
      replays.set(JSON.stringify(hintBoard), move);
      hintBoard = pour(hintBoard, ...move);
    }
    const module = document.createElement("div");
    module.className = "color-game";
    module.style.setProperty("--color-columns", Math.min(layout.board.length, 5));
    module.dataset.count = layout.board.length;
    module.dataset.phase = "idle";
    container.replaceChildren(module);

    let board = copy(layout.board);
    let history = [];
    let selected = -1;
    let hintTarget = -1;
    let landingTaps = [];
    let phase = "idle";
    let finished = false;
    let disposed = false;
    let frame = 0;
    let body;
    let pose;
    let dimensions;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pace = () => reduced.matches ? 0.48 : 1;
    const instructions = level === 1 ? "Tap either tube, then tap the other to combine the color." : "Tap a tube, then tap where you want to pour.";
    const selectionMessage = (index) => `Pour ${hues[top(board[index])][0].toLowerCase()} into a matching or empty tube.`;

    const tubeButtons = board.map((_, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "color-tube-button";
      const { glass, liquid } = makeGlass();
      const shadow = document.createElement("span");
      shadow.className = "color-tube-shadow";
      shadow.setAttribute("aria-hidden", "true");
      button.append(shadow, glass);
      button.addEventListener("click", () => selectTube(index));
      module.append(button);
      return { button, glass, liquid };
    });

    const carried = document.createElement("div");
    carried.className = "color-carried";
    carried.setAttribute("aria-hidden", "true");
    carried.hidden = true;
    const floating = makeGlass();
    const water = svg("svg");
    water.classList.add("color-flight-water");
    floating.liquid.append(water);
    carried.append(floating.glass);

    const flow = svg("svg");
    flow.classList.add("color-flow");
    flow.setAttribute("aria-hidden", "true");
    flow.setAttribute("hidden", "");
    const stream = svg("path");
    const gloss = svg("path");
    const ripples = svg("ellipse");
    stream.classList.add("color-flow-water");
    gloss.classList.add("color-flow-highlight");
    ripples.classList.add("color-flow-ripple");
    flow.append(stream, gloss, ripples);
    module.append(flow, carried);

    function setPhase(next) {
      phase = next;
      module.dataset.phase = next;
    }

    function stopFrames() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function animate(next, time, draw, done) {
      stopFrames();
      setPhase(next);
      const start = performance.now();
      const duration = time * pace();
      const step = (now) => {
        if (disposed) return;
        const progress = clamp01((now - start) / duration);
        draw(progress);
        if (progress < 1) frame = requestAnimationFrame(step);
        else {
          frame = 0;
          done();
        }
      };
      draw(0);
      frame = requestAnimationFrame(step);
    }

    function renderControls() {
      tubeButtons.forEach(({ button }, index) => {
        button.classList.toggle("is-selected", selected === index);
        button.classList.toggle("is-hint", hintTarget === index);
        button.setAttribute("aria-pressed", String(selected === index));
      });
    }

    function renderTube(index, refill = true) {
      const { button, liquid } = tubeButtons[index];
      const tube = board[index];
      const complete = sortedTube(tube);
      button.classList.toggle("is-complete", complete);
      const contents = tube.slice().reverse().map((color) => hues[color][0].toLowerCase()).join(", ");
      button.setAttribute("aria-label", `Tube ${index + 1}. ${contents ? `Top to bottom: ${contents}` : "Empty"}.${complete ? " Sorted." : ""}`);
      if (refill) drawFill(drawUnits(liquid, tube), tube, tube.length);
    }

    function render() {
      renderControls();
      tubeButtons.forEach((_, index) => renderTube(index));
    }

    function geometry(index) {
      const box = tubeButtons[index].glass.getBoundingClientRect();
      const panel = module.getBoundingClientRect();
      return { x: box.left - panel.left + box.width / 2, y: box.top - panel.top, angle: 0, width: box.width, height: box.height };
    }

    function ownCarrier(index, origin) {
      if (selected >= 0 && selected !== index) tubeButtons[selected].button.classList.remove("is-carried");
      selected = index;
      tubeButtons[index].button.classList.add("is-carried");
      carried.hidden = false;
      carried.style.width = `${origin.width}px`;
      carried.style.height = `${origin.height}px`;
      const width = Math.max(1, origin.width - 8);
      const height = Math.max(1, origin.height - 13);
      water.setAttribute("viewBox", `0 0 ${width} ${height}`);
      const layers = board[index].map((color, depth) => {
        const [, light, dark, symbol] = hues[color];
        const band = svg("polygon");
        const edge = svg("line");
        const marker = svg("text");
        band.setAttribute("fill", light);
        edge.setAttribute("stroke", dark);
        marker.textContent = symbol;
        marker.setAttribute("x", width / 2);
        marker.setAttribute("y", height * (1 - (depth + 0.5) / capacity));
        return { band, edge, marker };
      });
      water.replaceChildren(...layers.slice().reverse().flatMap(({ band, edge }) => [band, edge]),
        ...layers.map(({ marker }) => marker));
      body = { width, height, layers, tube: board[index], fill: board[index].length, glassWidth: origin.width };
    }

    function paintCarried(angle) {
      const { width, height, layers, tube, fill } = body;
      if (Math.abs(angle - body.lastAngle) < 0.001 && Math.abs(fill - body.lastFill) < 0.002) return;
      body.lastAngle = angle;
      body.lastFill = fill;
      const slice = liquidSurface(width, height, angle);
      const topLayer = Math.ceil(fill) - 1;
      layers.forEach(({ band, edge, marker }, depth) => {
        const level = clamp01(fill - depth);
        const visibleSurface = level > 0.002 && (depth >= topLayer
          || tube[depth + 1] !== tube[depth]);
        band.style.display = visibleSurface ? "" : "none";
        edge.style.display = visibleSurface ? "" : "none";
        marker.style.opacity = String(clamp01((level - 0.32) * 2) * clamp01(1 - Math.abs(angle) * 2));
        if (!visibleSurface) return;
        const surface = slice((depth + level) / capacity);
        band.setAttribute("points", surface.result.map((point) => point.map((value) => value.toFixed(2)).join(",")).join(" "));
        if (surface.intersections.length === 2) {
          const [[x1, y1], [x2, y2]] = surface.intersections;
          edge.setAttribute("x1", x1);
          edge.setAttribute("y1", y1);
          edge.setAttribute("x2", x2);
          edge.setAttribute("y2", y2);
        } else {
          edge.style.display = "none";
        }
      });
    }

    function position(value) {
      pose = value;
      carried.style.transform = `translate3d(${value.x}px, ${value.y}px, 0) rotate(${value.angle}rad)`;
      paintCarried(value.angle);
    }

    function interpolate(start, end, progress, arch = 0) {
      return {
        x: between(start.x, end.x, progress),
        y: between(start.y, end.y, progress) - arch * Math.sin(Math.PI * progress),
        angle: between(start.angle, end.angle, progress)
      };
    }

    function hover(origin) {
      setPhase("hovering");
      if (reduced.matches) return;
      const start = performance.now();
      const step = (now) => {
        const lift = 2.1 * (1 - Math.cos((now - start) / 520));
        position({ ...origin, y: origin.y - lift });
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }

    function beginSelection(index, guidedTarget = -1) {
      clearFlight();
      const home = geometry(index);
      const raised = { ...home, y: home.y - (reduced.matches ? 12 : 20) };
      ownCarrier(index, home);
      hintTarget = guidedTarget;
      position(home);
      renderControls();
      animate("lifting", 175, (t) => position(interpolate(home, raised, ease(t))), () => hover(raised));
    }

    function clearFlight() {
      stopFrames();
      selected = -1;
      landingTaps = [];
      hintTarget = -1;
      body = undefined;
      pose = undefined;
      carried.hidden = true;
      flow.setAttribute("hidden", "");
      tubeButtons.forEach(({ button }) => button.classList.remove("is-carried", "is-arriving", "is-receiving", "is-rejected"));
      setPhase("idle");
    }

    function land(finish = instructions) {
      const queue = landingTaps;
      const partialTarget = tubeButtons.findIndex(({ button }) => button.classList.contains("is-receiving"));
      clearFlight();
      if (partialTarget >= 0) renderTube(partialTarget);
      renderControls();
      if (finished) {
        onStatus("Every color is sorted.");
        onWin(history.length);
      } else {
        onStatus(finish);
        queue.forEach(selectTube);
      }
    }

    function returnTube(from, message) {
      const start = pose;
      const home = geometry(from);
      const distance = Math.hypot(start.x - home.x, start.y - home.y);
      animate("returning", Math.min(320, 175 + distance * 0.50), (t) => {
        const point = interpolate(start, home, ease(t), Math.min(13, distance * 0.08) * pace());
        point.angle = start.angle * (1 - ease(clamp01(t * 1.35)));
        position(point);
      }, () => land(message));
    }

    function drawFlow(target, color, fill, head, tail, ripple, progress) {
      const [, light, dark] = hues[color];
      const edge = Math.sign(pose.angle) * body.glassWidth * 0.32;
      const x = pose.x + edge * Math.cos(pose.angle);
      const y = pose.y + edge * Math.sin(pose.angle);
      const endY = target.y + target.height - 6 - (target.height - 14) * fill / capacity;
      const drift = Math.sin(progress * Math.PI * 8) * 0.75;
      const path = streamSection([x, y], [between(x, target.x, 0.7) + drift, between(y, endY, 0.52)],
        [target.x, endY], tail, head);
      const taper = clamp01((head - tail) * 2);
      flow.style.opacity = String(clamp01((head - tail) * 8));
      stream.setAttribute("d", path);
      stream.setAttribute("stroke", dark);
      stream.setAttribute("stroke-width", String(4 + taper * 2));
      gloss.setAttribute("d", path);
      gloss.setAttribute("stroke", light);
      gloss.setAttribute("stroke-width", String(2 + taper * 1.4));
      ripples.setAttribute("cx", target.x);
      ripples.setAttribute("cy", endY);
      ripples.setAttribute("rx", 3 + ripple * 5 + drift);
      ripples.setAttribute("ry", 1 + ripple * 1.2);
      ripples.setAttribute("stroke", light);
      ripples.style.opacity = String(ripple * 0.8);
    }

    function startPour(from, to, target, next) {
      const amount = next[to].length - board[to].length;
      const sourceFill = board[from].length;
      const targetFill = board[to].length;
      const color = top(board[from]);
      const tilt = pose;
      const targetView = tubeButtons[to];
      const receiving = drawUnits(targetView.liquid, next[to]);
      targetView.button.classList.add("is-receiving");
      drawFill(receiving, next[to], targetFill);
      flow.removeAttribute("hidden");
      const duration = 305 + amount * 44;
      const transit = 35 + (target.height - target.height * targetFill / capacity) / 3;
      const total = duration + transit;
      const winning = solved(next);
      onStatus(`Pouring ${hues[color][0].toLowerCase()}.`);
      animate("pouring", total, (t) => {
        const elapsed = t * total;
        const emitted = ease(clamp01(elapsed / duration));
        const collected = ease(clamp01((elapsed - transit) / duration));
        const fill = targetFill + amount * collected;
        body.fill = sourceFill - amount * emitted;
        position({ ...tilt, angle: tilt.angle + Math.sign(tilt.angle) * Math.sin(t * Math.PI) * 0.08 });
        const head = clamp01(elapsed / transit) ** 2;
        const tail = clamp01((elapsed - duration) / transit) ** 2;
        const ripple = Math.min(clamp01((elapsed - transit) / 32), clamp01((total - elapsed) / 38));
        drawFlow(target, color, fill, head, tail, ripple, t);
        drawFill(receiving, next[to], fill);
      }, () => {
        flow.setAttribute("hidden", "");
        targetView.button.classList.remove("is-receiving", "is-arriving");
        history.push(board);
        board = next;
        finished = winning;
        renderTube(from);
        renderTube(to, false);
        onMove(history.length);
        if (finished) onSolved?.(history.length);
        returnTube(from);
      });
      sound?.("pour", { units: amount, sorted: !winning && sortedTube(next[to]), duration: duration * pace() });
    }

    function visitTarget(from, to) {
      const target = geometry(to);
      const home = geometry(from);
      const start = pose;
      const sourceOnLeft = home.x <= target.x;
      const fitsLeft = target.x >= home.height + 10;
      const fitsRight = module.clientWidth - target.x >= home.height + 10;
      const direction = sourceOnLeft ? (fitsLeft || !fitsRight ? 1 : -1) : (fitsRight || !fitsLeft ? -1 : 1);
      const next = pour(board, from, to);
      const blocked = board[to].length === capacity;
      const error = blocked ? "That tube is full. Pick another tube." : "Those colors don’t match. Pick another tube.";
      const over = {
        x: target.x + direction * -8,
        y: target.y - Math.max(27, body.glassWidth * 0.32 + 12),
        angle: direction * 1.22
      };
      tubeButtons[to].button.classList.add("is-arriving");
      hintTarget = -1;
      renderControls();
      onStatus("Moving above the selected tube.");
      const travel = Math.min(330, 160 + Math.hypot(target.x - home.x, target.y - home.y) * 0.42);
      animate("approach", travel, (t) => position(interpolate(start, over, ease(t), 13 * pace())), () => {
        if (!next) {
          const targetButton = tubeButtons[to].button;
          targetButton.classList.remove("is-arriving");
          targetButton.classList.add("is-rejected");
          onStatus(error);
          animate("rejecting", 140, (t) => {
            position({ ...over, y: over.y - Math.sin(t * Math.PI) * 11 * pace(),
              angle: over.angle + Math.sin(t * Math.PI * 3) * (1 - t) * 0.13 });
          }, () => returnTube(from, error));
          sound?.("invalid");
          return;
        }
        const tipped = { ...over, x: target.x, angle: direction * 1.77 };
        animate("tilting", 125, (t) => position(interpolate(over, tipped, ease(t))), () => startPour(from, to, target, next));
      });
    }

    function selectTube(index) {
      if (disposed || finished) return;
      if (phase === "returning") {
        if (landingTaps.length < 2) landingTaps.push(index);
        return;
      }
      if (phase !== "idle" && phase !== "lifting" && phase !== "hovering") return;
      if (selected < 0) {
        if (board[index].length === 0) {
          sound?.("invalid");
          onStatus("Pick a tube containing color first.");
          return;
        }
        beginSelection(index);
        onStatus(selectionMessage(index));
        sound?.("select");
      } else if (selected === index) {
        sound?.("deselect");
        returnTube(selected);
      } else {
        visitTarget(selected, index);
      }
    }

    function reset(next) {
      clearFlight();
      board = next;
      finished = false;
      onMove(history.length);
      onStatus(instructions);
      render();
    }

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (dimensions && (Math.abs(dimensions.width - width) > 1 || Math.abs(dimensions.height - height) > 1) && selected >= 0) land();
      dimensions = { width, height };
    }) : undefined;
    observer?.observe(module);

    render();
    onStatus(instructions);
    return {
      undo() {
        if (!disposed && history.length) {
          reset(history.pop());
          sound?.("undo");
        }
      },
      restart() {
        if (disposed) return;
        const changed = history.length > 0 || selected >= 0;
        history = [];
        reset(copy(layout.board));
        if (changed) sound?.("restart");
      },
      hint() {
        if (disposed || finished || (phase !== "idle" && phase !== "hovering")) return;
        const move = replays.get(JSON.stringify(board)) || solveHint(board)?.[0];
        if (!move) {
          onStatus("Try undoing a move or restarting to find a route.");
          return;
        }
        const [source, target] = move;
        const changed = selected !== source || hintTarget !== target;
        if (selected !== source) beginSelection(source, target);
        else {
          hintTarget = target;
          renderControls();
        }
        onStatus(`Try pouring tube ${source + 1} into tube ${target + 1}.`);
        if (changed) sound?.("hint");
      },
      destroy() {
        disposed = true;
        observer?.disconnect();
        clearFlight();
        module.remove();
      }
    };
  }

  globalThis.ColorGame = { mount, getLevel, pour, solved, solveHint, packing };
})();
