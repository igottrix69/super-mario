'use strict';
/* ============================================================
   SUPER PIXEL BROS — a Mario-style platformer tribute
   5 worlds • arrows to move • up/space to jump
   ============================================================ */

const TILE = 32, ROWS = 15, VIEW_W = 960, VIEW_H = 480;
const cvs = document.getElementById('game');
const ctx = cvs.getContext('2d');
ctx.imageSmoothingEnabled = false;

/* ---------------- input ---------------- */
const keys = {};
addEventListener('keydown', e => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
  if (!keys[e.key]) keyPressed(e.key);
  keys[e.key] = true;
  initAudio();
});
addEventListener('keyup', e => { keys[e.key] = false; });
const heldLeft  = () => keys['ArrowLeft'];
const heldRight = () => keys['ArrowRight'];
const heldJump  = () => keys['ArrowUp'] || keys[' '];

/* ---------------- audio (webaudio chiptunes) ---------------- */
let AC = null;
function initAudio(){
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} }
  if (AC && AC.state === 'suspended') AC.resume();
}
function tone(f0, f1, dur, type='square', vol=0.1, delay=0){
  if (!AC) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(f0,1), t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1,1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  jump(){ tone(330, 660, 0.15, 'square', 0.07); },
  coin(){ tone(1568, 1568, 0.06, 'square', 0.08); tone(2093, 2093, 0.2, 'square', 0.08, 0.06); },
  stomp(){ tone(250, 80, 0.12, 'triangle', 0.18); },
  bump(){ tone(110, 90, 0.08, 'square', 0.12); },
  brick(){ tone(220, 55, 0.14, 'sawtooth', 0.12); },
  power(){ [523,659,784,1047,1319].forEach((f,i)=>tone(f,f,0.09,'square',0.08,i*0.07)); },
  oneUp(){ [1319,1568,2093,2637].forEach((f,i)=>tone(f,f,0.1,'square',0.08,i*0.09)); },
  die(){ tone(494,494,0.15,'square',0.1); tone(370,65,0.6,'square',0.1,0.15); },
  flag(){ [392,523,659,784,1047,1319].forEach((f,i)=>tone(f,f,0.12,'square',0.08,i*0.08)); },
  hurt(){ tone(400,100,0.25,'sawtooth',0.12); },
};

/* ---------------- themes ---------------- */
const THEMES = {
  plains: { sky:'#5c94fc', ground:'#9c5018', top:'#1e9e1e', block:'#c8722c', brick:'#a85c20', deco:'hills' },
  cave:   { sky:'#04040a', ground:'#1c52c8', top:'#3a74e8', block:'#5840b0', brick:'#1c52c8', deco:'cave' },
  sky:    { sky:'#7fc4f4', ground:'#9c5018', top:'#28b428', block:'#f0f0e6', brick:'#d8b048', deco:'clouds' },
  night:  { sky:'#0b1437', ground:'#5a3a20', top:'#2e6e28', block:'#8a6b3a', brick:'#6e4a26', deco:'stars' },
  castle: { sky:'#0c0a0a', ground:'#787078', top:'#989098', block:'#989098', brick:'#787078', deco:'castle' },
};
const WORLD_NAMES = ['GREEN PLAINS','THE UNDERGROUND','SKY RUN','STARLIT RAMPARTS','THE CASTLE'];

/* ---------------- level builder ---------------- */
const SOLID = '#=B?MXPI';
function makeLevel(w, theme, time){
  const g = Array.from({length:ROWS}, () => Array(w).fill(' '));
  return {
    w, theme, time, g, movers: [], playerX: 96, flagX: (w-6)*TILE,
    set(x,y,c){ if (x>=0 && x<w && y>=0 && y<ROWS) g[y][x]=c; },
    ground(x0,x1){ for(let x=x0;x<=x1;x++){ g[13][x]='#'; g[14][x]='#'; } },
    clear(x0,x1){ for(let x=x0;x<=x1;x++){ g[13][x]=' '; g[14][x]=' '; } },
    lava(x0,x1){ for(let x=x0;x<=x1;x++){ g[13][x]='L'; g[14][x]='L'; } },
    row(x,y,s){ for(let i=0;i<s.length;i++) if(s[i]!==' ') this.set(x+i,y,s[i]); },
    bar(x,y,n,c='='){ for(let i=0;i<n;i++) this.set(x+i,y,c); },
    pipe(x,h){ for(let i=0;i<h;i++){ const y=12-i, c=(i===h-1)?'P':'I'; this.set(x,y,c); this.set(x+1,y,c); } },
    coins(x,y,n){ for(let i=0;i<n;i++) this.set(x+i,y,'C'); },
    stairs(x,h,dir){ for(let i=0;i<h;i++){ const colh = dir===1 ? i+1 : h-i; for(let j=0;j<colh;j++) this.set(x+i, 12-j, '='); } },
    enemy(x,type='E',y=12){ this.set(x,y,type); },
    mover(x,yTile,amp=64){ this.movers.push({ x:x*TILE, baseY:yTile*TILE, amp }); },
    flag(x){ this.flagX = x*TILE + 14; this.set(x,12,'F'); },
    start(x){ this.playerX = x*TILE; },
    ceiling(){ for(let x=0;x<w;x++){ g[0][x]='#'; if (x%7<3) g[1][x]='#'; } },
  };
}

