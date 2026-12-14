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
  const originalLevelCount = 200;
  const levelCount = 2000;
  const cache = new Map();
  const animals = [
    { id: 'goat', name: 'goat', home: 'barn' },
    { id: 'dog', name: 'dog', home: 'kennel' },
    { id: 'rabbit', name: 'rabbit', home: 'burrow' },
    { id: 'cat', name: 'cat', home: 'cottage' }
  ];
  const seasons = ['meadow', 'orchard', 'autumn', 'twilight'];
  const expandedSeasons = [...seasons, 'creek', 'heather'];
  const expansion = [
    {
      first: 201, last: 650, target: [15, 28], minimumDepth: 1, keyDepth: [2, 4],
      sizes: [[[5, 6], [6, 5], [6, 6]], [[6, 7], [7, 6], [7, 7]], [[7, 8], [8, 7], [8, 8]]]
    },
    {
      first: 651, last: 1325, target: [41, 56], minimumDepth: 4, keyDepth: [5, 7],
      sizes: [[[9, 10], [10, 9], [9, 11]], [[10, 11], [11, 10], [10, 12]], [[11, 12], [12, 11], [12, 12]]]
    },
    {
      first: 1326, last: 2000, target: [70, 96], minimumDepth: 7, keyDepth: [8, 11],
      sizes: [[[12, 13], [13, 12], [12, 14]], [[13, 14], [14, 13], [13, 15]], [[14, 15], [15, 14], [15, 15]]]
    }
  ];
  const locks = [
    { name: 'Amber', bright: '#ffe59b', dark: '#755025', symbol: '●' },
    { name: 'Blue', bright: '#a7eaff', dark: '#325678', symbol: '◆' },
    { name: 'Berry', bright: '#ffc1dd', dark: '#743e68', symbol: '★' }
  ];
  const openingLessons = [
    { size: [5, 6], start: [0, 5], side: 'north', length: 12, gates: 0 },
    { size: [6, 5], start: [5, 0], side: 'south', length: 15, gates: 0 },
    { size: [5, 7], start: [4, 6], side: 'west', length: 19, gates: 0 },
    { size: [7, 6], start: [0, 5], side: 'north', length: 21, gates: 1 },
    { size: [6, 8], start: [5, 4], side: 'west', length: 24, gates: 1 }
  ];

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dimensions(level) {
    if (level <= 18) return [6, 7];
    if (level <= 32) return [7, 8];
    if (level <= 50) return [8, 8];
    if (level <= 81) return [9, 10];
    if (level <= 112) return [10, 11];
    if (level <= 125) return [11, 12];
    if (level <= 150) return [12, 13];
    if (level <= 175) return [13, 14];
    return [14, 15];
  }

  function expandedPlan(level) {
    const tier = expansion.findIndex(range => level <= range.last);
    const plan = expansion[tier];
    const rank = level - plan.first;
    const progress = rank / (plan.last - plan.first);
    const rng = random(Math.imul(level, 0x1722a7dd) ^ 0x46a1e1);
    const sizes = plan.sizes[Math.min(plan.sizes.length - 1, Math.floor(progress * plan.sizes.length))];
    const size = sizes[Math.floor(rng() * sizes.length)];
    const [low, high] = plan.target;
    const target = low + Math.round((high - low) * progress) + Math.floor(rng() * 5) - 2;
    const entry = Math.floor(rng() * directions.length);
    const otherSide = rng() < 0.68 ? 2 : rng() < 0.5 ? 1 : 3;
    const gateCount = tier === 0 ? Number(rank % 5 === 4 || (progress > 0.28 && rank % 3 !== 0)) :
      tier + Number(progress > 0.76 || (progress > 0.46 && rank % 3 === 1));
    return {
      size, tier, target, gateCount,
      minimumDepth: plan.minimumDepth,
      desiredDepth: plan.keyDepth[0] + Math.floor((plan.keyDepth[1] - plan.keyDepth[0]) * progress),
      entry: directions[entry].id,
      exit: directions[(entry + otherSide) % directions.length].id,
      gateShift: Math.floor(rng() * 5) - 2,
      theme: expandedSeasons[(rank + Math.floor(rank / animals.length) + tier * 2) % expandedSeasons.length]
    };
  }

  function adjacent(cell, direction, columns, rows) {
    const x = cell % columns + direction.x;
    const y = Math.floor(cell / columns) + direction.y;
    return x >= 0 && x < columns && y >= 0 && y < rows ? y * columns + x : -1;
  }

  const positionOf = (cell, columns) => ({ x: cell % columns, y: Math.floor(cell / columns) });
  const edgeId = (from, to, cells) => Math.min(from, to) * cells + Math.max(from, to);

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

  function passages(walls, columns, rows) {
    return Array.from(walls, (blocked, cell) => directions.map(direction =>
      blocked & direction.wall ? -1 : adjacent(cell, direction, columns, rows)));
  }

  function rootTree(exits, start) {
    const parent = new Int16Array(exits.length).fill(-1);
    const depth = new Uint16Array(exits.length);
    const queue = [start];
    parent[start] = start;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      for (const next of exits[cell]) {
        if (next < 0 || parent[next] >= 0) continue;
        parent[next] = cell;
        depth[next] = depth[cell] + 1;
        queue.push(next);
      }
    }
    return { parent, depth };
  }

  function mainPath(tree, home) {
    const path = [home];
    while (tree.parent[path.at(-1)] !== path.at(-1)) path.push(tree.parent[path.at(-1)]);
    return path.reverse();
  }

  function branchKeys(exits, path, count, minimumDepth, preferredDepth, rng, gateShift = 0) {
    const pathCells = new Set(path);
    const gates = [];
    let low = 0;
    for (let index = 0; index < count; index++) {
      const high = Math.round((index + 1) * (path.length - 1) / (count + 0.48)) + gateShift * (index % 2 ? -1 : 1);
      let best;
      for (let junction = low; junction < high - 1; junction++) {
        const base = path[junction];
        const branch = exits[base].filter(cell => cell >= 0 && !pathCells.has(cell)).map(cell => [cell, base, 1]);
        for (let cursor = 0; cursor < branch.length; cursor++) {
          const [cell, from, depth] = branch[cursor];
          if (depth >= minimumDepth) {
            const junctionBalance = Math.abs((low + high) / 2 - junction) / (high - low);
            const score = Math.abs(depth - preferredDepth) + junctionBalance + rng() * 0.8;
            if (!best || score < best.score) best = { key: cell, score };
          }
          for (const next of exits[cell]) {
            if (next >= 0 && next !== from) branch.push([next, cell, depth + 1]);
          }
        }
      }
      if (!best) return null;
      gates.push({ from: path[high - 1], to: path[high], key: best.key });
      low = high;
    }
    return gates;
  }

  function rulesFor(maze) {
    const cells = maze.walls.length;
    const locksByEdge = new Map();
    const keyAt = new Uint8Array(cells);
    maze.gates.forEach(({ from, to, key }, index) => {
      locksByEdge.set(edgeId(from, to, cells), index);
      keyAt[key] = 1 << index;
    });
    const edges = passages(maze.walls, maze.columns, maze.rows).map((options, from) => options.map(to => ({
      to, gate: to < 0 ? -1 : locksByEdge.get(edgeId(from, to, cells)) ?? -1
    })));
    return { edges, keyAt, combinations: 1 << maze.gates.length };
  }

  const permits = (edge, mask) => edge.to >= 0 && (edge.gate < 0 || Boolean(mask & (1 << edge.gate)));

  function solve(rules, start, home, held = 0) {
    const { edges, keyAt, combinations } = rules;
    const origin = start * combinations + held;
    const parents = new Int16Array(edges.length * combinations).fill(-2);
    const entered = new Uint8Array(parents.length);
    const queue = [origin];
    parents[origin] = -1;
    for (let head = 0; head < queue.length; head++) {
      const encoded = queue[head];
      const cell = Math.floor(encoded / combinations);
      const owned = encoded % combinations;
      if (cell === home) {
        const route = [];
        for (let state = encoded; parents[state] >= 0; state = parents[state]) route.push(entered[state]);
        return route.reverse();
      }
      edges[cell].forEach((edge, direction) => {
        if (!permits(edge, owned)) return;
        const next = edge.to * combinations + (owned | keyAt[edge.to]);
        if (parents[next] !== -2) return;
        parents[next] = encoded;
        entered[next] = direction;
        queue.push(next);
      });
    }
    return [];
  }

  function endCells(side, columns, rows) {
    if (side === 'west' || side === 'east') {
      return Array.from({ length: rows }, (_, y) => y * columns + (side === 'west' ? 0 : columns - 1));
    }
    return Array.from({ length: columns }, (_, x) => (side === 'north' ? 0 : rows - 1) * columns + x);
  }

  function getLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > levelCount) throw new RangeError('Choose a maze from level 1 to 2000');
    if (cache.has(level)) return cache.get(level);

    const lesson = openingLessons[level - 1];
    const extension = level > originalLevelCount ? expandedPlan(level) : null;
    const [columns, rows] = extension?.size ?? lesson?.size ?? dimensions(level);
    const rng = random(Math.imul(level, 0x7f4a7c15) + 0x4cbe83);
    const tier = extension?.tier ?? (level <= 50 ? 0 : level <= 125 ? 1 : 2);
    const depthBias = [0.67, 0.85, 0.93][tier];
    const target = extension?.target ?? lesson?.length ?? (tier === 0 ? 15 + Math.floor(level * 0.24) :
      tier === 1 ? 40 + Math.floor((level - 51) * 0.21) : 68 + Math.floor((level - 126) * 0.40));
    const gateCount = extension?.gateCount ?? lesson?.gates ?? (tier === 0 ? Number(level >= 19 && level % 3 !== 0) :
      tier === 1 ? 1 + Number(level >= 96) : 2 + Number(level >= 169));
    const minimumDepth = extension?.minimumDepth ?? [1, 4, 6][tier];
    const desiredDepth = extension?.desiredDepth ?? [2 + Number(level > 28), 5 + Number(level > 84), 8 + Number(level > 156) * 2][tier];
    const entry = extension ? endCells(extension.entry, columns, rows) : null;
    const side = extension?.exit ?? lesson?.side ?? (level % 8 === 0 ? 'west' : level % 8 === 5 ? 'east' : 'north');
    const preferredAttempts = 52;
    const maxAttempts = extension ? 160 : preferredAttempts;
    let possibleHomes = endCells(side, columns, rows);
    const span = entry?.length ?? columns;
    const margin = Math.max(1, Math.floor(span / 3));
    let best;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt === preferredAttempts) {
        if (best) break;
        // Keep the full key detours on tight boards by considering more exits.
        possibleHomes = [...new Set(directions.filter(direction => direction.id !== extension.entry)
          .flatMap(direction => endCells(direction.id, columns, rows)))];
      }
      const lowerLeft = Math.floor(rng() * margin);
      const startX = level % 2 ? lowerLeft : span - 1 - lowerLeft;
      const [x, y] = lesson?.start ?? [startX, rows - 1];
      const start = entry?.[startX] ?? y * columns + x;
      const walls = carve(columns, rows, start, rng, depthBias);
      const exits = passages(walls, columns, rows);
      const tree = rootTree(exits, start);
      for (const home of possibleHomes) {
        if (home === start || tree.depth[home] < target - (tier === 2 ? 7 : 5)) continue;
        const path = mainPath(tree, home);
        const junctions = path.filter(cell => exits[cell].filter(next => next >= 0).length >= 3).length;
        const openness = exits[home].filter(next => next >= 0).length;
        const score = Math.abs(tree.depth[home] - target) * 2.8 + (openness - 1) +
          Math.max(0, [3, 7, 9][tier] - junctions) * 2 + rng();
        if (best && best.score <= score) continue;
        const gates = branchKeys(exits, path, gateCount, minimumDepth, desiredDepth, rng, extension?.gateShift);
        if (!gates) continue;
        best = { walls, start, home, gates, score };
      }
      if (attempt >= 7 && best && best.score < 3.4) break;
    }

    if (!best) throw new Error(`Could not build maze level ${level}`);
    const maze = {
      columns,
      rows,
      walls: Object.freeze(Array.from(best.walls)),
      gates: Object.freeze(best.gates.map(Object.freeze)),
      animal: animals[(level - 1) % animals.length].id,
      theme: extension?.theme ?? seasons[(level - 1 + Math.floor((level - 1) / 4)) % seasons.length]
    };
    const solution = solve(rulesFor(maze), best.start, best.home).map(index => directions[index].id);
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

  function drawShelter(ctx, x, y, animal) {
    if (animal === 'goat') {
      drawBarn(ctx, x, y);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ellipse(ctx, 0.5, 0.83, 0.43, 0.11, '#59493144');
    if (animal === 'rabbit') {
      ellipse(ctx, 0.50, 0.65, 0.40, 0.22, '#5c6238');
      ellipse(ctx, 0.48, 0.587, 0.37, 0.20, '#86945a');
      ellipse(ctx, 0.52, 0.71, 0.233, 0.161, '#b19871');
      ellipse(ctx, 0.52, 0.743, 0.169, 0.136, '#48332d');
      ellipse(ctx, 0.47, 0.776, 0.13, 0.058, '#6a4c3b');
      ellipse(ctx, 0.44, 0.854, 0.24, 0.055, '#d9bc8b');
      line(ctx, 0.28, 0.49, 0.23, 0.38, 0.026, '#5b754c');
      line(ctx, 0.29, 0.52, 0.33, 0.385, 0.026, '#5b754c');
      ellipse(ctx, 0.74, 0.504, 0.039, 0.033, '#ffe2a5');
      ellipse(ctx, 0.791, 0.535, 0.031, 0.027, '#df9b81');
    } else if (animal === 'dog') {
      polygon(ctx, [[0.18, 0.83], [0.18, 0.45], [0.5, 0.23], [0.83, 0.45], [0.83, 0.83]], '#b77343');
      polygon(ctx, [[0.15, 0.46], [0.5, 0.16], [0.88, 0.45], [0.81, 0.52], [0.5, 0.27], [0.22, 0.53]], '#73443d');
      line(ctx, 0.175, 0.449, 0.5, 0.181, 0.031, '#c17c60');
      line(ctx, 0.5, 0.181, 0.848, 0.442, 0.029, '#d9926c');
      line(ctx, 0.25, 0.55, 0.78, 0.55, 0.017, '#8c503e66');
      line(ctx, 0.25, 0.70, 0.78, 0.70, 0.017, '#8c503e66');
      ellipse(ctx, 0.515, 0.718, 0.17, 0.139, '#6b402e');
      ctx.fillStyle = '#6b402e';
      ctx.fillRect(0.345, 0.735, 0.34, 0.11);
      ellipse(ctx, 0.515, 0.446, 0.092, 0.042, '#f6d089');
      line(ctx, 0.47, 0.448, 0.556, 0.448, 0.024, '#83644a');
    } else {
      ctx.fillStyle = '#e9c9a0';
      ctx.fillRect(0.19, 0.37, 0.63, 0.47);
      polygon(ctx, [[0.1, 0.42], [0.41, 0.15], [0.61, 0.15], [0.90, 0.42], [0.88, 0.48], [0.12, 0.48]], '#574b64');
      polygon(ctx, [[0.12, 0.412], [0.41, 0.13], [0.61, 0.13], [0.88, 0.412]], '#947781');
      line(ctx, 0.31, 0.254, 0.72, 0.254, 0.019, '#d9a4a37f');
      line(ctx, 0.21, 0.357, 0.81, 0.357, 0.019, '#d9a4a37f');
      ctx.fillStyle = '#6c5565';
      ctx.fillRect(0.53, 0.52, 0.19, 0.32);
      ellipse(ctx, 0.35, 0.604, 0.103, 0.108, '#72545b');
      ellipse(ctx, 0.35, 0.604, 0.072, 0.076, '#ffe5a5');
      line(ctx, 0.35, 0.54, 0.35, 0.668, 0.014, '#806375');
      line(ctx, 0.28, 0.607, 0.42, 0.607, 0.014, '#806375');
      ellipse(ctx, 0.66, 0.68, 0.016, 0.016, '#e5aa71');
    }
    ctx.restore();
  }

  const gardenTones = {
    meadow: {
      lawn: ['#c3ce8a', '#aab976', '#95ab6d'], path: ['#f5dfae', '#eed5a2', '#e9c78f'], edge: '#deb984',
      hedge: ['#3e5839', '#658250', '#78965b', '#6b8c53', '#a9b87677'], flowers: ['#fbefa9', '#e9a68a'], start: '#aec381'
    },
    orchard: {
      lawn: ['#d4db9b', '#b5c385', '#9ab27d'], path: ['#fae3bf', '#f3d6af', '#ebc5a4'], edge: '#c79580',
      hedge: ['#4b654b', '#7c8d64', '#a6a578', '#8a9e72', '#e1beab80'], flowers: ['#ffddd9', '#f8c0bd'], start: '#a3c083'
    },
    autumn: {
      lawn: ['#d5b482', '#c39765', '#af8059'], path: ['#f5dfb1', '#f3d4a2', '#edc58c'], edge: '#c28c61',
      hedge: ['#704d3e', '#9c663d', '#ce9054', '#af7346', '#f6c47e88'], flowers: ['#f9f0b3', '#e28159'], start: '#c8a26b'
    },
    twilight: {
      lawn: ['#a3acb5', '#7d8c9f', '#63758f'], path: ['#dad4df', '#c7c5d9', '#b2bbcd'], edge: '#9a9bb4',
      hedge: ['#384c63', '#526983', '#7e819a', '#687a95', '#bfc7db88'], flowers: ['#ffe3a9', '#f9bbd9'], start: '#8c9fad'
    },
    creek: {
      lawn: ['#a5d1c6', '#80b6ae', '#64948e'], path: ['#f3e9c8', '#e8dab6', '#d9c5a1'], edge: '#a99574',
      hedge: ['#334f59', '#53757d', '#77a3a2', '#5d878d', '#c1e4d495'], flowers: ['#f7f5de', '#d9ace1'], start: '#9cc9bb'
    },
    heather: {
      lawn: ['#d9bfd6', '#bf9cb9', '#9a82a0'], path: ['#f8e7c8', '#ecd7b5', '#dec6a5'], edge: '#c09c8b',
      hedge: ['#594661', '#855e87', '#ad7fa7', '#986c93', '#f5c6e099'], flowers: ['#ffe29c', '#f4c8ee'], start: '#c8a8c4'
    }
  };

  function drawHedge(ctx, x, y, horizontal, rng, tone) {
    ctx.save();
    ctx.translate(x, y);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    line(ctx, 0.02, 0.062, 0.98, 0.062, 0.2, '#49452d3d');
    line(ctx, 0.018, 0, 0.982, 0, 0.206, tone[0]);
    line(ctx, 0.04, -0.033, 0.96, -0.033, 0.14, tone[1]);
    for (let index = 0; index < 5; index++) {
      const mid = index * 0.2 + 0.08 + rng() * 0.065;
      const crest = -0.037 - rng() * 0.035;
      ellipse(ctx, mid, crest, 0.09 + rng() * 0.04, 0.047 + rng() * 0.021, tone[index % 2 ? 2 : 3]);
      ellipse(ctx, mid - 0.025, crest - 0.01, 0.027, 0.012, tone[4]);
    }
    ctx.restore();
  }

  function drawMeadow(ctx, maze, level) {
    const { columns, rows, walls, start, home, theme, animal } = maze;
    const tone = gardenTones[theme];
    const rng = random(level * 22679 + 1397);
    const light = ctx.createLinearGradient(0, 0, columns * 0.7, rows);
    light.addColorStop(0, tone.lawn[0]);
    light.addColorStop(0.65, tone.lawn[1]);
    light.addColorStop(1, tone.lawn[2]);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, columns, rows);
    const dirt = ctx.createLinearGradient(0, 0, columns * 0.9, rows);
    dirt.addColorStop(0, tone.path[0]);
    dirt.addColorStop(0.48, tone.path[1]);
    dirt.addColorStop(1, tone.path[2]);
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
    ctx.strokeStyle = tone.edge;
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
        ellipse(ctx, flowerX, flowerY - 0.014, 0.043, 0.036, tone.flowers[rng() < 0.55 ? 0 : 1]);
        ellipse(ctx, flowerX, flowerY - 0.014, 0.015, 0.013, '#bd7d48');
      }
      if (walls[cell] & 1) drawHedge(ctx, x, y, true, rng, tone.hedge);
      if (walls[cell] & 8) drawHedge(ctx, x, y, false, rng, tone.hedge);
      if (x === columns - 1) drawHedge(ctx, x + 1, y, false, rng, tone.hedge);
      if (y === rows - 1) drawHedge(ctx, x, y + 1, true, rng, tone.hedge);
    }
    ellipse(ctx, start.x + 0.5, start.y + 0.5, 0.28, 0.24, '#ece1b8');
    ellipse(ctx, start.x + 0.5, start.y + 0.5, 0.225, 0.185, tone.start);
    drawShelter(ctx, home.x, home.y, animal);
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

  function furGradient(ctx, top, shade) {
    const fill = ctx.createLinearGradient(0, 0.34, 0, 0.8);
    fill.addColorStop(0, top);
    fill.addColorStop(1, shade);
    return fill;
  }

  function petFace(ctx, eyeX, eyeY, noseX, noseY) {
    ellipse(ctx, eyeX, eyeY, 0.025, 0.033, '#483b37');
    ellipse(ctx, eyeX + 0.006, eyeY - 0.012, 0.008, 0.010, '#fff9ea');
    ellipse(ctx, noseX, noseY, 0.041, 0.029, '#574442');
  }

  function drawDog(ctx) {
    const caramel = furGradient(ctx, '#e4ac74', '#bc784b');
    const dark = '#885342';
    ellipse(ctx, 0.5, 0.866, 0.38, 0.074, '#40372552');
    line(ctx, 0.265, 0.552, 0.112, 0.38, 0.092, dark);
    line(ctx, 0.28, 0.638, 0.256, 0.785, 0.09, dark);
    line(ctx, 0.66, 0.627, 0.69, 0.778, 0.084, dark);
    ellipse(ctx, 0.461, 0.57, 0.29, 0.167, caramel);
    ellipse(ctx, 0.339, 0.56, 0.11, 0.093, '#f8e6ce');
    line(ctx, 0.328, 0.67, 0.316, 0.817, 0.085, caramel);
    line(ctx, 0.615, 0.658, 0.63, 0.818, 0.089, caramel);
    ellipse(ctx, 0.333, 0.826, 0.067, 0.037, '#f5e7ce');
    ellipse(ctx, 0.645, 0.825, 0.069, 0.038, '#f5e7ce');
    line(ctx, 0.58, 0.596, 0.674, 0.477, 0.061, '#629a82');
    ellipse(ctx, 0.712, 0.407, 0.156, 0.146, caramel);
    ellipse(ctx, 0.647, 0.475, 0.083, 0.139, dark);
    ellipse(ctx, 0.813, 0.466, 0.12, 0.069, '#f8ebd3');
    petFace(ctx, 0.77, 0.396, 0.914, 0.444);
  }

  function drawRabbit(ctx) {
    const shell = furGradient(ctx, '#dce4ed', '#adb9c7');
    ellipse(ctx, 0.49, 0.86, 0.39, 0.068, '#4037254a');
    ellipse(ctx, 0.171, 0.565, 0.102, 0.091, '#fff0dd');
    ellipse(ctx, 0.36, 0.619, 0.224, 0.189, shell);
    ellipse(ctx, 0.436, 0.668, 0.157, 0.128, '#e1dce0');
    ellipse(ctx, 0.392, 0.787, 0.167, 0.054, '#c4cad7');
    ellipse(ctx, 0.655, 0.784, 0.113, 0.053, '#e5e6e8');
    polygon(ctx, [[0.507, 0.491], [0.673, 0.527], [0.66, 0.615], [0.49, 0.559]], '#a26e92');
    ctx.save();
    ctx.translate(0.635, 0.296);
    ctx.rotate(-0.25);
    ellipse(ctx, -0.087, -0.069, 0.058, 0.179, '#b9c4d3');
    ellipse(ctx, 0.026, -0.092, 0.062, 0.205, '#d6dce9');
    ellipse(ctx, 0.025, -0.117, 0.027, 0.121, '#e0a9b8');
    ctx.restore();
    ellipse(ctx, 0.665, 0.444, 0.17, 0.143, shell);
    ellipse(ctx, 0.781, 0.488, 0.093, 0.067, '#faf0e4');
    petFace(ctx, 0.712, 0.427, 0.851, 0.473);
  }

  function drawCat(ctx) {
    const apricot = furGradient(ctx, '#f6bc82', '#d37f50');
    ellipse(ctx, 0.53, 0.862, 0.35, 0.071, '#40372555');
    ctx.lineWidth = 0.083;
    ctx.strokeStyle = '#ad5a43';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.28, 0.594);
    ctx.bezierCurveTo(0.073, 0.533, 0.072, 0.287, 0.159, 0.288);
    ctx.stroke();
    line(ctx, 0.262, 0.657, 0.259, 0.785, 0.077, '#b8684d');
    line(ctx, 0.64, 0.666, 0.667, 0.783, 0.076, '#b8684d');
    ellipse(ctx, 0.451, 0.615, 0.24, 0.151, apricot);
    line(ctx, 0.339, 0.668, 0.361, 0.806, 0.079, apricot);
    line(ctx, 0.593, 0.665, 0.597, 0.814, 0.083, apricot);
    ellipse(ctx, 0.369, 0.829, 0.065, 0.033, '#ffebd2');
    ellipse(ctx, 0.612, 0.829, 0.063, 0.035, '#ffebd2');
    polygon(ctx, [[0.561, 0.391], [0.571, 0.228], [0.692, 0.336], [0.767, 0.245], [0.805, 0.416]], '#d98f63');
    polygon(ctx, [[0.590, 0.36], [0.598, 0.274], [0.65, 0.33]], '#e6aaa0');
    polygon(ctx, [[0.741, 0.36], [0.769, 0.286], [0.789, 0.378]], '#e6aaa0');
    ellipse(ctx, 0.684, 0.462, 0.145, 0.128, apricot);
    ellipse(ctx, 0.771, 0.498, 0.095, 0.067, '#fae9cc');
    line(ctx, 0.688, 0.364, 0.69, 0.392, 0.017, '#af634a');
    line(ctx, 0.644, 0.374, 0.651, 0.401, 0.017, '#af634a');
    line(ctx, 0.807, 0.511, 0.912, 0.493, 0.012, '#9d6c59');
    line(ctx, 0.811, 0.536, 0.9, 0.551, 0.012, '#9d6c59');
    petFace(ctx, 0.747, 0.447, 0.845, 0.492);
  }

  function drawAnimal(canvas, animal) {
    if (animal === 'goat') {
      drawGoat(canvas);
      return;
    }
    const ctx = canvas.getContext('2d');
    ctx.scale(canvas.width, canvas.height);
    ({ dog: drawDog, rabbit: drawRabbit, cat: drawCat })[animal](ctx);
  }

  function mount(container, options) {
    const { level, onMove, onSolved, onWin, onStatus, sound } = options;
    const maze = getLevel(level);
    const { columns, rows, start, home, gates } = maze;
    const animal = animals.find(item => item.id === maze.animal);
    const startCell = start.y * columns + start.x;
    const homeCell = home.y * columns + home.x;
    const rules = rulesFor(maze);
    const instruction = gates.length ? `Find the keys and guide the ${animal.name} to its ${animal.home}.` :
      `Swipe, tap, or use the arrows to guide the ${animal.name} home.`;
    const gatesMarkup = gates.map((_, index) => {
      const { bright, dark, symbol } = locks[index];
      return `<span class="goat-gate" data-lock="${index}" style="--lock-light:${bright};--lock-edge:${dark}"><b>${symbol}</b></span>
        <span class="goat-key" data-lock="${index}" style="--lock-light:${bright};--lock-edge:${dark}">
          <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
            <path d="M7 14.4a6.4 6.4 0 1 1 9.5 0L25 20l-2.7 3.1-1.9-1.2-1.4 1.5-2.8-2.1 1.3-1.8-3.2-2.1A6.4 6.4 0 0 1 7 14.4Z"/>
          </svg><b>${symbol}</b>
        </span>`;
    }).join('');
    const keyGuide = gates.map(({ key }, index) => {
      const { x, y } = positionOf(key, columns);
      return `${locks[index].name} key in row ${y + 1}, column ${x + 1}.`;
    }).join(' ');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.createElement('div');
    root.className = 'goat-maze';
    root.dataset.animal = animal.id;
    root.dataset.theme = maze.theme;
    root.dataset.gateCount = gates.length;
    root.style.setProperty('--maze-columns', columns);
    root.style.setProperty('--maze-rows', rows);
    root.innerHTML = `
      <div class="goat-field" tabindex="0" role="group" aria-label="Maze board with a ${animal.name}" aria-describedby="goat-keyboard-help">
        <canvas class="goat-terrain" aria-hidden="true"></canvas>
        <canvas class="goat-trail" aria-hidden="true"></canvas>
        <div class="goat-locks" aria-hidden="true">${gatesMarkup}</div>
        <span class="goat-hint" aria-hidden="true" hidden></span>
        <div class="goat-avatar" aria-hidden="true"><canvas width="144" height="144"></canvas></div>
      </div>
      <div class="goat-commands" role="group" aria-label="Move the ${animal.name}">
        ${[directions[3], directions[0], directions[2], directions[1]].map(direction =>
          `<button class="goat-command" type="button" data-direction="${direction.id}" aria-label="Move ${direction.label}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${direction.icon}"/></svg>
          </button>`).join('')}
      </div>
      <span class="goat-screen-reader" id="goat-keyboard-help">Use the arrow keys or W, A, S, and D to take a step. The ${animal.home} is in row ${home.y + 1}, column ${home.x + 1}. ${keyGuide}</span>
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
    const keyNodes = root.querySelectorAll('.goat-key');
    const gateNodes = root.querySelectorAll('.goat-gate');
    drawAnimal(sprite, animal.id);
    gates.forEach(({ from, to, key }, index) => {
      const a = positionOf(from, columns);
      const b = positionOf(to, columns);
      const pickup = positionOf(key, columns);
      positionNode(keyNodes[index], pickup.x + 0.5, pickup.y + 0.5);
      positionNode(gateNodes[index], (a.x + b.x + 1) / 2, (a.y + b.y + 1) / 2);
      if (a.x !== b.x) gateNodes[index].dataset.axis = 'vertical';
    });

    let position = startCell;
    let held = 0;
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

    function updateLocks() {
      root.dataset.keyMask = held;
      gates.forEach((_, index) => {
        const open = Boolean(held & (1 << index));
        keyNodes[index].hidden = open;
        gateNodes[index].dataset.open = open;
      });
    }

    function readPosition() {
      const { x, y } = positionOf(position, columns);
      root.dataset.column = x;
      root.dataset.row = y;
      const edges = rules.edges[position];
      const openings = directions.filter((_, index) => permits(edges[index], held)).map(direction => direction.id);
      const blockedBy = edges.flatMap((edge, index) => edge.gate >= 0 && !permits(edge, held) ?
        [`${locks[edge.gate].name} gate ${directions[index].id}.`] : []).join(' ');
      live.textContent = arrived ? `The ${animal.name} is home.` :
        `Row ${y + 1}, column ${x + 1}. ${openings.length ? `Open paths ${openings.join(', ')}.` : 'No open paths.'} ${blockedBy}`;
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
      moves.push({ position, held });
      position = next;
      trace(position);
      const pickup = rules.keyAt[position] & ~held;
      if (pickup) {
        held |= pickup;
        updateLocks();
        const index = Math.log2(pickup);
        report(`${locks[index].name} key collected. Its gate is open.`);
        sound?.('goat-key', { index });
      }
      arrived = position === homeCell;
      root.dataset.phase = arrived ? 'arrived' : 'idle';
      settleAvatar();
      readPosition();
      onMove?.(moves.length);
      if (arrived) {
        pending = [];
        commands.forEach(button => { button.disabled = true; });
        report(`The ${animal.name} is home!`);
        sound?.('goat-home', { animal: animal.id });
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
      drawAvatar(x, y, bounce * (animal.id === 'rabbit' ? 0.22 : 0.14), direction.x * -9 * bounce);
      paintTrail({ x, y });
      if (elapsed < 1) frame = requestAnimationFrame(animateStep);
      else finishStep(next);
    }

    function stepPending() {
      if (dead || arrived || flight || !pending.length) return;
      const direction = pending.shift();
      clearHint();
      if (direction.x) facing = direction.x;
      const edge = rules.edges[position][directions.indexOf(direction)];
      const next = edge.to;
      if (!permits(edge, held)) {
        pending = [];
        report(edge.gate >= 0 ? `Find the ${locks[edge.gate].name.toLowerCase()} key to open this gate.` : 'A hedge blocks that way.');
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
      const now = performance.now();
      if (now - lastStepSound > 65) {
        if (edge.gate >= 0) sound?.('goat-gate', { index: edge.gate });
        else sound?.('goat-step');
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
      report(instruction);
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
        report(`Tap a tile in the same row or column as the ${animal.name}.`);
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
        ({ position, held } = moves.pop());
        trace(position);
        updateLocks();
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
      held = 0;
      updateLocks();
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
      const [index] = solve(rules, position, homeCell, held);
      const direction = directions[index];
      if (!direction) return;
      const { x, y } = positionOf(position, columns);
      positionNode(marker, x + 0.5 + 0.48 * direction.x, y + 0.5 + 0.48 * direction.y);
      marker.style.rotate = `${index * 90}deg`;
      marker.hidden = false;
      root.dataset.hint = direction.id;
      sound?.('hint');
      report(`Move ${direction.label} on the marked path.`);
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
    updateLocks();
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
