// =====================================================
// TWIN KINGDOMS — Этап 2: город и экономика
// Карта рисуется буквами (можно менять и смотреть!):
//   g = трава        (ходьба 1 шаг)
//   f = лес          (ходьба 2 шага)
//   m = горы         (непроходимо)
//   w = вода         (непроходимо)
//   G = клад с золотом (+100)
//   T = замок (захватить: постройки и найм войск)
//   R = ратуша (захватить: доход +200 вместо +50)
//   B = лагерь разбойников (вступить в бой!)
//   D = Замок Тьмы (финальная цель!)
// =====================================================

const TILE = 48;

// Мир 1 — королевство Рассвета (замок/ратуша/лагерь/телепорт ставятся случайно)
const WORLD1 = [
  "gggggggggggggggggggg",
  "gggffgggggmmgggggggg",
  "ggffgggggmmmggGggggg",
  "gggfgggggggggggggggg",
  "ggggggwwwwgggffggggg",
  "ggGgggwwwwwggfgggggg",
  "gggggggwwwwggggggggg",
  "ggggggggwwgggggmmggg",
  "gffgggggggggggmmmmgg",
  "gfffggggggggggggmmgg",
  "ggffggggGggggggggggg",
  "gggggggggggggggffggg",
  "gggggggggggggggffggg",
  "gggggggggggggggggggg",
];

// Мир 2 — Тёмный мир (тёмная ратуша, Замок Тьмы, лагеря нежити — случайно)
const DARK_MAP = [
  "gggggggggggggggggggg",
  "gggggggggggggggggggg",
  "gggggggggggggggggggg",
  "gggggggggggggggggggg",
  "ggggffgggggggggggggg",
  "ggggffggggGggggggggg",
  "gggggggggwwwwwgggggg",
  "ggggggggwwwwwwgggggg",
  "gggggggggwwwwggggggg",
  "ggggggggggggggggmmgg",
  "ggggggggggggggggmmgg",
  "gggggggggggggggggggg",
  "gggggggggggggggggggg",
  "ggggggggggggggggGggg",
];

let MAP = WORLD1;   // текущая карта (меняется телепортом)
let world = 0;      // 0 = Рассвет, 1 = Тёмный мир

// туман войны: открытые клетки каждого мира
const explored = [new Set(), new Set()];
// открытие клеток в произвольный набор (нужно для игрока Тьмы)
function revealAroundIn(set, x, y, r = 4) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r + 1) {
        set.add((x + dx) + "," + (y + dy));
      }
    }
  }
}
function revealAround(x, y, r = 4) {
  revealAroundIn(explored[world], x, y, r);
}

const TERRAIN = {
  g: { name: "Трава", walk: true, cost: 1 },
  f: { name: "Лес", walk: true, cost: 2 },
  m: { name: "Горы", walk: true, cost: 3 }, // через горы идти можно, но медленно
  w: { name: "Вода", walk: false, cost: 0 },
  G: { name: "Клад", walk: true, cost: 1 },
  T: { name: "Замок", walk: true, cost: 1 },
  R: { name: "Ратуша", walk: true, cost: 2 }, // наступание стоит 2 шага!
  B: { name: "Лагерь разбойников", walk: true, cost: 1 },
  D: { name: "Замок Тьмы", walk: true, cost: 1 },
  E: { name: "Тёмная ратуша", walk: true, cost: 2 },
  K: { name: "Лагерь нежити", walk: true, cost: 1 },
  P: { name: "Телепорт", walk: true, cost: 1 },
  L: { name: "Лесопилка (+🪵)", walk: true, cost: 1 },
  O: { name: "Рудник (+⛏️)", walk: true, cost: 1 },
  S: { name: "Серебряная шахта (+🥈)", walk: true, cost: 1 },
};

// ---------- ВРАГИ ----------
const ENEMY_TYPES = {
  bandits:  { name: "Разбойники",    icon: "😈", atk: 3, def: 2, hp: 10, count: 4, reward: 250, speed: 3 },
  skeleton: { name: "Скелеты-стражи", icon: "💀", atk: 5, def: 4, hp: 12, count: 3, reward: 0, speed: 3 },
  shade:    { name: "Духи тьмы",     icon: "👻", atk: 6, def: 3, hp: 9,  count: 2, reward: 0, speed: 4, ranged: true },
  dragon:   { name: "Драконы Тьмы",  icon: "🐉", atk: 12, def: 10, hp: 30, count: 2, reward: 0, speed: 5 },
};

// лагеря на картах: "x,y" -> { stacks: [{key, maxPool, hpPool}] }
function buildCamps(mapArr, letter, unitKey) {
  const camps = new Map();
  const t = ENEMY_TYPES[unitKey];
  for (let y = 0; y < mapArr.length; y++)
    for (let x = 0; x < mapArr[y].length; x++)
      if (mapArr[y][x] === letter) {
        const pool = t.count * t.hp;
        camps.set(x + "," + y, {
          stacks: [{ key: unitKey, maxPool: pool, hpPool: pool }],
        });
      }
  return camps;
}
let campsPerWorld = [new Map(), new Map()];
let enemyCamps = campsPerWorld[0]; // лагеря текущего мира

// клады: отдельный набор для каждого мира (собранные не возрождаются)
function buildGoldPiles(mapArr) {
  const piles = new Set();
  for (let y = 0; y < mapArr.length; y++)
    for (let x = 0; x < mapArr[y].length; x++)
      if (mapArr[y][x] === "G") piles.add(x + "," + y);
  return piles;
}
let goldPilesPerWorld = [new Set(), new Set()];
let goldPiles = goldPilesPerWorld[0];

// Замок Тьмы — финальная цель: два отряда нежити в гарнизоне
const DARK_REWARD = 1000;
function makeGuard(key) {
  const t = ENEMY_TYPES[key];
  const pool = t.count * t.hp;
  return { key, maxPool: pool, hpPool: pool };
}
const darkCastle = {
  owned: false,
  guards: [makeGuard("dragon"), makeGuard("skeleton"), makeGuard("shade")],
};

// Тёмная ратуша в Тёмном мире: ещё +150 золота в день
const darkRatusha = { owned: false };

// ---------- МАСШТАБИРОВАНИЕ ВРАГОВ ----------
// враги растут только от времени: идут дни — они вербуют войска.
// медленно и правдоподобно (+6% в день). Армия и постройки игрока
// на силу врагов не влияют!
function playerProgress() {
  return 1 + (day - 1) * 0.06;
}

// сколько врагов данного типа при текущем прогрессе игрока
function enemyCountFor(type) {
  const base = ENEMY_TYPES[type].count;
  return Math.max(base, Math.min(20, Math.round(base * playerProgress())));
}

// пересчитать все лагеря (в ОБОИХ мирах), гарнизон Тьмы и Гриндейла (каждый новый день)
function scaleCamps() {
  for (const camps of campsPerWorld) {
    for (const [, camp] of camps) {
      for (const st of camp.stacks) {
        const t = ENEMY_TYPES[st.key];
        const pool = enemyCountFor(st.key) * t.hp;
        st.maxPool = pool;
        st.hpPool = pool;
      }
    }
  }
  for (const st of darkCastle.guards) {
    const t = ENEMY_TYPES[st.key];
    const pool = enemyCountFor(st.key) * t.hp;
    st.maxPool = pool;
    st.hpPool = pool;
  }
  for (const st of homeGuard.guards) {
    const pool = Math.round(st.count0 * UNITS[st.key].hp * playerProgress());
    st.maxPool = pool;
    st.hpPool = pool;
  }
}

// ---------- ГОРОД И ЭКОНОМИКА ----------
const BUILDINGS = {
  kazarmy:    { name: "Казармы",       desc: "Ополченцы и Мечники (база всех построек)", cost: 500,  need: null,       res: {} },
  strelbishe: { name: "Стрельбище",    desc: "Лучники", cost: 800,  need: "kazarmy",    res: { wood: 5, ore: 3 } },
  konyushni:  { name: "Конюшни",       desc: "Кавалеристы — очень быстрые", cost: 700,  need: "kazarmy",    res: { wood: 4, ore: 4 } },
  kuznitsa:   { name: "Оружейная",     desc: "Гвардейцы — тяжёлая пехота со щитом", cost: 1100, need: "konyushni",  res: { ore: 6, silver: 3 } },
  magtower:   { name: "Башня магов",   desc: "Маги — дальняя магия", cost: 900,  need: "strelbishe", res: { wood: 3, silver: 5 } },
  sobor:      { name: "Собор Света",   desc: "Паладины — элита королевства!", cost: 1500, need: "magtower",   res: { ore: 8, silver: 6 } },
};

// ратуша — отдельное здание на карте
const ratusha = { owned: false };

// дневной доход: 50 базово, +150 за ратушу Рассвета, +150 за тёмную
function getIncome() {
  let income = 50;
  if (ratusha.owned) income += 150;
  if (darkRatusha.owned) income += 150;
  return income;
}

const UNITS = {
  militia:   { name: "Ополченец",  icon: "🛡️", cost: 50,  need: "kazarmy",    atk: 2,  def: 2, hp: 10, speed: 3, res: {} },
  swordsman: { name: "Мечник",     icon: "⚔️", cost: 200, need: "kazarmy",    atk: 6,  def: 5, hp: 15, speed: 4, res: {} },
  archer:    { name: "Лучник",     icon: "🏹", cost: 120, need: "strelbishe", atk: 4,  def: 2, hp: 8,  speed: 3, ranged: true, res: {} },
  cavalry:   { name: "Кавалерист", icon: "🐎", cost: 300, need: "konyushni",  atk: 7,  def: 5, hp: 18, speed: 6, res: { wood: 2 } },
  gvardeec:  { name: "Гвардеец",   icon: "🪓", cost: 450, need: "kuznitsa",   atk: 8,  def: 8, hp: 22, speed: 3, res: { ore: 2 } },
  mage:      { name: "Маг",        icon: "🧙", cost: 400, need: "magtower",   atk: 8,  def: 3, hp: 10, speed: 3, ranged: true, res: { silver: 2 } },
  paladin:   { name: "Паладин",    icon: "✨", cost: 800, need: "sobor",      atk: 10, def: 9, hp: 25, speed: 5, res: { silver: 3 } },
};

// Гарнизон Гриндейла — защищает замок Света от Тьмы (хотсит/сеть).
// Состав равен по силе гарнизону Замка Тьмы (паладины против драконов!)
// и растёт с днями так же, как лагеря врага.
function makeUnitGuard(key, count) {
  const pool = count * UNITS[key].hp;
  return { key, count0: count, maxPool: pool, hpPool: pool };
}
const homeGuard = {
  captured: false,
  guards: [makeUnitGuard("paladin", 2), makeUnitGuard("mage", 2), makeUnitGuard("gvardeec", 2)],
};

const town = {
  name: "Гриндейл",
  owned: false,   // замок нейтральный — его нужно захватить!
  built: { kazarmy: false, strelbishe: false },
};

// --- герой ---
const hero = {
  x: 2, y: 7,
  vx: 2, vy: 7,      // визуальная позиция (для плавной анимации ходьбы)
  movesLeft: 8,
  maxMoves: 8,
  army: { militia: 0, swordsman: 0, archer: 0, cavalry: 0, mage: 0 },
};

let gold = 300;
let day = 1;
let moving = false;
let townOpen = false;
let hoverTile = null;

// ---------- РЕСУРСЫ ----------
const res = { wood: 6, ore: 4, silver: 1 }; // дерево, руда, серебро
const mines = { wood: false, ore: false, silver: false }; // захваченные шахты (+1/день)
const RES_ICON = { wood: "🪵", ore: "⛏️", silver: "🥈" };

// ---------- ИГРОКИ ----------
// MODE: "solo"     — один игрок против лагерей (как раньше)
//       "hot"      — двое за одним компом (Свет и Тьма)
//       "net-host" — сетевая игра, хост играет за Свет
//       "net-guest"— сетевая игра, гость играет за Тьму
let MODE = "solo";
let players = [];   // players[0] = Свет, players[1] = Тьма
let cur = 0;        // индекс активного игрока

function makePlayer(name, isDark, sx, sy, spawnWorld) {
  return {
    name, isDark,
    world: spawnWorld,
    hero: {
      x: sx, y: sy, vx: sx, vy: sy,
      movesLeft: 8, maxMoves: 8,
      army: { militia: 0, swordsman: 0, archer: 0, cavalry: 0, gvardeec: 0, mage: 0, paladin: 0 },
    },
    gold: 300,
    res: { wood: 6, ore: 4, silver: 1 },
    mines: { wood: false, ore: false, silver: false },
    townOwned: false,
    townBuilt: { kazarmy: false, strelbishe: false },
    ratushaOwned: false,
    darkRatushaOwned: false,
    explored: [new Set(), new Set()],
    home: { x: sx, y: sy, world: spawnWorld },
  };
}

// текущие глобалы -> в объект игрока (перед передачей хода)
function saveGlobalsToPlayer(p) {
  p.world = world;
  p.hero.x = hero.x; p.hero.y = hero.y;
  p.hero.vx = hero.vx; p.hero.vy = hero.vy;
  p.hero.movesLeft = hero.movesLeft;
  p.hero.maxMoves = hero.maxMoves;
  p.hero.army = hero.army; // только по ссылке!
  p.gold = gold;
  p.res = { wood: res.wood, ore: res.ore, silver: res.silver };
  p.mines = { wood: mines.wood, ore: mines.ore, silver: mines.silver };
  p.townOwned = town.owned;
  p.townBuilt = Object.assign({}, town.built);
  p.ratushaOwned = ratusha.owned;
  p.darkRatushaOwned = darkRatusha.owned;
}

// объект игрока -> в глобалы (hero/res/mines/town — const, меняем только поля)
function syncGlobalsFromPlayer(p) {
  world = p.world;
  MAP = world === 0 ? map1 : map2;
  enemyCamps = campsPerWorld[world];
  goldPiles = goldPilesPerWorld[world];
  hero.x = p.hero.x; hero.y = p.hero.y;
  hero.vx = p.hero.vx; hero.vy = p.hero.vy;
  hero.movesLeft = p.hero.movesLeft;
  hero.maxMoves = p.hero.maxMoves;
  hero.army = p.hero.army; // только по ссылке!
  gold = p.gold;
  res.wood = p.res.wood; res.ore = p.res.ore; res.silver = p.res.silver;
  mines.wood = p.mines.wood; mines.ore = p.mines.ore; mines.silver = p.mines.silver;
  town.owned = p.townOwned;
  town.built = Object.assign({}, p.townBuilt);
  ratusha.owned = p.ratushaOwned;
  darkRatusha.owned = p.darkRatushaOwned;
  explored[0] = p.explored[0]; // свап элементов const-массива — легально
  explored[1] = p.explored[1];
  updateHUD();
}

// передача хода другому игроку (хотсит/сеть).
// Доход и шахты получает ещё активный игрок, потом ход уходит сопернику.
function switchTurn() {
  gold += getIncome();
  const y = mineYield();
  if (mines.wood) res.wood += y;
  if (mines.ore) res.ore += y;
  if (mines.silver) res.silver += y;
  saveGlobalsToPlayer(players[cur]);
  cur = 1 - cur;
  syncGlobalsFromPlayer(players[cur]);
  hero.movesLeft = hero.maxMoves;
  if (cur === 0) {
    day++;          // новый день — только когда оба сходили
    scaleCamps();
  }
  updateHUD();
}

// проигравший герой отправляется домой без армии (idx — индекс игрока)
function returnHome(idx) {
  const p = players[idx];
  for (const k in p.hero.army) p.hero.army[k] = 0;
  p.hero.x = p.home.x; p.hero.y = p.home.y;
  p.hero.vx = p.hero.x; p.hero.vy = p.hero.y;
  p.world = p.home.world;
  if (idx === cur) {
    // это активный игрок — перенастраиваем глобалы на его дом
    world = p.world;
    MAP = world === 0 ? map1 : map2;
    enemyCamps = campsPerWorld[world];
    goldPiles = goldPilesPerWorld[world];
    hero.x = p.hero.x; hero.y = p.hero.y;
    hero.vx = hero.x; hero.vy = hero.y;
    revealAround(hero.x, hero.y);
  }
}

// выталкивание героя-соперника домой (без боя, армия уже пуста)
function bumpHome(idx) {
  const p = players[idx];
  for (const k in p.hero.army) p.hero.army[k] = 0;
  p.hero.x = p.home.x; p.hero.y = p.home.y;
  p.hero.vx = p.hero.x; p.hero.vy = p.hero.y;
  p.world = p.home.world; // важно: возвращаем и в его мир!
}

// награда за поимку чужого короля на своей земле
function grantCaptureReward(p) {
  p.gold += 200;
  p.res.wood += 50;
  p.res.ore += 50;
  p.res.silver += 50;
}

function findTile(mapArr, letter) {
  for (let y = 0; y < mapArr.length; y++)
    for (let x = 0; x < mapArr[y].length; x++)
      if (mapArr[y][x] === letter) return { x, y };
  return null;
}