const LEVELS = [
  /* ---- WORLD 1: GREEN PLAINS ---- */
  function(){
    const L = makeLevel(180,'plains',300);
    L.ground(0,179); L.start(3);
    L.clear(46,48); L.clear(78,80); L.clear(118,121);
    L.row(16,9,'B?B?B');
    L.enemy(24);
    L.pipe(30,2); L.pipe(38,3);
    L.enemy(43);
    L.coins(47,9,3); L.coins(52,8,4);
    L.row(58,9,'B?BMB'); L.coins(59,5,3);
    L.enemy(62); L.enemy(64);
    L.pipe(70,3); L.enemy(75);
    L.coins(79,9,3);
    L.row(86,9,'BB?B?BB');
    L.enemy(88); L.enemy(90);
    L.stairs(96,4,1); L.stairs(101,4,-1);
    L.enemy(108); L.enemy(110);
    L.row(112,9,'?M?');
    L.coins(119,9,4);
    L.enemy(124); L.pipe(126,2);
    L.row(132,9,'BB?BB'); L.enemy(134); L.enemy(136);
    L.coins(140,8,5);
    L.enemy(144); L.enemy(146);
    L.stairs(150,8,1);
    L.flag(168);
    return L;
  },
  /* ---- WORLD 2: THE UNDERGROUND ---- */
  function(){
    const L = makeLevel(170,'cave',300);
    L.ground(0,169); L.ceiling(); L.start(3);
    L.clear(40,42); L.clear(88,91); L.clear(140,142);
    L.row(18,9,'BBB?BBB'); L.coins(19,11,5);
    L.pipe(30,3); L.enemy(34); L.enemy(36);
    L.coins(40,10,3);
    L.row(46,9,'B?B');
    L.row(52,6,'BBBB'); L.coins(52,5,4);
    L.enemy(58); L.enemy(60);
    L.pipe(64,4);
    L.row(70,9,'?BMB?'); L.enemy(75);
    L.coins(80,11,6);
    L.coins(88,9,4);
    L.row(96,9,'BBBBBB'); L.enemy(98,'E',8); L.enemy(102,'S');
    L.pipe(108,4); L.enemy(113,'S');
    L.stairs(112,3,1);
    L.row(116,6,'BBBB'); L.coins(116,5,4);
    L.enemy(122); L.enemy(124); L.enemy(126);
    L.row(130,9,'?B?');
    L.coins(140,10,3);
    L.enemy(146,'S'); L.enemy(150);
    L.stairs(154,6,1);
    L.flag(164);
    return L;
  },
  /* ---- WORLD 3: SKY RUN ---- */
  function(){
    const L = makeLevel(190,'sky',300);
    L.start(4);
    L.ground(0,14);
    L.bar(18,11,4); L.coins(19,9,2);
    L.bar(25,9,3);  L.enemy(26,'E',8);
    L.bar(31,11,3);
    L.mover(37,8);
    L.bar(43,9,4);  L.coins(43,7,4);
    L.bar(50,11,3); L.enemy(51,'E',10);
    L.bar(56,8,3);  L.coins(56,6,3);
    L.mover(62,7);
    L.bar(68,10,4); L.enemy(69,'E',9);
    L.bar(75,8,3);  L.coins(75,6,3);
    L.bar(81,11,4);
    L.ground(88,104);
    L.row(91,9,'?M?'); L.pipe(96,3); L.enemy(101);
    L.bar(108,10,3); L.enemy(109,'E',9);
    L.mover(114,8);
    L.bar(120,9,3);  L.coins(120,7,3);
    L.bar(126,11,3);
    L.bar(132,8,3);  L.coins(132,6,3);
    L.mover(138,7);
    L.bar(144,10,4); L.enemy(145,'E',9);
    L.bar(151,9,3);
    L.mover(157,8);
    L.bar(163,11,4); L.coins(163,9,4);
    L.ground(168,189);
    L.enemy(172,'S');
    L.stairs(176,5,1);
    L.flag(184);
    return L;
  },
  /* ---- WORLD 4: STARLIT RAMPARTS ---- */
  function(){
    const L = makeLevel(190,'night',300);
    L.ground(0,189); L.start(3);
    L.row(12,9,'B?B'); L.enemy(16); L.enemy(18,'S');
    L.pipe(24,3); L.enemy(29);
    L.lava(34,37); L.bar(35,11,2);
    L.row(42,9,'?BMB?'); L.enemy(47,'S');
    L.pipe(52,4); L.enemy(57);
    L.lava(60,64); L.bar(61,11,2); L.coins(61,9,2);
    L.enemy(70,'S'); L.enemy(72);
    L.row(74,9,'BBB'); L.coins(80,11,4);
    L.pipe(86,3); L.enemy(91,'S');
    L.lava(96,100); L.bar(97,11,2); L.coins(96,9,3);
    L.row(106,9,'B?B?B'); L.enemy(110); L.enemy(112);
    L.stairs(118,4,1); L.stairs(123,4,-1);
    L.lava(130,135); L.bar(131,11,2); L.bar(134,11,2); L.coins(131,9,4);
    L.enemy(142,'S'); L.enemy(144,'S');
    L.row(148,9,'?M?');
    L.coins(154,11,4);
    L.lava(160,163); L.bar(161,11,2);
    L.enemy(168); L.enemy(170,'S');
    L.stairs(174,7,1);
    L.flag(184);
    return L;
  },
  /* ---- WORLD 5: THE CASTLE ---- */
  function(){
    const L = makeLevel(200,'castle',300);
    L.ground(0,199); L.ceiling(); L.start(3);
    L.row(10,9,'B?B'); L.enemy(14,'S');
    L.lava(20,23); L.bar(21,11,2);
    L.enemy(28); L.enemy(30,'S');
    L.row(32,9,'BBMB');
    L.lava(40,44); L.bar(41,11,2); L.coins(41,9,3);
    L.pipe(50,3); L.enemy(55,'S');
    L.bar(58,8,13); L.enemy(62,'S'); L.enemy(66);
    L.lava(74,79); L.bar(75,11,2); L.bar(78,11,2);
    L.enemy(84,'S'); L.row(86,9,'?B?');
    L.stairs(92,4,1); L.stairs(97,4,-1);
    L.enemy(104,'S'); L.enemy(106,'S');
    L.row(110,9,'B?MB');
    L.pipe(118,4); L.enemy(123,'S');
    L.coins(126,11,5);
    L.lava(132,152);
    L.mover(134,9); L.mover(141,8); L.mover(148,9);
    L.coins(140,5,4);
    L.enemy(156,'S'); L.enemy(158,'S');
    L.row(160,9,'?BB?');
    L.bar(164,8,13); L.enemy(168,'S'); L.enemy(172);
    L.lava(180,184); L.bar(181,11,2);
    L.stairs(188,6,1);
    L.flag(196);
    return L;
  },
];

