(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const MAP_SCALE = 92;
  const HEAD_DIAMETER = 0.444;
  const materials = [0, 1, 5, 2, 4, 3];
  const finishes = [
    ["#ca9b60", "#9b6939", "#684324"],
    ["#a47750", "#67432f", "#473127"],
    ["#77978a", "#4e7066", "#36554d"],
    ["#c3835c", "#9b5737", "#72402c"],
    ["#9a9571", "#777249", "#553f24"],
    ["#cba064", "#a9773e", "#6d482e"]
  ];

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const mix = (from, to, factor) => from + (to - from) * factor;
  const smooth = (factor) => factor * factor * (3 - 2 * factor);

  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(1664525, value) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function roundPath(x, y, width, height, radius) {
    const path = new Path2D();
    const right = x + width;
    const bottom = y + height;
    const r = Math.min(radius, width / 2, height / 2);
    path.moveTo(x + r, y);
    path.lineTo(right - r, y);
    path.quadraticCurveTo(right, y, right, y + r);
    path.lineTo(right, bottom - r);
    path.quadraticCurveTo(right, bottom, right - r, bottom);
    path.lineTo(x + r, bottom);
    path.quadraticCurveTo(x, bottom, x, bottom - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    path.closePath();
    return path;
  }

  function surface(width, height, scale = MAP_SCALE) {
    const element = document.createElement("canvas");
    element.width = Math.ceil(width * scale);
    element.height = Math.ceil(height * scale);
    const context = element.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.scale(scale, scale);
    return { element, context };
  }

  function applyMaterial(context, atlas, cell, width, height, seed, variation = 0.21) {
    if (!atlas?.naturalWidth || !atlas.naturalHeight) return false;
    const cellWidth = atlas.naturalWidth / 2;
    const cellHeight = atlas.naturalHeight / 3;
    const gutterX = cellWidth * 0.052;
    const gutterY = cellHeight * 0.052;
    const usableWidth = cellWidth - gutterX * 2;
    const usableHeight = cellHeight - gutterY * 2;
    const x = (cell % 2) * cellWidth + gutterX;
    const y = Math.floor(cell / 2) * cellHeight + gutterY;
    const ratio = width / height;
    const next = random(seed);
    const zoom = 1 - next() * variation;
    const cropWidth = Math.min(usableWidth, usableHeight * ratio) * zoom;
    const cropHeight = cropWidth / ratio;
    const sourceX = x + (usableWidth - cropWidth) * next();
    const sourceY = y + (usableHeight - cropHeight) * next();
    context.drawImage(atlas, sourceX, sourceY, cropWidth, cropHeight, 0, 0, width, height);
    return true;
  }

  function drawGrain(context, width, height, seed, amount) {
    const next = random(seed);
    const total = Math.ceil(height * (amount > 0.1 ? 84 : 68));
    for (let line = 0; line < total; line += 1) {
      const y = next() * height;
      const x = (next() - 0.12) * width;
      const reach = (0.12 + next() * 0.83) * width;
      const drift = (next() - 0.5) * Math.min(height * 0.16, 0.12);
      const ink = next();
      context.strokeStyle = ink > 0.5 ? "#fffbd9" : "#46221a";
      context.globalAlpha = (0.16 + next() * 0.84) * amount;
      context.lineWidth = 0.008 + next() * 0.021;
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(x + reach * 0.24, y + drift, x + reach * 0.64, y - drift, x + reach, y + drift * 0.25);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function recess(context, x, y, radius) {
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    const bore = context.createLinearGradient(x, y - radius, x, y + radius);
    bore.addColorStop(0, "#1d130e");
    bore.addColorStop(0.64, "#3a2418");
    bore.addColorStop(1, "#6a492f");
    context.fillStyle = bore;
    context.fill();
    context.strokeStyle = "#3d291e91";
    context.lineWidth = 0.016;
    context.stroke();
    context.beginPath();
    context.arc(x, y, radius + 0.01, 0.18 * Math.PI, 0.92 * Math.PI);
    context.strokeStyle = "#ffdfa26e";
    context.stroke();
  }

  function makeBackplate(layout, level, atlas) {
    const { width, height, holes } = layout;
    const { element, context } = surface(width, height, 76);
    const edge = context.createLinearGradient(0, 0, width, height);
    edge.addColorStop(0, "#b68455");
    edge.addColorStop(0.28, "#805031");
    edge.addColorStop(0.76, "#553725");
    edge.addColorStop(1, "#3b241a");
    context.fillStyle = edge;
    context.fillRect(0, 0, width, height);
    context.globalAlpha = 0.44;
    applyMaterial(context, atlas, 1, width, height, level ^ 1843);
    context.globalAlpha = 1;

    context.save();
    const frame = roundPath(0.15, 0.14, width - 0.3, height - 0.28, 0.44);
    context.clip(frame);
    if (!applyMaterial(context, atlas, 0, width, height, level ^ 7761, 0.06)) {
      context.fillStyle = "#d5aa79";
      context.fillRect(0, 0, width, height);
      drawGrain(context, width, height, level ^ 7761, 0.075);
    }
    const light = context.createRadialGradient(width * 0.37, height * 0.32, 0, width * 0.43, height * 0.43, height * 0.75);
    light.addColorStop(0, "#fff1d322");
    light.addColorStop(0.51, "#b9783d12");
    light.addColorStop(1, "#4d211c60");
    context.fillStyle = light;
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "#67453268";
    context.lineWidth = 0.041;
    context.stroke(roundPath(0.32, 0.33, width - 0.64, height - 0.66, 0.29));
    context.strokeStyle = "#ffe0a05e";
    context.lineWidth = 0.019;
    context.stroke(roundPath(0.353, 0.365, width - 0.706, height - 0.73, 0.247));
    for (const [x, y] of holes) recess(context, x, y, 0.15);
    context.restore();
    context.lineWidth = 0.052;
    context.strokeStyle = "#47291992";
    context.stroke(frame);
    return element;
  }

  function pieceArt(piece, id, level, holes, atlas) {
    const [ax, ay] = piece.a;
    const [bx, by] = piece.b;
    const segment = Math.hypot(bx - ax, by - ay);
    const angle = Math.atan2(by - ay, bx - ax);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const centerX = (ax + bx) / 2;
    const centerY = (ay + by) / 2;
    const width = segment + piece.width;
    const height = piece.width;
    const [light, base, dark] = finishes[piece.color % finishes.length] ?? finishes[0];
    const lumber = materials[piece.color % materials.length] ?? materials[0];
    const seed = (level << 8) ^ id ^ 5881;
    const margin = 0.4;
    const elevation = clamp(Number(piece.layer) || 0, 0, 5);
    const { element, context } = surface(width + 2 * margin, height + 2 * margin);
    context.translate(margin, margin);
    const contour = roundPath(0, 0, width, height, height * 0.49);
    context.shadowColor = "#2b160dc5";
    context.shadowBlur = MAP_SCALE * (0.071 + elevation * 0.015);
    context.shadowOffsetX = MAP_SCALE * (0.016 + elevation * 0.004);
    context.shadowOffsetY = MAP_SCALE * (0.055 + elevation * 0.013);
    const endGrain = context.createLinearGradient(0, 0, width * 0.29, height);
    endGrain.addColorStop(0, light);
    endGrain.addColorStop(0.32, base);
    endGrain.addColorStop(1, dark);
    context.fillStyle = endGrain;
    context.fill(contour);
    context.shadowColor = "transparent";

    context.save();
    const inset = Math.min(height * 0.058, 0.036);
    const face = roundPath(inset, inset, width - inset * 2, height - inset * 2.56, height * 0.455 - inset);
    context.clip(face);
    if (!applyMaterial(context, atlas, lumber, width, height, seed)) {
      context.fillStyle = endGrain;
      context.fillRect(0, 0, width, height);
      drawGrain(context, width, height, seed, 0.12);
    }
    const tint = context.createLinearGradient(0, 0, width * 0.021, height);
    tint.addColorStop(0, "#fff1d55e");
    tint.addColorStop(0.13, "#ffe1b316");
    tint.addColorStop(0.49, "#52352400");
    tint.addColorStop(0.78, "#4e231427");
    tint.addColorStop(1, "#2d171073");
    context.fillStyle = tint;
    context.fillRect(0, 0, width, height);

    for (const slot of piece.slots) {
      const [x, y] = holes[slot];
      const dx = x - centerX;
      const dy = y - centerY;
      recess(context, width / 2 + dx * cos + dy * sin, height / 2 - dx * sin + dy * cos, Math.min(height * 0.27, 0.155));
    }
    context.restore();

    const bevel = context.createLinearGradient(0, 0, 0, height);
    bevel.addColorStop(0, "#ffe9bb93");
    bevel.addColorStop(0.42, "#d6ae7654");
    bevel.addColorStop(0.81, "#542f265f");
    bevel.addColorStop(1, "#2d1a148e");
    context.strokeStyle = bevel;
    context.lineWidth = 0.018;
    context.stroke(face);
    context.lineWidth = 0.018;
    context.strokeStyle = "#3a231db0";
    context.stroke(contour);

    const outline = roundPath(-width / 2, -height / 2, width, height, height * 0.49);
    return { element, width: width + 2 * margin, height: height + 2 * margin, outline };
  }

  function metalHead(context, x, y, rotation = 0, raised = false, scale = 1) {
    const radius = HEAD_DIAMETER / 2;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.beginPath();
    context.arc(0, 0, radius, 0, TAU);
    const collar = context.createLinearGradient(-0.16, -0.14, 0.18, 0.18);
    collar.addColorStop(0, "#fdda84");
    collar.addColorStop(0.24, "#bd833c");
    collar.addColorStop(0.52, "#775023");
    collar.addColorStop(1, "#503115");
    context.fillStyle = collar;
    if (!raised) {
      context.shadowColor = "#38230fd9";
      context.shadowBlur = Math.max(1, context.getTransform().a * 0.064);
      context.shadowOffsetY = 2;
    }
    context.fill();
    context.shadowColor = "transparent";
    context.beginPath();
    context.arc(0, -0.003, 0.198, 0, TAU);
    const brass = context.createRadialGradient(-0.064, -0.086, 0.012, 0.022, 0.034, 0.233);
    brass.addColorStop(0, "#ffe8a2");
    brass.addColorStop(0.35, "#eec47b");
    brass.addColorStop(0.72, "#c78b43");
    brass.addColorStop(0.92, "#a16c30");
    brass.addColorStop(1, "#815220");
    context.fillStyle = brass;
    context.fill();
    context.strokeStyle = "#dfb05d";
    context.lineWidth = 0.012;
    context.stroke();

    context.rotate(rotation - 0.56);
    const slot = roundPath(-0.127, -0.024, 0.254, 0.048, 0.012);
    const groove = context.createLinearGradient(0, -0.024, 0, 0.024);
    groove.addColorStop(0, "#2d190f");
    groove.addColorStop(0.7, "#54351b");
    groove.addColorStop(1, "#7c6036");
    context.fillStyle = groove;
    context.fill(slot);
    context.strokeStyle = "#ffdb956f";
    context.lineWidth = 0.009;
    context.stroke(roundPath(-0.131, -0.028, 0.262, 0.056, 0.013));
    context.restore();
  }

  function mount(container, { level, onMove, onSolved, onWin, onStatus, sound }) {
    const layout = globalThis.WorkshopLevels.get(level);
    const physics = globalThis.WorkshopPhysics;
    const engine = physics.create(layout);
    physics.settleScene(engine);
    const startingPose = engine.snapshot();
    const stepTime = 1000 * physics.stepSeconds;
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const board = document.createElement("div");
    board.className = "workshop-board";
    const ratio = layout.width / layout.height;
    board.style.aspectRatio = String(ratio);
    board.style.setProperty("--workshop-ratio", ratio);
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", "Wood Screw Workshop");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const holesLayer = document.createElement("div");
    holesLayer.className = "workshop-holes";
    board.append(canvas, holesLayer);
    container.replaceChildren(board);

    const ctx = canvas.getContext("2d");
    const atlas = document.getElementById("workshop-wood-atlas");
    let material = atlas?.complete && atlas.naturalWidth ? atlas : null;
    let background = makeBackplate(layout, level, material);
    const boltSize = 0.65;
    const bolt = surface(boltSize, boltSize, 154);
    metalHead(bolt.context, boltSize / 2, boltSize / 2);
    let art = layout.pieces.map((piece, id) => pieceArt(piece, id, level, layout.holes, material));
    board.dataset.material = material ? "photo" : "fallback";
    const layers = layout.pieces.map((piece, id) => ({ layer: piece.layer, id }))
      .sort((left, right) => left.layer - right.layer || left.id - right.id);
    const proximity = layout.holes.map(([x, y], id) => layout.holes.flatMap(([a, b], index) =>
      id === index ? [] : [{ index, distance: Math.hypot(x - a, y - b) }])
      .sort((left, right) => left.distance - right.distance));
    const buttons = layout.holes.map(([x, y], id) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "workshop-point";
      button.dataset.hole = id;
      button.style.left = x / layout.width * 100 + "%";
      button.style.top = y / layout.height * 100 + "%";
      const spacing = proximity[id][0]?.distance ?? 1.2;
      const hitWorld = Math.min(1.12, spacing * 0.93);
      button.style.setProperty("--workshop-hit", hitWorld / layout.width * 100 + "%");
      button.addEventListener("click", () => choose(id));
      holesLayer.append(button);
      return button;
    });

    const history = [];
    let pose = startingPose;
    let priorPose = pose;
    let options = engine.available();
    let seatedBolts = new Set(pose.bolts);
    let selected = null;
    let guide = null;
    let placement = null;
    let carried = null;
    let frame = 0;
    let disposed = false;
    let pending = [];
    let lastImpact = -Infinity;
    let finished = false;
    let pausedAt = null;
    let displayedFraction = 1;
    const say = (text) => onStatus?.(text);
    const notify = () => onMove?.(history.length);
    const instruction = "Select a screw, then tap an empty hole.";

    function refreshOptions() {
      options = engine.available();
      seatedBolts = new Set(pose.bolts);
    }

    function headScale(hole, movingFrom = null) {
      // Resize only if another seated head would overlap, keeping both at their actual centers.
      for (const { index, distance } of proximity[hole]) {
        if (distance >= HEAD_DIAMETER) break;
        if (index !== movingFrom && seatedBolts.has(index)) return distance / HEAD_DIAMETER * 0.92;
      }
      return 1;
    }

    function renderButtons() {
      const destinations = new Set(options.destinations);
      for (let hole = 0; hole < buttons.length; hole += 1) {
        const button = buttons[hole];
        const occupied = seatedBolts.has(hole);
        button.hidden = finished || (!occupied && !destinations.has(hole));
        button.setAttribute("aria-label", (occupied ? "Screw " : "Empty hole ") + (hole + 1));
        button.setAttribute("aria-pressed", String(selected === hole));
      }
      board.dataset.phase = placement?.phase ?? (selected !== null ? "selected" : "idle");
    }

    function markHole(context, x, y, highlighted, occupied, scale = 1) {
      context.beginPath();
      context.arc(x, y, (occupied ? 0.308 : 0.24) * scale, 0, TAU);
      context.strokeStyle = highlighted ? "#167364" : "#486f59";
      context.lineWidth = (highlighted ? 0.058 : 0.033) * scale;
      context.setLineDash(highlighted ? [] : [0.065, 0.038]);
      context.stroke();
      context.setLineDash([]);
      if (!highlighted) return;
      context.beginPath();
      context.arc(x, y, (occupied ? 0.358 : 0.29) * scale, 0, TAU);
      context.strokeStyle = "#feefb0";
      context.lineWidth = 0.023 * scale;
      context.stroke();
    }

    function outlineOwner(context, piece) {
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.angle);
      const { outline } = art[piece.id];
      context.strokeStyle = "#244a40dd";
      context.lineWidth = 0.073;
      context.stroke(outline);
      context.strokeStyle = "#e5f7d9";
      context.lineWidth = 0.038;
      context.stroke(outline);
      context.restore();
    }

    function render(fraction = 1) {
      displayedFraction = fraction;
      board.dataset.tick = pose.tick;
      board.dataset.moving = pose.pieces.filter((piece) => !piece.removed
        && (Math.hypot(piece.vx, piece.vy) > 0.028 || Math.abs(piece.w) > 0.038)).map(({ id }) => id).join(",");
      const owners = selected !== null && !placement && options.coveredSources?.includes(selected)
        ? pose.pieces.filter((piece) => !piece.removed && piece.pins.includes(selected)) : [];
      if (owners.length) board.dataset.selectedOwners = owners.map(({ id }) => id).join(",");
      else delete board.dataset.selectedOwners;
      ctx.clearRect(0, 0, layout.width, layout.height);
      ctx.drawImage(background, 0, 0, layout.width, layout.height);
      for (const { id } of layers) {
        const current = pose.pieces[id];
        if (!current || current.removed) continue;
        const older = priorPose.pieces[id] ?? current;
        const texture = art[id];
        let angleDifference = current.angle - older.angle;
        if (Math.abs(angleDifference) > Math.PI) angleDifference -= Math.sign(angleDifference) * TAU;
        ctx.save();
        ctx.translate(mix(older.x, current.x, fraction), mix(older.y, current.y, fraction));
        ctx.rotate(older.angle + angleDifference * fraction);
        ctx.drawImage(texture.element, -texture.width / 2, -texture.height / 2, texture.width, texture.height);
        ctx.restore();
      }
      for (const owner of owners) outlineOwner(ctx, owner);
      if (selected !== null && !placement) {
        for (const hole of options.destinations) {
          const [x, y] = layout.holes[hole];
          markHole(ctx, x, y, guide?.[1] === hole, false);
        }
        const [x, y] = layout.holes[selected];
        markHole(ctx, x, y, true, true, headScale(selected));
      }
      for (const hole of seatedBolts) {
        if (placement?.phase === "screw" && placement.from === hole) continue;
        const [x, y] = layout.holes[hole];
        const size = boltSize * headScale(hole);
        ctx.drawImage(bolt.element, x - size / 2, y - size / 2, size, size);
      }
      if (carried) drawCarried();
    }

    function resize() {
      const box = board.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const dpr = Math.min(1.85, globalThis.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(width / layout.width, 0, 0, height / layout.height, 0, 0);
      render(displayedFraction);
    }

    function useAtlas() {
      if (disposed || material || !atlas.naturalWidth) return;
      material = atlas;
      background = makeBackplate(layout, level, material);
      art = layout.pieces.map((piece, id) => pieceArt(piece, id, level, layout.holes, material));
      board.dataset.material = "photo";
      if (!placement || pausedAt !== null) render(displayedFraction);
    }

    function drawCarried() {
      const { x, y, lift, spin, scale } = carried;
      const top = y - lift;
      const exposed = clamp(lift - 0.11, 0, 0.35);
      if (lift > 0.01) {
        ctx.fillStyle = "#422b1a4d";
        ctx.beginPath();
        ctx.ellipse(x + lift * 0.13, y + 0.08, 0.226 - lift * 0.08, 0.1, 0, 0, TAU);
        ctx.fill();
      }
      if (exposed > 0) {
        const shaft = ctx.createLinearGradient(x - 0.061, 0, x + 0.061, 0);
        shaft.addColorStop(0, "#79502f");
        shaft.addColorStop(0.52, "#e4b873");
        shaft.addColorStop(1, "#8c542b");
        ctx.fillStyle = shaft;
        ctx.fill(roundPath(x - 0.061, top + 0.11, 0.122, exposed, 0.032));
        ctx.strokeStyle = "#76502c";
        ctx.lineWidth = 0.012;
        for (let thread = 0.05 - (Math.abs(spin) * 0.038 % 0.05); thread <= exposed - 0.02; thread += 0.058) {
          ctx.beginPath();
          ctx.moveTo(x - 0.057, top + 0.112 + thread);
          ctx.lineTo(x + 0.057, top + 0.124 + thread);
          ctx.stroke();
        }
      }
      metalHead(ctx, x, top, spin, lift > 0.04, scale);
    }

    function styleScrew(move, elapsed) {
      const [fromX, fromY] = layout.holes[move.from];
      const [toX, toY] = layout.holes[move.to];
      const unthread = 210;
      const clearance = 56;
      const arcDuration = 165 + Math.min(105, Math.hypot(toX - fromX, toY - fromY) * 16);
      const total = unthread + clearance + arcDuration + 238;
      const t = elapsed / (reduced ? 0.5 : 1);
      const turns = -2.25 * Math.PI;
      if (t < unthread + clearance) {
        const turn = smooth(clamp(t / unthread, 0, 1));
        const clear = smooth(clamp((t - unthread) / clearance, 0, 1));
        carried = { x: fromX, y: fromY, lift: 0.46 * turn + 0.1 * clear, spin: turns * turn,
          scale: mix(move.fromScale, 1, turn) };
      } else if (t < unthread + clearance + arcDuration) {
        const flight = smooth(clamp((t - unthread - clearance) / arcDuration, 0, 1));
        carried = { x: mix(fromX, toX, flight), y: mix(fromY, toY, flight),
          lift: 0.56 + Math.sin(Math.PI * flight) * 0.18, spin: turns, scale: 1 };
      } else {
        const seating = t - unthread - clearance - arcDuration;
        const approach = smooth(clamp(seating / 58, 0, 1));
        const turn = smooth(clamp((seating - 58) / 180, 0, 1));
        if (seating >= 58 && !move.threaded) {
          move.threaded = true;
          sound?.("screw-contact", { duration: reduced ? 90 : 180 });
        }
        carried = { x: toX, y: toY, lift: mix(0.56, 0.46, approach) * (1 - turn),
          spin: turns * (1 - turn), scale: mix(1, move.toScale, turn) };
      }
      return t >= total;
    }

    function choose(hole) {
      if (disposed || finished || pausedAt !== null) return;
      if (placement) {
        if (pending.length < 2) pending.push(hole);
        return;
      }
      if (seatedBolts.has(hole)) {
        selected = selected === hole ? null : hole;
        guide = null;
        sound?.(selected === null ? "deselect" : "select");
        say(selected === null ? instruction : "Choose an empty hole for the selected screw.");
        renderButtons();
        render();
      } else if (selected !== null && engine.canMove(selected, hole)) {
        placement = { phase: "screw", from: selected, to: hole, start: performance.now(), threaded: false,
          fromScale: headScale(selected), toScale: headScale(hole, selected) };
        selected = null;
        guide = null;
        say("Moving the screw.");
        renderButtons();
        sound?.("unthread", { duration: reduced ? 105 : 210 });
        frame = requestAnimationFrame(advanceScrew);
      } else {
        sound?.("invalid");
        say(selected === null ? "Choose a screw first." : "Choose an open hole.");
      }
    }

    holesLayer.addEventListener("click", (event) => {
      if (event.target !== holesLayer || placement || finished) return;
      const bounds = holesLayer.getBoundingClientRect();
      let closest = -1;
      let distance = 21;
      const candidates = selected === null ? options.sources : options.sources.concat(options.destinations);
      for (const id of candidates) {
        const [x, y] = layout.holes[id];
        const offset = Math.hypot(event.clientX - bounds.left - bounds.width * x / layout.width,
          event.clientY - bounds.top - bounds.height * y / layout.height);
        if (offset < distance) {
          distance = offset;
          closest = id;
        }
      }
      if (closest >= 0) choose(closest);
    });

    function advanceScrew(now) {
      frame = 0;
      if (!placement || disposed || pausedAt !== null) return;
      if (!styleScrew(placement, Math.max(0, now - placement.start))) {
        render();
        frame = requestAnimationFrame(advanceScrew);
        return;
      }
      carried = null;
      const prior = engine.snapshot();
      const { from, to } = placement;
      if (!engine.move(from, to)) {
        completePlacement();
        return;
      }
      history.push({ prior, from, to });
      delete board.dataset.shaftContact;
      pose = engine.snapshot();
      priorPose = pose;
      refreshOptions();
      placement.phase = "settling";
      placement.previous = now;
      placement.accumulator = 0;
      say("The screw is seated. Watch the planks settle.");
      renderButtons();
      render();
      notify();
      sound?.("screw-seat");
      frame = requestAnimationFrame(advancePhysics);
    }

    function advancePhysics(now) {
      frame = 0;
      const moving = placement;
      if (!moving || disposed || pausedAt !== null) return;
      const scale = reduced ? 1.6 : 1;
      moving.accumulator += Math.min(58, now - moving.previous) * scale;
      moving.previous = now;
      let loudest;
      let updates = 0;
      while (moving.accumulator >= stepTime && updates < 12 && !engine.settled()) {
        for (const impact of engine.step()) {
          if (impact.obstacle === "screw") board.dataset.shaftContact = impact.id + "," + impact.hole;
          if (impact.type === "impact" && impact.strength > (loudest?.strength ?? 0)) {
            loudest = impact;
            board.dataset.lastContact = impact.id + "," + impact.other;
          }
        }
        priorPose = pose;
        pose = engine.snapshot();
        moving.accumulator -= stepTime;
        updates += 1;
      }
      if (loudest && now - lastImpact > 50) {
        lastImpact = now;
        sound?.(loudest.obstacle === "screw" ? "wood-screw-impact" : "wood-impact", { strength: loudest.strength });
      }
      if (engine.settled()) {
        completePlacement();
        return;
      }
      render(clamp(moving.accumulator / stepTime, 0, 1));
      frame = requestAnimationFrame(advancePhysics);
    }

    function completePlacement() {
      placement = null;
      pose = engine.snapshot();
      priorPose = pose;
      refreshOptions();
      finished = engine.won();
      renderButtons();
      render();
      if (finished) {
        pending = [];
        say("Board cleared!");
        onSolved?.(history.length);
        onWin?.(history.length);
        return;
      }
      say(instruction);
      const queued = pending;
      pending = [];
      for (const point of queued) choose(point);
    }

    function restore(snapshot) {
      cancelAnimationFrame(frame);
      frame = 0;
      engine.restore(snapshot);
      pose = engine.snapshot();
      priorPose = pose;
      placement = null;
      carried = null;
      pending = [];
      selected = null;
      guide = null;
      finished = engine.won();
      delete board.dataset.lastContact;
      delete board.dataset.shaftContact;
      refreshOptions();
      renderButtons();
      render();
      notify();
      say(instruction);
    }

    function hint() {
      if (placement || finished || pausedAt !== null) return;
      const solution = layout.solution ?? [];
      const followsSolution = history.every(({ from, to }, index) => solution[index]?.[0] === from && solution[index]?.[1] === to);
      const move = followsSolution ? solution[history.length] : null;
      if (!move || !engine.canMove(...move)) {
        say("Undo to return to the guided solution, or restart the level.");
        sound?.("invalid");
        return;
      }
      guide = move;
      selected = move[0];
      renderButtons();
      render();
      say("Move the selected screw to the highlighted hole.");
      buttons[move[1]].focus({ preventScroll: true });
      sound?.("hint");
    }

    function setPaused(paused) {
      if (disposed || finished || Boolean(paused) === (pausedAt !== null)) return;
      const now = performance.now();
      if (paused) {
        pausedAt = now;
        cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      const elapsed = now - pausedAt;
      pausedAt = null;
      if (!placement) return;
      if (placement.phase === "screw") {
        placement.start += elapsed;
        frame = requestAnimationFrame(advanceScrew);
      } else {
        placement.previous += elapsed;
        frame = requestAnimationFrame(advancePhysics);
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(board);
    resize();
    renderButtons();
    say(instruction);
    if (atlas && !material) atlas.addEventListener("load", useAtlas, { once: true });
    return {
      undo() {
        if (placement?.phase === "screw") {
          restore(pose);
          sound?.("undo");
        } else if (history.length) {
          restore(history.pop().prior);
          sound?.("undo");
        }
      },
      restart() {
        history.length = 0;
        restore(startingPose);
        sound?.("restart");
      },
      hint,
      setPaused,
      destroy() {
        disposed = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        atlas?.removeEventListener("load", useAtlas);
        board.remove();
      }
    };
  }

  globalThis.WorkshopGame = { mount };
})();