// запуск игры из меню (solo — мир уже сгенерирован при загрузке)
function startGame(mode) {
  MODE = mode;
  document.getElementById("menu").style.display = "none";
  document.getElementById("gameUI").style.display = "flex";
  updateHUD();
}

// хватает ли ресурсов и сколько их требует покупка
function resText(costRes) {
  let s = "";
  for (const k in costRes || {}) {
    if (costRes[k] > 0) s += " " + RES_ICON[k] + costRes[k];
  }
  return s;
}
function hasRes(costRes) {
  for (const k in costRes || {}) {
    if (costRes[k] > 0 && res[k] < costRes[k]) return false;
  }
  return true;
}
function payRes(costRes) {
  for (const k in costRes || {}) res[k] -= costRes[k] || 0;
}
function mineIncome() {
  let n = 0;
  for (const k in mines) if (mines[k]) n++;
  return n; // каждая шахта +1 ресурса в день
}
// добыча шахты растёт со временем: +1 за каждые 5 прожитых дней
function mineYield() {
  return 1 + Math.floor((day - 1) / 5);
}

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// "случайное" число, постоянное для одной клетки
function hash(x, y, n) {
  let h = x * 374761393 + y * 668265263 + n * 1442695040;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// ---------- ОБНОВЛЕНИЕ ПАНЕЛИ ----------
function updateHUD() {
  document.getElementById("gold").textContent = gold;
  document.getElementById("moves").textContent = hero.movesLeft;
  document.getElementById("day").textContent = day;
  document.getElementById("income").textContent = getIncome();
  document.getElementById("rWood").textContent = res.wood;
  document.getElementById("rOre").textContent = res.ore;
  document.getElementById("rSilver").textContent = res.silver;
  const cp = document.getElementById("curPlayer");
  if (cp) {
    cp.textContent = (MODE !== "solo" && players.length > 1 && players[cur])
      ? "👑 " + players[cur].name
      : "";
  }
}

// =====================================================
//            ПОРТРЕТЫ ВОЙСК (рисуются кодом)
// =====================================================

const portraitCache = {};

// рисуем фигуру бойца: cx,cy — центр; s — масштаб
function drawUnitFigure(g, key, cx, cy, s) {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);

  // тень
  g.fillStyle = "rgba(0,0,0,0.3)";
  g.beginPath();
  g.ellipse(0, 17, 11, 3.5, 0, 0, Math.PI * 2);
  g.fill();

  if (key === "militia") {
    // ноги
    g.fillStyle = "#5a4632";
    g.fillRect(-6, 8, 4, 9);
    g.fillRect(2, 8, 4, 9);
    // кожаная туника
    g.fillStyle = "#8a6a3a";
    g.fillRect(-8, -8, 16, 17);
    g.fillStyle = "#5f4726"; // пояс
    g.fillRect(-8, 3, 16, 3);
    // голова
    g.fillStyle = "#f0c8a0";
    g.beginPath(); g.arc(0, -14, 6, 0, Math.PI * 2); g.fill();
    // кожаная шапка
    g.fillStyle = "#6b4a2a";
    g.beginPath(); g.arc(0, -15, 6, Math.PI, 0); g.fill();
    g.fillRect(-6, -17, 12, 2);
    // копьё
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(11, 15); g.lineTo(11, -26); g.stroke();
    g.fillStyle = "#c0c8d0"; // наконечник
    g.beginPath();
    g.moveTo(11, -34); g.lineTo(7.5, -25); g.lineTo(14.5, -25);
    g.closePath();
    g.fill();
    // круглый деревянный щит
    g.fillStyle = "#7a5a34";
    g.beginPath(); g.arc(-12, -4, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a3a20";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#c0c8d0"; // металлическая бляха
    g.beginPath(); g.arc(-12, -4, 2.5, 0, Math.PI * 2); g.fill();
  }

  if (key === "swordsman") {
    // ноги
    g.fillStyle = "#7a828c";
    g.fillRect(-6, 8, 4, 9);
    g.fillRect(2, 8, 4, 9);
    // стальной доспех с блеском
    const armor = g.createLinearGradient(-8, 0, 8, 0);
    armor.addColorStop(0, "#9aa4ae");
    armor.addColorStop(0.5, "#d5dce2");
    armor.addColorStop(1, "#8a939c");
    g.fillStyle = armor;
    g.fillRect(-8, -8, 16, 17);
    // наплечники
    g.beginPath();
    g.arc(-8, -7, 3.5, 0, Math.PI * 2);
    g.arc(8, -7, 3.5, 0, Math.PI * 2);
    g.fill();
    // голова
    g.fillStyle = "#f0c8a0";
    g.beginPath(); g.arc(0, -15, 5.5, 0, Math.PI * 2); g.fill();
    // шлем с золотой полосой
    g.fillStyle = "#b9c2cb";
    g.beginPath(); g.arc(0, -16, 6, Math.PI, 0); g.fill();
    g.fillRect(-6, -18, 12, 3);
    g.strokeStyle = "#ffd54a";
    g.lineWidth = 1;
    g.strokeRect(-6, -18, 12, 3);
    // красный плюмаж
    g.fillStyle = "#c0392b";
    g.beginPath(); g.arc(0, -23, 3, 0, Math.PI * 2); g.fill();
    // меч: клинок, гарда, рукоять
    g.fillStyle = "#e8eef2";
    g.fillRect(10.5, -30, 3, 27);
    g.fillStyle = "#ffd54a";
    g.fillRect(8, -3, 8, 2.5);
    g.fillStyle = "#6b4a2a";
    g.fillRect(10.8, -0.5, 2.5, 7);
    // каплевидный щит (синий с золотой каймой)
    g.fillStyle = "#2c4a8e";
    g.beginPath();
    g.moveTo(-12, -18);
    g.lineTo(-17, -12);
    g.lineTo(-17, -4);
    g.lineTo(-12, 10);
    g.lineTo(-7, -4);
    g.lineTo(-7, -12);
    g.closePath();
    g.fill();
    g.strokeStyle = "#ffd54a";
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = "#ffd54a";
    g.beginPath(); g.arc(-12, -9, 2, 0, Math.PI * 2); g.fill();
  }

  if (key === "archer") {
    // ноги
    g.fillStyle = "#3e5230";
    g.fillRect(-6, 8, 4, 9);
    g.fillRect(2, 8, 4, 9);
    // зелёная туника
    g.fillStyle = "#4c7d3a";
    g.fillRect(-8, -8, 16, 17);
    g.fillStyle = "#33511f"; // ремень
    g.fillRect(-8, 3, 16, 3);
    // колчан за спиной (чуть наклонён)
    g.save();
    g.translate(-11, -12);
    g.rotate(-0.25);
    g.fillStyle = "#6b4a2a";
    g.fillRect(-3, -9, 6, 15);
    // стрелы в колчане
    g.strokeStyle = "#8a6a3a";
    g.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(i * 2, -9); g.lineTo(i * 2, -16); g.stroke();
    }
    g.fillStyle = "#c0392b"; // перья стрел
    g.fillRect(-4, -18, 2.5, 3);
    g.fillRect(0, -18, 2.5, 3);
    g.fillRect(-2, -18, 2.5, 3);
    g.restore();
    // голова
    g.fillStyle = "#f0c8a0";
    g.beginPath(); g.arc(0, -14, 6, 0, Math.PI * 2); g.fill();
    // капюшон с острым концом
    g.fillStyle = "#3e5230";
    g.beginPath(); g.arc(0, -15, 6.5, Math.PI, 0); g.fill();
    g.fillRect(-6.5, -16, 13, 3);
    g.beginPath();
    g.moveTo(-4, -20); g.lineTo(0, -26); g.lineTo(4, -20);
    g.closePath();
    g.fill();
    // лук (дуга справа)
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(12, -8, 16, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    // тетива
    g.strokeStyle = "#e8e8e8";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(12, -24);
    g.lineTo(12, 8);
    g.stroke();
  }

  if (key === "bandits") {
    // ноги
    g.fillStyle = "#3a3a46";
    g.fillRect(-6, 8, 4, 9);
    g.fillRect(2, 8, 4, 9);
    // тёмная куртка
    g.fillStyle = "#54505e";
    g.fillRect(-8, -8, 16, 17);
    g.fillStyle = "#3a3642"; // ремень с пряжкой
    g.fillRect(-8, 3, 16, 3);
    g.fillStyle = "#c9a227";
    g.fillRect(-2, 3, 4, 3);
    // голова
    g.fillStyle = "#e8b890";
    g.beginPath(); g.arc(0, -14, 6, 0, Math.PI * 2); g.fill();
    // красная бандана
    g.fillStyle = "#c0392b";
    g.beginPath(); g.arc(0, -16, 6, Math.PI, 0); g.fill();
    g.fillRect(-6, -17, 12, 2.5);
    // узел банданы
    g.fillStyle = "#a02a1e";
    g.fillRect(-8.5, -17, 3, 3);
    // сердитые брови
    g.strokeStyle = "#5a3820";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-4, -15); g.lineTo(-1.5, -14);
    g.moveTo(4, -15); g.lineTo(1.5, -14);
    g.stroke();
    // кинжал
    g.fillStyle = "#c0c8d0";
    g.beginPath();
    g.moveTo(12, -18); g.lineTo(14.5, -10); g.lineTo(9.5, -10);
    g.closePath();
    g.fill();
    g.fillStyle = "#6b4a2a";
    g.fillRect(10.7, -10, 2.6, 6);
    // маленький щит-обмотка
    g.fillStyle = "#6a4428";
    g.beginPath(); g.arc(-12, -2, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a3a20";
    g.lineWidth = 1.5;
    g.stroke();
    g.strokeStyle = "#8a6a4a";
    g.beginPath(); g.moveTo(-17, -6); g.lineTo(-7, 2); g.stroke();
  }

  if (key === "skeleton") {
    // костяные ноги
    g.strokeStyle = "#d9d4c7";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-4, 8); g.lineTo(-5, 17);
    g.moveTo(4, 8); g.lineTo(5, 17);
    g.stroke();
    // рёбра
    g.strokeStyle = "#e8e3d6";
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(-7, -6 + i * 4);
      g.lineTo(7, -6 + i * 4);
      g.stroke();
    }
    g.strokeStyle = "#d9d4c7";
    g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 8); g.stroke(); // позвоночник
    // череп
    g.fillStyle = "#f0ece0";
    g.beginPath();
    g.arc(0, -16, 6.5, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-4, -12, 8, 4); // челюсть
    // глазницы и щель
    g.fillStyle = "#1a1622";
    g.beginPath();
    g.arc(-2.5, -17, 1.8, 0, Math.PI * 2);
    g.arc(2.5, -17, 1.8, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-3, -12, 6, 1);
    // ржавый меч
    g.fillStyle = "#9aa08a";
    g.fillRect(10.5, -28, 3, 24);
    g.fillStyle = "#6b5a3a";
    g.fillRect(8, -5, 8, 2.5);
    g.fillRect(10.8, -2.5, 2.5, 6);
    // щит из костей
    g.strokeStyle = "#d9d4c7";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(-12, -4, 7, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(-12, -11); g.lineTo(-12, 3);
    g.moveTo(-18, -4); g.lineTo(-6, -4);
    g.stroke();
  }

  if (key === "shade") {
    // призрак: парит, ног нет — низ тает
    const bodyGrad = g.createLinearGradient(0, -24, 0, 16);
    bodyGrad.addColorStop(0, "rgba(125, 95, 200, 0.95)");
    bodyGrad.addColorStop(1, "rgba(70, 45, 130, 0.25)");
    g.fillStyle = bodyGrad;
    g.beginPath();
    g.moveTo(-9, 14);
    g.quadraticCurveTo(-10, -14, 0, -20);
    g.quadraticCurveTo(10, -14, 9, 14);
    // рваный низ
    g.lineTo(6, 10); g.lineTo(3, 15); g.lineTo(0, 10); g.lineTo(-3, 15); g.lineTo(-6, 10);
    g.closePath();
    g.fill();
    // светящиеся глаза
    g.fillStyle = "#e8d0ff";
    g.beginPath();
    g.arc(-3, -12, 1.8, 0, Math.PI * 2);
    g.arc(3, -12, 1.8, 0, Math.PI * 2);
    g.fill();
    // капюшон-тень
    g.fillStyle = "rgba(30, 20, 50, 0.7)";
    g.beginPath();
    g.arc(0, -14, 7, Math.PI, 0);
    g.fill();
    // магия между рук
    g.fillStyle = "rgba(200, 160, 255, 0.8)";
    g.beginPath(); g.arc(13, -8, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(200, 160, 255, 0.4)";
    g.beginPath(); g.arc(13, -8, 5.5, 0, Math.PI * 2); g.fill();
  }

  if (key === "cavalry") {
    // конь
    g.fillStyle = "#8a5a34";
    g.fillRect(-12, -2, 24, 12); // тело
    g.beginPath();
    g.arc(13, -6, 5, 0, Math.PI * 2); // голова коня
    g.fill();
    g.fillRect(12, -10, 3, 6); // уши
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2.5;
    // ноги коня (парами)
    g.beginPath();
    g.moveTo(-9, 10); g.lineTo(-9, 17);
    g.moveTo(-5, 10); g.lineTo(-5, 17);
    g.moveTo(7, 10); g.lineTo(7, 17);
    g.moveTo(11, 10); g.lineTo(11, 17);
    g.stroke();
    // хвост
    g.strokeStyle = "#5a3820";
    g.beginPath();
    g.moveTo(-12, 0);
    g.quadraticCurveTo(-17, 2, -15, 9);
    g.stroke();
    // всадник
    g.fillStyle = "#c0392b"; // плащ
    g.fillRect(-5, -16, 10, 14);
    g.fillStyle = "#f0c8a0"; // голова
    g.beginPath();
    g.arc(0, -20, 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#b9c2cb"; // шлем
    g.beginPath();
    g.arc(0, -21, 5.5, Math.PI, 0);
    g.fill();
    // пика наискось
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-10, -2);
    g.lineTo(16, -26);
    g.stroke();
    g.fillStyle = "#c0c8d0"; // наконечник пики
    g.beginPath();
    g.moveTo(16, -26);
    g.lineTo(21, -31);
    g.lineTo(19, -25);
    g.closePath();
    g.fill();
  }

  if (key === "mage") {
    // фиолетовая мантия (расширяется книзу)
    g.fillStyle = "#5d3a8e";
    g.beginPath();
    g.moveTo(-6, -10);
    g.lineTo(-9, 16);
    g.lineTo(9, 16);
    g.lineTo(6, -10);
    g.closePath();
    g.fill();
    // звёзды на мантии
    g.fillStyle = "#c8a0ff";
    g.fillRect(-3, 0, 2, 2);
    g.fillRect(3, 6, 2, 2);
    // лицо в тени капюшона
    g.fillStyle = "#f0c8a0";
    g.beginPath();
    g.arc(0, -15, 5.5, 0, Math.PI * 2);
    g.fill();
    // капюшон
    g.fillStyle = "#452a6e";
    g.beginPath();
    g.arc(0, -16, 7, Math.PI * 0.9, Math.PI * 2.1);
    g.fill();
    // посох с сияющим шаром
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(11, 16);
    g.lineTo(11, -22);
    g.stroke();
    const orb = 0.5 + Math.sin(Date.now() / 300) * 0.5;
    g.fillStyle = "#c8a0ff";
    g.beginPath();
    g.arc(11, -26, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(200, 160, 255," + (0.2 + orb * 0.25) + ")";
    g.beginPath();
    g.arc(11, -26, 7, 0, Math.PI * 2);
    g.fill();
  }

  if (key === "gvardeec") {
    // ноги
    g.fillStyle = "#6a7078";
    g.fillRect(-6, 8, 4, 9);
    g.fillRect(2, 8, 4, 9);
    // широкая стальная броня
    const armor = g.createLinearGradient(-10, 0, 10, 0);
    armor.addColorStop(0, "#8a939c");
    armor.addColorStop(0.5, "#dde3e9");
    armor.addColorStop(1, "#7a828c");
    g.fillStyle = armor;
    g.fillRect(-10, -8, 20, 17);
    // массивные наплечники
    g.beginPath();
    g.arc(-10, -7, 4.5, 0, Math.PI * 2);
    g.arc(10, -7, 4.5, 0, Math.PI * 2);
    g.fill();
    // закрытый шлем с прорезью
    g.fillStyle = "#aeb7c0";
    g.fillRect(-6, -20, 12, 10);
    g.fillStyle = "#1a1622";
    g.fillRect(-5, -17, 10, 2);
    g.fillStyle = "#ffd54a"; // гребень
    g.fillRect(-2, -23, 4, 3);
    // бердыш: древко + широкий топор
    g.strokeStyle = "#6b4a2a";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(12, 14); g.lineTo(12, -28); g.stroke();
    g.fillStyle = "#b9c2cb";
    g.beginPath();
    g.moveTo(12, -28);
    g.quadraticCurveTo(21, -26, 19, -16);
    g.lineTo(12, -19);
    g.closePath();
    g.fill();
    // башенный щит
    g.fillStyle = "#2c4a8e";
    g.fillRect(-19, -16, 10, 26);
    g.strokeStyle = "#ffd54a";
    g.lineWidth = 1.5;
    g.strokeRect(-19, -16, 10, 26);
    g.fillStyle = "#ffd54a";
    g.fillRect(-15, -12, 2, 18); // крест на щите
    g.fillRect(-18, -6, 8, 2);
  }

  if (key === "paladin") {
    // белый плащ сзади
    g.fillStyle = "#f0ead8";
    g.beginPath();
    g.moveTo(-10, -8);
    g.lineTo(-13, 14);
    g.lineTo(-2, 12);
    g.closePath();
    g.fill();
    // золотая броня
    const goldA = g.createLinearGradient(-8, 0, 8, 0);
    goldA.addColorStop(0, "#b8860b");
    goldA.addColorStop(0.5, "#ffd54a");
    goldA.addColorStop(1, "#a3831c");
    g.fillStyle = goldA;
    g.fillRect(-8, -8, 16, 17);
    // наплечники-крылья
    g.beginPath();
    g.arc(-9, -7, 4, 0, Math.PI * 2);
    g.arc(9, -7, 4, 0, Math.PI * 2);
    g.fill();
    // голова
    g.fillStyle = "#f0c8a0";
    g.beginPath();
    g.arc(0, -15, 5.5, 0, Math.PI * 2);
    g.fill();
    // золотой шлем с крестом
    g.fillStyle = "#e6b422";
    g.beginPath();
    g.arc(0, -16, 6, Math.PI, 0);
    g.fill();
    g.fillRect(-6, -17, 12, 2.5);
    g.fillStyle = "#fff8dc";
    g.fillRect(-1, -23, 2, 5);
    g.fillRect(-3, -21, 6, 2);
    // нимб
    g.strokeStyle = "#fff8dc";
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(0, -25, 6, 2, 0, 0, Math.PI * 2);
    g.stroke();
    // двуручный меч
    g.fillStyle = "#f4f6f8";
    g.fillRect(-1.5, -34, 3, 30);
    g.fillStyle = "#ffd54a";
    g.fillRect(-5, -5, 10, 3);
    g.fillStyle = "#6b4a2a";
    g.fillRect(-1.2, -2, 2.4, 9);
    g.fillStyle = "#ffd54a";
    g.beginPath();
    g.arc(0, -36, 2.5, 0, Math.PI * 2); // навершие
    g.fill();
  }

  if (key === "dragon") {
    // крылья (за телом)
    g.fillStyle = "#8a2323";
    g.beginPath();
    g.moveTo(-4, -8);
    g.lineTo(-18, -22);
    g.lineTo(-13, -6);
    g.lineTo(-19, -1);
    g.lineTo(-5, -1);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(4, -8);
    g.lineTo(18, -22);
    g.lineTo(13, -6);
    g.lineTo(19, -1);
    g.lineTo(5, -1);
    g.closePath();
    g.fill();
    g.strokeStyle = "#5c1616";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-4, -8); g.lineTo(-14, -4);
    g.moveTo(4, -8); g.lineTo(14, -4);
    g.stroke();
    // тело
    g.fillStyle = "#2f7a35";
    g.beginPath();
    g.ellipse(0, 0, 10, 13, 0, 0, Math.PI * 2);
    g.fill();
    // брюхо
    g.fillStyle = "#c9c26a";
    g.beginPath();
    g.ellipse(0, 4, 6, 8, 0, 0, Math.PI * 2);
    g.fill();
    // лапы с когтями
    g.fillStyle = "#2f7a35";
    g.fillRect(-8, 10, 4, 7);
    g.fillRect(4, 10, 4, 7);
    g.fillStyle = "#e8d9b0";
    g.fillRect(-8, 16, 4, 2);
    g.fillRect(4, 16, 4, 2);
    // хвост с шипом
    g.strokeStyle = "#2f7a35";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 12);
    g.quadraticCurveTo(12, 19, 17, 14);
    g.stroke();
    g.fillStyle = "#8a2323";
    g.beginPath();
    g.moveTo(17, 14); g.lineTo(21, 10); g.lineTo(20, 17);
    g.closePath();
    g.fill();
    // шея и голова
    g.fillStyle = "#2f7a35";
    g.fillRect(-3, -12, 6, 6);
    g.beginPath();
    g.arc(0, -16, 6, 0, Math.PI * 2);
    g.fill();
    // морда
    g.fillStyle = "#3d9644";
    g.beginPath();
    g.ellipse(0, -12, 4.5, 3, 0, 0, Math.PI * 2);
    g.fill();
    // рога
    g.strokeStyle = "#e8d9b0";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-4, -20); g.lineTo(-7, -25);
    g.moveTo(4, -20); g.lineTo(7, -25);
    g.stroke();
    // горящие глаза
    g.fillStyle = "#ffd54a";
    g.beginPath();
    g.arc(-2.5, -17, 1.3, 0, Math.PI * 2);
    g.arc(2.5, -17, 1.3, 0, Math.PI * 2);
    g.fill();
    // пламя из пасти
    const flick = Math.sin(Date.now() / 90) * 2;
    g.fillStyle = "#ff8c1a";
    g.beginPath();
    g.moveTo(-3, -10);
    g.lineTo(0, -2 + flick);
    g.lineTo(3, -10);
    g.closePath();
    g.fill();
    g.fillStyle = "#ffd54a";
    g.beginPath();
    g.moveTo(-1.5, -10);
    g.lineTo(0, -4 + flick * 0.5);
    g.lineTo(1.5, -10);
    g.closePath();
    g.fill();
  }

  g.restore();
}