/* ---------------- game state ---------------- */
let state = 'title';      // title | card | play | pause | dying | clear | gameover | win
let level = null, levelIndex = 0;
let player = null, enemies = [], items = [], movers = [];
let bumps = [], pops = [], particles = [], floaters = [];
let score = 0, coinsCount = 0, lives = 3;
let timeLeft = 0, camX = 0, frame = 0;
let cardT = 0, clearT = 0, deathT = 0;
let hi = parseInt(localStorage.getItem('spb_hiscore') || '0', 10);

function resetGame(){
  score = 0; coinsCount = 0; lives = 3; levelIndex = 0;
  loadLevel(0, false);
}
function loadLevel(i, keepBig){
  const big = keepBig && player ? player.big : false;
  level = LEVELS[i]();
  enemies = []; items = []; bumps = []; pops = []; particles = []; floaters = [];
  // scan grid for enemy spawns
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < level.w; c++){
    const t = level.g[r][c];
    if (t === 'E' || t === 'S'){
      level.g[r][c] = ' ';
      const h = t === 'E' ? 28 : 26;
      enemies.push({ type:t, x:c*TILE+3, y:(r+1)*TILE-h, w:26, h, vx: t==='E'?-0.7:-1.1, vy:0, squish:0, active:false, dead:false });
    }
  }
  movers = level.movers.map((m,k) => ({ x:m.x, y:m.baseY, baseY:m.baseY, amp:m.amp, w:96, h:14, t:k*1.7, dy:0 }));
  const h = big ? 58 : 30;
  player = { isPlayer:true, x:level.playerX, y:13*TILE-h, w:22, h, vx:0, vy:0,
             big, facing:1, onGround:false, jumpLatch:true, inv:0 };
  timeLeft = level.time * 60;
  camX = 0;
}

function addScore(n, x, y, label){
  score += n;
  if (x !== undefined) floaters.push({ x, y, t:0, txt: label || ('+'+n) });
}
function gainCoin(x, y){
  coinsCount++; addScore(200); SFX.coin();
  if (coinsCount >= 100){ coinsCount -= 100; lives++; SFX.oneUp(); floaters.push({x, y, t:0, txt:'1UP!'}); }
}

/* ---------------- collision helpers ---------------- */
function tileAt(c, r){
  if (c < 0 || c >= level.w) return '#';
  if (r < 0 || r >= ROWS) return ' ';
  return level.g[r][c];
}
function solidAt(px, py){ return SOLID.includes(tileAt(Math.floor(px/TILE), Math.floor(py/TILE))); }

function moveEntity(e){
  e.hitWall = false;
  // horizontal
  e.x += e.vx;
  if (e.vx > 0){
    const edge = e.x + e.w;
    if (solidAt(edge, e.y+2) || solidAt(edge, e.y+e.h/2) || solidAt(edge, e.y+e.h-2)){
      e.x = Math.floor(edge/TILE)*TILE - e.w - 0.01; e.hitWall = true;
    }
  } else if (e.vx < 0){
    const edge = e.x;
    if (solidAt(edge, e.y+2) || solidAt(edge, e.y+e.h/2) || solidAt(edge, e.y+e.h-2)){
      e.x = (Math.floor(edge/TILE)+1)*TILE + 0.01; e.hitWall = true;
    }
  }
  // vertical
  e.y += e.vy;
  e.onGround = false;
  if (e.vy > 0){
    const edge = e.y + e.h;
    if (solidAt(e.x+2, edge) || solidAt(e.x+e.w-2, edge)){
      e.y = Math.floor(edge/TILE)*TILE - e.h - 0.01; e.vy = 0; e.onGround = true;
    }
  } else if (e.vy < 0){
    const edge = e.y;
    if (solidAt(e.x+2, edge) || solidAt(e.x+e.w-2, edge)){
      e.y = (Math.floor(edge/TILE)+1)*TILE + 0.01;
      if (e.isPlayer) headBump(e);
      e.vy = 0;
    }
  }
}
function rectOverlap(a, b){
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}

function headBump(p){
  const row = Math.floor(p.y/TILE) - 1;
  if (row < 0) return;
  const cands = [Math.floor((p.x+p.w/2)/TILE), Math.floor((p.x+2)/TILE), Math.floor((p.x+p.w-2)/TILE)];
  for (const c of cands){
    const t = tileAt(c, row);
    if (t === 'B'){
      if (p.big){
        level.g[row][c] = ' ';
        addScore(50, c*TILE+8, row*TILE, '+50');
        for (let i = 0; i < 4; i++) particles.push({ x:c*TILE+16, y:row*TILE+16, vx:(i%2?2:-2)*(1+Math.random()), vy:-4-Math.random()*3, t:0 });
        SFX.brick();
      } else { bumps.push({ c, row, t:0 }); SFX.bump(); }
      return;
    }
    if (t === '?' || t === 'M'){
      level.g[row][c] = 'X';
      bumps.push({ c, row, t:0 });
      if (t === '?'){
        pops.push({ x:c*TILE+8, y:row*TILE-20, t:0 });
        gainCoin(c*TILE+8, row*TILE-20);
      } else {
        items.push({ x:c*TILE+3, y:row*TILE-30, w:26, h:28, vx:1.4, vy:-2, type:'shroom' });
        SFX.power();
      }
      return;
    }
    if (SOLID.includes(t)){ SFX.bump(); return; }
  }
}

