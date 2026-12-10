(() => {
  "use strict";

  const library = typeof module === "object" && module.exports
    ? require("./vendor/planck.min.js") : globalThis.planck;
  if (!library) throw new Error("Planck.js is required to run the Workshop board.");
  const { Vec2, World, Circle, Polygon, RevoluteJoint, testOverlap } = library;
  const STEP = 1 / 120;
  const GRAVITY = 22;
  const QUIET_TICKS = 20;
  const ALIGNMENT = 0.105;
  const SEAT_RADIUS = 0.212;
  const EXIT_MARGIN = 0.04;
  const MAX_SETTLE_TICKS = 1680;

  const ordered = (values) => [...values].sort((first, second) => first - second);
  const vec = ([x, y]) => Vec2(x, y);
  const speedOf = (body) => Math.hypot(body.getLinearVelocity().x, body.getLinearVelocity().y);

  function capsule(length, width) {
    const radius = width / 2;
    const half = length / 2;
    const points = [];
    for (const side of [1, -1]) {
      for (let point = 0; point <= 5; point += 1) {
        const angle = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + point * Math.PI / 5;
        points.push(Vec2(side * half + Math.cos(angle) * radius, Math.sin(angle) * radius));
      }
    }
    return points;
  }

  function authored(blueprint, id, holes) {
    const [ax, ay] = blueprint.a;
    const [bx, by] = blueprint.b;
    const x = (ax + bx) / 2;
    const y = (ay + by) / 2;
    const angle = Math.atan2(by - ay, bx - ax);
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const length = Math.hypot(bx - ax, by - ay);
    const width = blueprint.width ?? 0.62;
    const layer = blueprint.layer ?? 0;
    if (!(width > 0) || !Number.isInteger(layer) || layer < 0 || layer > 15) {
      throw new Error("Invalid Workshop plank width or layer at index " + id);
    }
    const slots = blueprint.slots.map((hole) => {
      const point = holes[hole];
      if (!point) throw new Error("Workshop plank " + id + " has an invalid screw slot");
      const dx = point.x - x;
      const dy = point.y - y;
      return { hole, local: Vec2(dx * cosine + dy * sine, dy * cosine - dx * sine) };
    });
    return { id, x, y, angle, slots, vertices: capsule(length, width), layer };
  }

  function create(layout, saved) {
    const holes = layout.holes.map(vec);
    const blueprints = layout.pieces.map((piece, id) => authored(piece, id, holes));
    const maxDepth = Math.max(0, ...blueprints.map(({ layer }) => layer));
    let world;
    let wall;
    let pieces;
    let bolts;
    let tick;
    let quiet;
    let approach;
    let impacts;
    let holeStates;
    let seats;

    function isSeat(data) {
      return data && typeof data === "object" && Number.isInteger(data.hole);
    }

    function onApproach(contact) {
      const a = contact.getFixtureA().getBody();
      const b = contact.getFixtureB().getBody();
      const first = a.getUserData();
      const second = b.getUserData();
      if (isSeat(first) || isSeat(second)) {
        const seat = isSeat(first) ? first : second;
        const plank = pieces[isSeat(first) ? second : first];
        if (!plank || plank.pins.some(({ hole }) => hole === seat.hole) || seat.exempt.has(plank.id)) {
          contact.setEnabled(false);
          return;
        }
      }
      const manifold = contact.getWorldManifold(null);
      if (!manifold || manifold.pointCount === 0) return;
      let closing = 0;
      for (let number = 0; number < manifold.pointCount; number += 1) {
        const point = manifold.points[number];
        const va = a.getLinearVelocityFromWorldPoint(point);
        const vb = b.getLinearVelocityFromWorldPoint(point);
        const relative = (vb.x - va.x) * manifold.normal.x + (vb.y - va.y) * manifold.normal.y;
        closing = Math.max(closing, -relative);
      }
      if (closing > 0.72) approach.set(contact, closing);
    }

    function onImpact(contact, impulse) {
      const closing = approach.get(contact);
      if (!closing) return;
      approach.delete(contact);
      const force = impulse.normalImpulses.reduce((sum, value) => sum + value, 0);
      if (force < 0.06) return;
      const a = contact.getFixtureA().getBody().getUserData();
      const b = contact.getFixtureB().getBody().getUserData();
      const strength = (closing * force) / (closing * force + 32);
      const seat = isSeat(a) ? a : isSeat(b) ? b : null;
      if (seat) {
        const id = isSeat(a) ? b : a;
        if (typeof id !== "number") return;
        const code = id + ":screw:" + seat.hole;
        if (strength > (impacts.get(code)?.strength ?? 0)) {
          impacts.set(code, { type: "impact", strength, id, other: -1 - seat.hole, obstacle: "screw", hole: seat.hole });
        }
        return;
      }
      if (typeof a !== "number" || typeof b !== "number") return;
      const [id, other] = a < b ? [a, b] : [b, a];
      const code = id + ":" + other;
      if (strength > (impacts.get(code)?.strength ?? 0)) {
        impacts.set(code, { type: "impact", strength, id, other });
      }
    }

    function touchesSeat(piece, seat) {
      return Boolean(piece.body && testOverlap(piece.fixture.getShape(), 0, seat.fixture.getShape(), 0,
        piece.body.getTransform(), seat.body.getTransform()));
    }

    function addSeat(hole, previousReach, knownExemptions) {
      const owners = pieces.filter((piece) => piece.body && piece.pins.some((pin) => pin.hole === hole));
      const highest = Math.max(0, ...owners.map(({ layer }) => layer));
      const reach = Math.max(previousReach ?? (owners.length ? highest : maxDepth), highest);
      // A mounted head sits in its own wood's depth. An exposed parked shaft
      // reaches from the board out to the depth of its previous mounting.
      const depthBits = owners.length ? owners.reduce((mask, { layer }) => mask | (1 << layer), 0)
        : (1 << (reach + 1)) - 1;
      const seat = { hole, reach, exempt: new Set(knownExemptions), body: null, fixture: null };
      seat.body = world.createBody({ position: holes[hole], userData: seat });
      seat.fixture = seat.body.createFixture(new Circle(SEAT_RADIUS), {
        friction: 0.38, restitution: 0.26, filterCategoryBits: depthBits, filterMaskBits: depthBits
      });
      if (!knownExemptions) {
        for (const piece of pieces) {
          // Allow an authored crossing or a piece already touching the seat
          // to leave without ejecting it when a fixed collider is created.
          if ((depthBits & (1 << piece.layer)) && !owners.includes(piece) && touchesSeat(piece, seat)) {
            seat.exempt.add(piece.id);
          }
        }
      }
      seats.set(hole, seat);
    }

    function forgetClearedCrossings() {
      for (const seat of seats.values()) {
        for (const id of seat.exempt) if (!touchesSeat(pieces[id], seat)) seat.exempt.delete(id);
      }
    }

    function configure(piece, pins) {
      if (!piece.body) return;
      if (piece.joint) {
        world.destroyJoint(piece.joint);
        piece.joint = null;
      }
      piece.pins = pins;
      const body = piece.body;
      body.setType(pins.length >= 2 ? "static" : "dynamic");
      body.setLinearDamping(pins.length === 1 ? 4.25 : 0.06);
      body.setAngularDamping(pins.length === 1 ? 1.75 : 1.05);
      if (pins.length === 1) {
        const [{ hole, slot }] = pins;
        piece.joint = world.createJoint(new RevoluteJoint({
          bodyA: wall,
          bodyB: body,
          localAnchorA: holes[hole],
          localAnchorB: piece.slots[slot].local,
          collideConnected: false
        }));
      }
    }

    function pose(piece) {
      if (!piece.body) return { ...piece.last };
      const at = piece.body.getPosition();
      const velocity = piece.body.getLinearVelocity();
      return {
        id: piece.id, x: at.x, y: at.y, angle: piece.body.getAngle(),
        vx: velocity.x, vy: velocity.y, w: piece.body.getAngularVelocity(),
        pins: piece.pins.map(({ hole }) => hole),
        anchors: piece.pins.map(({ hole, slot }) => ({ hole, slot })),
        awake: piece.body.isAwake(), removed: false
      };
    }

    function initialSnapshot() {
      const startBolts = new Set(layout.bolts);
      const initialPieces = blueprints.map(({ id, x, y, angle, slots }) => {
        const anchors = slots.flatMap(({ hole }, slot) => startBolts.has(hole) ? [{ hole, slot }] : []);
        return { id, x, y, angle, vx: 0, vy: 0, w: 0, pins: anchors.map(({ hole }) => hole), anchors,
          awake: anchors.length < 2, removed: false };
      });
      const fixed = initialPieces.every((piece) => piece.pins.length >= 2);
      return { tick: 0, quiet: fixed ? QUIET_TICKS : 0, bolts: ordered(startBolts), pieces: initialPieces };
    }

    function restore(snapshot) {
      world = new World({ gravity: Vec2(0, GRAVITY), allowSleep: true });
      wall = world.createBody();
      approach = new Map();
      impacts = new Map();
      holeStates = new Map();
      seats = new Map();
      world.on("pre-solve", onApproach);
      world.on("post-solve", onImpact);
      bolts = new Set(snapshot.bolts);
      tick = snapshot.tick;
      quiet = snapshot.quiet;
      pieces = blueprints.map((blueprint) => {
        const current = snapshot.pieces[blueprint.id];
        const piece = { ...blueprint, body: null, joint: null, fixture: null, pins: [], last: null };
        if (current.removed) {
          piece.last = { ...current, anchors: [], pins: [] };
          return piece;
        }
        piece.body = world.createBody({
          type: current.anchors.length >= 2 ? "static" : "dynamic",
          position: Vec2(current.x, current.y),
          angle: current.angle,
          linearDamping: 0.06,
          angularDamping: 1.05,
          bullet: true,
          userData: piece.id
        });
        const group = 1 << piece.layer;
        piece.fixture = piece.body.createFixture(new Polygon(piece.vertices), {
          density: 0.92,
          friction: 0.61,
          restitution: 0.34,
          filterCategoryBits: group,
          filterMaskBits: group
        });
        configure(piece, current.anchors);
        if (piece.body.isDynamic()) {
          piece.body.setLinearVelocity(Vec2(current.vx, current.vy));
          piece.body.setAngularVelocity(current.w);
          piece.body.setAwake(current.awake);
        }
        return piece;
      });
      const physicalSeats = new Map((snapshot.screws ?? []).map((seat) => [seat.hole, seat]));
      for (const hole of ordered(bolts)) {
        const previous = physicalSeats.get(hole);
        addSeat(hole, previous?.reach, previous?.exempt);
      }
    }

    restore(saved ?? initialSnapshot());

    function inspect(hole) {
      if (!holes[hole]) return null;
      if (holeStates.has(hole)) return holeStates.get(hole);
      const point = holes[hole];
      const covered = [];
      let frontAnchor = -1;
      for (const piece of pieces) {
        if (!piece.body) continue;
        const pinned = piece.pins.find((pin) => pin.hole === hole);
        if (pinned) frontAnchor = Math.max(frontAnchor, piece.layer);
        const local = piece.body.getLocalPoint(point);
        let smallest = ALIGNMENT ** 2;
        let candidate = -1;
        piece.slots.forEach(({ local: location }, number) => {
          const squared = (local.x - location.x) ** 2 + (local.y - location.y) ** 2;
          if (squared <= smallest) {
            smallest = squared;
            candidate = number;
          }
        });
        if (pinned || candidate !== -1 || piece.fixture.testPoint(point)) {
          covered.push({ piece, aligned: pinned?.slot ?? candidate });
        }
      }
      const acceptsScrew = covered.every(({ aligned }) => aligned !== -1);
      const projectedCover = covered.some(({ piece, aligned }) => aligned === -1 && piece.layer >= frontAnchor);
      const result = { acceptsScrew, projectedCover, covered };
      holeStates.set(hole, result);
      return result;
    }

    const settled = () => quiet >= QUIET_TICKS;
    const won = () => pieces.every((piece) => !piece.body);

    function available() {
      const sources = [];
      const destinations = [];
      const coveredSources = [];
      holes.forEach((_point, id) => {
        const view = inspect(id);
        if (bolts.has(id)) {
          sources.push(id);
          if (view.projectedCover) coveredSources.push(id);
        } else if (view.acceptsScrew) {
          destinations.push(id);
        }
      });
      return { sources, destinations, coveredSources };
    }

    function canMove(from, to) {
      return Number.isInteger(from) && Number.isInteger(to) && from !== to && settled() && !won()
        && bolts.has(from) && !bolts.has(to) && Boolean(inspect(to)?.acceptsScrew);
    }

    function move(from, to) {
      if (!canMove(from, to)) return false;
      const aligned = new Map(inspect(to).covered.filter(({ aligned: slot }) => slot !== -1)
        .map(({ piece, aligned: slot }) => [piece.id, slot]));
      const sourceSeat = seats.get(from);
      world.destroyBody(sourceSeat.body);
      seats.delete(from);
      bolts.delete(from);
      bolts.add(to);
      for (const piece of pieces) {
        if (!piece.body) continue;
        const slot = aligned.get(piece.id);
        if (!piece.pins.some((pin) => pin.hole === from) && slot === undefined) continue;
        let pins = piece.pins.filter((pin) => pin.hole !== from);
        if (slot !== undefined) pins = [...pins, { hole: to, slot }].sort((a, b) => a.hole - b.hole);
        configure(piece, pins);
      }
      addSeat(to, sourceSeat.reach);
      holeStates.clear();
      quiet = 0;
      for (const piece of pieces) {
        if (piece.body?.isDynamic()) piece.body.setAwake(true);
      }
      return true;
    }

    function belowBoard(piece) {
      if (!piece.body || piece.pins.length) return false;
      return piece.vertices.every((vertex) => piece.body.getWorldPoint(vertex).y > layout.height + EXIT_MARGIN);
    }

    function step() {
      if (settled()) return [];
      approach.clear();
      impacts.clear();
      world.step(STEP, 10, 4);
      tick += 1;
      holeStates.clear();
      for (const piece of pieces) {
        if (!belowBoard(piece)) continue;
        piece.last = { ...pose(piece), awake: false, removed: true };
        world.destroyBody(piece.body);
        piece.body = null;
        piece.fixture = null;
        piece.joint = null;
      }
      forgetClearedCrossings();

      const moving = pieces.some(({ body }) => body?.isDynamic() && body.isAwake()
        && (speedOf(body) > 0.028 || Math.abs(body.getAngularVelocity()) > 0.038));
      quiet = moving ? 0 : quiet + 1;
      if (settled()) {
        for (const piece of pieces) {
          if (piece.body?.isDynamic()) piece.body.setAwake(false);
        }
      }
      return [...impacts.values()];
    }

    const snapshot = () => ({
      tick, quiet, bolts: ordered(bolts), pieces: pieces.map(pose),
      screws: ordered(bolts).map((hole) => {
        const { reach, exempt } = seats.get(hole);
        return { hole, reach, exempt: ordered(exempt) };
      })
    });
    return { canMove, move, available, step, snapshot, restore, settled, won };
  }

  function settleScene(scene, maxSteps = MAX_SETTLE_TICKS) {
    for (let number = 0; !scene.settled() && number < maxSteps; number += 1) scene.step();
    return scene.settled();
  }

  function replay(layout, solution = layout.solution) {
    const scene = create(layout);
    if (!settleScene(scene)) return null;
    for (const [from, to] of solution) {
      if (!scene.move(from, to) || !settleScene(scene)) return null;
    }
    return scene;
  }

  const api = { create, stepSeconds: STEP, settleScene, replay };
  globalThis.WorkshopPhysics = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})();