// возвращает картинку-портрет (dataURL) и запоминает её
function unitPortrait(key, size) {
  const id = key + "_" + size;
  if (portraitCache[id]) return portraitCache[id];
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  // фон: небо над полем
  const bg = g.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, "#3a4f8a");
  bg.addColorStop(0.65, "#7a9ec9");
  bg.addColorStop(0.65, "#5a9e3f");
  bg.addColorStop(1, "#3f7d2c");
  g.fillStyle = bg;
  g.fillRect(0, 0, size, size);
  drawUnitFigure(g, key, size / 2, size * 0.48, size / 44);
  // золотая рамка
  g.strokeStyle = "#ffd54a";
  const bw = Math.max(1.5, size / 28);
  g.lineWidth = bw;
  g.strokeRect(bw / 2, bw / 2, size - bw, size - bw);
  const url = c.toDataURL();
  portraitCache[id] = url;
  return url;
}

// ---------- ПОИСК ПУТИ (алгоритм Дейкстры) ----------
function computeReachable() {
  const cost = {};
  const from = {};
  const queue = [[hero.x, hero.y, 0]];
  cost[hero.x + "," + hero.y] = 0;

  while (queue.length > 0) {
    queue.sort((a, b) => a[2] - b[2]);
    const [cx, cy, cc] = queue.shift();
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (ny < 0 || ny >= MAP.length) continue;
      if (nx < 0 || nx >= MAP[ny].length) continue;
      if (!explored[world].has(nx + "," + ny)) continue; // туман войны
      const terr = TERRAIN[MAP[ny][nx]];
      if (!terr.walk) continue;
      const nCost = cc + terr.cost;
      if (nCost > hero.movesLeft) continue;
      const key = nx + "," + ny;
      if (cost[key] !== undefined && cost[key] <= nCost) continue;
      cost[key] = nCost;
      from[key] = cx + "," + cy;
      queue.push([nx, ny, nCost]);
    }
  }
  return { cost, from };
}

function buildPath(targetKey, from) {
  const path = [];
  let key = targetKey;
  while (key !== hero.x + "," + hero.y) {
    const [x, y] = key.split(",").map(Number);
    path.unshift({ x, y });
    key = from[key];
  }
  return path;
}

// ---------- ХОДЬБА ----------
// где герой появляется после телепорта (рядом с порталом того мира)
let homeArrival = { x: 14, y: 9 };
let darkArrival = { x: 2, y: 10 };

function freeNeighbor(mapArr, cell) {
  for (const nb of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const x = cell.x + nb[0], y = cell.y + nb[1];
    if (y < 0 || y >= mapArr.length || x < 0 || x >= mapArr[y].length) continue;
    if (TERRAIN[mapArr[y][x]] && TERRAIN[mapArr[y][x]].walk) return { x, y };
  }
  return null;
}

function doTeleport() {
  if (world === 0) {
    // уходим в Тёмный мир — появляемся у тёмного портала
    world = 1;
    MAP = map2;
    enemyCamps = campsPerWorld[1];
    goldPiles = goldPilesPerWorld[1];
    hero.x = darkArrival.x;
    hero.y = darkArrival.y;
  } else {
    // возвращаемся домой — у домашнего портала
    world = 0;
    MAP = map1;
    enemyCamps = campsPerWorld[0];
    goldPiles = goldPilesPerWorld[0];
    hero.x = homeArrival.x;
    hero.y = homeArrival.y;
  }
  scaleCamps(); // враги этого мира тоже растут с днями
  revealAround(hero.x, hero.y);
  hero.vx = hero.x;
  hero.vy = hero.y;
  updateHUD();
}

function walkPath(path, pathCost) {
  moving = true;
  hero.movesLeft -= pathCost;
  let i = 0;
  const timer = setInterval(() => {
    const step = path[i];
    hero.x = step.x;
    hero.y = step.y;
    const key = hero.x + "," + hero.y;
    revealAround(hero.x, hero.y); // туман войны открывается по мере ходьбы
    if (goldPiles.has(key)) {
      goldPiles.delete(key);
      gold += 100;
    }
    updateHUD();
    // в движении шлём только позицию (лёгкий пакет) — полное состояние в конце
    if (MODE === "net-host") netSendPos();
    i++;
    if (i >= path.length) {
      clearInterval(timer);
      moving = false;
      const here = MAP[hero.y][hero.x];
      // пришли в замок Света
      if (here === "T") {
        if (MODE !== "solo" && cur === 1) {
          // Тьма вошла в Гриндейл — гарнизон уже разбит в бою, Тьма победила!
          showWinScreen("ТЬМА");
          if (MODE === "net-host") broadcastState();
          return;
        }
        if (!town.owned) {
          town.owned = true; // 🚩 захватили!
          updateHUD();
        }
        openTown();
      }
      // пришли к ратуше — захватываем
      if (here === "R" && !ratusha.owned) {
        ratusha.owned = true; // 💰 +150 к доходу!
        updateHUD();
      }
      // тёмная ратуша
      if (here === "E") {
        if (!darkRatusha.owned) {
          darkRatusha.owned = true; // 💰 ещё +150 к доходу!
          updateHUD();
        }
        // в хотсите Тьма нанимает войска в тёмной ратуше,
        // в сети открываем экран гостю по каналу "town"
        if (cur === 1 && MODE === "hot") openTown();
        else if (cur === 1 && MODE === "net-host") netTownOpen();
      }
      // Замок Тьмы — дом Тьмы: заходим и нанимаем войска
      if (here === "D" && cur === 1 && MODE === "hot") {
        openTown();
      } else if (here === "D" && cur === 1 && MODE === "net-host") {
        netTownOpen();
      }
      // шахты ресурсов — ступил и захватил
      if (here === "L" && !mines.wood) { mines.wood = true; updateHUD(); }
      if (here === "O" && !mines.ore) { mines.ore = true; updateHUD(); }
      if (here === "S" && !mines.silver) { mines.silver = true; updateHUD(); }
      // телепорт между мирами
      if (here === "P") doTeleport();
      if (MODE === "net-host") broadcastState();
    }
  }, 150);
}

// локальная анимация ходьбы на госте (предсказание): только визуал —
// шаги, туман и шаги ходьбы; захваты/город/награды подтверждает хост
function walkPreview(path, pathCost) {
  moving = true;
  hero.movesLeft -= pathCost;
  updateHUD();
  let i = 0;
  const timer = setInterval(() => {
    const step = path[i];
    hero.x = step.x;
    hero.y = step.y;
    revealAround(hero.x, hero.y);
    i++;
    if (i >= path.length) {
      clearInterval(timer);
      moving = false;
      updateHUD();
    }
  }, 150);
}

canvas.addEventListener("click", (e) => {
  if (moving || townOpen || battle) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / TILE);
  const y = Math.floor((e.clientY - rect.top) / TILE);
  if (MODE === "net-guest") {
    if (cur !== 1) return;
    // мгновенный отклик: предсказываем ходьбу локально, хост подтвердит
    const reach = computeReachable();
    const k = x + "," + y;
    if (reach.cost[k] !== undefined) {
      if (k === hero.x + "," + hero.y) {
        const here = MAP[hero.y][hero.x];
        if ((here === "D" || here === "E") && !townOpen) openTown();
        return;
      }
      walkPreview(buildPath(k, reach.from), reach.cost[k]);
    }
    sendIntent({ kind: "move", x, y }); // хост исполняет по-настоящему
    return;
  }
  if (MODE === "net-host" && cur !== 0) return; // сейчас ход гостя
  handleMapClick(x, y);
});

// вся логика клика по карте (используется и запросами гостя по сети)
function handleMapClick(x, y) {
  const { cost, from } = computeReachable();
  const key = x + "," + y;
  if (key === hero.x + "," + hero.y) {
    // клик по клетке, где стоит герой
    const here = MAP[hero.y][hero.x];
    if (here === "T") {
      if (!town.owned) {
        town.owned = true;
        updateHUD();
      }
      openTown();
    } else if (here === "D" && MODE !== "solo" && cur === 1) {
      enterOwnTown(); // Тьма входит в свой родной замок
    }
    return;
  }
  if (cost[key] === undefined) return;
  // --- хотсит/сеть: король наступает на короля ---
  if (MODE !== "solo") {
    const foe = players[1 - cur];
    if (foe && foe.world === world && foe.hero.x === x && foe.hero.y === y) {
      // ровно один из двух королей стоит на ЧУЖОЙ стороне — он и изгоняется
      const foeTrespasses = foe.isDark ? foe.world !== 1 : foe.world !== 0;
      const myTrespasses = players[cur].isDark ? world !== 1 : world !== 0;
      const loserIdx = foeTrespasses ? 1 - cur : cur;
      const winnerIdx = 1 - loserIdx;
      const loser = players[loserIdx];
      const winner = players[winnerIdx];
      bumpHome(loserIdx);
      grantCaptureReward(winner);
      const msg = "⚔️ " + loser.name + " пойман на чужой земле и изгнан! " +
        winner.name + " получает: +200 💰, +50 🪵 ⛏️ 🥈";
      showHint(msg);
      if (MODE === "net-host") netHint(msg);
      if (loserIdx === cur) {
        // изгнали самого активного короля — ход на клетку не тратим
        hero.movesLeft = Math.max(0, hero.movesLeft - cost[key]);
        updateHUD();
        if (MODE === "net-host") broadcastState();
        return;
      }
      walkPath(buildPath(key, from), cost[key]);
      return;
    }
    // Тьма штурмует замок Света — бой с гарнизоном Гриндейла
    // (награда как за Замок Тьмы, чтобы было честно)
    if (cur === 1 && MAP[y][x] === "T" && !homeGuard.captured) {
      startBattle("home", cost[key], from, homeGuard.guards, "home", DARK_REWARD, x, y);
      return;
    }
  }
  // враг на клетке — вместо ходьбы начинается бой
  if (enemyCamps.has(key)) {
    const camp = enemyCamps.get(key);
    const rewardBase = ENEMY_TYPES[camp.stacks[0].key].reward || 250;
    startBattle(key, cost[key], from, camp.stacks, "camp", rewardBase, x, y);
    return;
  }
  // Замок Тьмы — финальный бой (Свет атакует, Тьме он и так родной)
  if (cur === 0 && MAP[y][x] === "D" && !darkCastle.owned) {
    startBattle("dark", cost[key], from, darkCastle.guards, "dark", DARK_REWARD, x, y);
    return;
  }
  walkPath(buildPath(key, from), cost[key]);
}

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  hoverTile = {
    x: Math.floor((e.clientX - rect.left) / TILE),
    y: Math.floor((e.clientY - rect.top) / TILE),
  };
});

canvas.addEventListener("mouseleave", () => { hoverTile = null; });

// ---------- СЛЕДУЮЩИЙ ХОД ----------
document.getElementById("endTurn").addEventListener("click", () => {
  if (moving || townOpen || battle) return;
  if (MODE === "solo") {
    day++;
    hero.movesLeft = hero.maxMoves;
    gold += getIncome(); // 50 базово, +150 за каждую захваченную ратушу
    // шахты приносят ресурсы ТОЛЬКО если захвачены, и добыча растёт с днями
    const y = mineYield();
    if (mines.wood) res.wood += y;
    if (mines.ore) res.ore += y;
    if (mines.silver) res.silver += y;
    scaleCamps(); // враги тоже растут вместе с игроком!
    updateHUD();
  } else if (MODE === "hot") {
    showPassScreen(); // передаём компьютер
  } else if (MODE === "net-guest") {
    sendIntent({ kind: "endTurn" }); // просим хост передать ход
  } else {
    // net-host: сразу отдаём ход гостю
    switchTurn();
    broadcastState();
  }
});