/* ---------------- update ---------------- */
function keyPressed(k){
  if (k === 'Enter'){
    if (state === 'title'){ resetGame(); state = 'card'; cardT = 0; }
    else if (state === 'gameover' || state === 'win'){ state = 'title'; }
  }
  if ((k === 'p' || k === 'P') && (state === 'play' || state === 'pause')){
    state = state === 'play' ? 'pause' : 'play';
  }
}

function hurtPlayer(){
  const p = player;
  if (p.inv > 0) return;
  if (p.big){
    p.big = false; p.h = 30; p.y += 28; p.inv = 120; SFX.hurt();
  } else killPlayer();
}
function killPlayer(){
  state = 'dying'; deathT = 0; player.vy = -11; SFX.die();
}

function updateMovers(){
  for (const m of movers){
    m.t += 0.02;
    const ny = m.baseY + Math.sin(m.t) * m.amp;
    m.dy = ny - m.y;
    m.y = ny;
  }
}
function platformLand(p){
  for (const m of movers){
    if (p.vy < 0) continue;
    if (p.x + p.w > m.x + 2 && p.x < m.x + m.w - 2){
      const feet = p.y + p.h;
      if (feet >= m.y - 6 && feet <= m.y + 16){
        p.y = m.y - p.h; p.vy = 0; p.onGround = true;
      }
    }
  }
}

function updatePlay(){
  const p = player;
  // run
  const dir = (heldRight()?1:0) - (heldLeft()?1:0);
  if (dir !== 0){ p.vx += 0.45 * dir; p.facing = dir; }
  else { p.vx *= p.onGround ? 0.8 : 0.96; if (Math.abs(p.vx) < 0.1) p.vx = 0; }
  p.vx = Math.max(-4.6, Math.min(4.6, p.vx));
  // jump
  if (heldJump()){
    if (!p.jumpLatch && p.onGround){ p.vy = -11.2; SFX.jump(); }
    p.jumpLatch = true;
  } else p.jumpLatch = false;
  const grav = (p.vy < 0 && heldJump()) ? 0.38 : 0.78;
  p.vy = Math.min(p.vy + grav, 13);

  updateMovers();
  moveEntity(p);
  platformLand(p);
  if (p.inv > 0) p.inv--;

  // tiles touched: coins + lava
  const c1 = Math.floor(p.x/TILE), c2 = Math.floor((p.x+p.w)/TILE);
  const r1 = Math.max(0, Math.floor(p.y/TILE)), r2 = Math.min(ROWS-1, Math.floor((p.y+p.h)/TILE));
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++){
    const t = tileAt(c, r);
    if (t === 'C'){ level.g[r][c] = ' '; gainCoin(c*TILE+8, r*TILE); }
    else if (t === 'L'){ killPlayer(); return; }
  }
  // pit
  if (p.y > ROWS*TILE + 60){ killPlayer(); return; }

  // flagpole
  if (p.x + p.w > level.flagX){
    state = 'clear'; clearT = 0;
    addScore(1000, p.x, p.y - 20, '+1000');
    SFX.flag();
    return;
  }

  // enemies
  for (const e of enemies){
    if (!e.active && e.x < camX + VIEW_W + 96) e.active = true;
    if (!e.active || e.dead) continue;
    if (e.squish > 0){ e.squish--; if (e.squish <= 0) e.dead = true; continue; }
    e.vy = Math.min(e.vy + 0.7, 12);
    moveEntity(e);
    if (e.hitWall) e.vx *= -1;
    if (e.onGround){
      const aheadX = e.vx > 0 ? e.x + e.w + 3 : e.x - 3;
      if (!solidAt(aheadX, e.y + e.h + 10)) e.vx *= -1;
    }
    if (e.y > ROWS*TILE + 60){ e.dead = true; continue; }
    // touch player
    if (rectOverlap(p, e)){
      if (e.type === 'E' && p.vy > 0 && (p.y + p.h) - e.y < 16){
        e.squish = 24; addScore(100, e.x, e.y - 10, '+100'); p.vy = -8.5; SFX.stomp();
      } else hurtPlayer();
    }
  }
  enemies = enemies.filter(e => !e.dead);

  // items
  for (const it of items){
    it.vy = Math.min(it.vy + 0.5, 10);
    moveEntity(it);
    if (it.hitWall) it.vx *= -1;
    if (it.y > ROWS*TILE + 60) it.dead = true;
    if (rectOverlap(p, it)){
      it.dead = true;
      if (!p.big){ p.big = true; p.h = 58; p.y -= 28; }
      addScore(1000, it.x, it.y - 10, '+1000');
      SFX.power();
    }
  }
  items = items.filter(it => !it.dead);

  // timer
  timeLeft--;
  if (timeLeft <= 0){ killPlayer(); return; }
}

function updateFx(){
  for (const b of bumps) b.t++;
  bumps = bumps.filter(b => b.t < 12);
  for (const c of pops){ c.t++; c.y -= c.t < 12 ? 3 : -1.5; }
  pops = pops.filter(c => c.t < 26);
  for (const pa of particles){ pa.t++; pa.vy += 0.5; pa.x += pa.vx; pa.y += pa.vy; }
  particles = particles.filter(pa => pa.t < 50);
  for (const f of floaters){ f.t++; f.y -= 0.8; }
  floaters = floaters.filter(f => f.t < 50);
}

function update(){
  frame++;
  if (state === 'card'){
    cardT++;
    if (cardT > 100) state = 'play';
  }
  else if (state === 'play'){
    updatePlay();
    updateFx();
    // camera
    const target = player.x - 380;
    camX = Math.max(0, Math.min(target, level.w*TILE - VIEW_W));
  }
  else if (state === 'dying'){
    deathT++;
    player.vy = Math.min(player.vy + 0.5, 12);
    player.y += player.vy;
    updateFx();
    if (deathT > 110){
      lives--;
      if (lives <= 0){
        hi = Math.max(hi, score); localStorage.setItem('spb_hiscore', hi);
        state = 'gameover';
      } else {
        loadLevel(levelIndex, false);
        state = 'card'; cardT = 0;
      }
    }
  }
  else if (state === 'clear'){
    clearT++;
    updateFx();
    if (clearT > 160){
      levelIndex++;
      if (levelIndex >= LEVELS.length){
        hi = Math.max(hi, score); localStorage.setItem('spb_hiscore', hi);
        state = 'win';
      } else {
        loadLevel(levelIndex, true);
        state = 'card'; cardT = 0;
      }
    }
  }
}

