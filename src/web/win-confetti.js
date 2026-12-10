(() => {
  "use strict";

  const palettes = {
    wood: ["#f6bd64", "#e98c57", "#f8df95", "#a9d697", "#65d1bd", "#e8a4b3"],
    color: ["#83e4ce", "#f88db6", "#ffd47d", "#a0caff", "#c6a1f5", "#e0eb9b"],
    word: ["#d4d2ff", "#b0b3ef", "#ffb4a5", "#f9dda1", "#c3eddb"],
    maze: ["#e3e9a3", "#b5d17f", "#ffe1a6", "#f5a18d", "#b7ddbd"]
  };
  const active = new WeakMap();
  const between = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function play(canvas, { game = "color", duration = 1900 } = {}) {
    if (!canvas || typeof canvas.getContext !== "function") return () => {};
    active.get(canvas)?.();
    const context = canvas.getContext("2d");
    if (!context) return () => {};

    const time = Number.isFinite(duration) && duration > 0 ? duration : 1900;
    const colors = palettes[game] ?? palettes.color;
    const card = canvas.closest("dialog") ?? document.getElementById("app-dialog");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const particles = [];
    const bursts = [
      { side: -1, delay: 0, count: 30 },
      { side: 1, delay: Math.min(135, time * 0.11), count: 30 }
    ];
    let width = 0;
    let height = 0;
    let area;
    let nextBurst = 0;
    let frameId = 0;
    let timeoutId = 0;
    let stopped = false;
    const start = performance.now();
    let previous = start;

    canvas.setAttribute("aria-hidden", "true");

    function cleanup() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, width, height);
      if (active.get(canvas) === cleanup) active.delete(canvas);
    }

    function resize() {
      const viewport = canvas.getBoundingClientRect();
      const oldWidth = width;
      const oldHeight = height;
      width = viewport.width || window.innerWidth;
      height = viewport.height || window.innerHeight;
      if (oldWidth && oldHeight) {
        for (const particle of particles) {
          particle.x *= width / oldWidth;
          particle.y *= height / oldHeight;
        }
      }

      const ratio = Math.min(window.devicePixelRatio || 1, 1.85, Math.sqrt(2800000 / (width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

      const bounds = card?.getBoundingClientRect();
      if (bounds?.width && bounds.height) {
        area = { left: bounds.left - viewport.left, top: bounds.top - viewport.top,
          right: bounds.right - viewport.left, bottom: bounds.bottom - viewport.top };
      } else {
        area = { left: width * 0.24, right: width * 0.76, top: height * 0.4, bottom: height * 0.6 };
      }
      if (reduced) drawStatic();
    }

    function openCanvas() {
      context.clearRect(0, 0, width, height);
      context.save();
      context.beginPath();
      context.rect(0, 0, width, height);
      // Leave the message and controls clear while paper crosses the card edges.
      context.rect(area.left + 14, area.top + 9, Math.max(0, area.right - area.left - 28),
        Math.max(0, area.bottom - area.top - 18));
      context.clip("evenodd");
    }

    function drawPiece(particle, alpha = 1) {
      context.save();
      context.translate(particle.x, particle.y);
      context.rotate(particle.angle);
      context.scale(Math.max(0.18, Math.cos(particle.flip)), 1);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      const half = particle.size / 2;
      if (particle.shape === 0) {
        context.beginPath();
        context.ellipse(0, 0, half, half, 0, 0, Math.PI * 2);
        context.fill();
      } else if (particle.shape === 1) {
        context.fillRect(-half, -half * 1.8, particle.size, half * 3.6);
      } else {
        context.beginPath();
        context.moveTo(-half, -half * 1.6);
        context.lineTo(half, -half);
        context.lineTo(half * 0.36, half * 1.75);
        context.lineTo(-half, half);
        context.closePath();
        context.fill();
      }
      context.restore();
    }

    function drawStatic() {
      openCanvas();
      for (const side of [-1, 1]) {
        const edge = side < 0 ? area.left : area.right;
        for (let i = 0; i < 7; i += 1) {
          drawPiece({
            x: clamp(edge - side * (9 + i * 13), 8, width - 8),
            y: clamp(area.top - 12 - Math.sin(i * 1.1) * 28 - i * 3, 8, height - 8),
            angle: side * i * 0.62,
            flip: 0,
            size: i % 3 === 0 ? 6 : 4.5,
            color: colors[(i + (side < 0 ? 0 : 3)) % colors.length],
            shape: i % 3
          }, 0.92);
        }
      }
      context.restore();
    }

    function launch(burst) {
      const { side, count } = burst;
      const edge = side < 0 ? area.left : area.right;
      const left = clamp(edge + side * 1, 9, width - 9);
      const top = clamp(area.top + 21 + (side > 0 ? 10 : 0), 23, height * 0.62);
      const sizeScale = clamp(width / 520, 0.8, 1.24);
      const outwardRoom = side < 0 ? left : width - left;
      const flightScale = clamp(time / 1800, 0.58, 1.1);

      for (let i = 0; i < count; i += 1) {
        particles.push({
          x: left + between(-5, 5),
          y: top + between(-7, 7),
          vx: -side * between(outwardRoom > 70 ? -132 : -31, 235) / flightScale,
          vy: between(-535, -280) / flightScale,
          gravity: between(670, 890) / (flightScale * flightScale),
          angle: between(0, Math.PI * 2),
          spin: between(-8.6, 8.6),
          flip: between(-1.2, 1.2),
          wobble: between(4.5, 11.5),
          size: between(4.2, 8.3) * sizeScale,
          color: colors[(i + (side < 0 ? 0 : 3)) % colors.length],
          shape: Math.floor(between(0, 3)),
          age: 0,
          life: between(1.05, 1.65) * flightScale
        });
      }
    }

    function step(now) {
      const elapsed = now - start;
      if (elapsed >= time || !canvas.isConnected) {
        cleanup();
        return;
      }
      while (nextBurst < bursts.length && bursts[nextBurst].delay <= elapsed) {
        launch(bursts[nextBurst]);
        nextBurst += 1;
      }

      const seconds = clamp((now - previous) / 1000, 0, 0.035);
      previous = now;
      const drag = 0.53 ** seconds;
      openCanvas();
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const particle = particles[i];
        particle.age += seconds;
        particle.vx *= drag;
        particle.vy = particle.vy * drag + particle.gravity * seconds;
        particle.x += particle.vx * seconds;
        particle.y += particle.vy * seconds;
        particle.angle += particle.spin * seconds;
        particle.flip += particle.wobble * seconds;
        if (particle.age >= particle.life || particle.y > height + 16) {
          particles.splice(i, 1);
        } else {
          drawPiece(particle, clamp((particle.life - particle.age) / 0.28, 0, 1));
        }
      }
      context.restore();
      frameId = requestAnimationFrame(step);
    }

    active.set(canvas, cleanup);
    resize();
    window.addEventListener("resize", resize);
    if (reduced) timeoutId = setTimeout(cleanup, time);
    else frameId = requestAnimationFrame(step);
    return cleanup;
  }

  globalThis.PuzzleConfetti = { play };
})();