// ---------- ЭКРАН ПЕРЕДАЧИ ХОДА (хотсит) ----------
function showPassScreen() {
  if (players.length < 2) { switchTurn(); return; }
  document.getElementById("passName").textContent = players[1 - cur].name;
  document.getElementById("passScreen").style.display = "flex";
}
document.getElementById("passBtn").addEventListener("click", () => {
  document.getElementById("passScreen").style.display = "none";
  switchTurn();
  if (MODE === "net-host") broadcastState();
});

// ---------- ЭКРАН ГОРОДА ----------
// Тьма входит в свой замок/ратушу: в хотсите — локально, в сети — гостю
function enterOwnTown() {
  if (MODE === "net-host") netTownOpen();
  else openTown();
}

// хост просит гостя открыть экран города (на хосте НЕ открываем —
// иначе его townOpen заблокирует все запросы гостя)
function netTownOpen() {
  if (netReady && sendTownToNet) {
    try { sendTownToNet("open"); } catch (e) { /* не критично */ }
  }
}

function openTown() {
  // в хотсите/сети у Тьмы своя вывеска (замок или ратуша — где стоит герой)
  if (MODE !== "solo" && cur === 1) {
    if (MAP[hero.y] && MAP[hero.y][hero.x] === "D") {
      town.name = "Замок Тьмы";
      document.getElementById("townFlavor").textContent =
        "Чёрная цитадель Тьмы. Шипастые башни, багровое пламя, войска ждут приказа.";
    } else {
      town.name = "Тёмная ратуша";
      document.getElementById("townFlavor").textContent =
        "Твердыня Тьмы. Холодный камень, багровые огни, шёпот древних.";
    }
  } else {
    town.name = "Гриндейл";
    document.getElementById("townFlavor").textContent =
      "Столица королевства Рассвета. Стены белого камня, на башнях золотые флаги.";
  }
  townOpen = true;
  renderTown();
  document.getElementById("townScreen").style.display = "flex";
}
function closeTown() {
  townOpen = false;
  document.getElementById("townScreen").style.display = "none";
}
document.getElementById("leaveTown").addEventListener("click", closeTown);

// строим здание
function buildBuilding(key) {
  const b = BUILDINGS[key];
  if (town.built[key] || gold < b.cost) return;
  if (b.need && !town.built[b.need]) return; // требование не выполнено
  if (!hasRes(b.res)) return;                // не хватает ресурсов
  gold -= b.cost;
  payRes(b.res);
  town.built[key] = true;
  updateHUD();
  renderTown();
  if (MODE === "net-host") broadcastState();
}

// нанимаем одного солдата
function hireUnit(key) {
  const u = UNITS[key];
  if (!town.built[u.need] || gold < u.cost) return;
  if (!hasRes(u.res)) return;
  gold -= u.cost;
  payRes(u.res);
  hero.army[key]++;
  updateHUD();
  renderTown();
  if (MODE === "net-host") broadcastState();
}

function renderTown() {
  document.getElementById("townName").textContent = town.name;

  // постройки
  const bBox = document.getElementById("buildings");
  bBox.innerHTML = "";
  for (const key in BUILDINGS) {
    const b = BUILDINGS[key];
    const row = document.createElement("div");
    row.className = "bRow";
    // не построено ли то, что требуется для этого здания?
    const locked = b.need && !town.built[b.need];
    const info = document.createElement("div");
    let descText = b.desc;
    if (b.need && !town.built[key]) {
      descText += (locked ? " · 🔒 Требуется: " : " · Требуется: ") + BUILDINGS[b.need].name;
    }
    info.innerHTML = '<div class="bName">' + b.name + "</div><div class=\"bDesc\">" + descText + "</div>";
    const btn = document.createElement("button");
    if (town.built[key]) {
      btn.textContent = "✔ Построено";
      btn.disabled = true;
    } else if (locked) {
      btn.textContent = "🔒 Сначала: " + BUILDINGS[b.need].name;
      btn.disabled = true;
    } else {
      btn.textContent = "Построить — " + b.cost + " 💰" + resText(b.res);
      btn.disabled = gold < b.cost || !hasRes(b.res);
      btn.addEventListener("click", () => {
        if (MODE === "net-guest") sendIntent({ kind: "build", key });
        else buildBuilding(key);
      });
    }
    row.appendChild(info);
    row.appendChild(btn);
    bBox.appendChild(row);
  }

  // найм войск (с портретами и характеристиками)
  const uBox = document.getElementById("units");
  uBox.innerHTML = "";
  for (const key in UNITS) {
    const u = UNITS[key];
    const row = document.createElement("div");
    row.className = "uRow";
    const available = town.built[u.need];
    // портрет бойца
    const img = document.createElement("img");
    img.className = "pPortrait";
    img.src = unitPortrait(key, 56);
    img.alt = u.name;
    // имя + статы + цена
    const info = document.createElement("div");
    info.innerHTML =
      '<div class="bName">' + u.name + "</div>" +
      '<div class="bDesc">⚔ Атака ' + u.atk + " · 🛡 Защита " + u.def +
      " · ❤ Здоровье " + u.hp + "</div>" +
      '<div class="bDesc">' + (available
        ? "Цена: " + u.cost + " 💰" + resText(u.res) + " · В армии: " + hero.army[key]
        : "🔒 Нужна постройка: " + BUILDINGS[u.need].name) + "</div>";
    const btn = document.createElement("button");
    if (!available) {
      btn.textContent = "🔒 Закрыто";
      btn.disabled = true;
    } else {
      btn.textContent = "Нанять — " + u.cost + " 💰";
      btn.className = "tBtn gold";
      btn.disabled = gold < u.cost || !hasRes(u.res);
      btn.addEventListener("click", () => {
        if (MODE === "net-guest") sendIntent({ kind: "hire", key });
        else hireUnit(key);
      });
    }
    row.appendChild(img);
    row.appendChild(info);
    row.appendChild(btn);
    uBox.appendChild(row);
  }
}

// =====================================================
//            БОЙ НА ГЕКСАХ (как в героях)
// =====================================================

let battle = null; // текущий бой (null — боя нет)

const HERO_STACK_ORDER = ["militia", "archer", "swordsman", "cavalry", "gvardeec", "mage", "paladin"];

const battleCanvas = document.getElementById("battleCanvas");
const bctx = battleCanvas.getContext("2d");

// --- гексы: смещённые ряды, как в «Героях 3» ---
const BH = { cols: 11, rows: 7, size: 30 };

// центр гекса в пикселях
function hexCenter(col, row) {
  return {
    x: 24 + Math.sqrt(3) * BH.size * (col + (row % 2) * 0.5 + 0.5),
    y: 24 + 1.5 * BH.size * row + BH.size,
  };
}

// шесть соседей гекса
function hexNeighbors(col, row) {
  const even = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
  const odd = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
  const dirs = row % 2 === 0 ? even : odd;
  const out = [];
  for (const d of dirs) {
    const c = col + d[0], r = row + d[1];
    if (c >= 0 && c < BH.cols && r >= 0 && r < BH.rows) out.push({ col: c, row: r });
  }
  return out;
}

// расстояние между гексами (в гексах)
function hexDist(a, b) {
  const ax = a.col - ((a.row - (a.row & 1)) / 2), az = a.row, ay = -ax - az;
  const bx = b.col - ((b.row - (b.row & 1)) / 2), bz = b.row, by = -bx - bz;
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
}

// гекс под курсором
function pixelToHex(px, py) {
  let best = null, bestD = 1e9;
  for (let r = 0; r < BH.rows; r++) {
    for (let c = 0; c < BH.cols; c++) {
      const ce = hexCenter(c, r);
      const d = (ce.x - px) * (ce.x - px) + (ce.y - py) * (ce.y - py);
      if (d < bestD) { bestD = d; best = { col: c, row: r }; }
    }
  }
  return bestD <= BH.size * BH.size * 1.44 ? best : null;
}

function addLog(text) {
  const box = document.getElementById("battleLog");
  const line = document.createElement("div");
  line.className = "bLine";
  line.textContent = text;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight; // автопрокрутка вниз
}

// характеристики отряда (ключ ищется в обеих таблицах — юниты UNITS
// могут стоять и на вражеской стороне: гарнизон Гриндейла, PvP)
function unitStats(st) {
  return UNITS[st.key] || ENEMY_TYPES[st.key];
}
function stackAlive(st) { return st.hpPool > 0; }
function stackAt(h) {
  return battle.stacks.find((s) => stackAlive(s) && s.col === h.col && s.row === h.row);
}
function occupied(h) { return !!stackAt(h); }

// все клетки, куда отряд может дойти за свою скорость (поиск в ширину)
function computeReach(st) {
  const reach = new Map(); // "col,row" -> путь до клетки
  if (st.moved || st.moving) return reach;
  const start = { col: st.col, row: st.row };
  const prev = new Map();
  prev.set(start.col + "," + start.row, null);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (hexDist(start, cur) >= st.speed) continue;
    for (const nb of hexNeighbors(cur.col, cur.row)) {
      const k = nb.col + "," + nb.row;
      if (prev.has(k)) continue;
      const blocker = stackAt(nb);
      if (blocker && blocker.side !== st.side) continue; // сквозь врага не пройти
      prev.set(k, cur);
      const path = [];
      let n = nb;
      while (!(n.col === start.col && n.row === start.row)) {
        path.unshift(n);
        n = prev.get(n.col + "," + n.row);
      }
      reach.set(k, path);
      queue.push(nb);
    }
  }
  return reach;
}

function selectStack(st) {
  battle.selected = st;
  if (st) st.reach = computeReach(st);
}

// плавная ходьба отряда по пути из гексов
function walkAlong(st, path, done) {
  st.moving = true;
  st.reach = null;
  let i = 0;
  const timer = setInterval(() => {
    const step = path[i];
    st.col = step.col;
    st.row = step.row;
    i++;
    if (i >= path.length) {
      clearInterval(timer);
      st.moving = false;
      done();
    }
  }, 120);
}

// начало боя: enemyDefs — отряды врага [{key, maxPool, hpPool}]
// kind: "camp" (лагерь) | "dark" (Замок Тьмы) | "home" (гарнизон Гриндейла) | "pvp"
function startBattle(campKey, moveCost, from, enemyDefs, kind, rewardBase, tileX, tileY) {
  const totalArmy = HERO_STACK_ORDER.reduce((n, k) => n + hero.army[k], 0);
  if (totalArmy === 0) return; // без армии драться нельзя
  // враги масштабируются под прошедшие дни
  scaleCamps();
  if (kind === "camp") {
    const camp = enemyCamps.get(campKey);
    enemyDefs = camp.stacks;
  } else if (kind === "dark") {
    enemyDefs = darkCastle.guards;
  } else if (kind === "home") {
    enemyDefs = homeGuard.guards;
  } else if (kind === "pvp") {
    // защитник — армия игрока-соперника (не масштабируется!)
    const defArmy = players[1 - cur].hero.army;
    enemyDefs = [];
    for (const k of HERO_STACK_ORDER) {
      if (defArmy[k] > 0) enemyDefs.push({ key: k, hpPool: defArmy[k] * UNITS[k].hp });
    }
    if (enemyDefs.length === 0) return; // у защитника нет армии
  }
  const factor = playerProgress();
  const totalCount = enemyDefs.reduce(
    (n, s) => n + Math.ceil(s.hpPool / unitStats({ key: s.key }).hp), 0
  );

  battle = {
    campKey,
    moveCost,
    kind,
    pvp: kind === "pvp",
    atkIdx: cur,          // кто атаковал (индекс игрока)
    defIdx: 1 - cur,      // кто защищался
    turnSide: "hero",     // чья сторона ходит (в PvP меняется)
    reward: Math.round(rewardBase * factor), // трофеи растут с днями
    tileX, tileY,                           // клетка, где стоит враг
    round: 1,
    phase: "hero",
    selected: null,
    hover: null,
    over: null,      // null | "win" | "lose"
    stacks: [],
  };
  // отряды героя встают слева (если отрядов больше 5 — вторая колонка)
  let hCol = 0, hr = 2;
  for (const k of HERO_STACK_ORDER) {
    if (hero.army[k] > 0) {
      battle.stacks.push({
        side: "hero", key: k,
        maxPool: hero.army[k] * UNITS[k].hp,
        hpPool: hero.army[k] * UNITS[k].hp,
        col: hCol, row: hr, speed: UNITS[k].speed,
        moved: false, acted: false, retaliated: false,
        vx: 0, vy: 0,
      });
      hr++;
      if (hr > 6) { hr = 2; hCol = 1; }
    }
  }
  // отряды врага встают справа: до трёх — ряды 1, 3, 5;
  // больше трёх (PvP) — зеркально герою, в две колонки от правого края
  if (enemyDefs.length > 3) {
    let eCol = BH.cols - 1, er = 2;
    for (const d of enemyDefs) {
      const t = unitStats({ key: d.key });
      battle.stacks.push({
        side: "enemy", key: d.key,
        maxPool: d.hpPool, hpPool: d.hpPool,
        col: eCol, row: er, speed: t.speed,
        moved: false, acted: false, retaliated: false,
        vx: 0, vy: 0,
      });
      er++;
      if (er > 6) { er = 2; eCol = BH.cols - 2; }
    }
  } else {
    const rowsArr = enemyDefs.length === 1 ? [3] : enemyDefs.length === 2 ? [2, 4] : [1, 3, 5];
    enemyDefs.forEach((d, i) => {
      const t = unitStats({ key: d.key });
      battle.stacks.push({
        side: "enemy", key: d.key,
        maxPool: d.hpPool, hpPool: d.hpPool,
        col: BH.cols - 1, row: rowsArr[i], speed: t.speed,
        moved: false, acted: false, retaliated: false,
        vx: 0, vy: 0,
      });
    });
  }
  for (const st of battle.stacks) {
    const c = hexCenter(st.col, st.row);
    st.vx = c.x;
    st.vy = c.y;
  }
  battle.enemy = battle.stacks.find((s) => s.side === "enemy");
  battle.hero = battle.stacks.filter((s) => s.side === "hero");

  document.getElementById("battleLog").innerHTML = "";
  const firstName = unitStats({ key: enemyDefs[0].key }).name;
  addLog("⚔️ Раунд 1. " + firstName + " (всего ×" + totalCount + ") атакуют!" +
    (kind !== "pvp" && factor > 1.5 ? " Враг подрос, пока шли дни..." : ""));
  addLog(battle.pvp
    ? "⚔️ Бой игроков! Сначала ходит " + players[battle.atkIdx].name + ", потом " + players[battle.defIdx].name + "."
    : "Щёлкни по врагу — отряд сам подойдёт и ударит. Или по зелёной клетке — просто перейдёт. Ходишь = сходил, потом ходит враг.");
  selectStack(battle.hero.find(stackAlive) || null);
  battleLoopStart();
  updateBattleButtons();
  document.getElementById("battleScreen").style.display = "flex";
  if (MODE === "net-host") netSendBattle(); // лёгкий пакет: только бой
}

// удар: mult — множитель (лучник в упор бьёт слабее), melee — можно контратаковать
function strike(att, def, mult, melee) {
  const aU = unitStats(att), dU = unitStats(def);
  const aCnt = Math.max(1, Math.ceil(att.hpPool / aU.hp));
  const dmg = Math.max(
    1,
    Math.round(aU.atk * aCnt * mult * (0.8 + Math.random() * 0.4)) - dU.def * 2
  );
  def.hpPool -= dmg;
  addLog(aU.icon + " " + aU.name + (melee ? " бьёт " : " стреляет по ") + dU.name + " — " + dmg + " урона!");
  if (def.hpPool <= 0) {
    def.hpPool = 0;
    addLog("💀 Отряд " + dU.name + " уничтожен!");
  } else if (melee && !def.retaliated) {
    // контратака — один раз за раунд
    def.retaliated = true;
    const dCnt = Math.ceil(def.hpPool / dU.hp);
    const dmg2 = Math.max(
      1,
      Math.round(dU.atk * dCnt * (0.8 + Math.random() * 0.4)) - aU.def * 2
    );
    att.hpPool -= dmg2;
    addLog("↩️ Контратака " + dU.name + " — " + dmg2 + " урона!");
    if (att.hpPool <= 0) {
      att.hpPool = 0;
      addLog("💀 Отряд " + aU.name + " уничтожен контратакой!");
    }
  }
  if (MODE === "net-host") netSendBattle(); // лёгкий пакет: только бой
  checkBattleEnd();
}

