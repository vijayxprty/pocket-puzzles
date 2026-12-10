(() => {
  "use strict";

  const GRID = 7;
  const HALF_THICKNESS = 0.334;
  const EDGE_REACH = 0.43;
  const CONTACT = 0.006;
  const EPSILON = 0.00001;
  const EXIT_Y = 7.04;
  const GRAVITY = 26;
  const TRACE_STEP = 12;
  const WOOD_RESTITUTION = 0.47;
  const spareTransfers = new WeakMap();

  const col = (point) => point % GRID;
  const row = (point) => Math.floor(point / GRID);
  const index = (x, y) => x + y * GRID;
  const angle = (pose) => Math.atan2(pose.dy, pose.dx);
  const signed = (value) => Math.atan2(Math.sin(value), Math.cos(value));

  function offsetAt(plank, point) {
    if (point < 0 || point >= GRID * GRID) return -1;
    const x = col(point) - plank.x;
    const y = row(point) - plank.y;
    const along = x * plank.dx + y * plank.dy;
    const across = y * plank.dx - x * plank.dy;
    return Math.abs(across) <= HALF_THICKNESS && along >= -EDGE_REACH && along <= plank.length - 1 + EDGE_REACH
      ? Math.max(0, Math.min(along, plank.length - 1))
      : -1;
  }

  function pointAt(plank, slot) {
    const x = plank.x + slot * plank.dx;
    const y = plank.y + slot * plank.dy;
    const column = Math.round(x);
    const line = Math.round(y);
    if (Math.abs(x - column) > 0.065 || Math.abs(y - line) > 0.065
      || column < 0 || column >= GRID || line < 0 || line >= GRID) return -1;
    return index(column, line);
  }

  function permitsAccess(planks, point) {
    return planks.every((plank) => !plank || offsetAt(plank, point) < 0
      || plank.slots.some((slot) => pointAt(plank, slot) === point));
  }

  function shape(plank) {
    const lever = (plank.length - 1) / 2;
    const long = lever + EDGE_REACH;
    const x = plank.x + lever * plank.dx;
    const y = plank.y + lever * plank.dy;
    const halfX = long * Math.abs(plank.dx) + HALF_THICKNESS * Math.abs(plank.dy);
    const halfY = long * Math.abs(plank.dy) + HALF_THICKNESS * Math.abs(plank.dx);
    return {
      x, y, ux: plank.dx, uy: plank.dy, long,
      minX: x - halfX, maxX: x + halfX, minY: y - halfY, maxY: y + halfY
    };
  }

  const axes = (a, b) => [[a.ux, a.uy], [-a.uy, a.ux], [b.ux, b.uy], [-b.uy, b.ux]];
  const radius = (box, x, y) => box.long * Math.abs(box.ux * x + box.uy * y)
    + HALF_THICKNESS * Math.abs(box.ux * y - box.uy * x);

  function overlaps(a, b) {
    if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY) return false;
    return axes(a, b).every(([x, y]) =>
      Math.abs((a.x - b.x) * x + (a.y - b.y) * y) < radius(a, x, y) + radius(b, x, y) - CONTACT);
  }

  function sweep(a, b, dx, dy, distance, strictContact) {
    if (Math.max(a.maxX, a.maxX + dx * distance) < b.minX
      || Math.min(a.minX, a.minX + dx * distance) > b.maxX
      || Math.max(a.maxY, a.maxY + dy * distance) < b.minY
      || Math.min(a.minY, a.minY + dy * distance) > b.maxY) return null;
    let enter = -Infinity;
    let exit = distance;
    let normal = null;
    let nearest = -Infinity;
    let nearestFace = null;
    for (const [x, y] of axes(a, b)) {
      const width = radius(a, x, y) + radius(b, x, y);
      const origin = (a.x - b.x) * x + (a.y - b.y) * y;
      const speed = dx * x + dy * y;
      const separation = Math.abs(origin) - width;
      if (separation > nearest) {
        const side = origin < 0 ? -1 : 1;
        nearest = separation;
        nearestFace = { x: side * x, y: side * y, approach: side * speed };
      }
      if (Math.abs(speed) < EPSILON) {
        if (Math.abs(origin) >= width - CONTACT) return null;
        continue;
      }
      const start = (-width - origin) / speed;
      const finish = (width - origin) / speed;
      const first = Math.min(start, finish);
      if (first > enter) {
        enter = first;
        normal = speed > 0 ? [-x, -y] : [x, y];
      }
      exit = Math.min(exit, Math.max(start, finish));
      if (enter > exit - EPSILON) return null;
    }
    // A sliding edge can start marginally inside the next plank after the
    // support rotated. Allow shallow edge release, but block a slide that
    // would drive through the face instead of slipping out of the contact.
    if (strictContact && enter < 0 && exit > EPSILON && nearest <= 0
      && -nearestFace.approach * exit > 1) {
      return { distance: 0, normal: [nearestFace.x, nearestFace.y] };
    }
    return normal && enter <= distance && exit > EPSILON && enter >= -CONTACT * 2
      ? { distance: Math.max(0, enter - CONTACT), normal }
      : null;
  }

  function translated(plank, x, y) {
    return { ...plank, x: plank.x + x, y: plank.y + y };
  }

  function rotated(plank, originX, originY, turn) {
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    const x = plank.x - originX;
    const y = plank.y - originY;
    return {
      ...plank, x: originX + x * cos - y * sin, y: originY + x * sin + y * cos,
      dx: plank.dx * cos - plank.dy * sin, dy: plank.dx * sin + plank.dy * cos
    };
  }

  function permittedTurn(plank, x, y, fullTurn, obstacles) {
    const blocks = (value) => {
      const box = shape(rotated(plank, x, y, value));
      return obstacles.some(({ box: support }) => overlaps(box, support));
    };
    const count = Math.ceil(Math.abs(fullTurn) / 0.056);
    let last = 0;
    for (let step = 1; step <= count; step += 1) {
      const turn = fullTurn * step / count;
      if (!blocks(turn)) {
        last = turn;
        continue;
      }
      let limit = turn;
      for (let subdivision = 0; subdivision < 8; subdivision += 1) {
        const middle = (last + limit) * 0.5;
        if (blocks(middle)) limit = middle;
        else last = middle;
      }
      return last;
    }
    return fullTurn;
  }

  function firstContact(plank, dx, dy, distance, obstacles, skip = -1, strictContact = false) {
    const start = shape(plank);
    let first = null;
    for (const obstacle of obstacles) {
      if (obstacle.plank.id === skip) continue;
      const contact = sweep(start, obstacle.box, dx, dy, distance, strictContact);
      if (contact && (!first || contact.distance < first.distance)) {
        first = { ...contact, obstacle };
      }
    }
    return first;
  }

  function keyframe(plank, time) {
    return { t: time, x: plank.x, y: plank.y, dx: plank.dx, dy: plank.dy };
  }

  function betweenFrames(before, after, time) {
    const fraction = (time - before.t) / (after.t - before.t);
    if (after.turn !== undefined) {
      return rotated(before, after.pivotX, after.pivotY, after.turn * fraction);
    }
    return translated(before, (after.x - before.x) * fraction, (after.y - before.y) * fraction);
  }

  function frameAt(poses, time) {
    let after = 1;
    while (after < poses.length && poses[after].t < time) after += 1;
    if (after === poses.length) return poses[after - 1];
    return betweenFrames(poses[after - 1], poses[after], time);
  }

  function endTime(poses) {
    return poses[poses.length - 1].t;
  }

  function pivotMass(plank, x, y) {
    const box = shape(plank);
    const rx = box.x - x;
    const ry = box.y - y;
    const moment = (box.long ** 2 + HALF_THICKNESS ** 2) / 3 + rx ** 2 + ry ** 2;
    return { rx, ry, moment, reach: Math.hypot(rx, ry) + box.long * 0.35 };
  }

  function rotationSpeed(plank, x, y, turn) {
    const { rx, ry, moment } = pivotMass(plank, x, y);
    const descent = rx * Math.sin(turn) + ry * (Math.cos(turn) - 1);
    return 0.87 * Math.sqrt(Math.max(0.18, 2 * GRAVITY * descent / moment));
  }

  const impactStrength = (speed) => speed / (speed + 5);

  function rebounds(incomingSpeed, acceleration, limit, minimum, clearTravel, animate) {
    let speed = incomingSpeed;
    for (let bounce = 0; bounce < 3; bounce += 1) {
      const reflected = speed * WOOD_RESTITUTION;
      const wanted = Math.min(limit, reflected ** 2 / (2 * acceleration));
      const travel = clearTravel(wanted);
      if (travel < minimum) break;
      speed = Math.sqrt(2 * acceleration * travel);
      const duration = 2000 * speed / acceleration;
      animate(travel, duration, speed);
    }
  }

  function settle(initial, layers, motion) {
    const planks = [...initial];
    const paths = motion ? new Map() : null;

    function startAfterClearance(id, frames, earliest) {
      const moving = [...paths].filter(([other, poses]) =>
        other !== id && !layers[id].has(other) && endTime(poses) > earliest);
      if (!moving.length) return earliest;

      // A pose found while settling may use a support's final position. Check
      // the time-varying shapes so the upper piece waits for real clearance.
      const end = Math.max(...moving.map(([, poses]) => endTime(poses)));
      const samples = [];
      for (let time = TRACE_STEP / 4; time < endTime(frames); time += TRACE_STEP / 4) {
        samples.push({ time, box: shape(frameAt(frames, time)) });
      }
      const finalBox = shape(frames[frames.length - 1]);
      samples.push({ time: endTime(frames), box: finalBox });
      for (let start = earliest; start < end; start += TRACE_STEP) {
        const clear = moving.every(([other, timeline]) => {
          const stops = endTime(timeline);
          const overlapsAt = (box, time) => time < stops
            && overlaps(box, shape({ ...frameAt(timeline, time), length: initial[other].length }));
          if (samples.some(({ box, time }) => overlapsAt(box, start + time))) return false;
          // The new position blocks space for the rest of this phase, too.
          // Check it until the already-scheduled plank has stopped moving.
          for (let time = start + endTime(frames) + TRACE_STEP / 4; time < stops; time += TRACE_STEP / 4) {
            if (overlapsAt(finalBox, time)) return false;
          }
          return true;
        });
        if (clear) return start;
      }
      return end;
    }

    function addTrack(plank, frames, strength = 0) {
      const first = keyframe(plank, 0);
      const samples = [first, ...frames].map((frame) => ({ ...frame, length: plank.length }));
      if (!paths.has(plank.id)) paths.set(plank.id, [first]);
      const poses = paths.get(plank.id);
      const earliest = endTime(poses);
      const start = startAfterClearance(plank.id, samples, earliest);
      if (start > earliest) poses.push(keyframe(plank, start));
      for (const frame of frames) poses.push({ ...frame, t: start + frame.t });
      if (strength > 0) {
        const contact = poses[poses.length - 1];
        contact.impact = "wood";
        contact.strength = strength;
      }
    }

    function translationTrack(plank, poseAt, duration, count, strength) {
      const frames = [];
      for (let step = 1; step <= count; step += 1) {
        const fraction = step / count;
        frames.push(keyframe(poseAt(fraction), duration * fraction));
      }
      addTrack(plank, frames, strength);
    }

    function rotationTrack(plank, x, y, turnAt, timeAt, count, strength) {
      const frames = [];
      let last = 0;
      for (let step = 1; step <= count; step += 1) {
        const fraction = step / count;
        const turn = turnAt(fraction);
        const frame = keyframe(rotated(plank, x, y, turn), timeAt(fraction));
        frames.push({ ...frame, pivotX: x, pivotY: y, angle: angle(plank) + turn, turn: turn - last });
        last = turn;
      }
      addTrack(plank, frames, strength);
    }

    function swayFromContact(plank, x, y, inward, speed, obstacles) {
      const { rx, moment, reach } = pivotMass(plank, x, y);
      const acceleration = Math.max(1.4, GRAVITY * Math.abs(rx) / moment);
      const clearance = (distance) => Math.abs(permittedTurn(plank, x, y, -inward * distance, obstacles));
      rebounds(speed, acceleration, 0.19, 0.0015, clearance, (distance, duration, returnSpeed) => {
        rotationTrack(plank, x, y, (fraction) => -inward * 4 * distance * fraction * (1 - fraction),
          (fraction) => duration * fraction, Math.max(4, Math.ceil(duration * 0.06)),
          impactStrength(returnSpeed * reach));
      });
    }

    function hopFromContact(plank, speed, normal, support, obstacles) {
      const [nx, ny] = normal;
      if (ny > -0.12) return;
      const acceleration = -GRAVITY * ny;
      const clearance = (height) => firstContact(plank, nx, ny, height, obstacles, support)?.distance ?? height;
      rebounds(speed, acceleration, 0.27, 0.0025, clearance, (height, duration, returnSpeed) => {
        translationTrack(plank, (fraction) => {
          const offset = 4 * height * fraction * (1 - fraction);
          return translated(plank, nx * offset, ny * offset);
        }, duration, Math.max(4, Math.ceil(duration * 0.06)), impactStrength(returnSpeed));
      });
    }

    function rotateWithGravity(plank, x, y, turn, ideal, obstacles, tip = false) {
      if (Math.abs(turn) < 0.0004) return plank;
      const hit = Math.abs(ideal - turn) > 0.006;
      const settled = rotated(plank, x, y, turn);
      if (paths !== null) {
        const count = Math.max(9, Math.ceil(Math.abs(turn) * 14));
        const durations = [0];
        for (let step = 1; step <= count; step += 1) {
          const speed = rotationSpeed(plank, x, y, turn * (step - 0.5) / count);
          durations.push(durations[step - 1] + Math.abs(turn) * 1000 / (count * speed));
        }
        const contact = hit && Math.abs(turn) > 0.04;
        const arrival = contact ? rotationSpeed(plank, x, y, turn) : 0;
        rotationTrack(plank, x, y, (fraction) => turn * fraction,
          (fraction) => durations[Math.round(fraction * count)], count,
          impactStrength(arrival * pivotMass(settled, x, y).reach));
        if (contact) {
          swayFromContact(settled, x, y, Math.sign(turn), arrival, obstacles);
        } else if (!tip && !hit) {
          const overshoot = Math.sign(turn) * 0.17 * Math.min(1, Math.abs(turn) * 1.5);
          const allowed = permittedTurn(settled, x, y, overshoot, obstacles);
          if (Math.abs(allowed) > 0.025) {
            rotationTrack(settled, x, y, (fraction) => allowed * Math.sin(fraction * Math.PI),
              (fraction) => 205 * fraction, 10, 0);
          }
        }
      }
      return settled;
    }

    function moveWithGravity(plank, dx, dy, fallDistance, speed, acceleration, strength) {
      if (fallDistance < 0.002) return plank;
      if (paths !== null) {
        const seconds = 2 * fallDistance / (speed + Math.sqrt(speed ** 2 + 2 * acceleration * fallDistance));
        translationTrack(plank, (fraction) => {
          const time = fraction * seconds;
          const traveled = (speed + 0.5 * acceleration * time) * time;
          return translated(plank, dx * traveled, dy * traveled);
        }, seconds * 1000, Math.max(2, Math.ceil(seconds * 60)), strength);
      }
      return translated(plank, dx * fallDistance, dy * fallDistance);
    }

    function swing(plank, obstacles) {
      const pivot = plank.pins[0];
      const lever = (plank.length - 1) / 2 - pivot;
      if (Math.abs(lever) < EPSILON) return plank;
      const goal = lever > 0 ? Math.PI / 2 : -Math.PI / 2;
      const desired = signed(goal - angle(plank));
      if (Math.abs(desired) < 0.0004) return plank;
      const x = plank.x + pivot * plank.dx;
      const y = plank.y + pivot * plank.dy;
      let turn = permittedTurn(plank, x, y, desired, obstacles);
      if (Math.abs(desired) > 3.13 && Math.abs(turn) < 0.12) {
        const reverse = permittedTurn(plank, x, y, -desired, obstacles);
        if (Math.abs(reverse) > Math.abs(turn)) return rotateWithGravity(plank, x, y, reverse, -desired, obstacles);
      }
      return rotateWithGravity(plank, x, y, turn, desired, obstacles);
    }

    function fall(loose, obstacles) {
      let plank = loose;
      let fallSpeed = 0;
      for (let leg = 0; leg < 7; leg += 1) {
        const max = Math.max(0, EXIT_Y - shape(plank).minY + 0.08);
        if (max === 0) return null;
        const hit = firstContact(plank, 0, 1, max, obstacles);
        const distance = hit?.distance ?? max;
        const impactSpeed = Math.sqrt(fallSpeed ** 2 + 2 * GRAVITY * distance);
        const arrival = hit && distance > 0.04 ? Math.max(0, -hit.normal[1] * impactSpeed) : 0;
        plank = moveWithGravity(plank, 0, 1, distance, fallSpeed, GRAVITY, impactStrength(arrival));
        if (!hit) return null;

        const [nx, ny] = hit.normal;
        const slope = Math.abs(nx);
        const support = hit.obstacle.box;
        const here = shape(plank);
        fallSpeed = 0;
        let slid = false;
        if (slope > 0.16 && Math.abs(ny) > 0.04) {
          const dx = -ny * Math.sign(nx);
          const dy = slope;
          const clear = (support.x - here.x) * dx + (support.y - here.y) * dy
            + radius(here, dx, dy) + radius(support, dx, dy) + CONTACT * 3;
          if (clear > 0.02) {
            const bump = firstContact(plank, dx, dy, clear, obstacles, hit.obstacle.plank.id, true);
            const room = bump?.distance ?? clear;
            if (room > 0.02) {
              const slideSpeed = impactSpeed * dy * 0.62;
              const acceleration = GRAVITY * Math.max(0.055, dy - 0.16 * Math.abs(dx));
              const exitSpeed = Math.sqrt(slideSpeed ** 2 + 2 * acceleration * room);
              const collisionSpeed = bump ? Math.max(0, -(dx * bump.normal[0] + dy * bump.normal[1]) * exitSpeed) : 0;
              plank = moveWithGravity(plank, dx, dy, room, slideSpeed, acceleration, impactStrength(collisionSpeed));
              slid = true;
              if (!bump) {
                fallSpeed = dy * exitSpeed;
                continue;
              }
            }
          }
        }

        if (slope <= 0.18) {
          const supports = obstacles.filter(({ box }) => box.maxX > here.minX && box.minX < here.maxX
            && Math.abs(box.minY - here.maxY) < 0.04);
          const left = Math.min(support.minX, ...supports.map(({ box }) => box.minX));
          const right = Math.max(support.maxX, ...supports.map(({ box }) => box.maxX));
          const edge = here.x < left - 0.045 ? left : here.x > right + 0.045 ? right : null;
          if (edge !== null) {
            const outward = here.x < edge ? -1 : 1;
            const tip = outward * Math.PI / 2;
            const pivotY = Math.min(support.minY, here.maxY);
            const turn = permittedTurn(plank, edge, pivotY, tip, obstacles);
            if (Math.abs(turn) > 0.025) {
              const angularSpeed = rotationSpeed(plank, edge, pivotY, turn);
              plank = rotateWithGravity(plank, edge, pivotY, turn, tip, obstacles, true);
              fallSpeed = Math.max(0, (shape(plank).x - edge) * Math.sign(turn) * angularSpeed);
              continue;
            }
          }
        }
        if (paths !== null && !slid && distance > 0.11) {
          hopFromContact(plank, arrival, hit.normal, hit.obstacle.plank.id, obstacles);
        }
        return plank;
      }
      return plank;
    }

    for (let pass = 0; pass < 13; pass += 1) {
      const order = planks.filter((plank) => plank && plank.pins.length < 2)
        .sort((a, b) => shape(b).maxY - shape(a).maxY || a.id - b.id);
      let moved = false;
      for (const plank of order) {
        const previousFrames = paths?.get(plank.id)?.length ?? 0;
        const obstacles = planks.filter((item) => item && item.id !== plank.id && !layers[plank.id].has(item.id))
          .map((item) => ({ plank: item, box: shape(item) }));
        const next = plank.pins.length ? swing(plank, obstacles) : fall(plank, obstacles);
        if (next !== plank && (!next || Math.abs(next.x - plank.x) + Math.abs(next.y - plank.y)
          + Math.abs(next.dx - plank.dx) + Math.abs(next.dy - plank.dy) > 0.0025)) {
          planks[plank.id] = next;
          moved = true;
        } else if (previousFrames) {
          paths.get(plank.id).length = previousFrames;
        } else {
          paths?.delete(plank.id);
        }
      }
      if (!moved) break;
    }

    const animation = paths ? [...paths].map(([id, poses]) => ({ id, poses, removed: planks[id] === null })) : [];
    const duration = animation.reduce((max, { poses }) => Math.max(max, poses[poses.length - 1].t), 0);
    return { planks, motion: animation, duration };
  }

  function makeLevel(pieces, spare, extra = []) {
    const planks = pieces.map(([x, y, length, vertical, slots, color], id) => ({
      id, x, y, length, dx: vertical ? 0 : 1, dy: vertical ? 1 : 0, slots, pins: [...slots], color
    }));
    const boxes = planks.map(shape);
    // Original overlapping pieces are stacked on different layers of the board.
    const layers = boxes.map((box, first) => new Set(boxes.flatMap((other, second) =>
      first !== second && overlaps(box, other) ? [second] : [])));
    const bolts = new Set(planks.flatMap((plank) => plank.slots.map((slot) => pointAt(plank, slot))));
    const holes = [...new Set([...bolts, ...spare, ...extra])].sort((a, b) => a - b);
    return { holes, planks, bolts, layers };
  }

  function transferPins(plank, from, to) {
    if (!plank) return null;
    const released = from === undefined ? undefined : plank.pins.find((slot) => pointAt(plank, slot) === from);
    const seated = to === undefined ? undefined : plank.slots.find((slot) => pointAt(plank, slot) === to);
    const addsPin = seated !== undefined && !plank.pins.includes(seated);
    if (released === undefined && !addsPin) return plank;
    const pins = plank.pins.filter((slot) => slot !== released);
    if (addsPin) pins.push(seated);
    return { ...plank, pins: pins.sort((left, right) => left - right) };
  }

  function settleTransfer(state, from, to, motion) {
    const bolts = new Set(state.bolts);
    bolts.delete(from);
    if (to !== undefined) bolts.add(to);
    const transferred = state.planks.map((plank) => transferPins(plank, from, to));
    const settled = settle(transferred, state.layers, motion);
    return { holes: state.holes, bolts, layers: state.layers, ...settled };
  }

  function remove(state, from, { motion = false } = {}) {
    if (!state.bolts.has(from)) return null;
    return settleTransfer(state, from, undefined, motion);
  }

  function insert(state, to) {
    if (state.bolts.has(to) || !state.holes.includes(to) || !permitsAccess(state.planks, to)) return null;
    const bolts = new Set(state.bolts);
    bolts.add(to);
    const planks = state.planks.map((plank) => transferPins(plank, undefined, to));
    return { holes: state.holes, bolts, planks, layers: state.layers, motion: state.motion, duration: state.duration };
  }

  function advance(state, from, to, { motion = false } = {}) {
    if (from === to || !state.bolts.has(from) || state.bolts.has(to) || !state.holes.includes(to)
      || !permitsAccess(state.planks, to)) return null;
    if (motion || state.planks.some((plank) => plank && plank.slots.some((slot) => pointAt(plank, slot) === to))) {
      return settleTransfer(state, from, to, motion);
    }
    // Moves into spare holes share a settle result because they don't seat an
    // additional pin. The hint solver can reuse it for every such destination.
    if (!spareTransfers.has(state)) spareTransfers.set(state, new Map());
    const transfers = spareTransfers.get(state);
    if (!transfers.has(from)) transfers.set(from, settleTransfer(state, from, undefined, false));
    const settled = transfers.get(from);
    const bolts = new Set(settled.bolts);
    bolts.add(to);
    return { ...settled, bolts };
  }

  const isWon = (state) => state.planks.every((plank) => plank === null);

  function hash(state) {
    const bolts = [...state.bolts].sort((a, b) => a - b).join(".");
    const poses = state.planks.map((plank) => plank
      ? [plank.x, plank.y, plank.dx, plank.dy].map((value) => Math.round(value * 1000)).join(",")
        + ":" + plank.pins.join(",")
      : "-").join("/");
    return bolts + "/" + poses;
  }

  function classify(state) {
    const anchors = new Set();
    const attached = new Set();
    let pins = 0;
    let live = 0;
    for (const plank of state.planks) {
      if (!plank) continue;
      live += 1;
      pins += plank.pins.length;
      for (const slot of plank.slots) {
        const point = pointAt(plank, slot);
        if (point !== -1) anchors.add(point);
      }
      for (const slot of plank.pins) {
        const point = pointAt(plank, slot);
        if (point !== -1) attached.add(point);
      }
    }
    const active = state.holes.filter((point) => state.bolts.has(point));
    const mounted = active.filter((point) => attached.has(point));
    const holes = state.holes.filter((point) => !state.bolts.has(point));
    const empty = holes.filter((point) => permitsAccess(state.planks, point));
    const spare = empty.filter((point) => !anchors.has(point));
    return { anchors, active, mounted, empty, holes, score: 28 * live + 6 * pins - 3 * spare.length };
  }

  const api = { makeLevel, advance, remove, insert, permitsAccess, offsetAt, pointAt, isWon, hash, classify };
  globalThis.WoodPhysics = api;
  if (typeof module !== "undefined") module.exports = api;
})();
