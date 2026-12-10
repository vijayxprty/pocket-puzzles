(() => {
  "use strict";

  const GRID = 7;
  const STEP = 100 / (GRID + 1);
  const THREAD_REACH = 0.79;
  const CLEAR_HEIGHT = 0.98;
  const UNTHREADED_ROTATION = -405;
  const FINISHES = ["cedar", "walnut", "teal", "tangerine", "olive", "indigo"];
  const col = (point) => point % GRID;
  const row = (point) => Math.floor(point / GRID);
  const position = (coordinate) => `${STEP * (coordinate + 1)}%`;
  const angleOf = (pose) => Math.atan2(pose.dy, pose.dx);
  const blend = (start, end, portion) => start + (end - start) * portion;
  const ease = (portion) => portion * portion * (3 - 2 * portion);

  function interpolatePose(start, end, portion) {
    const startAngle = angleOf(start);
    const difference = angleOf(end) - startAngle;
    const turn = (end.turn ?? Math.atan2(Math.sin(difference), Math.cos(difference))) * portion;
    if (Number.isFinite(end.pivotX) && Number.isFinite(end.pivotY)) {
      const x = start.x - end.pivotX;
      const y = start.y - end.pivotY;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      return {
        x: end.pivotX + x * cos - y * sin,
        y: end.pivotY + x * sin + y * cos,
        dx: start.dx * cos - start.dy * sin,
        dy: start.dx * sin + start.dy * cos
      };
    }
    return {
      x: blend(start.x, end.x, portion),
      y: blend(start.y, end.y, portion),
      dx: Math.cos(startAngle + turn),
      dy: Math.sin(startAngle + turn)
    };
  }

  function sample(poses, time) {
    let index = 1;
    while (index < poses.length && poses[index].t < time) index += 1;
    if (index === poses.length) return poses.at(-1);
    const before = poses[index - 1];
    const after = poses[index];
    const portion = Math.max(0, (time - before.t) / Math.max(1, after.t - before.t));
    return interpolatePose(before, after, portion);
  }

  function mount(container, { level, onMove, onSolved, onWin, onStatus, sound }, mechanics) {
    const { load, advance, permitsAccess, isWon, hash, solve } = mechanics;
    const { state: initial, solution } = load(level);
    const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const pace = reduce ? 0.45 : 1;
    const unthreadDuration = 290 * pace;
    const liftDuration = 86 * pace;
    const clearDuration = 82 * pace;
    const pieces = new Map();
    const points = new Map();
    const timers = new Map();
    const witness = new Map();
    let state = initial;
    let selected = null;
    let history = [];
    let guide = null;
    let queued = [];
    let placement = null;
    let disposed = false;
    let screwPose;

    const board = document.createElement("div");
    board.className = "wood-board";
    board.setAttribute("role", "group");
    board.setAttribute("aria-label", "Wood screw puzzle board");

    const screw = document.createElement("span");
    screw.className = "wood-carried-screw";
    screw.setAttribute("aria-hidden", "true");
    const shadow = document.createElement("span");
    shadow.className = "wood-carried-shadow";
    shadow.setAttribute("aria-hidden", "true");
    const shaft = document.createElement("span");
    shaft.className = "wood-carried-shaft";
    const head = document.createElement("span");
    head.className = "wood-carried-head";
    const slot = document.createElement("span");
    slot.className = "wood-carried-slot";
    head.append(slot);
    screw.append(shaft, head);
    screw.hidden = true;
    shadow.hidden = true;

    const defaultInstruction = level === 1
      ? "Select a screw, then tap an empty hole to move it."
      : "Move the screws to free every plank.";
    const describe = (message) => onStatus?.(message);
    const notify = () => onMove?.(history.length);

    function posePiece(view, pose) {
      view.element.hidden = false;
      view.element.style.left = position(pose.x);
      view.element.style.top = position(pose.y);
      view.element.style.transform = `rotate(${angleOf(pose)}rad) translate(-${view.front}%, -50%)`;
    }

    function drawPiece(plank) {
      const element = document.createElement("div");
      element.className = `wood-piece wood-piece--${FINISHES[plank.color]}`;
      element.dataset.plank = plank.id;
      element.style.width = `${(plank.length - 0.14) * STEP}%`;
      element.style.zIndex = 2 + plank.id;
      element.setAttribute("aria-hidden", "true");
      const front = 43 / (plank.length - 0.14);
      for (const slot of plank.slots) {
        const hole = document.createElement("span");
        hole.className = "wood-piece-slot";
        hole.style.left = `${100 * (slot + 0.43) / (plank.length - 0.14)}%`;
        element.append(hole);
      }
      board.append(element);
      pieces.set(plank.id, { element, front });
    }

    function drawPoint(point) {
      const hole = document.createElement("span");
      hole.className = "wood-hole";
      hole.setAttribute("aria-hidden", "true");
      hole.style.left = position(col(point));
      hole.style.top = position(row(point));
      const button = document.createElement("button");
      button.className = "wood-point";
      button.type = "button";
      button.style.left = hole.style.left;
      button.style.top = hole.style.top;
      button.addEventListener("click", () => choose(point));
      board.append(hole, button);
      points.set(point, button);
    }

    function renderPlanks(snapshot) {
      for (const [id, view] of pieces) {
        const plank = snapshot.planks[id];
        view.element.hidden = !plank;
        if (plank) posePiece(view, plank);
      }
    }

    function renderPoints() {
      const occlusion = placement?.before.planks ?? state.planks;
      const complete = !placement && isWon(state);
      const settling = placement?.phase === "settling";
      for (const [point, button] of points) {
        const occupied = state.bolts.has(point);
        button.hidden = !occupied && (complete || !permitsAccess(occlusion, point));
        button.disabled = complete;
        button.classList.toggle("wood-point--bolt", occupied);
        button.classList.toggle("wood-point--moving", Boolean(placement && !settling && point === placement.from));
        button.classList.toggle("wood-point--available", !placement && selected !== null && !occupied);
        button.classList.toggle("wood-point--hint", Boolean(guide?.includes(point)));
        button.setAttribute("aria-pressed", String(point === selected));
        const label = occupied ? "Screw" : "Empty hole";
        button.setAttribute("aria-label", `${label}, row ${row(point) + 1}, column ${col(point) + 1}`);
      }
      board.classList.toggle("wood-board--cleared", complete);
      board.classList.toggle("wood-board--placing", Boolean(placement));
      board.classList.toggle("wood-board--settling", settling);
      board.dataset.phase = placement?.phase ?? (selected === null ? "idle" : "selected");
    }

    function cancelTween(name) {
      if (timers.has(name)) cancelAnimationFrame(timers.get(name));
      timers.delete(name);
    }

    function tween(name, duration, draw, finish) {
      cancelTween(name);
      const start = performance.now();
      function frame(now) {
        const since = Math.max(0, now - start);
        draw(Math.min(1, since / duration));
        if (since < duration) timers.set(name, requestAnimationFrame(frame));
        else {
          timers.delete(name);
          finish?.();
        }
      }
      draw(0);
      timers.set(name, requestAnimationFrame(frame));
    }

    function poseScrew(pose) {
      screwPose = pose;
      screw.hidden = false;
      screw.style.left = position(pose.x);
      screw.style.top = position(pose.y);
      screw.style.transform = `translate(-50%, ${-50 - 100 * pose.height}%)`;
      const exposed = Math.max(0, Math.min(1, (pose.height - 0.06) / (THREAD_REACH - 0.06)));
      shaft.style.clipPath = `inset(0 0 ${100 - 100 * exposed}% 0)`;
      shaft.style.backgroundPositionY = `${0.017 * pose.rotation}px`;
      slot.style.transform = `translate(-50%, -50%) rotate(${45 + pose.rotation}deg)`;
      shadow.hidden = pose.height < 0.02;
      shadow.style.left = screw.style.left;
      shadow.style.top = screw.style.top;
      shadow.style.transform = `translate(${-50 + 26 * pose.height}%, ${-40 + 21 * pose.height}%) scale(${1 - 0.19 * pose.height})`;
      shadow.style.opacity = String(0.31 * Math.min(1, 4 * pose.height) - 0.15 * pose.height);
      screw.dataset.phase = pose.phase;
    }

    function finishPlacement() {
      placement = null;
      renderPlanks(state);
      renderPoints();
      if (isWon(state)) {
        describe("Board cleared!");
        onWin?.(history.length);
        queued = [];
        return;
      }
      describe(defaultInstruction);
      const pending = queued;
      queued = [];
      for (const point of pending) choose(point);
    }

    function commitPlacement() {
      history.push(state);
      state = placement.next;
      placement.phase = "settling";
      screw.hidden = true;
      shadow.hidden = true;
      renderPoints();
      notify();
      sound?.("screw-seat");
      if (isWon(state)) onSolved?.(history.length);
      playRelease();
    }

    function playRelease() {
      const motion = state.motion ?? [];
      const traces = motion.filter((track) => track.poses.length > 1);
      if (!traces.length) {
        finishPlacement();
        return;
      }
      describe("The screw is in place. Watch the planks settle.");
      const sourceDuration = Math.max(1, ...traces.map(({ poses }) => poses.at(-1).t));
      const duration = Math.min(2600, Math.max(280, sourceDuration)) * pace;
      const timedCues = traces.flatMap(({ poses, removed }) => {
        const cues = poses.filter((pose) => pose.impact).map((pose) => ({
          time: pose.t, name: "wood-impact", detail: { strength: pose.strength ?? 0.6 }
        }));
        if (removed) cues.push({ time: poses.at(-1).t, name: "wood-exit", detail: { removed: 1 } });
        return cues;
      }).sort((left, right) => left.time - right.time);
      let cueIndex = 0;
      let started = false;
      tween("wood", duration, (portion) => {
        if (portion > 0 && !started) {
          started = true;
          sound?.("wood-swing");
        }
        const time = portion * sourceDuration;
        while (cueIndex < timedCues.length && timedCues[cueIndex].time <= time) {
          const { name, detail } = timedCues[cueIndex];
          sound?.(name, detail);
          cueIndex += 1;
        }
        for (const { id, poses, removed } of traces) {
          const view = pieces.get(id);
          if (removed && time >= poses.at(-1).t) view.element.hidden = true;
          else posePiece(view, sample(poses, time));
        }
      }, finishPlacement);
    }

    function moveScrew(to) {
      const from = selected;
      const next = advance(state, from, to, { motion: true });
      if (!next) {
        sound?.("invalid");
        describe("Choose an open hole for this screw.");
        return;
      }
      placement = { before: state, next, from, phase: "placing" };
      selected = null;
      guide = null;
      const x = col(from);
      const y = row(from);
      renderPoints();
      describe("The screw is turning out.");
      sound?.("unthread", { duration: unthreadDuration });
      const duration = unthreadDuration + liftDuration;
      tween("screw", duration, (portion) => {
        const time = portion * duration;
        if (time < unthreadDuration) {
          const turn = ease(time / unthreadDuration);
          poseScrew({
            x, y, height: THREAD_REACH * turn, rotation: UNTHREADED_ROTATION * turn,
            phase: "unscrewing"
          });
        } else {
          const lift = ease((time - unthreadDuration) / liftDuration);
          poseScrew({
            x, y, height: blend(THREAD_REACH, CLEAR_HEIGHT, lift), rotation: UNTHREADED_ROTATION,
            phase: "lifting-free"
          });
        }
      }, () => {
        poseScrew({ x, y, height: CLEAR_HEIGHT, rotation: UNTHREADED_ROTATION, phase: "clear" });
        tween("screw", clearDuration, () => {}, () => flyScrew(to));
      });
    }

    function seatScrew(to) {
      const from = screwPose;
      const x = col(to);
      const y = row(to);
      const aligningDuration = 115 * pace;
      const seatDuration = 275 * pace;
      const totalDuration = aligningDuration + seatDuration;
      let contacting = false;
      tween("screw", totalDuration, (portion) => {
        const time = portion * totalDuration;
        if (time < aligningDuration) {
          const approach = ease(time / aligningDuration);
          poseScrew({
            x, y, height: blend(from.height, THREAD_REACH, approach), rotation: from.rotation,
            phase: "aligning"
          });
        } else {
          if (!contacting) {
            contacting = true;
            sound?.("screw-contact", { duration: seatDuration });
          }
          const turn = ease(Math.min(1, (time - aligningDuration) / seatDuration));
          poseScrew({
            x, y, height: THREAD_REACH * (1 - turn), rotation: from.rotation * (1 - turn),
            phase: "screwing-in"
          });
        }
      }, commitPlacement);
    }

    function flyScrew(to) {
      const from = screwPose;
      const x = col(to);
      const y = row(to);
      const flightDuration = (180 + 17 * Math.hypot(x - from.x, y - from.y)) * pace;
      const ceiling = STEP * (Math.min(from.y, y) + 1) / 8 - 0.52;
      const arc = Math.max(0, Math.min(0.26, ceiling - from.height));
      describe("The screw is moving to the selected hole.");
      tween("screw", flightDuration, (portion) => {
        const travel = ease(portion);
        poseScrew({
          x: blend(from.x, x, travel), y: blend(from.y, y, travel),
          height: from.height + arc * Math.sin(Math.PI * travel),
          rotation: from.rotation, phase: "moving"
        });
      }, () => {
        describe("The screw is turning into place.");
        seatScrew(to);
      });
    }

    function select(point) {
      selected = selected === point ? null : point;
      guide = null;
      renderPoints();
      describe(selected === null ? defaultInstruction : "Tap an empty hole to move the selected screw.");
      sound?.(selected === null ? "deselect" : "select");
    }

    function restore(snapshot) {
      cancelTween("wood");
      cancelTween("screw");
      state = snapshot;
      selected = null;
      guide = null;
      placement = null;
      queued = [];
      screw.hidden = true;
      shadow.hidden = true;
      renderPlanks(state);
      renderPoints();
      notify();
      describe(defaultInstruction);
    }

    function choose(point) {
      if (disposed || isWon(state)) return;
      if (placement) {
        if (queued.length < 2) queued.push(point);
        return;
      }
      if (state.bolts.has(point)) {
        select(point);
      } else if (!permitsAccess(state.planks, point)) {
        return;
      } else if (selected !== null) {
        moveScrew(point);
      } else {
        sound?.("invalid");
        describe("Choose a screw first.");
      }
    }

    initial.planks.forEach(drawPiece);
    initial.holes.forEach(drawPoint);
    board.append(shadow, screw);
    container.replaceChildren(board);
    renderPlanks(state);
    renderPoints();
    describe(defaultInstruction);

    let route = initial;
    for (const [from, to] of solution ?? []) {
      const next = advance(route, from, to);
      if (!next) break;
      witness.set(hash(route), [from, to]);
      route = next;
    }

    return {
      undo() {
        if (placement && placement.phase !== "settling") {
          restore(state);
          sound?.("undo");
          return;
        }
        const previous = history.pop();
        if (previous) {
          restore(previous);
          sound?.("undo");
        }
      },
      restart() {
        const changed = history.length > 0 || selected !== null || placement !== null;
        history = [];
        restore(initial);
        if (changed) sound?.("restart");
      },
      hint() {
        if (placement || isWon(state)) return;
        const move = witness.get(hash(state)) || solve(state)?.[0]
          || solve(state, { width: 10, depth: 24, allowTemporaryPins: true })?.[0];
        if (!move) {
          describe("Try undoing your last move or restarting the level.");
          return;
        }
        const [from, to] = move;
        const changed = guide?.[0] !== from || guide?.[1] !== to;
        selected = from;
        guide = move;
        renderPoints();
        describe("Move the selected screw to the highlighted hole.");
        points.get(to)?.focus({ preventScroll: true });
        if (changed) sound?.("hint");
      },
      destroy() {
        disposed = true;
        cancelTween("wood");
        cancelTween("screw");
        board.remove();
      }
    };
  }

  globalThis.WoodMotion = { mount };
})();