// игрок выбрал целью врага
function tryAttack(sel, def) {
  if (sel.acted || sel.moving || battle.over) return;
  const u = unitStats(sel);
  const adj = hexDist(sel, def) === 1;
  const adjacentEnemy = battle.stacks.some(
    (s) => stackAlive(s) && s.side !== sel.side && hexDist(sel, s) === 1
  );

  if (adj) {
    // враг рядом: лучник бьёт в упор слабее, остальные — обычно
    strike(sel, def, u.ranged ? 0.5 : 1, true);
    finishStackAction(sel);
  } else if (u.ranged && !adjacentEnemy) {
    // выстрел издалека
    strike(sel, def, 1, false);
    finishStackAction(sel);
  } else {
    // подойти к врагу и ударить
    if (sel.moved) {
      addLog("Слишком далеко — этот отряд уже сходил!");
      return;
    }
    if (!sel.reach) sel.reach = computeReach(sel);
    let bestPath = null, bestD = 1e9;
    for (const nb of hexNeighbors(def.col, def.row)) {
      const k = nb.col + "," + nb.row;
      if (occupied(nb) || !sel.reach.has(k)) continue;
      const d = hexDist(sel, nb);
      if (d < bestD) { bestD = d; bestPath = sel.reach.get(k); }
    }
    if (bestPath === null) {
      addLog("Не дотянуться до врага в этот ход!");
      return;
    }
    walkAlong(sel, bestPath, () => {
      strike(sel, def, 1, true);
      finishStackAction(sel);
    });
  }
}

function finishStackAction(st) {
  st.acted = true;
  st.moved = true;
  // сразу выбираем следующий отряд текущей стороны, чтобы не тыкать вручную
  const side = battle.turnSide || "hero";
  const next = battle.stacks.find((s) => s.side === side && stackAlive(s) && !s.acted);
  selectStack(next || null);
  checkPhaseEnd();
}

// победа/поражение?
function checkBattleEnd() {
  if (!battle || battle.over) return;
  const heroAlive = battle.stacks.some((s) => s.side === "hero" && stackAlive(s));
  const enemyAlive = battle.stacks.some((s) => s.side === "enemy" && stackAlive(s));
  if (!enemyAlive) battle.over = "win";
  else if (!heroAlive) battle.over = "lose";
  if (battle.over) {
    battle.phase = "over";
    finishBattle();
  }
}

// конец фазы стороны: в PvP ход переходит человеку-сопернику,
// в обычных боях — ИИ врага
function checkPhaseEnd() {
  if (!battle || battle.over) return;
  const side = battle.turnSide || "hero";
  const any = battle.stacks.some((s) => s.side === side && stackAlive(s) && !s.acted);
  if (any) return;
  if (battle.pvp) {
    const other = side === "hero" ? "enemy" : "hero";
    const otherAny = battle.stacks.some((s) => s.side === other && stackAlive(s) && !s.acted);
    if (otherAny) beginSidePhase(other);
    else setTimeout(startNewRound, 400);
  } else if (side === "hero") {
    setTimeout(beginEnemyPhase, 400);
  }
}

// фаза переходит к человеческой стороне (PvP)
function beginSidePhase(side) {
  battle.phase = side;
  battle.turnSide = side;
  battle.selected = null;
  selectStack(battle.stacks.find((s) => s.side === side && stackAlive(s) && !s.acted) || null);
  updateBattleButtons();
  if (MODE === "net-host") netSendBattle();
}

// ход врага (ИИ): идёт к ближайшему отряду героя и бьёт
function beginEnemyPhase() {
  if (!battle || battle.over) return;
  battle.phase = "enemy";
  battle.turnSide = "enemy";
  battle.selected = null;
  updateBattleButtons();
  if (MODE === "net-host") netSendBattle();
  enemyTurn();
}

function enemyTurn() {
  if (!battle || battle.over) return;
  const st = battle.stacks.find((s) => s.side === "enemy" && stackAlive(s) && !s.acted);
  if (!st) { setTimeout(startNewRound, 400); return; }

  const targets = battle.stacks.filter((s) => s.side === "hero" && stackAlive(s));
  if (!targets.length) return;
  targets.sort((a, b) => hexDist(st, a) - hexDist(st, b));
  const tgt = targets[0];

  const strikeNow = () => {
    strike(st, tgt, 1, true);
    st.acted = true;
    setTimeout(enemyTurn, 350);
  };

  const u = unitStats(st);
  // стрелок: бьёт издалека, если никто не подошёл вплотную
  const heroAdjacent = battle.stacks.some(
    (s) => stackAlive(s) && s.side === "hero" && hexDist(st, s) === 1
  );
  if (u.ranged && !heroAdjacent) {
    strike(st, tgt, 1, false);
    st.acted = true;
    setTimeout(enemyTurn, 350);
    return;
  }

  if (hexDist(st, tgt) === 1) { strikeNow(); return; }

  // идём к цели: среди доступных клеток выбираем ближайшую к ней
  const reach = computeReach(st);
  let bestKey = null, bestD = 1e9;
  for (const [k] of reach) {
    const [c, r] = k.split(",").map(Number);
    if (occupied({ col: c, row: r })) continue; // не наступаем на своих
    const d = hexDist({ col: c, row: r }, tgt);
    if (d < bestD) { bestD = d; bestKey = k; }
  }
  if (bestKey === null) {
    st.acted = true;
    setTimeout(enemyTurn, 200);
    return;
  }
  const path = reach.get(bestKey);
  walkAlong(st, path, () => {
    st.moved = true;
    if (hexDist(st, tgt) === 1 && stackAlive(tgt)) strikeNow();
    else {
      st.acted = true;
      setTimeout(enemyTurn, 300);
    }
  });
}

// новый раунд
function startNewRound() {
  if (!battle || battle.over) return;
  battle.round++;
  for (const st of battle.stacks) {
    st.acted = false;
    st.moved = false;
    st.retaliated = false;
  }
  addLog("— Раунд " + battle.round + " —");
  battle.phase = "hero";
  battle.turnSide = "hero";
  selectStack(battle.stacks.find((s) => s.side === "hero" && stackAlive(s)) || null);
  updateBattleButtons();
  if (MODE === "net-host") netSendBattle();
}

// ---------- ЗВУКИ ПОБЕДЫ (синтезируются кодом, без файлов) ----------
function playFanfare(short) {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const start = ac.currentTime;
    // мажорная фанфара: до-ми-соль-до...
    const notes = short
      ? [523.25, 659.25, 783.99, 1046.5]
      : [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "sawtooth";
      o.frequency.value = f;
      const t = start + i * (short ? 0.13 : 0.18);
      const dur = i === notes.length - 1 ? (short ? 1.0 : 1.8) : 0.32;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
    // аккорд-подложка (до-мажор)
    [130.81, 164.81, 196.0].forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t = start + (short ? 0.4 : 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 2.4);
    });
    // тимпан!
    if (!short) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(130, start);
      o.frequency.exponentialRampToValueAtTime(45, start + 0.5);
      g.gain.setValueAtTime(0.5, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.7);
      o.connect(g).connect(ac.destination);
      o.start(start);
      o.stop(start + 0.8);
    }
  } catch (e) { /* звук не критичен */ }
}

function showWinScreen(winner) {
  const title = document.getElementById("winTitle");
  const sub = document.getElementById("winSub");
  if (winner === "ТЬМА") {
    title.textContent = "👑 ТЬМА ПОБЕДИЛА!";
    sub.textContent = "Замок Гриндейл пал. Тьма торжествует! 👑👑";
  } else {
    title.textContent = "YOU WIN!";
    sub.textContent = "Замок Тьмы пал. Свет победил! 👑👑";
  }
  document.getElementById("winScreen").style.display = "flex";
}
document.getElementById("winBtn").addEventListener("click", () => {
  document.getElementById("winScreen").style.display = "none";
});

// итоги боя
function finishBattle() {
  if (battle.over === "win") {
    if (battle.kind === "pvp") {
      // выжившие остаются у атакующего
      for (const st of battle.hero) {
        hero.army[st.key] = stackAlive(st) ? Math.ceil(st.hpPool / UNITS[st.key].hp) : 0;
      }
      // защитник теряет армию и отправляется домой
      const defP = players[battle.defIdx];
      for (const k in defP.hero.army) defP.hero.army[k] = 0;
      bumpHome(battle.defIdx);
      // атакующий занимает клетку
      hero.x = battle.tileX;
      hero.y = battle.tileY;
      revealAround(hero.x, hero.y);
      hero.movesLeft = Math.max(0, hero.movesLeft - battle.moveCost);
      addLog("⚔️ " + defP.name + " разбит! Герой отправлен домой.");
    } else {
      gold += battle.reward;
      // потери армии героя
      for (const st of battle.hero) {
        hero.army[st.key] = stackAlive(st) ? Math.ceil(st.hpPool / UNITS[st.key].hp) : 0;
      }
      const x = battle.tileX, y = battle.tileY;
      if (battle.kind === "camp") {
        // лагерь исчезает с карты
        MAP[y] = MAP[y].slice(0, x) + "g" + MAP[y].slice(x + 1);
        enemyCamps.delete(battle.campKey);
      } else if (battle.kind === "home") {
        // Гриндейл захвачен Тьмой!
        homeGuard.captured = true;
      } else {
        // Замок Тьмы захвачен!
        darkCastle.owned = true;
      }
      // герой занимает клетку, тратит шаги
      hero.x = x;
      hero.y = y;
      revealAround(x, y);
      hero.movesLeft = Math.max(0, hero.movesLeft - battle.moveCost);
      addLog("🏆 ПОБЕДА! Трофеи: +" + battle.reward + " золота!");
      if (battle.kind === "dark") {
        addLog("👑👑 ЗАМОК ТЬМЫ ПАЛ! Флаг Рассвета взмывает над башнями. Свет победил!");
        playFanfare(false);
        setTimeout(() => showWinScreen("СВЕТ"), 600); // эпичный экран YOU WIN
      } else if (battle.kind === "home") {
        addLog("👑👑 ЗАМОК ГРИНДЕЙЛ ПАЛ! Тьма торжествует!");
        playFanfare(false);
        setTimeout(() => showWinScreen("ТЬМА"), 600);
      } else {
        playFanfare(true); // короткая фанфара за обычную победу
      }
    }
  } else {
    // армия разбита
    if (battle.kind === "camp") {
      const camp = enemyCamps.get(battle.campKey);
      if (camp) for (const st of camp.stacks) st.hpPool = st.maxPool;
    } else if (battle.kind === "home") {
      for (const st of homeGuard.guards) st.hpPool = st.maxPool;
    } else if (battle.kind === "pvp") {
      // выжившие остаются у защитника
      const defP = players[battle.defIdx];
      for (const st of battle.stacks) {
        if (st.side === "enemy") {
          defP.hero.army[st.key] = stackAlive(st) ? Math.ceil(st.hpPool / UNITS[st.key].hp) : 0;
        }
      }
    } else {
      for (const st of darkCastle.guards) st.hpPool = st.maxPool;
    }
    // атакующий без армии — домой
    returnHome(cur);
    addLog("💀 Поражение... Герой спасся домой. Армия потеряна.");
  }
  updateHUD();
  updateBattleButtons();
  if (MODE === "net-host") broadcastState();
}

function closeBattle() {
  document.getElementById("battleScreen").style.display = "none";
  battle = null;
}

function updateBattleButtons() {
  const waitBtn = document.getElementById("waitBtn");
  const retreatBtn = document.getElementById("retreatBtn");
  if (!battle) return;
  if (battle.over) {
    waitBtn.textContent = "✅ Продолжить";
    retreatBtn.style.display = "none";
  } else {
    waitBtn.textContent =
      battle.phase === "hero" ? "⏭ Пропустить ход отряда"
      : battle.pvp ? "😈 Ход: " + players[battle.defIdx].name
      : "😈 Ход врага...";
    retreatBtn.style.display = "";
  }
}

// ---------- ОТРИСОВКА ПОЛЯ БОЯ ----------
let battleRaf = null;
function battleLoopStart() {
  if (battleRaf) return;
  const loop = (t) => {
    if (!battle) { battleRaf = null; return; }
    drawBattle(t || 0);
    battleRaf = requestAnimationFrame(loop);
  };
  battleRaf = requestAnimationFrame(loop);
}

function drawHexagon(cx, cy, s) {
  bctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const x = cx + s * Math.cos(a);
    const y = cy + s * Math.sin(a);
    if (i === 0) bctx.moveTo(x, y);
    else bctx.lineTo(x, y);
  }
  bctx.closePath();
}

function drawBattle(time) {
  // фон поля
  const bg = bctx.createLinearGradient(0, 0, 0, battleCanvas.height);
  bg.addColorStop(0, "#2a2338");
  bg.addColorStop(1, "#191425");
  bctx.fillStyle = bg;
  bctx.fillRect(0, 0, battleCanvas.width, battleCanvas.height);

  const sel = battle.selected;

  // гексы
  for (let r = 0; r < BH.rows; r++) {
    for (let c = 0; c < BH.cols; c++) {
      const ce = hexCenter(c, r);
      drawHexagon(ce.x, ce.y, BH.size - 2);
      let fill = "rgba(255,255,255,0.04)";
      if (sel && sel.reach && sel.reach.has(c + "," + r)) fill = "rgba(126,220,120,0.28)";
      bctx.fillStyle = fill;
      bctx.fill();
      bctx.strokeStyle = "rgba(255,255,255,0.16)";
      bctx.stroke();
      if (battle.hover && battle.hover.col === c && battle.hover.row === r) {
        bctx.strokeStyle = "rgba(255,255,255,0.55)";
        bctx.stroke();
      }
    }
  }

  // шапка: раунд и чей ход
  bctx.fillStyle = "#ffd54a";
  bctx.font = "bold 14px Georgia";
  bctx.textAlign = "left";
  bctx.textBaseline = "top";
  bctx.fillText("Раунд " + battle.round, 12, 8);
  bctx.textAlign = "right";
  if (battle.over) {
    bctx.fillStyle = battle.over === "win" ? "#8fe08f" : "#f08a8a";
    bctx.fillText(battle.over === "win" ? "🏆 Победа!" : "💀 Поражение...", battleCanvas.width - 12, 8);
  } else if (battle.pvp) {
    const nm = battle.phase === "hero" ? players[battle.atkIdx].name : players[battle.defIdx].name;
    bctx.fillStyle = battle.phase === "hero" ? "#8fe08f" : "#f08a8a";
    bctx.fillText("Ход: " + nm, battleCanvas.width - 12, 8);
  } else {
    bctx.fillStyle = battle.phase === "hero" ? "#8fe08f" : "#f08a8a";
    bctx.fillText(battle.phase === "hero" ? "Твой ход" : "Ход врага...", battleCanvas.width - 12, 8);
  }

  // отряды
  for (const st of battle.stacks) {
    if (!stackAlive(st)) continue;
    const ce = hexCenter(st.col, st.row);
    // плавное движение (визуальная позиция догоняет логическую)
    st.vx += (ce.x - st.vx) * 0.3;
    st.vy += (ce.y - st.vy) * 0.3;

    const isSel = st === sel;
    if (isSel) {
      drawHexagon(ce.x, ce.y, BH.size - 4);
      bctx.strokeStyle = "#ffd54a";
      bctx.lineWidth = 2.5;
      bctx.stroke();
      bctx.lineWidth = 1;
    }
    const bob = isSel ? Math.sin(time / 200) * 2 : 0;
    drawUnitFigure(bctx, st.key, st.vx, st.vy - 4 + bob, 0.62);

    // табличка с числом бойцов
    const cnt = Math.ceil(st.hpPool / unitStats(st).hp);
    bctx.fillStyle = st.acted ? "rgba(90,90,110,0.95)" : "rgba(30,30,50,0.95)";
    bctx.beginPath();
    bctx.arc(st.vx, st.vy + 16, 11, 0, Math.PI * 2);
    bctx.fill();
    bctx.fillStyle = "#fff";
    bctx.font = "bold 10px sans-serif";
    bctx.textAlign = "center";
    bctx.textBaseline = "middle";
    bctx.fillText("×" + cnt, st.vx, st.vy + 16);
  }
}

// ---------- КЛИКИ И КНОПКИ БОЯ ----------
battleCanvas.addEventListener("click", (e) => {
  if (!battle || battle.over) return;
  const h = pixelToHex(e.offsetX, e.offsetY);
  if (!h) return;
  if (MODE === "net-guest") {
    // гость шлёт намерение хосту (хост сам проверит, чья сторона ходит)
    sendIntent({ kind: "battleClick", col: h.col, row: h.row });
    return;
  }
  handleBattleClick(h.col, h.row);
});

// сторона, которой сейчас можно кликать мышью (null — клики запрещены)
function activeBattleSide() {
  if (!battle || battle.over) return null;
  if (battle.pvp) {
    // обе стороны человеческие — управляет та, чья фаза
    return battle.phase === "hero" || battle.phase === "enemy" ? battle.phase : null;
  }
  return battle.phase === "hero" ? "hero" : null;
}

// логика клика по полю боя (используется и запросами гостя по сети)
function handleBattleClick(col, row) {
  const side = activeBattleSide();
  if (!side) return;
  const h = { col, row };
  const target = stackAt(h);
  const sel = battle.selected;
  // выбрали свой отряд
  if (target && target.side === side && !target.acted && target !== sel) {
    selectStack(target);
    return;
  }
  if (!sel) return;
  // атака врага
  if (target && target.side !== side) {
    tryAttack(sel, target);
    return;
  }
  // ходьба на свободную клетку = отряд сходил
  if (!target && !sel.moved && sel.reach && sel.reach.has(col + "," + row)) {
    const path = sel.reach.get(col + "," + row);
    walkAlong(sel, path, () => {
      finishStackAction(sel);
    });
  }
}
battleCanvas.addEventListener("mousemove", (e) => {
  if (!battle) return;
  battle.hover = pixelToHex(e.offsetX, e.offsetY);
});
battleCanvas.addEventListener("mouseleave", () => {
  if (battle) battle.hover = null;
});

