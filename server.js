const http = require('http'), fs = require('fs'), LEVELS = require('./levels');

const T = 40, COLS = 24, ROWS = 16;
const FOES = { cop: [3, 95, 18], thug: [3, 85, 22], wolf: [2, 120, 18], zombie: [2, 60, 20], boss: [30, 70, 28] }; // hp, speed, damage per second
const SPAWNS = [[0, 0], [23, 0], [0, 15], [23, 15], [11, 0], [12, 15]];
const rooms = {};
const px = ([x, y]) => [x * T + T / 2, y * T + T / 2];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wall = (L, c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS ||
  L.blocks.some(([x, y, w, h]) => c >= x && c < x + w && r >= y && r < y + h);
const hits = (L, x, y, s) => [[-s, -s], [s, -s], [-s, s], [s, s]]
  .some(([a, b]) => wall(L, Math.floor((x + a) / T), Math.floor((y + b) / T)));
function move(L, o, dx, dy, s) {
  // if only a corner is in the way, slide around it (makes narrow lanes easy)
  const slide = (axis, step) => {
    const mid = Math.floor(o[axis] / T) * T + T / 2, gap = mid - o[axis];
    const n = Math.sign(gap) * Math.min(Math.abs(gap), Math.abs(step));
    if (!hits(L, axis === 'x' ? o.x + n : o.x, axis === 'y' ? o.y + n : o.y, s)) o[axis] += n;
  };
  let movedX = false, movedY = false;
  if (dx && !hits(L, o.x + dx, o.y, s)) { o.x += dx; movedX = true; }
  if (dy && !hits(L, o.x, o.y + dy, s)) { o.y += dy; movedY = true; }
  if (dx && !movedX && !movedY) slide('y', dx);
  if (dy && !movedY && !movedX) slide('x', dy);
}

// steps from every open tile to the nearest target, so enemies walk around walls
function flow(L, targets) {
  const d = Array(COLS * ROWS).fill(999), q = [];
  for (const t of targets) { const n = (t.y / T | 0) * COLS + (t.x / T | 0); d[n] = 0; q.push(n); }
  for (let h = 0; h < q.length; h++) {
    const n = q[h], c = n % COLS, r = n / COLS | 0;
    for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]])
      if (!wall(L, a, b) && d[b * COLS + a] === 999) { d[b * COLS + a] = d[n] + 1; q.push(b * COLS + a); }
  }
  return d;
}

function load(g, lvl) {
  const L = LEVELS[lvl], [cx, cy] = px([11, 11]);
  Object.assign(g, { lvl, phase: 0, t: 0, kills: 0, wait: 2, foes: [], msg: g.msg || '',
    items: L.items.map(list => list.map(px)), car: L.ride === 'car' ? { x: cx, y: cy, vx: 0, vy: 0, seats: [null, null] } : null });
  g.p.forEach((p, i) => p && place(p, i));
}
function place(p, i) {
  const [x, y] = px([10 + i * 3, 11]);
  Object.assign(p, { x, y, hp: 100, cool: 0, swing: 0, revive: 0, ready: false, safe: 3, hit: false });
}
function spawn(g, type) {
  const alive = g.p.filter(p => p && p.hp > 0);
  const spots = SPAWNS.filter(s => { const [x, y] = px(s); return alive.every(p => dist(p, { x, y }) > 220); });
  if (!spots.length) return;
  const [x, y] = px(spots[Math.random() * spots.length | 0]);
  g.foes.push({ x, y, type, hp: FOES[type][0] });
}
function hurt(g, f, amount) {
  f.hp -= amount;
  if (f.hp <= 0 && !f.dead) { f.dead = true; g.kills++; }
}