/* ---------------- drawing ---------------- */
function text(s, x, y, size=16, col='#fff', align='left'){
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.fillStyle = '#000';
  ctx.fillText(s, x+2, y+2);
  ctx.fillStyle = col;
  ctx.fillText(s, x, y);
}
function rnd(i){ const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); }

function drawBackground(th){
  ctx.fillStyle = th.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (th.deco === 'hills' || th.deco === 'clouds'){
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 8; i++){
      const cx = ((i*260 + 40 - camX*0.25) % (VIEW_W+260) + VIEW_W+260) % (VIEW_W+260) - 130;
      const cy = 50 + rnd(i)*90;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, 7); ctx.arc(cx+22, cy-8, 22, 0, 7); ctx.arc(cx+48, cy, 18, 0, 7);
      ctx.fill();
    }
  }
  if (th.deco === 'hills'){
    ctx.fillStyle = '#157815';
    for (let i = 0; i < 6; i++){
      const hx = ((i*420 - camX*0.45) % (VIEW_W+420) + VIEW_W+420) % (VIEW_W+420) - 210;
      const hw = 180 + rnd(i+30)*120;
      ctx.beginPath();
      ctx.moveTo(hx, 416); ctx.quadraticCurveTo(hx+hw/2, 416-110-rnd(i+9)*60, hx+hw, 416);
      ctx.fill();
    }
  }
  if (th.deco === 'stars'){
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 70; i++){
      const sx = ((rnd(i)*1400 - camX*0.15) % VIEW_W + VIEW_W) % VIEW_W;
      const sy = rnd(i+200)*300;
      const tw = (frame/12 + i) % 8 < 6 ? 2 : 1;
      ctx.fillRect(sx, sy, tw, tw);
    }
    // moon
    ctx.fillStyle = '#f4f0d8';
    ctx.beginPath(); ctx.arc(800 - camX*0.08 % 960, 80, 30, 0, 7); ctx.fill();
    ctx.fillStyle = THEMES.night.sky;
    ctx.beginPath(); ctx.arc(812 - camX*0.08 % 960, 72, 26, 0, 7); ctx.fill();
  }
  if (th.deco === 'castle'){
    ctx.fillStyle = '#262026';
    for (let i = 0; i < 7; i++){
      const px = ((i*300 - camX*0.35) % (VIEW_W+300) + VIEW_W+300) % (VIEW_W+300) - 150;
      ctx.fillRect(px, 100, 56, 380);
      ctx.fillRect(px-8, 88, 72, 18);
    }
    // lava glow
    const gr = ctx.createLinearGradient(0, 330, 0, 480);
    gr.addColorStop(0, 'rgba(255,80,0,0)');
    gr.addColorStop(1, 'rgba(255,80,0,0.18)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 330, VIEW_W, 150);
  }
  if (th.deco === 'cave'){
    ctx.fillStyle = '#101830';
    for (let i = 0; i < 10; i++){
      const px = ((i*210 - camX*0.3) % (VIEW_W+210) + VIEW_W+210) % (VIEW_W+210) - 105;
      ctx.fillRect(px, 64, 26, 80 + rnd(i)*120);
    }
  }
}

function bumpOffset(c, r){
  for (const b of bumps) if (b.c === c && b.row === r) return -Math.sin((b.t/12)*Math.PI)*8;
  return 0;
}