document.getElementById("waitBtn").addEventListener("click", () => {
  if (MODE === "net-guest") { sendIntent({ kind: "battleWait" }); return; }
  waitAction();
});
document.getElementById("retreatBtn").addEventListener("click", () => {
  if (MODE === "net-guest") { sendIntent({ kind: "battleRetreat" }); return; }
  if (battle) {
    closeBattle();
    if (MODE === "net-host") broadcastState();
  }
});

// пропуск хода отряда текущей человеческой стороны
function waitAction() {
  if (!battle || battle.over) { if (battle) closeBattle(); return; }
  const side = activeBattleSide();
  if (!side) return;
  // если ничего не выбрано — пропускаем первый доступный отряд стороны
  if (!battle.selected) {
    selectStack(battle.stacks.find((s) => s.side === side && stackAlive(s) && !s.acted));
  }
  if (battle.selected) {
    battle.selected.acted = true;
    selectStack(null);
    checkPhaseEnd();
  }
}
document.getElementById("retreatBtn").addEventListener("click", () => {
  if (battle) closeBattle();
});

// =====================================================
//                     РИСОВАНИЕ
// =====================================================

function drawGrassTile(px, py, x, y) {
  const dark = world === 1;
  ctx.fillStyle = dark ? "#453d58" : "#679e3c";
  ctx.fillRect(px, py, TILE, TILE);
  for (let i = 0; i < 4; i++) {
    const rx = px + hash(x, y, i) * (TILE - 8);
    const ry = py + hash(x, y, i + 10) * (TILE - 8);
    ctx.fillStyle = hash(x, y, i + 20) > 0.5
      ? "rgba(255,255,255,0.05)"
      : "rgba(0,0,0,0.08)";
    ctx.fillRect(rx, ry, 6, 4);
  }
  ctx.strokeStyle = dark ? "rgba(90,70,130,0.6)" : "rgba(40,80,20,0.5)";
  for (let i = 0; i < 3; i++) {
    const rx = px + 6 + hash(x, y, i + 30) * (TILE - 12);
    const ry = py + 8 + hash(x, y, i + 40) * (TILE - 14);
    ctx.beginPath();
    ctx.moveTo(rx, ry + 4);
    ctx.lineTo(rx + 2, ry - 3);
    ctx.stroke();
  }
}