function tick(g, dt) {
  const [a, b] = g.p;
  if (!a || !b || g.phase === 3) return;                // needs two players
  if (g.phase === 0) {                                  // story card
    g.p.forEach(p => { if (p.act) p.ready = true; p.act = p.use = false; });
    if (a.ready && b.ready) { g.phase = 1; g.msg = ''; }
    return;
  }
  const L = LEVELS[g.lvl], car = g.car;

  g.p.forEach((p, i) => {
    const down = p.hp <= 0, k = p.keys;
    p.cool -= dt; p.swing -= dt; p.safe -= dt;
    if (!down && !p.hit) p.hp = Math.min(100, p.hp + 4 * dt);
    p.hit = false;
    const dx = down ? 0 : (k.r | 0) - (k.l | 0), dy = down ? 0 : (k.d | 0) - (k.u | 0);
    let seat = car ? car.seats.indexOf(i) : -1;
    if (car && p.use && !down) {                        // enter / leave car
      if (seat >= 0) { car.seats[seat] = null; seat = -1; }
      else if (dist(p, car) < 50 && car.seats.includes(null)) { seat = car.seats.indexOf(null); car.seats[seat] = i; }
    }
    if (seat === 0) {                                   // driver (slides on ice)
      const grip = Math.min(1, (L.env === 'winter' ? 1.8 : 9) * dt);
      car.vx += (dx * 250 - car.vx) * grip; car.vy += (dy * 250 - car.vy) * grip;
    } else if (seat < 0) {
      const speed = L.ride === 'bike' ? 250 : 150;
      move(L, p, dx * speed * dt, dy * speed * dt, 11);
    }
    if (p.act && !down && seat < 0 && p.cool <= 0) {    // attack
      p.cool = 0.35; p.swing = 0.15;
      for (const f of g.foes) if (dist(p, f) < 65) {
        hurt(g, f, 1);
        if (f.type !== 'boss') move(L, f, (f.x - p.x) * 0.5, (f.y - p.y) * 0.5, 11);
      }
    }
    p.act = p.use = false;
  });

  if (car) {
    if (car.seats[0] === null) car.vx = car.vy = 0;
    if (car.seats[0] === null && car.seats[1] !== null) car.seats = [car.seats[1], null];
    move(L, car, car.vx * dt, car.vy * dt, 15);
    car.seats.forEach(i => { if (i !== null) { g.p[i].x = car.x; g.p[i].y = car.y; } });
    if (Math.hypot(car.vx, car.vy) > 120) for (const f of g.foes) if (dist(car, f) < 30) hurt(g, f, 6 * dt);
  }

  // revive a fallen partner by standing next to them
  g.p.forEach((p, i) => {
    const mate = g.p[1 - i];
    p.revive = p.hp <= 0 && mate.hp > 0 && dist(p, mate) < 45 ? p.revive + dt : 0;
    if (p.revive >= 2) { p.hp = 50; p.revive = 0; p.safe = 2; }
  });

  // enemies
  const clear = L.goal.type === 'clear', boss = L.goal.type === 'boss';
  g.wait -= dt;
  const max = g.phase === 1 ? Math.ceil(L.max / 2) : L.max;
  const wanted = !(clear && g.phase === 2 && g.kills + g.foes.length >= L.goal.t);
  if (g.wait <= 0 && g.foes.length < max && wanted) { spawn(g, L.foe); g.wait = L.every; }
  const alive = g.p.filter(p => p.hp > 0);
  if (alive.length) {
    const d = flow(L, alive);
    for (const f of g.foes) {
      const [, speed, damage] = FOES[f.type];
      const prey = alive.reduce((m, p) => dist(p, f) < dist(m, f) ? p : m);
      let tx = prey.x, ty = prey.y;
      const c = f.x / T | 0, r = f.y / T | 0, here = d[r * COLS + c];
      if (here > 1) {                                   // head to the next tile on the path
        const next = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].find(([x, y]) => !wall(L, x, y) && d[y * COLS + x] < here);
        if (next) [tx, ty] = px(next);
      }
      const len = Math.hypot(tx - f.x, ty - f.y) || 1, step = Math.min(len, speed * dt);
      move(L, f, (tx - f.x) / len * step, (ty - f.y) / len * step, 11);
      if (dist(f, prey) < (f.type === 'boss' ? 40 : 26) && prey.safe <= 0) {
        prey.hp = Math.max(0, prey.hp - damage * dt * (car && car.seats.includes(g.p.indexOf(prey)) ? 0.4 : 1));
        prey.hit = true;
      }
    }
  }
  if (car) car.seats = car.seats.map(s => s !== null && g.p[s].hp <= 0 ? null : s);
  g.foes = g.foes.filter(f => !f.dead);
  if (a.hp <= 0 && b.hp <= 0) { g.msg = 'You both went down. Try again!'; return load(g, g.lvl); }

  // objectives
  if (g.phase === 1) {
    g.p.forEach((p, i) => { if (p.hp > 0) g.items[i] = g.items[i].filter(([x, y]) => dist(p, { x, y }) > 28); });
    if (g.items.every(list => !list.length)) {
      g.phase = 2; g.kills = 0; g.t = 0;
      if (boss) { g.p.forEach(p => p.hp = 100); const [x, y] = px([11, 1]); g.foes.push({ x, y, type: 'boss', hp: FOES.boss[0] }); }
    }
    return;
  }
  let done = false;
  if (L.goal.type === 'hold') {
    const [x, y] = px(L.goal.at), z = { x, y };
    const inZone = car ? !car.seats.includes(null) && dist(car, z) < 45 : g.p.every(p => p.hp > 0 && dist(p, z) < 55);
    g.t = inZone ? g.t + dt : 0;
    done = g.t >= L.goal.t;
  } else if (L.goal.type === 'survive') { g.t += dt; done = g.t >= L.goal.t; }
  else if (clear) done = g.kills >= L.goal.t;
  else done = !g.foes.some(f => f.type === 'boss');
  if (done) {
    if (g.lvl === LEVELS.length - 1) g.phase = 3;
    else load(g, g.lvl + 1);
  }
}