function drawTile(c, r, t, th){
  const x = c*TILE - camX, y = r*TILE + bumpOffset(c, r);
  switch (t){
    case '#': {
      ctx.fillStyle = th.ground;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x+4, y+12, 6, 6); ctx.fillRect(x+18, y+22, 6, 6);
      if (!SOLID.includes(tileAt(c, r-1))){
        ctx.fillStyle = th.top;
        ctx.fillRect(x, y, TILE, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x, y, TILE, 2);
      }
      break;
    }
    case '=': {
      ctx.fillStyle = th.block;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x+1, y+1, TILE-2, TILE-2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x+4, y+4, 4, 4); ctx.fillRect(x+24, y+4, 4, 4);
      ctx.fillRect(x+4, y+24, 4, 4); ctx.fillRect(x+24, y+24, 4, 4);
      break;
    }
    case 'B': {
      ctx.fillStyle = th.brick;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, y+14, TILE, 3); ctx.fillRect(x, y+30, TILE, 2);
      ctx.fillRect(x+15, y, 3, 14); ctx.fillRect(x+7, y+17, 3, 13); ctx.fillRect(x+23, y+17, 3, 13);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, TILE, 2);
      break;
    }
    case '?': case 'M': {
      const pulse = (frame/8|0) % 3;
      ctx.fillStyle = ['#f8a800','#f8b820','#e89800'][pulse];
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = '#7a4a00';
      ctx.lineWidth = 3;
      ctx.strokeRect(x+1.5, y+1.5, TILE-3, TILE-3);
      ctx.fillStyle = '#7a4a00';
      ctx.fillRect(x+4, y+4, 3, 3); ctx.fillRect(x+25, y+4, 3, 3);
      ctx.fillRect(x+4, y+25, 3, 3); ctx.fillRect(x+25, y+25, 3, 3);
      ctx.font = 'bold 20px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff8e0';
      ctx.fillText('?', x+16, y+24);
      break;
    }
    case 'X': {
      ctx.fillStyle = '#8a5a30';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x+1, y+1, TILE-2, TILE-2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x+4, y+4, 4, 4); ctx.fillRect(x+24, y+4, 4, 4);
      ctx.fillRect(x+4, y+24, 4, 4); ctx.fillRect(x+24, y+24, 4, 4);
      break;
    }
    case 'P': case 'I': {
      const leftHalf = tileAt(c-1, r) !== t;
      const isTop = t === 'P';
      let px = x, pw = TILE;
      if (!isTop){ if (leftHalf){ px += 3; pw -= 3; } else pw -= 3; }
      else { if (leftHalf) px -= 2; pw += 2; }
      ctx.fillStyle = '#0fa00f';
      ctx.fillRect(px, y, pw, TILE);
      ctx.fillStyle = '#7ae27a';
      ctx.fillRect(px + (leftHalf?5:2), y, 6, TILE);
      ctx.fillStyle = 'rgba(0,60,0,0.5)';
      if (!leftHalf) ctx.fillRect(px+pw-4, y, 4, TILE);
      if (isTop){
        ctx.fillStyle = 'rgba(0,60,0,0.6)';
        ctx.fillRect(x-(leftHalf?2:0), y+TILE-4, TILE+2, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(px, y, pw, 3);
      }
      break;
    }
    case 'L': {
      const surface = !('L' === tileAt(c, r-1) ? true : false) && tileAt(c, r-1) !== 'L';
      ctx.fillStyle = '#d83000';
      ctx.fillRect(x, y, TILE, TILE);
      if (surface && tileAt(c, r-1) !== 'L'){
        const wob = Math.sin(frame*0.12 + c*1.3)*3;
        ctx.fillStyle = '#ff9500';
        ctx.fillRect(x, y+2+wob, TILE, 8);
        ctx.fillStyle = '#ffd24a';
        ctx.fillRect(x, y+2+wob, TILE, 3);
        if ((frame + c*37) % 90 < 12){
          ctx.fillStyle = '#ffb030';
          ctx.beginPath(); ctx.arc(x+16, y - 4 - ((frame + c*37) % 90), 4, 0, 7); ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x+6, y+8, 8, 8);
      }
      break;
    }
    case 'C': {
      const sq = Math.abs(Math.cos(frame*0.1 + c*0.7));
      const cw = 9*sq + 2;
      ctx.fillStyle = '#f8c800';
      ctx.beginPath();
      ctx.ellipse(x+16, y+16, cw, 12, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#a87800';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (sq > 0.6){
        ctx.fillStyle = '#fff0a0';
        ctx.fillRect(x+13, y+9, 3, 14);
      }
      break;
    }
  }
}

function drawFlagAndCastle(th){
  // find flag column from flagX
  const fx = level.flagX - 14 - camX;
  if (fx > -100 && fx < VIEW_W + 100){
    const topY = 4*TILE, baseY = 13*TILE;
    ctx.fillStyle = '#106010';
    ctx.fillRect(fx + 12, topY, 5, baseY - topY);
    ctx.fillStyle = '#30c030';
    ctx.beginPath(); ctx.arc(fx + 14.5, topY - 4, 7, 0, 7); ctx.fill();
    // flag
    const fy = state === 'clear' ? topY + 14 + Math.min(clearT*2.2, 230) : topY + 14;
    ctx.fillStyle = '#e83020';
    ctx.beginPath();
    ctx.moveTo(fx + 12, fy); ctx.lineTo(fx - 18, fy + 12); ctx.lineTo(fx + 12, fy + 24);
    ctx.fill();
  }
  // castle silhouette past flag
  const cx = level.flagX + 70 - camX;
  if (cx > -200 && cx < VIEW_W + 200){
    const by = 13*TILE;
    ctx.fillStyle = th.deco === 'castle' ? '#5a505a' : '#8a8a96';
    ctx.fillRect(cx, by-96, 120, 96);
    ctx.fillRect(cx+28, by-136, 64, 44);
    for (let i = 0; i < 5; i++) ctx.fillRect(cx + i*26, by-108, 14, 14);
    for (let i = 0; i < 3; i++) ctx.fillRect(cx+30 + i*22, by-148, 12, 14);
    ctx.fillStyle = '#201820';
    ctx.fillRect(cx+44, by-44, 32, 44);
    ctx.beginPath(); ctx.arc(cx+60, by-44, 16, Math.PI, 0); ctx.fill();
  }
}

function drawTiles(th){
  const c0 = Math.max(0, Math.floor(camX/TILE) - 1);
  const c1 = Math.min(level.w - 1, c0 + Math.ceil(VIEW_W/TILE) + 2);
  for (let r = 0; r < ROWS; r++)
    for (let c = c0; c <= c1; c++){
      const t = level.g[r][c];
      if (t !== ' ' && t !== 'F') drawTile(c, r, t, th);
    }
}

function drawMovers(){
  for (const m of movers){
    const x = m.x - camX;
    if (x < -120 || x > VIEW_W + 20) continue;
    ctx.fillStyle = '#e8d8a8';
    ctx.fillRect(x, m.y, m.w, m.h);
    ctx.fillStyle = '#b09858';
    ctx.fillRect(x, m.y + m.h - 4, m.w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 1; i < 4; i++) ctx.fillRect(x + i*24, m.y, 2, m.h);
  }
}

