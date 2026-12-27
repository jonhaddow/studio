export interface StarterTemplate {
	id: string;
	title: string;
	emoji: string;
	tagline: string;
	accent: string;
	html: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
	{
		id: 'star-catcher',
		title: 'Star Catcher',
		emoji: '⭐',
		tagline: 'Slide your basket to catch falling stars and dodge meteors',
		accent: '#5B4BFF',
		html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>Star Catcher</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: linear-gradient(180deg, #13103b 0%, #2b1d6b 100%); font-family: system-ui, sans-serif; color: #fff; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; font-weight: 800; font-size: 20px; pointer-events: none; text-shadow: 0 2px 6px rgba(0,0,0,0.4); }
  #overlay { position: fixed; inset: 0; display: none; place-items: center; background: rgba(15,12,48,0.72); }
  #card { background: #fff; color: #1e1b4b; padding: 28px 34px; border-radius: 24px; text-align: center; box-shadow: 0 14px 40px rgba(0,0,0,0.35); }
  #card h1 { font-size: 28px; margin-bottom: 8px; }
  #card p { font-size: 18px; margin-bottom: 18px; color: #4f46e5; font-weight: 700; }
  button { background: #00b87c; color: #fff; border: none; border-radius: 16px; padding: 14px 28px; font-size: 18px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 0 #008a5c; }
  button:active { transform: translateY(2px); box-shadow: 0 2px 0 #008a5c; }
</style>
</head>
<body>
<div id="hud"><span>⭐ <span id="score">0</span></span><span id="lives">❤️❤️❤️</span></div>
<canvas id="c"></canvas>
<div id="overlay"><div id="card"><h1>Game Over!</h1><p id="final"></p><button id="again">Play Again</button></div></div>
<script>
const c = document.getElementById('c'), ctx = c.getContext('2d');
const scoreEl = document.getElementById('score'), livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay'), finalEl = document.getElementById('final');
let W = 0, H = 0, basketX = 200, score = 0, lives = 3, items = [], over = false, spawnT = 0;
function resize() { W = c.width = innerWidth; H = c.height = innerHeight; basketX = Math.min(Math.max(basketX, 50), W - 50); }
addEventListener('resize', resize); resize();
function beep(freq, dur) {
  try {
    const ac = new (AudioContext || webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.start(); o.stop(ac.currentTime + dur);
  } catch {}
}
function move(x) { basketX = Math.min(Math.max(x, 55), W - 55); }
c.addEventListener('pointermove', e => move(e.clientX));
c.addEventListener('pointerdown', e => move(e.clientX));
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') move(basketX - 42); if (e.key === 'ArrowRight') move(basketX + 42); });
document.getElementById('again').onclick = () => { score = 0; lives = 3; items = []; over = false; overlay.style.display = 'none'; scoreEl.textContent = '0'; livesEl.textContent = '❤️❤️❤️'; };
function loop() {
  ctx.clearRect(0, 0, W, H);
  if (!over) {
    spawnT++;
    if (spawnT > 32) {
      spawnT = 0;
      const bad = Math.random() < 0.25;
      items.push({ x: 30 + Math.random() * (W - 60), y: -20, vy: 3 + Math.random() * 2.5 + score * 0.05, bad });
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; it.y += it.vy;
      ctx.font = '34px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(it.bad ? '☄️' : '⭐', it.x, it.y);
      if (it.y > H - 82 && it.y < H - 30 && Math.abs(it.x - basketX) < 58) {
        items.splice(i, 1);
        if (it.bad) { lives--; beep(180, 0.2); } else { score++; beep(660, 0.1); }
        scoreEl.textContent = String(score);
        livesEl.textContent = '❤️'.repeat(Math.max(0, lives));
        if (lives <= 0) { over = true; finalEl.textContent = 'You caught ' + score + ' stars!'; overlay.style.display = 'grid'; }
      } else if (it.y > H + 40) items.splice(i, 1);
    }
  }
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.roundRect(basketX - 52, H - 64, 104, 28, 14); ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath(); ctx.roundRect(basketX - 44, H - 58, 88, 10, 6); ctx.fill();
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`
	},
	{
		id: 'pixel-sketch',
		title: 'Rainbow Sketch',
		emoji: '🎨',
		tagline: 'Draw with glowing colours and rainbow ink',
		accent: '#FF5C5C',
		html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>Rainbow Sketch</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #fffdf7; font-family: system-ui, sans-serif; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
  #bar { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; align-items: center; background: #fff; padding: 10px 14px; border-radius: 22px; box-shadow: 0 8px 28px rgba(30,27,75,0.16); border: 2px solid #e2e8f0; }
  .dot { width: 34px; height: 34px; border-radius: 50%; border: 3px solid transparent; cursor: pointer; }
  .dot.active { border-color: #1e1b4b; transform: scale(1.12); }
  #clear { border: none; background: #f1f5f9; color: #1e1b4b; font-weight: 800; padding: 8px 14px; border-radius: 12px; cursor: pointer; font-size: 14px; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="bar">
  <button class="dot active" data-c="rainbow" style="background:conic-gradient(#ff5c5c,#fbbf24,#10b981,#3b82f6,#8b5cf6,#ff5c5c)"></button>
  <button class="dot" data-c="#ff5c5c" style="background:#ff5c5c"></button>
  <button class="dot" data-c="#fbbf24" style="background:#fbbf24"></button>
  <button class="dot" data-c="#10b981" style="background:#10b981"></button>
  <button class="dot" data-c="#5b4bff" style="background:#5b4bff"></button>
  <button class="dot" data-c="#1e1b4b" style="background:#1e1b4b"></button>
  <button id="clear">Clear</button>
</div>
<script>
const c = document.getElementById('c'), ctx = c.getContext('2d');
let drawing = false, mode = 'rainbow', hue = 0, lx = 0, ly = 0;
function resize() {
  const img = c.width ? ctx.getImageData(0, 0, c.width, c.height) : null;
  c.width = innerWidth; c.height = innerHeight;
  if (img) ctx.putImageData(img, 0, 0);
}
addEventListener('resize', resize); resize();
c.addEventListener('pointerdown', e => { drawing = true; lx = e.clientX; ly = e.clientY; });
addEventListener('pointerup', () => drawing = false);
c.addEventListener('pointermove', e => {
  if (!drawing) return;
  ctx.lineCap = 'round'; ctx.lineWidth = 10;
  ctx.strokeStyle = mode === 'rainbow' ? 'hsl(' + ((hue += 4) % 360) + ',90%,55%)' : mode;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(e.clientX, e.clientY); ctx.stroke();
  lx = e.clientX; ly = e.clientY;
});
document.querySelectorAll('.dot').forEach(b => b.onclick = () => {
  document.querySelectorAll('.dot').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); mode = b.dataset.c;
});
document.getElementById('clear').onclick = () => ctx.clearRect(0, 0, c.width, c.height);
</script>
</body>
</html>`
	},
	{
		id: 'quiz-show',
		title: 'Quiz Show',
		emoji: '❓',
		tagline: 'A bright trivia game you can customise to any topic',
		accent: '#00B87C',
		html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Quiz Show</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { min-height: 100vh; display: grid; place-items: center; padding: 20px; background: linear-gradient(135deg, #ecfdf5, #e0e7ff); font-family: system-ui, sans-serif; color: #1e1b4b; }
  .card { width: min(520px, 100%); background: #fff; border-radius: 28px; padding: 28px; box-shadow: 0 12px 32px rgba(30,27,75,0.12); }
  .top { display: flex; justify-content: space-between; font-weight: 800; color: #5b4bff; margin-bottom: 14px; }
  h1 { font-size: 24px; line-height: 1.3; margin-bottom: 20px; }
  .grid { display: grid; gap: 12px; }
  button.opt { text-align: left; padding: 16px 18px; border-radius: 16px; border: 2px solid #e2e8f0; background: #f8fafc; font-size: 17px; font-weight: 700; color: #1e1b4b; cursor: pointer; }
  button.opt.good { background: #d1fae5; border-color: #00b87c; }
  button.opt.bad { background: #fee2e2; border-color: #ff5c5c; }
  #msg { margin-top: 16px; font-weight: 800; min-height: 24px; text-align: center; }
</style>
</head>
<body>
<div class="card">
  <div class="top"><span id="num">Question 1</span><span id="sc">Score: 0</span></div>
  <h1 id="q"></h1>
  <div class="grid" id="opts"></div>
  <div id="msg"></div>
</div>
<script>
const QS = [
  { q: 'Which planet is famous for its huge rings?', a: ['Mars', 'Saturn', 'Mercury', 'Venus'], c: 1 },
  { q: 'How many legs does an octopus have?', a: ['6', '8', '10', '12'], c: 1 },
  { q: 'What do caterpillars turn into?', a: ['Frogs', 'Butterflies', 'Beetles', 'Bees'], c: 1 },
  { q: 'Which ocean is the biggest on Earth?', a: ['Atlantic', 'Indian', 'Pacific', 'Arctic'], c: 2 }
];
let i = 0, score = 0, locked = false;
function render() {
  locked = false; document.getElementById('msg').textContent = '';
  if (i >= QS.length) {
    document.getElementById('num').textContent = 'Finished!';
    document.getElementById('q').textContent = 'You scored ' + score + ' out of ' + QS.length + ' 🎉';
    const opts = document.getElementById('opts'); opts.innerHTML = '';
    const btn = document.createElement('button'); btn.className = 'opt good'; btn.textContent = 'Play Again';
    btn.onclick = () => { i = 0; score = 0; document.getElementById('sc').textContent = 'Score: 0'; render(); };
    opts.appendChild(btn); return;
  }
  const cur = QS[i];
  document.getElementById('num').textContent = 'Question ' + (i + 1) + ' of ' + QS.length;
  document.getElementById('q').textContent = cur.q;
  const opts = document.getElementById('opts'); opts.innerHTML = '';
  cur.a.forEach((text, idx) => {
    const b = document.createElement('button'); b.className = 'opt'; b.textContent = text;
    b.onclick = () => {
      if (locked) return; locked = true;
      if (idx === cur.c) { score++; b.classList.add('good'); document.getElementById('msg').textContent = 'Spot on! ⭐'; }
      else { b.classList.add('bad'); document.getElementById('msg').textContent = 'Nice try! Answer: ' + cur.a[cur.c]; }
      document.getElementById('sc').textContent = 'Score: ' + score;
      setTimeout(() => { i++; render(); }, 1000);
    };
    opts.appendChild(b);
  });
}
render();
</script>
</body>
</html>`
	},
	{
		id: 'space-dodger',
		title: 'Space Dodger',
		emoji: '🚀',
		tagline: 'Pilot your rocket through an asteroid belt',
		accent: '#F59E0B',
		html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no" />
<title>Space Dodger</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #090d1f; font-family: system-ui, sans-serif; color: #fff; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; }
  #hud { position: fixed; top: 14px; left: 16px; font-weight: 800; font-size: 20px; pointer-events: none; }
</style>
</head>
<body>
<div id="hud">Distance: <span id="dist">0</span>m</div>
<canvas id="c"></canvas>
<script>
const c = document.getElementById('c'), ctx = c.getContext('2d'), distEl = document.getElementById('dist');
let W = 0, H = 0, rx = 200, rocks = [], stars = [], dist = 0, dead = false;
function resize() { W = c.width = innerWidth; H = c.height = innerHeight; rx = W / 2; stars = Array.from({length: 50}, () => ({ x: Math.random()*W, y: Math.random()*H, s: 1 + Math.random()*2 })); }
addEventListener('resize', resize); resize();
c.addEventListener('pointermove', e => { if (!dead) rx = Math.min(Math.max(e.clientX, 30), W - 30); });
c.addEventListener('pointerdown', e => { if (dead) { rocks = []; dist = 0; dead = false; } else rx = Math.min(Math.max(e.clientX, 30), W - 30); });
function loop() {
  ctx.fillStyle = '#090d1f'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (const s of stars) { s.y = (s.y + s.s) % H; ctx.fillRect(s.x, s.y, s.s, s.s); }
  if (!dead) {
    dist++; distEl.textContent = String(Math.floor(dist / 6));
    if (Math.random() < 0.05) rocks.push({ x: 24 + Math.random()*(W - 48), y: -30, r: 16 + Math.random()*18, vy: 4 + Math.random()*3 });
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i]; r.y += r.vy;
      ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI*2); ctx.fill();
      if (Math.hypot(r.x - rx, r.y - (H - 80)) < r.r + 18) dead = true;
      if (r.y > H + 50) rocks.splice(i, 1);
    }
  } else {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('Boom! Tap to fly again 🚀', W / 2, H / 2);
  }
  ctx.font = '38px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🚀', rx, H - 68);
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`
	}
];

export function findTemplate(id: string) {
	return STARTER_TEMPLATES.find((t) => t.id === id) ?? null;
}