function view(g) {
  const L = LEVELS[g.lvl], r = Math.round;
  return JSON.stringify({
    lvl: g.lvl, total: LEVELS.length, phase: g.phase, t: g.t, kills: g.kills, msg: g.msg,
    L: { name: L.name, story: L.story, env: L.env, ride: L.ride, blocks: L.blocks, icons: L.icons, solo: L.solo, team: L.team, goal: L.goal },
    items: g.items, car: g.car && { x: r(g.car.x), y: r(g.car.y), seats: g.car.seats },
    foes: g.foes.map(f => [r(f.x), r(f.y), f.type, Math.max(0, f.hp / FOES[f.type][0])]),
    p: g.p.map(p => p && { x: r(p.x), y: r(p.y), hp: r(p.hp), swing: p.swing > 0, ready: p.ready, revive: p.revive })
  });
}

setInterval(() => {
  for (const g of Object.values(rooms)) {
    tick(g, 0.05);
    const msg = `data: ${view(g)}\n\n`;
    g.p.forEach(p => p && p.res.write(msg));
  }
}, 50);

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const key = '$' + (u.searchParams.get('room') || 'main').slice(0, 20);
  if (u.pathname === '/join') {                         // live stream to one player
    const g = rooms[key] || (rooms[key] = { p: [null, null] });
    const i = g.p.indexOf(null);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    if (i < 0) return res.end('event: full\ndata: 1\n\n');
    const id = Math.random().toString(36).slice(2);
    g.p[i] = { id, res, keys: {} };
    place(g.p[i], i);
    if (g.lvl === undefined) load(g, 0); else if (g.phase === 0) g.p[i].ready = false;
    res.write(`event: you\ndata: ${JSON.stringify({ i, id })}\n\n`);
    req.on('close', () => {
      if (g.car) g.car.seats = g.car.seats.map(s => s === i ? null : s);
      g.p[i] = null;
      if (!g.p[0] && !g.p[1]) delete rooms[key];
    });
  } else if (u.pathname === '/input') {                 // keys from a player
    const g = rooms[key], p = g && g.p.find(p => p && p.id === u.searchParams.get('id'));
    if (p) {
      const s = u.searchParams.get('k') || '';
      p.keys = { u: s.includes('u'), d: s.includes('d'), l: s.includes('l'), r: s.includes('r') };
      if (s.includes('e')) p.use = true;
      if (s.includes('a')) p.act = true;
      if (s.includes('x') && g.phase === 3) { g.msg = ''; load(g, 0); }
    }
    res.writeHead(204).end();
  } else if (u.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(__dirname + '/index.html').pipe(res);
  } else res.writeHead(404).end();
}).listen(process.env.PORT || 3000, () => console.log('Game running on http://localhost:' + (process.env.PORT || 3000)));