function drawEnemy(e){
  const x = Math.round(e.x - camX), y = Math.round(e.y);
  if (x < -60 || x > VIEW_W + 60) return;
  if (e.type === 'E'){
    const h = e.squish > 0 ? 10 : e.h;
    const yy = y + e.h - h;
    // body
    ctx.fillStyle = '#9a4a14';
    ctx.beginPath();
    ctx.moveTo(x, yy + h);
    ctx.quadraticCurveTo(x, yy, x + e.w/2, yy);
    ctx.quadraticCurveTo(x + e.w, yy, x + e.w, yy + h);
    ctx.fill();
    if (e.squish <= 0){
      // feet
      const step = Math.sin(frame*0.25) > 0 ? 2 : -2;
      ctx.fillStyle = '#3a2008';
      ctx.fillRect(x+1+step, y+e.h-5, 10, 5);
      ctx.fillRect(x+15-step, y+e.h-5, 10, 5);
      // eyes
      ctx.fillStyle = '#fff';
      ctx.fillRect(x+5, y+9, 6, 8); ctx.fillRect(x+15, y+9, 6, 8);
      ctx.fillStyle = '#000';
      ctx.fillRect(x+8, y+12, 3, 4); ctx.fillRect(x+15, y+12, 3, 4);
      ctx.fillRect(x+4, y+6, 8, 3); ctx.fillRect(x+14, y+6, 8, 3);
    }
  } else {
    // spiky
    ctx.fillStyle = '#d8d8e0';
    for (let i = 0; i < 3; i++){
      const sx = x + 3 + i*8;
      ctx.beginPath();
      ctx.moveTo(sx, y+9); ctx.lineTo(sx+4, y-2); ctx.lineTo(sx+8, y+9);
      ctx.fill();
    }
    ctx.fillStyle = '#d02818';
    ctx.beginPath();
    ctx.moveTo(x, y + e.h);
    ctx.quadraticCurveTo(x, y+6, x + e.w/2, y+6);
    ctx.quadraticCurveTo(x + e.w, y+6, x + e.w, y + e.h);
    ctx.fill();
    const step = Math.sin(frame*0.3) > 0 ? 2 : -2;
    ctx.fillStyle = '#5a1008';
    ctx.fillRect(x+1+step, y+e.h-4, 9, 4);
    ctx.fillRect(x+16-step, y+e.h-4, 9, 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x+6, y+12, 5, 6); ctx.fillRect(x+15, y+12, 5, 6);
    ctx.fillStyle = '#000';
    ctx.fillRect(x+8, y+14, 3, 3); ctx.fillRect(x+15, y+14, 3, 3);
  }
}

function drawItem(it){
  const x = Math.round(it.x - camX), y = Math.round(it.y);
  // mushroom
  ctx.fillStyle = '#e8b888';
  ctx.fillRect(x+6, y+14, 14, 14);
  ctx.fillStyle = '#000';
  ctx.fillRect(x+9, y+18, 2, 4); ctx.fillRect(x+15, y+18, 2, 4);
  ctx.fillStyle = '#e02818';
  ctx.beginPath();
  ctx.moveTo(x, y+16);
  ctx.quadraticCurveTo(x, y, x+13, y);
  ctx.quadraticCurveTo(x+26, y, x+26, y+16);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x+7, y+8, 3.5, 0, 7); ctx.arc(x+19, y+8, 3.5, 0, 7); ctx.arc(x+13, y+3, 3, 0, 7);
  ctx.fill();
}

function drawPlayer(){
  const p = player;
  if (state === 'play' && p.inv > 0 && (frame >> 2) % 2) return;
  const x = Math.round(p.x - camX), y = Math.round(p.y);
  ctx.save();
  ctx.translate(x + p.w/2, y);
  ctx.scale(p.facing, 1);
  ctx.translate(-p.w/2, 0);
  const walking = p.onGround && Math.abs(p.vx) > 0.4;
  const step = walking && Math.sin(frame*0.35) > 0;
  const SKIN = '#ffc9a3', RED = '#e62e2e', BLUE = '#2e5ce6', BROWN = '#6b3a12', SHOE = '#6b3a12';
  if (!p.big){
    ctx.fillStyle = RED;  ctx.fillRect(0, 0, 22, 6);          // cap
    ctx.fillRect(10, 4, 12, 3);                                // brim
    ctx.fillStyle = BROWN; ctx.fillRect(0, 6, 4, 6);           // hair
    ctx.fillStyle = SKIN; ctx.fillRect(2, 6, 18, 9);           // face
    ctx.fillStyle = '#222'; ctx.fillRect(14, 8, 3, 4);         // eye
    ctx.fillStyle = BROWN; ctx.fillRect(12, 12, 9, 3);         // moustache
    ctx.fillStyle = RED;  ctx.fillRect(2, 15, 18, 6);          // shirt
    ctx.fillStyle = SKIN; ctx.fillRect(0, 16, 3, 6); ctx.fillRect(19, 16, 3, 6);  // arms
    ctx.fillStyle = BLUE; ctx.fillRect(4, 19, 14, 8);          // overalls
    ctx.fillRect(5, 15, 3, 4); ctx.fillRect(14, 15, 3, 4);     // straps
    ctx.fillStyle = SHOE;
    if (!p.onGround){ ctx.fillRect(0, 26, 9, 4); ctx.fillRect(13, 24, 9, 4); }
    else if (step){ ctx.fillRect(3, 26, 9, 4); ctx.fillRect(11, 26, 9, 4); }
    else { ctx.fillRect(0, 26, 9, 4); ctx.fillRect(13, 26, 9, 4); }
  } else {
    ctx.fillStyle = RED;  ctx.fillRect(0, 0, 22, 8);           // cap
    ctx.fillRect(10, 6, 12, 4);                                // brim
    ctx.fillStyle = BROWN; ctx.fillRect(0, 8, 4, 8);           // hair
    ctx.fillStyle = SKIN; ctx.fillRect(2, 8, 18, 12);          // face
    ctx.fillStyle = '#222'; ctx.fillRect(14, 11, 3, 5);        // eye
    ctx.fillStyle = BROWN; ctx.fillRect(12, 16, 9, 4);         // moustache
    ctx.fillStyle = RED;  ctx.fillRect(2, 20, 18, 10);         // shirt
    ctx.fillStyle = SKIN; ctx.fillRect(0, 22, 3, 12); ctx.fillRect(19, 22, 3, 12); // arms
    ctx.fillStyle = BLUE; ctx.fillRect(4, 28, 14, 24);         // overalls
    ctx.fillRect(5, 20, 3, 6); ctx.fillRect(14, 20, 3, 6);     // straps
    ctx.fillStyle = SHOE;
    if (!p.onGround){ ctx.fillRect(0, 53, 9, 5); ctx.fillRect(13, 50, 9, 5); }
    else if (step){ ctx.fillRect(3, 53, 9, 5); ctx.fillRect(11, 53, 9, 5); }
    else { ctx.fillRect(0, 53, 9, 5); ctx.fillRect(13, 53, 9, 5); }
  }
  ctx.restore();
}