function drawTree(px, py, ox, oy, size) {
  const dark = world === 1;
  const bx = px + ox, by = py + oy;
  ctx.fillStyle = dark ? "#2c2038" : "#6b4a2a";
  ctx.fillRect(bx - 2, by + size * 0.4, 4, size * 0.35);
  for (let i = 0; i < 3; i++) {
    const ly = by - size * 0.15 + i * size * 0.28;
    const lw = size * (0.42 - i * 0.09);
    ctx.fillStyle = dark
      ? (i % 2 === 0 ? "#332a44" : "#3d3352")
      : (i % 2 === 0 ? "#2c6326" : "#337530");
    ctx.beginPath();
    ctx.moveTo(bx, ly - size * 0.32);
    ctx.lineTo(bx - lw, ly + size * 0.12);
    ctx.lineTo(bx + lw, ly + size * 0.12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawForestTile(px, py, x, y) {
  ctx.fillStyle = world === 1 ? "#37304a" : "#4c7d2e";
  ctx.fillRect(px, py, TILE, TILE);
  drawTree(px, py, 14, 20, 26);
  drawTree(px, py, 32, 26, 20);
  drawTree(px, py, 24, 14, 18);
}

function drawMountainTile(px, py, x, y) {
  const dark = world === 1;
  ctx.fillStyle = dark ? "#4e4a5c" : "#8d8d8d";
  ctx.fillRect(px, py, TILE, TILE);
  const peakX = px + 24 + (hash(x, y, 1) - 0.5) * 8;
  const peakY = py + 6;
  const baseY = py + TILE - 4;
  ctx.fillStyle = dark ? "#5c586c" : "#9aa0a6";
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(px + 4, baseY);
  ctx.lineTo(px + TILE - 4, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark ? "#3e3a4c" : "#6f7378";
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(peakX, baseY);
  ctx.lineTo(px + TILE - 4, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark ? "#8a83a0" : "#f4f6f8";
  ctx.beginPath();
  ctx.moveTo(peakX, peakY);
  ctx.lineTo(peakX - 8, peakY + 12);
  ctx.lineTo(peakX - 3, peakY + 10);
  ctx.lineTo(peakX + 2, peakY + 13);
  ctx.lineTo(peakX + 8, peakY + 12);
  ctx.closePath();
  ctx.fill();
}

function drawWaterTile(px, py, x, y, time) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  if (world === 1) {
    grad.addColorStop(0, "#4a3a6e"); // мёртвое болото
    grad.addColorStop(1, "#2e2450");
  } else {
    grad.addColorStop(0, "#4a86c8");
    grad.addColorStop(1, "#2e5f9e");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 2; i++) {
    const wy = py + 12 + i * 18 + Math.sin(time / 700 + x * 1.3 + y + i * 2) * 3;
    ctx.beginPath();
    for (let s = 0; s <= TILE; s += 6) {
      const wx = px + s;
      const dy = Math.sin((time / 400) + (wx / 9) + i * 2 + y) * 1.5;
      if (s === 0) ctx.moveTo(wx, wy + dy);
      else ctx.lineTo(wx, wy + dy);
    }
    ctx.stroke();
  }
}

function drawGoldTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  ctx.fillStyle = "#b8860b";
  ctx.beginPath();
  ctx.ellipse(px + 24, py + 32, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd54a";
  ctx.beginPath();
  ctx.ellipse(px + 24, py + 29, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e6b422";
  ctx.beginPath();
  ctx.ellipse(px + 18, py + 25, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.ellipse(px + 29, py + 26, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const sparkle = 0.5 + Math.sin(time / 300) * 0.5;
  ctx.strokeStyle = "rgba(255,255,255," + (0.3 + sparkle * 0.5) + ")";
  ctx.beginPath();
  ctx.moveTo(px + 19, py + 13);
  ctx.lineTo(px + 29, py + 23);
  ctx.moveTo(px + 29, py + 13);
  ctx.lineTo(px + 19, py + 23);
  ctx.stroke();
}

// --------- ГОРОД НА КАРТЕ ---------
function drawTownTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // стена города
  ctx.fillStyle = "#d8d3c8";
  ctx.fillRect(px + 6, py + 24, TILE - 12, TILE - 8);
  // зубцы стены
  ctx.fillStyle = "#d8d3c8";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 9, py + 20, 5, 6);
  // ворота
  ctx.fillStyle = "#5a4028";
  ctx.beginPath();
  ctx.arc(px + 24, py + 42, 7, Math.PI, 0);
  ctx.fillRect(px + 17, py + 42, 14, 6);
  ctx.fill();
  // две боковые башни
  ctx.fillStyle = "#c9c2b4";
  ctx.fillRect(px + 4, py + 12, 10, TILE - 14);
  ctx.fillRect(px + TILE - 14, py + 12, 10, TILE - 14);
  // красные крыши башен
  ctx.fillStyle = "#a83a2e";
  ctx.beginPath();
  ctx.moveTo(px + 2, py + 13); ctx.lineTo(px + 9, py + 4); ctx.lineTo(px + 16, py + 13);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px + TILE - 16, py + 13); ctx.lineTo(px + TILE - 9, py + 4); ctx.lineTo(px + TILE - 2, py + 13);
  ctx.closePath();
  ctx.fill();
  // центральная башня
  ctx.fillStyle = "#e2ddd2";
  ctx.fillRect(px + 18, py + 2, 12, 24);
  ctx.fillStyle = "#a83a2e";
  ctx.beginPath();
  ctx.moveTo(px + 16, py + 4); ctx.lineTo(px + 24, py - 5); ctx.lineTo(px + 32, py + 4);
  ctx.closePath();
  ctx.fill();
}

// --------- РАТУША НА КАРТЕ ---------
function drawRatushaTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // каменные стены
  ctx.fillStyle = "#cfc9bc";
  ctx.fillRect(px + 8, py + 20, TILE - 16, TILE - 8);
  ctx.fillStyle = "#b5ae9f"; // тень снизу
  ctx.fillRect(px + 8, py + 40, TILE - 16, 8);
  // дверей и окон
  ctx.fillStyle = "#5a4028";
  ctx.fillRect(px + 21, py + 32, 7, 12);
  ctx.fillStyle = "#7a8699";
  ctx.fillRect(px + 12, py + 26, 5, 5);
  ctx.fillRect(px + 31, py + 26, 5, 5);
  // золотая крыша
  ctx.fillStyle = "#c9a227";
  ctx.beginPath();
  ctx.moveTo(px + 5, py + 21);
  ctx.lineTo(px + 24, py + 4);
  ctx.lineTo(px + 43, py + 21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a3831c"; // тень на крыше
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 4);
  ctx.lineTo(px + 43, py + 21);
  ctx.lineTo(px + 24, py + 21);
  ctx.closePath();
  ctx.fill();
  // золотая монета на фронтоне
  ctx.fillStyle = "#ffd54a";
  ctx.beginPath();
  ctx.arc(px + 24, py + 15, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a3831c";
  ctx.lineWidth = 1;
  ctx.stroke();
}

// --------- ЛАГЕРЬ РАЗБОЙНИКОВ НА КАРТЕ ---------
function drawEnemyTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // палатка
  ctx.fillStyle = "#8a5a3a";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 10);
  ctx.lineTo(px + 7, py + 42);
  ctx.lineTo(px + 41, py + 42);
  ctx.closePath();
  ctx.fill();
  // тёмная сторона палатки
  ctx.fillStyle = "#6a4428";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 10);
  ctx.lineTo(px + 41, py + 42);
  ctx.lineTo(px + 24, py + 42);
  ctx.closePath();
  ctx.fill();
  // вход
  ctx.fillStyle = "#241408";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 22);
  ctx.lineTo(px + 17, py + 42);
  ctx.lineTo(px + 31, py + 42);
  ctx.closePath();
  ctx.fill();
  // череп над палаткой
  ctx.fillStyle = "#d9d4c7";
  ctx.beginPath();
  ctx.arc(px + 24, py + 6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1622";
  ctx.beginPath();
  ctx.arc(px + 22.5, py + 5, 1.2, 0, Math.PI * 2);
  ctx.arc(px + 25.5, py + 5, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // табличка с числом отряда
  const camp = enemyCamps.get(x + "," + y);
  if (camp) {
    const count = camp.stacks.reduce(
      (n, s) => n + Math.ceil(s.hpPool / ENEMY_TYPES[s.key].hp), 0
    );
    ctx.fillStyle = "rgba(139, 26, 26, 0.95)";
    ctx.beginPath();
    ctx.arc(px + 39, py + 39, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×" + count, px + 39, py + 40);
  }
}

// --------- ЗАМОК ТЬМЫ НА КАРТЕ ---------
function drawDarkCastleTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // мрачные стены
  ctx.fillStyle = "#3a3548";
  ctx.fillRect(px + 5, py + 22, TILE - 10, TILE - 8);
  // зубцы
  ctx.fillStyle = "#3a3548";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 9, py + 18, 5, 6);
  // ворота с аркой
  ctx.fillStyle = "#17121f";
  ctx.beginPath();
  ctx.arc(px + 24, py + 42, 8, Math.PI, 0);
  ctx.fillRect(px + 16, py + 42, 16, 6);
  ctx.fill();
  // красный огонёк над воротами
  const glow = 0.5 + Math.sin(time / 400) * 0.5;
  ctx.fillStyle = "rgba(200, 40, 40," + (0.5 + glow * 0.5) + ")";
  ctx.beginPath();
  ctx.arc(px + 24, py + 30, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // башни — ровные, без колпаков, с красными огнями на вершинах
  ctx.fillStyle = "#2c2838";
  ctx.fillRect(px + 3, py + 10, 11, TILE - 12);
  ctx.fillRect(px + TILE - 14, py + 10, 11, TILE - 12);
  // центральная башня выше всех
  ctx.fillStyle = "#241f30";
  ctx.fillRect(px + 18, py + 0, 12, 24);
  // красные огни на вершинах башен
  ctx.fillStyle = "rgba(200, 40, 40," + (0.5 + glow * 0.5) + ")";
  ctx.beginPath();
  ctx.arc(px + 8.5, py + 9, 2, 0, Math.PI * 2);
  ctx.arc(px + TILE - 8.5, py + 9, 2, 0, Math.PI * 2);
  ctx.arc(px + 24, py - 1, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // маркер: пульсирующее сияние над замком — его видно издалека
  const pulse = 0.5 + Math.sin(time / 350) * 0.5;
  ctx.strokeStyle = "rgba(200, 120, 255," + (0.35 + pulse * 0.4) + ")";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px + 24, py + 16, 16 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(200, 120, 255," + (0.5 + pulse * 0.5) + ")";
  ctx.font = "16px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("☠", px + 24, py + 16);
  ctx.lineWidth = 1;
  // табличка с числом гарнизона
  if (!darkCastle.owned) {
    const count = darkCastle.guards.reduce(
      (n, s) => n + Math.ceil(s.hpPool / ENEMY_TYPES[s.key].hp), 0
    );
    ctx.fillStyle = "rgba(93, 58, 142, 0.95)";
    ctx.beginPath();
    ctx.arc(px + 39, py + 39, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×" + count, px + 39, py + 40);
  }
}

// --------- ТЕЛЕПОРТ ---------
function drawPortalTile(px, py, time) {
  drawGrassTile(px, py, Math.floor(px / TILE), Math.floor(py / TILE));
  // тёмное кольцо портала
  ctx.fillStyle = "#1a1226";
  ctx.beginPath();
  ctx.ellipse(px + 24, py + 26, 16, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // вихрь — вращающиеся дуги
  for (let i = 0; i < 3; i++) {
    const a = time / 300 + (i * Math.PI * 2) / 3;
    ctx.strokeStyle = i === 0 ? "#c8a0ff" : i === 1 ? "#8a5fd0" : "#5d3a8e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px + 24, py + 26, 11 - i * 3, a, a + Math.PI * 0.9);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  // искры вокруг
  const spark = 0.5 + Math.sin(time / 200) * 0.5;
  ctx.fillStyle = "rgba(230,200,255," + (0.3 + spark * 0.6) + ")";
  ctx.beginPath();
  ctx.arc(px + 24 + Math.cos(time / 350) * 15, py + 26 + Math.sin(time / 350) * 12, 2, 0, Math.PI * 2);
  ctx.fill();
}

// --------- ЛАГЕРЬ НЕЖИТИ (Тёмный мир) ---------
function drawSkeletonCampTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // тёмный обелиск
  ctx.fillStyle = "#2c2440";
  ctx.beginPath();
  ctx.moveTo(px + 16, py + 44);
  ctx.lineTo(px + 20, py + 8);
  ctx.lineTo(px + 28, py + 8);
  ctx.lineTo(px + 32, py + 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#221b34";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 44);
  ctx.lineTo(px + 28, py + 8);
  ctx.lineTo(px + 32, py + 44);
  ctx.closePath();
  ctx.fill();
  // светящаяся руна
  const glow = 0.5 + Math.sin(time / 300) * 0.5;
  ctx.fillStyle = "rgba(200, 120, 255," + (0.4 + glow * 0.6) + ")";
  ctx.font = "14px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("☠", px + 24, py + 24);
  // череп на вершине
  ctx.fillStyle = "#d9d4c7";
  ctx.beginPath();
  ctx.arc(px + 24, py + 6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1622";
  ctx.beginPath();
  ctx.arc(px + 22.5, py + 5, 1.2, 0, Math.PI * 2);
  ctx.arc(px + 25.5, py + 5, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // табличка с числом
  const camp = enemyCamps.get(x + "," + y);
  if (camp) {
    const count = camp.stacks.reduce(
      (n, s) => n + Math.ceil(s.hpPool / ENEMY_TYPES[s.key].hp), 0
    );
    ctx.fillStyle = "rgba(93, 58, 142, 0.95)";
    ctx.beginPath();
    ctx.arc(px + 39, py + 39, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("×" + count, px + 39, py + 40);
  }
}

// --------- ТЁМНАЯ РАТУША ---------
function drawDarkRatushaTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // тёмные стены
  ctx.fillStyle = "#3a3248";
  ctx.fillRect(px + 8, py + 20, TILE - 16, TILE - 8);
  ctx.fillStyle = "#2c2440";
  ctx.fillRect(px + 8, py + 40, TILE - 16, 8);
  // дверей и окон
  ctx.fillStyle = "#120d1c";
  ctx.fillRect(px + 21, py + 32, 7, 12);
  ctx.fillStyle = "#8a5fd0";
  ctx.fillRect(px + 12, py + 26, 5, 5);
  ctx.fillRect(px + 31, py + 26, 5, 5);
  // фиолетовая крыша
  ctx.fillStyle = "#5d3a8e";
  ctx.beginPath();
  ctx.moveTo(px + 5, py + 21);
  ctx.lineTo(px + 24, py + 4);
  ctx.lineTo(px + 43, py + 21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#452a6e";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 4);
  ctx.lineTo(px + 43, py + 21);
  ctx.lineTo(px + 24, py + 21);
  ctx.closePath();
  ctx.fill();
  // знак духа на фронтоне
  ctx.fillStyle = "#c8a0ff";
  ctx.beginPath();
  ctx.arc(px + 24, py + 15, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#452a6e";
  ctx.beginPath();
  ctx.arc(px + 22.5, py + 14, 1.3, 0, Math.PI * 2);
  ctx.arc(px + 25.5, py + 14, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

// --------- ШАХТЫ РЕСУРСОВ ---------
function drawMineBadge(px, py, owned) {
  if (owned) {
    ctx.fillStyle = "rgba(255,213,74,0.95)";
    ctx.beginPath();
    ctx.arc(px + 39, py + 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5a4028";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✓", px + 39, py + 9);
  }
}

function drawSawmillTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // штабель брёвен
  ctx.fillStyle = "#8a6a3a";
  ctx.fillRect(px + 10, py + 30, 20, 5);
  ctx.fillRect(px + 12, py + 24, 16, 5);
  ctx.fillStyle = "#6b4a2a";
  ctx.beginPath();
  ctx.arc(px + 10, py + 32, 2.5, 0, Math.PI * 2);
  ctx.arc(px + 30, py + 32, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // домик лесоруба
  ctx.fillStyle = "#a3814f";
  ctx.fillRect(px + 26, py + 18, 16, 14);
  ctx.fillStyle = "#7a5a34";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 19); ctx.lineTo(px + 34, py + 10); ctx.lineTo(px + 44, py + 19);
  ctx.closePath();
  ctx.fill();
  // пень с топором
  ctx.fillStyle = "#5a4028";
  ctx.fillRect(px + 6, py + 40, 6, 4);
  drawMineBadge(px, py, mines.wood);
}

function drawOreMineTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // вход в шахту
  ctx.fillStyle = "#7a7a82";
  ctx.fillRect(px + 12, py + 22, 24, 22);
  ctx.fillStyle = "#241a12";
  ctx.beginPath();
  ctx.arc(px + 24, py + 38, 8, Math.PI, 0);
  ctx.fillRect(px + 16, py + 38, 16, 6);
  ctx.fill();
  // балки над входом
  ctx.strokeStyle = "#6b4a2a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 15, py + 40); ctx.lineTo(px + 15, py + 28);
  ctx.moveTo(px + 33, py + 40); ctx.lineTo(px + 33, py + 28);
  ctx.moveTo(px + 14, py + 27); ctx.lineTo(px + 34, py + 27);
  ctx.stroke();
  // рудная тачка
  ctx.fillStyle = "#8a6a3a";
  ctx.fillRect(px + 4, py + 38, 10, 5);
  ctx.fillStyle = "#5a5a62";
  ctx.beginPath();
  ctx.arc(px + 6, py + 44, 2.5, 0, Math.PI * 2);
  ctx.arc(px + 12, py + 44, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  drawMineBadge(px, py, mines.ore);
}

function drawSilverMineTile(px, py, x, y, time) {
  drawGrassTile(px, py, x, y);
  // скала с серебряной жилой
  ctx.fillStyle = "#8a8a92";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 8);
  ctx.lineTo(px + 8, py + 44);
  ctx.lineTo(px + 40, py + 44);
  ctx.closePath();
  ctx.fill();
  // блестящая жила
  const spark = 0.5 + Math.sin(time / 250) * 0.5;
  ctx.strokeStyle = "rgba(230, 235, 245," + (0.55 + spark * 0.45) + ")";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 22, py + 40);
  ctx.lineTo(px + 26, py + 26);
  ctx.lineTo(px + 23, py + 16);
  ctx.stroke();
  ctx.lineWidth = 1;
  // блик-звёздочка
  ctx.fillStyle = "rgba(255,255,255," + (0.3 + spark * 0.6) + ")";
  ctx.beginPath();
  ctx.arc(px + 26, py + 26, 2, 0, Math.PI * 2);
  ctx.fill();
  drawMineBadge(px, py, mines.silver);
}

// рисуем фигуру героя (в хотсите/сети — обоих героев).
// h — объект {x,y,vx,vy}; skin — "light" | "dark"; tint — цвет метки под ногами
function drawHeroFigure(h, time, isMoving, skin, tint) {
  // плавная анимация: визуальная позиция догоняет логическую
  h.vx += (h.x - h.vx) * 0.25;
  h.vy += (h.y - h.vy) * 0.25;
  if (Math.abs(h.x - h.vx) < 0.01) h.vx = h.x;
  if (Math.abs(h.y - h.vy) < 0.01) h.vy = h.y;

  const cx = h.vx * TILE + TILE / 2;
  const cy = h.vy * TILE + TILE / 2;
  // при ходьбе покачивание сильнее и чаще
  const bob = Math.sin(time / (isMoving ? 160 : 350)) * (isMoving ? 2 : 1.5);
  const dk = skin === "dark";

  // метка цвета игрока под ногами (второй герой)
  if (tint) {
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 15, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ноги (шагают, когда герой идёт)
  const swing = isMoving ? Math.sin(time / 70) * 2.5 : 0;
  ctx.fillStyle = dk ? "#241a2e" : "#3a3a4a";
  ctx.fillRect(cx - 5, cy + 6 + bob + Math.max(0, swing), 4, 9 - Math.max(0, swing));
  ctx.fillRect(cx + 1, cy + 6 + bob + Math.max(0, -swing), 4, 9 - Math.max(0, -swing));

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 15, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // плащ: синий у Света, тёмно-фиолетовый у Тьмы
  ctx.fillStyle = dk ? "#4a1856" : "#3a5fc8";
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy + 12 + bob);
  ctx.lineTo(cx - 7, cy - 6 + bob);
  ctx.lineTo(cx + 7, cy - 6 + bob);
  ctx.lineTo(cx + 9, cy + 12 + bob);
  ctx.closePath();
  ctx.fill();

  // туника
  ctx.fillStyle = dk ? "#2e2438" : "#d8d8e0";
  ctx.fillRect(cx - 6, cy - 4 + bob, 12, 16);

  // голова (у Тьмы — бледная, с фиолетовым отливом)
  ctx.fillStyle = dk ? "#cfc0e0" : "#f0c8a0";
  ctx.beginPath();
  ctx.arc(cx, cy - 10 + bob, 6, 0, Math.PI * 2);
  ctx.fill();

  // корона: золотая у Света, чёрное железо с рубином у Тьмы
  ctx.fillStyle = dk ? "#3c3450" : "#ffd54a";
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 14 + bob);
  ctx.lineTo(cx - 7, cy - 19 + bob);
  ctx.lineTo(cx - 3.5, cy - 15.5 + bob);
  ctx.lineTo(cx, cy - 20 + bob);
  ctx.lineTo(cx + 3.5, cy - 15.5 + bob);
  ctx.lineTo(cx + 7, cy - 19 + bob);
  ctx.lineTo(cx + 7, cy - 14 + bob);
  ctx.closePath();
  ctx.fill();
  if (dk) {
    ctx.fillStyle = "#e8506a"; // светящийся камень в короне Тьмы
    ctx.beginPath();
    ctx.arc(cx, cy - 16.5 + bob, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // древко знамени
  ctx.strokeStyle = dk ? "#2e2438" : "#6b4a2a";
  ctx.beginPath();
  ctx.moveTo(cx + 10, cy + 12 + bob);
  ctx.lineTo(cx + 10, cy - 22 + bob);
  ctx.stroke();
  // знамя: алое у Света, тёмно-багровое у Тьмы
  ctx.fillStyle = dk ? "#8e1c3e" : "#c0392b";
  ctx.beginPath();
  ctx.moveTo(cx + 10, cy - 22 + bob);
  ctx.lineTo(cx + 24 + Math.sin(time / 300) * 2, cy - 19 + bob);
  ctx.lineTo(cx + 10, cy - 12 + bob);
  ctx.closePath();
  ctx.fill();
}

// всплывающее уведомление поверх карты (исчезает само)
let hintTimer = null;
function showHint(text) {
  const el = document.getElementById("hint");
  if (!el) return;
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

// скин короля по индексу игрока
function heroSkin(idx) {
  return players[idx] && players[idx].isDark ? "dark" : "light";
}

function drawHero(time) {
  // свой король: скин по СВОЕМУ игроку (у гостя это всегда Тьма, а не cur)
  drawHeroFigure(hero, time, moving, heroSkin(localIdx()), null);
}

// индекс «моего» игрока для экрана (в сети гость всегда видит Тьму)
function localIdx() {
  if (MODE === "net-guest") return 1;
  return cur;
}

// второй герой (соперник) — если он в этом мире и в разведанной области
function drawOtherHero(time) {
  if (MODE === "solo" || players.length < 2) return;
  const p = players[1 - localIdx()];
  if (!p || p.world !== world) return;
  if (!explored[world].has(p.hero.x + "," + p.hero.y)) return;
  drawHeroFigure(p.hero, time, false, heroSkin(1 - localIdx()),
    p.isDark ? "rgba(192,57,43,0.55)" : "rgba(255,213,74,0.5)");
}

function draw(time) {
  const { cost, from } = computeReachable();

  // земля
  for (let y = 0; y < MAP.length; y++) {
    for (let x = 0; x < MAP[y].length; x++) {
      const px = x * TILE, py = y * TILE;
      const t = MAP[y][x];
      if (t === "w") drawWaterTile(px, py, x, y, time);
      else if (t === "m") drawMountainTile(px, py, x, y);
      else if (t === "f") drawForestTile(px, py, x, y);
      else if (t === "T") drawTownTile(px, py, x, y, time);
      else if (t === "R") drawRatushaTile(px, py, x, y, time);
      else if (t === "D") drawDarkCastleTile(px, py, x, y, time);
      else if (t === "E") drawDarkRatushaTile(px, py, x, y, time);
      else if (t === "P") drawPortalTile(px, py, time);
      else if (t === "B" && enemyCamps.has(x + "," + y)) drawEnemyTile(px, py, x, y, time);
      else if (t === "K" && enemyCamps.has(x + "," + y)) drawSkeletonCampTile(px, py, x, y, time);
      else if (t === "L") drawSawmillTile(px, py, x, y, time);
      else if (t === "O") drawOreMineTile(px, py, x, y, time);
      else if (t === "S") drawSilverMineTile(px, py, x, y, time);
      else if (t === "G" && goldPiles.has(x + "," + y)) drawGoldTile(px, py, x, y, time);
      else drawGrassTile(px, py, x, y);

      // туман войны: неразведанные клетки скрыты
      if (!explored[world].has(x + "," + y)) {
        ctx.fillStyle = "#131020";
        ctx.fillRect(px, py, TILE, TILE);
        // лёгкие "облачка" тумана
        for (let i = 0; i < 3; i++) {
          const mx = px + hash(x, y, i + 50) * (TILE - 10);
          const my = py + hash(x, y, i + 60) * (TILE - 10);
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          ctx.beginPath();
          ctx.arc(mx, my, 5 + hash(x, y, i + 70) * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // виньетка — затемнение по краям карты, как в старых стратегиях
  const vg = ctx.createRadialGradient(480, 336, 280, 480, 336, 640);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.32)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // подсветка доступных клеток (в сети — только когда ход наш)
  if (!moving && !townOpen && localTurn()) {
    for (const key in cost) {
      if (key === hero.x + "," + hero.y) continue;
      const [x, y] = key.split(",").map(Number);
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = "rgba(255,213,74,0.13)";
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = "rgba(255,213,74,0.35)";
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    }

    // путь-подсказка под курсором
    if (hoverTile) {
      const key = hoverTile.x + "," + hoverTile.y;
      if (cost[key] !== undefined && key !== hero.x + "," + hero.y) {
        const path = buildPath(key, from);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        for (const step of path) {
          const mx = step.x * TILE + TILE / 2;
          const my = step.y * TILE + TILE / 2;
          ctx.beginPath();
          ctx.arc(mx, my, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2;
        ctx.strokeRect(hoverTile.x * TILE + 2, hoverTile.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.lineWidth = 1;
      }
    }
  }

  drawHero(time);
  drawOtherHero(time);
}

// идёт ли сейчас локальный ход (для подсветки/кликов в сетевом режиме)
function localTurn() {
  if (MODE === "solo" || MODE === "hot") return true;
  if (MODE === "net-host") return cur === 0;
  if (MODE === "net-guest") return cur === 1;
  return true;
}

// игровой цикл
function loop(time) {
  try {
    draw(time || 0);
  } catch (e) {
    const box = document.getElementById("errbox");
    box.style.display = "block";
    box.textContent = "Ошибка: " + e.message + "\n\n" + e.stack;
    return;
  }
  requestAnimationFrame(loop);
}

// =====================================================
//          СЕРИАЛИЗАЦИЯ (для сетевой игры)
// =====================================================

function serializeGuards(guards) {
  return guards.map((g) => ({ key: g.key, count0: g.count0, maxPool: g.maxPool, hpPool: g.hpPool }));
}

function serializeBattle() {
  return {
    kind: battle.kind, campKey: battle.campKey, moveCost: battle.moveCost,
    reward: battle.reward, tileX: battle.tileX, tileY: battle.tileY,
    round: battle.round, phase: battle.phase,
    pvp: battle.pvp, atkIdx: battle.atkIdx, defIdx: battle.defIdx,
    over: battle.over,
    log: Array.from(document.getElementById("battleLog").children).map((d) => d.textContent),
    stacks: battle.stacks.map((s) => ({
      side: s.side, key: s.key, maxPool: s.maxPool, hpPool: s.hpPool,
      col: s.col, row: s.row, speed: s.speed,
      moved: s.moved, acted: s.acted, retaliated: s.retaliated,
    })),
  };
}

// полное состояние игры одним объектом (JSON-совместимым)
function serializeState() {
  // фиксируем текущие глобалы в активного игрока, чтобы снапшот был честным
  saveGlobalsToPlayer(players[cur]);
  const campsToObj = (camps) => {
    const o = {};
    for (const [k, v] of camps) {
      o[k] = { stacks: v.stacks.map((s) => ({ key: s.key, maxPool: s.maxPool, hpPool: s.hpPool })) };
    }
    return o;
  };
  return {
    v: 1,
    mode: MODE,
    day,
    map1, map2,
    homeArrival, darkArrival,
    camps: [campsToObj(campsPerWorld[0]), campsToObj(campsPerWorld[1])],
    piles: [Array.from(goldPilesPerWorld[0]), Array.from(goldPilesPerWorld[1])],
    darkCastle: { owned: darkCastle.owned, guards: serializeGuards(darkCastle.guards) },
    homeGuard: { captured: homeGuard.captured, guards: serializeGuards(homeGuard.guards) },
    players: players.map((p) => ({
      name: p.name, isDark: p.isDark, world: p.world,
      hero: {
        x: p.hero.x, y: p.hero.y, vx: p.hero.vx, vy: p.hero.vy,
        movesLeft: p.hero.movesLeft, maxMoves: p.hero.maxMoves,
        army: Object.assign({}, p.hero.army),
      },
      gold: p.gold, res: Object.assign({}, p.res), mines: Object.assign({}, p.mines),
      townOwned: p.townOwned, townBuilt: Object.assign({}, p.townBuilt),
      ratushaOwned: p.ratushaOwned, darkRatushaOwned: p.darkRatushaOwned,
      explored: [Array.from(p.explored[0]).join(";"), Array.from(p.explored[1]).join(";")],
      home: Object.assign({}, p.home),
    })),
    cur,
    battle: battle ? serializeBattle() : null,
  };
}

// восстановить бой у гостя из снапшота (симуляция живёт у хоста).
// Плавные позиции отрядов переносим с прежнего боя — без дёрганья.
function applyBattle(b) {
  const prev = battle;
  battle = {
    campKey: b.campKey, moveCost: b.moveCost, kind: b.kind, reward: b.reward,
    tileX: b.tileX, tileY: b.tileY, round: b.round, phase: b.phase,
    pvp: b.pvp, atkIdx: b.atkIdx, defIdx: b.defIdx, over: b.over,
    turnSide: b.phase === "enemy" ? "enemy" : "hero",
    selected: null, hover: null,
    stacks: b.stacks.map((st) => {
      const c = hexCenter(st.col, st.row);
      return {
        side: st.side, key: st.key, maxPool: st.maxPool, hpPool: st.hpPool,
        col: st.col, row: st.row, speed: st.speed,
        moved: st.moved, acted: st.acted, retaliated: st.retaliated,
        vx: c.x, vy: c.y, reach: null, moving: false,
      };
    }),
  };
  // отряды продолжают «плыть» с того места, где были на экране гостя
  if (prev && prev.kind === battle.kind) {
    for (const st of battle.stacks) {
      const old = prev.stacks.find((o) => o.side === st.side && o.key === st.key);
      if (old) { st.vx = old.vx; st.vy = old.vy; }
    }
  }
  battle.enemy = battle.stacks.find((x) => x.side === "enemy");
  battle.hero = battle.stacks.filter((x) => x.side === "hero");
  const logBox = document.getElementById("battleLog");
  logBox.innerHTML = "";
  for (const line of b.log || []) addLog(line);
  battleLoopStart();
  updateBattleButtons();
  document.getElementById("battleScreen").style.display = "flex";
}

// хост -> гость: только состояние боя (лёгкий пакет вместо всего мира)
function netSendBattle() {
  if (netReady && sendBattleToNet) {
    try { sendBattleToNet(serializeBattle()); } catch (e) { /* не критично */ }
  }
}

// применить чужое состояние (гость). MODE не трогаем — он задаётся при подключении!
function applyState(s) {
  day = s.day;
  map1 = s.map1;
  map2 = s.map2;
  homeArrival = s.homeArrival;
  darkArrival = s.darkArrival;
  campsPerWorld = s.camps.map((o) => {
    const m = new Map();
    for (const k in o) {
      m.set(k, { stacks: o[k].stacks.map((st) => ({ key: st.key, maxPool: st.maxPool, hpPool: st.hpPool })) });
    }
    return m;
  });
  goldPilesPerWorld = [new Set(s.piles[0]), new Set(s.piles[1])];
  darkCastle.owned = s.darkCastle.owned;
  darkCastle.guards = s.darkCastle.guards.map((g) => ({ key: g.key, maxPool: g.maxPool, hpPool: g.hpPool }));
  homeGuard.captured = s.homeGuard.captured;
  homeGuard.guards = s.homeGuard.guards.map((g) => ({
    key: g.key, count0: g.count0 || 1, maxPool: g.maxPool, hpPool: g.hpPool,
  }));
  players = s.players.map((p) => ({
    name: p.name, isDark: p.isDark, world: p.world,
    hero: {
      x: p.hero.x, y: p.hero.y, vx: p.hero.vx, vy: p.hero.vy,
      movesLeft: p.hero.movesLeft, maxMoves: p.hero.maxMoves,
      army: Object.assign({}, p.hero.army),
    },
    gold: p.gold, res: Object.assign({}, p.res), mines: Object.assign({}, p.mines),
    townOwned: p.townOwned, townBuilt: Object.assign({}, p.townBuilt),
    ratushaOwned: p.ratushaOwned, darkRatushaOwned: p.darkRatushaOwned,
    explored: [new Set(p.explored[0] ? p.explored[0].split(";") : []),
               new Set(p.explored[1] ? p.explored[1].split(";") : [])],
    home: Object.assign({}, p.home),
  }));
  cur = s.cur;
  syncGlobalsFromPlayer(players[localIdx()]); // гость всегда видит своего героя

  // бой: восстанавливаем целиком (симуляция живёт только у хоста)
  if (s.battle) applyBattle(s.battle);
  else if (battle) {
    battle = null;
    document.getElementById("battleScreen").style.display = "none";
  }
  updateHUD();
  if (townOpen) renderTown();

  // гость зашёл в город/замок по своей просьбе? — открываем ему экран города
  if (MODE === "net-guest" && !battle && cur === 1) {
    const here = MAP[hero.y][hero.x];
    const pos = hero.x + "," + hero.y;
    const isTown = here === "D" || here === "E" || here === "T";
    if (pos !== guestPrevPos && isTown) openTown();
    guestPrevPos = pos;
  }
}
// ---------- НОВАЯ ИГРА: СЛУЧАЙНАЯ РАССТАНОВКА ----------
// ставит букву на случайную травяную клетку на заданном расстоянии
function placeRandom(mapArr, letter, x0, y0, minD, maxD, used) {
  for (let t = 0; t < 800; t++) {
    const x = Math.floor(Math.random() * mapArr[0].length);
    const y = Math.floor(Math.random() * mapArr.length);
    if (mapArr[y][x] !== "g") continue;
    const d = Math.sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0));
    if (d < minD || d > maxD) continue;
    const k = x + "," + y;
    if (used.has(k)) continue;
    used.add(k);
    mapArr[y] = mapArr[y].slice(0, x) + letter + mapArr[y].slice(x + 1);
    return { x, y };
  }
  return null;
}

let map1 = WORLD1.slice();
let map2 = DARK_MAP.slice();

// случайная расстановка объектов на картах (одинакова для всех режимов)
function generateWorld() {
  map1 = WORLD1.slice();
  map2 = DARK_MAP.slice();
  const used1 = new Set(), used2 = new Set();

  // замок Света — ВПЛОТНУЮ к спавну короля (1-2 клетки)
  const castle = placeRandom(map1, "T", hero.x, hero.y, 1, 2, used1);
  placeRandom(map1, "R", hero.x, hero.y, 6, 13, used1);  // ратуша — подальше
  placeRandom(map1, "B", hero.x, hero.y, 4, 10, used1);  // лагерь разбойников
  const p1 = placeRandom(map1, "P", hero.x, hero.y, 10, 18, used1); // телепорт
  if (p1) {
    const near = freeNeighbor(map1, p1);
    if (near) homeArrival = near; // выход из телепорта — рядом с порталом
  }
  // шахты ресурсов: дерево, руда, серебро
  mines.wood = false; mines.ore = false; mines.silver = false;
  placeRandom(map1, "L", hero.x, hero.y, 4, 12, used1);
  placeRandom(map1, "O", hero.x, hero.y, 5, 13, used1);
  placeRandom(map1, "S", hero.x, hero.y, 8, 16, used1);

  // тёмный мир (входим в (2,10))
  if (MODE !== "solo") {
    // в хотсите/сети Замок Тьмы — ДОМ Тьмы: ВПЛОТНУЮ к спавну (1-2 клетки)
    placeRandom(map2, "D", 2, 10, 1, 2, used2);
  } else {
    placeRandom(map2, "D", 2, 10, 8, 16, used2); // в соло это финальная цель — далеко
  }
  placeRandom(map2, "E", 2, 10, 5, 12, used2); // тёмная ратуша
  placeRandom(map2, "K", 2, 10, 4, 10, used2); // лагеря нежити
  placeRandom(map2, "K", 2, 10, 4, 10, used2);
  placeRandom(map2, "O", 2, 10, 5, 12, used2); // рудник в Тёмном мире
  placeRandom(map2, "O", 2, 10, 6, 14, used2); // ещё один рудник
  if (MODE !== "solo") {
    // в хотсите/сети у Тьмы должно быть то же, что и у Света:
    // доступ к дереву и серебру (иначе не построить половину зданий)
    placeRandom(map2, "L", 2, 10, 5, 12, used2);
    placeRandom(map2, "S", 2, 10, 6, 14, used2);
  }
  const p2 = placeRandom(map2, "P", 2, 10, 6, 14, used2); // обратный портал
  if (p2) {
    const near = freeNeighbor(map2, p2);
    if (near) darkArrival = near;
  }

  campsPerWorld = [buildCamps(map1, "B", "bandits"), buildCamps(map2, "K", "skeleton")];
  enemyCamps = campsPerWorld[0];
  goldPilesPerWorld = [buildGoldPiles(map1), buildGoldPiles(map2)];
  goldPiles = goldPilesPerWorld[0];

  darkCastle.owned = false;
  homeGuard.captured = false;
}

// создание игроков под текущий MODE и открытие тумана вокруг спаунов
function resetPlayers() {
  players = [makePlayer("Свет", false, 2, 7, 0)];
  if (MODE !== "solo") players.push(makePlayer("Тьма", true, 2, 10, 1));
  // дом Света — стартовый лагерь, дом Тьмы — Замок Тьмы
  if (players[1]) {
    const dPos = findTile(map2, "D");
    if (dPos) players[1].home = { x: dPos.x, y: dPos.y, world: 1 };
  }
  cur = 0;
  syncGlobalsFromPlayer(players[0]);
  revealAround(players[0].hero.x, players[0].hero.y);
  if (players[1]) {
    // Тьма видит спаун и СВОЙ замок (как Свет видит Гриндейл)
    revealAroundIn(players[1].explored[1], players[1].hero.x, players[1].hero.y);
    if (players[1].home.world === 1) {
      revealAroundIn(players[1].explored[1], players[1].home.x, players[1].home.y, 2);
    }
  }
  updateHUD();
}

function newGame() {
  generateWorld();
  resetPlayers();
}

// =====================================================
//   СЕТЬ (Trystero P2P: сигналинг через публичные
//   MQTT-брокеры, свой сервер не нужен).
//   Хост — Свет, гость — Тьма.
// =====================================================

const NET_APP_ID = "twin-kingdoms";
const NET_MODULE_URL = "https://cdn.jsdelivr.net/npm/@trystero-p2p/mqtt@0.27.0/+esm";

let room = null;             // комната Trystero
let sendStateToNet = null;   // снапшот: хост -> все
let sendIntentToNet = null;  // просьба: гость -> хосту
let sendHintToNet = null;    // уведомление: хост -> все
let sendTownToNet = null;    // «открой экран города»: хост -> гостю
let sendPosToNet = null;     // лёгкие координаты короля: хост -> гостю
let sendBattleToNet = null;  // состояние боя: хост -> гостю
let netReady = false;
let guestWaitTimer = null;
let netModulePromise = null;
let guestPrevPos = ""; // где стоял герой гостя в прошлом снапшоте

function netCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

function netStatus(text) {
  document.getElementById("netStatus").textContent = text;
}

function netDrop(who) {
  const box = document.getElementById("errbox");
  box.style.display = "block";
  box.textContent = who + " отключился. Обнови страницу, чтобы начать заново.";
}

// модуль Trystero грузим один раз и лениво (только когда нужна сеть)
function netModule() {
  if (!netModulePromise) {
    netModulePromise = import(NET_MODULE_URL).catch((e) => {
      netModulePromise = null;
      throw e;
    });
  }
  return netModulePromise;
}

// гость -> хост: просьба что-то сделать
function sendIntent(obj) {
  if (netReady && sendIntentToNet) {
    try { sendIntentToNet(obj); } catch (e) { /* связь рвётся — не критично */ }
  }
}

// хост -> гость: полное состояние игры
function broadcastState() {
  if (netReady && sendStateToNet && MODE === "net-host") {
    try { sendStateToNet(serializeState()); } catch (e) { /* связь рвётся — не критично */ }
  }
}

// хост -> гость: текстовое уведомление
function netHint(text) {
  if (netReady && sendHintToNet) {
    try { sendHintToNet(text); } catch (e) { /* не критично */ }
  }
}

// лёгкий пакет «куда идёт король» (каждый шаг ходьбы, несколько байт)
function netSendPos() {
  if (!netReady || !sendPosToNet) return;
  try {
    sendPosToNet({ i: cur, x: hero.x, y: hero.y, ml: hero.movesLeft, mv: moving });
  } catch (e) { /* не критично */ }
}

// подключить обработчики комнаты (одинаковые для хоста и гостя).
// API Trystero 0.27: makeAction возвращает объект {send, onMessage},
// обработчики получают контекст {peerId, ...}
function wireRoom(isHost) {
  room.onPeerJoin(() => {
    clearTimeout(guestWaitTimer);
    if (isHost) {
      netStatus("Соперник подключился! Начинаем...");
      MODE = "net-host";
      newGame();          // мир генерирует только хост
      startGame("net-host");
      broadcastState();
    } else {
      netStatus("Хост найден! Ждём состояние игры...");
    }
  });
  room.onPeerLeave(() => netDrop(isHost ? "Соперник" : "Хост"));

  const stateAction = room.makeAction("state");
  const intentAction = room.makeAction("intent");
  const hintAction = room.makeAction("hint");
  const townAction = room.makeAction("town");
  const posAction = room.makeAction("pos");
  const bstateAction = room.makeAction("bstate");
  sendStateToNet = (s) => stateAction.send(s);
  sendIntentToNet = (m) => intentAction.send(m);
  sendHintToNet = (t) => hintAction.send(t);
  sendTownToNet = (t) => townAction.send(t);
  sendPosToNet = (p) => posAction.send(p);
  sendBattleToNet = (b) => bstateAction.send(b);
  netReady = true;

  stateAction.onMessage((s) => { if (!isHost) onHostMessage(s); });
  intentAction.onMessage((m) => { if (isHost) onGuestIntent(m); });
  hintAction.onMessage((t) => { if (!isHost) showHint(t); });
  townAction.onMessage((t) => { if (!isHost && t === "open" && !townOpen) openTown(); });
  bstateAction.onMessage((b) => {
    if (!isHost && b) applyBattle(b); // только бой, без пересборки мира
  });
  posAction.onMessage((p) => {
    if (isHost || !p || !players[p.i]) return;
    const ph = players[p.i].hero;
    ph.x = p.x; ph.y = p.y; ph.movesLeft = p.ml;
    // свой король: не трогаем, пока локальная анимация ходьбы идёт — иначе дёргается
    if (p.i === localIdx() && !moving) {
      hero.x = ph.x; hero.y = ph.y; hero.movesLeft = p.ml;
      updateHUD();
    }
  });

  if (!isHost) {
    // если хост так и не прислал состояние — код неверный
    guestWaitTimer = setTimeout(() => {
      if (MODE !== "net-guest") {
        netStatus("Комната не найдена или хост не отвечает — проверь код!");
      }
    }, 15000);
  }
}

// ---------- ХОСТ ----------
async function hostGame() {
  if (room) { netStatus("Ты уже в комнате — обнови страницу для новой."); return; }
  netStatus("Подключаемся к брокеру...");
  try {
    const t = await netModule();
    const code = netCode();
    room = t.joinRoom({ appId: NET_APP_ID }, code);
    netStatus("Код комнаты: " + code + " — передай его другу!");
    wireRoom(true);
  } catch (e) {
    netStatus("Ошибка сети: " + (e.message || "нет связи с брокером"));
  }
}

// ---------- ГОСТЬ ----------
async function joinGame(code) {
  if (room) { netStatus("Ты уже в комнате — обнови страницу для новой."); return; }
  netStatus("Подключаемся к " + code + "...");
  try {
    const t = await netModule();
    room = t.joinRoom({ appId: NET_APP_ID }, code);
    wireRoom(false);
  } catch (e) {
    netStatus("Ошибка сети: " + (e.message || "нет связи с брокером"));
  }
}

function onHostMessage(s) {
  if (!s) return;
  clearTimeout(guestWaitTimer);
  const firstJoin = MODE !== "net-guest";
  if (firstJoin) MODE = "net-guest"; // первое состояние = мы в игре за Тьму
  applyState(s);
  if (firstJoin) {
    document.getElementById("menu").style.display = "none";
    document.getElementById("gameUI").style.display = "flex";
    netStatus("");
  }
}

// ---------- ХОСТ ОБРАБАТЫВАЕТ ПРОСЬБЫ ГОСТЯ ----------
// какой стороной боя сейчас управляет гость (null — никакой):
// гость-атакующий кликает в свою фазу, гость-защитник — в фазу "enemy" (PvP)
function guestControlsBattle() {
  if (!battle || battle.over) return null;
  if (battle.atkIdx === 1) return battle.phase === "hero" ? "hero" : null;
  if (battle.pvp && battle.defIdx === 1) return battle.phase === "enemy" ? "enemy" : null;
  return null;
}

function onGuestIntent(m) {
  if (!m || !m.kind) return;
  if (cur !== 1) return; // сейчас ход не гостя
  if (m.kind === "move") {
    if (moving || townOpen) return;
    handleMapClick(m.x, m.y);
  } else if (m.kind === "endTurn") {
    if (moving || townOpen || battle) return;
    switchTurn();
    broadcastState();
  } else if (m.kind === "build") {
    buildBuilding(m.key); // broadcast внутри
  } else if (m.kind === "hire") {
    hireUnit(m.key);      // broadcast внутри
  } else if (m.kind === "battleClick") {
    if (!guestControlsBattle()) return;
    handleBattleClick(m.col, m.row);
  } else if (m.kind === "battleWait") {
    if (!guestControlsBattle()) return;
    waitAction();
  } else if (m.kind === "battleRetreat") {
    if (battle && !battle.over) { closeBattle(); broadcastState(); }
  }
}

// ---------- МЕНЮ ----------
document.getElementById("startBtn").addEventListener("click", () => startGame("solo"));
document.getElementById("hotBtn").addEventListener("click", () => {
  MODE = "hot";
  newGame();
  startGame("hot");
});
document.getElementById("netBtn").addEventListener("click", () => {
  document.getElementById("menuButtons").style.display = "none";
  document.getElementById("netPanel").style.display = "flex";
});
document.getElementById("netBack").addEventListener("click", () => {
  document.getElementById("netPanel").style.display = "none";
  document.getElementById("menuButtons").style.display = "flex";
});
document.getElementById("hostBtn").addEventListener("click", hostGame);
document.getElementById("joinBtn").addEventListener("click", () => {
  const code = document.getElementById("codeInput").value.trim().toUpperCase();
  if (code.length === 4) joinGame(code);
  else netStatus("Введите код из 4 символов!");
});

requestAnimationFrame(loop);
newGame();     // solo-мир генерируется сразу при загрузке
updateHUD();