function drawFx(){
  for (const c of pops){
    const sq = Math.abs(Math.cos(c.t*0.4));
    ctx.fillStyle = '#f8c800';
    ctx.beginPath();
    ctx.ellipse(c.x + 8 - camX, c.y, 8*sq + 1, 10, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#a85c20';
  for (const pa of particles) ctx.fillRect(pa.x - camX, pa.y, 8, 8);
  for (const f of floaters) text(f.txt, f.x - camX, f.y, 13, '#fff', 'center');
}

function drawHUD(){
  text('SCORE ' + String(score).padStart(6,'0'), 20, 28, 16, '#fff');
  text('●' + String(coinsCount).padStart(2,'0'), 250, 28, 16, '#f8c800');
  text('WORLD ' + (levelIndex+1) + '/5', 380, 28, 16, '#fff');
  const secs = Math.max(0, Math.ceil(timeLeft/60));
  text('TIME ' + String(secs).padStart(3,'0'), 600, 28, 16, secs <= 60 ? '#ff5050' : '#fff');
  text('LIVES x' + lives, 800, 28, 16, '#fff');
}

function drawWorld(){
  const th = THEMES[level.theme];
  drawBackground(th);
  drawTiles(th);
  drawFlagAndCastle(th);
  drawMovers();
  for (const it of items) drawItem(it);
  for (const e of enemies) if (e.active && !e.dead) drawEnemy(e);
  if (state !== 'card') drawPlayer();
  drawFx();
  drawHUD();
}

function drawTitle(){
  ctx.fillStyle = '#0c0c1c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // decorative ground strip
  ctx.fillStyle = '#1e9e1e'; ctx.fillRect(0, 420, VIEW_W, 8);
  ctx.fillStyle = '#9c5018'; ctx.fillRect(0, 428, VIEW_W, 52);
  text('SUPER', VIEW_W/2, 130, 58, '#f8c800', 'center');
  text('PIXEL BROS', VIEW_W/2, 195, 58, '#e62e2e', 'center');
  text('A MARIO-STYLE TRIBUTE • 5 WORLDS', VIEW_W/2, 240, 16, '#9a9ab8', 'center');
  if ((frame/30|0) % 2 === 0) text('PRESS ENTER TO START', VIEW_W/2, 310, 22, '#fff', 'center');
  text('← → MOVE    ↑ / SPACE JUMP    P PAUSE', VIEW_W/2, 360, 15, '#7a7a9c', 'center');
  text('HI-SCORE ' + String(hi).padStart(6,'0'), VIEW_W/2, 400, 16, '#f8c800', 'center');
  // little hero on the ground
  ctx.save(); ctx.translate(VIEW_W/2 - 11, 390); ctx.scale(1,1);
  ctx.restore();
}

function drawCard(){
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text('WORLD ' + (levelIndex+1) + '/5', VIEW_W/2, 190, 34, '#fff', 'center');
  text(WORLD_NAMES[levelIndex], VIEW_W/2, 240, 22, '#f8c800', 'center');
  text('LIVES x ' + lives, VIEW_W/2, 300, 20, '#fff', 'center');
}

function render(){
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state === 'title'){ drawTitle(); return; }
  if (state === 'card'){ drawCard(); return; }
  if (state === 'gameover'){
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text('GAME OVER', VIEW_W/2, 210, 48, '#e62e2e', 'center');
    text('SCORE ' + String(score).padStart(6,'0'), VIEW_W/2, 270, 20, '#fff', 'center');
    text('PRESS ENTER', VIEW_W/2, 330, 18, '#9a9ab8', 'center');
    return;
  }
  if (state === 'win'){
    ctx.fillStyle = '#0c0c1c'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // fireworks
    for (let i = 0; i < 5; i++){
      const fx = 120 + rnd(i+((frame/40)|0))*720, fy = 60 + rnd(i+9+((frame/40)|0))*200;
      const ft = (frame + i*13) % 40;
      ctx.strokeStyle = ['#f8c800','#e62e2e','#2e9ce6','#30c030','#e88ae6'][i];
      ctx.lineWidth = 2;
      for (let a = 0; a < 8; a++){
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(a*0.785)*ft*0.6, fy + Math.sin(a*0.785)*ft*0.6);
        ctx.lineTo(fx + Math.cos(a*0.785)*ft, fy + Math.sin(a*0.785)*ft);
        ctx.stroke();
      }
    }
    text('YOU SAVED THE', VIEW_W/2, 220, 36, '#fff', 'center');
    text('PIXEL KINGDOM!', VIEW_W/2, 265, 36, '#f8c800', 'center');
    text('FINAL SCORE ' + String(score).padStart(6,'0'), VIEW_W/2, 330, 20, '#fff', 'center');
    text('HI-SCORE ' + String(hi).padStart(6,'0'), VIEW_W/2, 360, 16, '#f8c800', 'center');
    text('PRESS ENTER', VIEW_W/2, 410, 18, '#9a9ab8', 'center');
    return;
  }
  drawWorld();
  if (state === 'pause') text('PAUSED', VIEW_W/2, VIEW_H/2, 40, '#fff', 'center');
  if (state === 'clear'){
    text('COURSE CLEAR!', VIEW_W/2, 200, 40, '#f8c800', 'center');
    text('+1000', VIEW_W/2, 240, 20, '#fff', 'center');
  }
  if (state === 'dying' && deathT > 20) text('OUCH!', VIEW_W/2, 220, 30, '#e62e2e', 'center');
}

/* ---------------- main loop ---------------- */
function loop(){
  if (state !== 'pause') update();
  render();
  requestAnimationFrame(loop);
}
loop();
