/* ============================================================
   DICE ASCENDANT — script.js  v6
   DB-backed: auth, save/load, leaderboard, export/import
   ============================================================ */
'use strict';

// ═══════════════════════════════════════════════════════════════
// API LAYER
// ═══════════════════════════════════════════════════════════════
const API = 'api.php';
let authToken = localStorage.getItem('da_token') || '';
let currentUsername = localStorage.getItem('da_username') || '';
let currentNickname = localStorage.getItem('da_nickname') || '';

async function apiCall(action, body = {}, method = 'POST') {
  try {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Token': authToken },
    };
    let url = API + '?action=' + action;
    if (method === 'POST') opts.body = JSON.stringify({ action, ...body });
    else url += '&' + new URLSearchParams(body);
    const res = await fetch(url, opts);
    return await res.json();
  } catch (e) {
    return { ok: false, error: 'Network error: ' + e.message };
  }
}

function setAuth(token, username, nickname) {
  authToken = token; currentUsername = username; currentNickname = nickname;
  localStorage.setItem('da_token', token);
  localStorage.setItem('da_username', username);
  localStorage.setItem('da_nickname', nickname);
  const badge = document.getElementById('header-username-badge');
  if (badge) badge.textContent = nickname || username;
}

function clearAuth() {
  authToken = ''; currentUsername = ''; currentNickname = '';
  localStorage.removeItem('da_token');
  localStorage.removeItem('da_username');
  localStorage.removeItem('da_nickname');
}

// ═══════════════════════════════════════════════════════════════
// RARITIES (40)
// ═══════════════════════════════════════════════════════════════
const RARITIES = [
  { name:'Common',         weight:6000,   mult:1,        color:'#9aa0b4' },
  { name:'Uncommon',       weight:3000,   mult:1.5,      color:'#5aee7a' },
  { name:'Rough',          weight:2000,   mult:2,        color:'#7fc87a' },
  { name:'Rare',           weight:1200,   mult:2.5,      color:'#4f9aff' },
  { name:'Fine',           weight:800,    mult:3.5,      color:'#70b8ff' },
  { name:'Superior',       weight:550,    mult:5,        color:'#7c6af5' },
  { name:'Exquisite',      weight:380,    mult:7,        color:'#9b80ff' },
  { name:'Epic',           weight:260,    mult:10,       color:'#c76af5' },
  { name:'Glorious',       weight:170,    mult:14,       color:'#d88aff' },
  { name:'Legendary',      weight:110,    mult:20,       color:'#f0c040' },
  { name:'Mythic',         weight:70,     mult:30,       color:'#ff8c00' },
  { name:'Fabled',         weight:45,     mult:45,       color:'#ffb040' },
  { name:'Ancient',        weight:28,     mult:65,       color:'#ff4f4f' },
  { name:'Primal',         weight:18,     mult:95,       color:'#ff7070' },
  { name:'Ethereal',       weight:12,     mult:140,      color:'#00d4aa' },
  { name:'Spectral',       weight:8,      mult:200,      color:'#40f8cc' },
  { name:'Astral',         weight:5.5,    mult:300,      color:'#00aaff' },
  { name:'Stellar',        weight:3.5,    mult:450,      color:'#44ccff' },
  { name:'Celestial',      weight:2.2,    mult:650,      color:'#ffe066' },
  { name:'Empyrean',       weight:1.4,    mult:950,      color:'#fff099' },
  { name:'Divine',         weight:0.9,    mult:1400,     color:'#ff66cc' },
  { name:'Sacred',         weight:0.55,   mult:2000,     color:'#ff99dd' },
  { name:'Transcendent',   weight:0.35,   mult:3000,     color:'#cc55ff' },
  { name:'Exalted',        weight:0.22,   mult:4500,     color:'#dd88ff' },
  { name:'Cosmic',         weight:0.14,   mult:7000,     color:'#55ffee' },
  { name:'Infinite',       weight:0.09,   mult:10000,    color:'#88ffee' },
  { name:'Primordial',     weight:0.055,  mult:15000,    color:'#ff9900' },
  { name:'Eternal',        weight:0.035,  mult:22000,    color:'#ffbb44' },
  { name:'Singularity',    weight:0.022,  mult:32000,    color:'#ff3300' },
  { name:'Cataclysmic',    weight:0.014,  mult:48000,    color:'#ff5522' },
  { name:'Void',           weight:0.009,  mult:72000,    color:'#bf00ff' },
  { name:'Abyssal',        weight:0.006,  mult:110000,   color:'#9900cc' },
  { name:'Abyss',          weight:0.004,  mult:165000,   color:'#00ffcc' },
  { name:'Oblivion',       weight:0.0025, mult:250000,   color:'#44ffbb' },
  { name:'Omega',          weight:0.0015, mult:380000,   color:'#ffffff' },
  { name:'Transcendence',  weight:0.001,  mult:580000,   color:'#e0e0ff' },
  { name:'Mythical God',   weight:0.0006, mult:900000,   color:'#ffddaa' },
  { name:'Dimensional',    weight:0.0003, mult:1400000,  color:'#aaeeff' },
  { name:'Omnipotent',     weight:0.00015,mult:2200000,  color:'#ffeebb' },
  { name:'THE DICE GOD',   weight:0.00005,mult:5000000,  color:'#ffe700' },
];
const BASE_TOTAL_WEIGHT = RARITIES.reduce((s,r)=>s+r.weight,0);
const BETTER_THAN_BASIC_IDX = 3;

// ═══════════════════════════════════════════════════════════════
// MASTERY ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════════
const ACHIEVEMENTS = [
  { id:'roller', name:'Roller', icon:'🎲', color:'#4f9aff', desc:'Total dice rolled',
    thresholds:[100,500,2000,6000,15000,35000,70000,130000,220000,350000,520000,750000,1050000,1450000,2000000,3000000,5000000,8000000,13000000,20000000],
    maxLevel:20, bonusFn:(l)=>`+${l*2} max face, +${Math.floor(l/5)} min, +${Math.floor(l/5)} dice`, statKey:'totalRolls' },
  { id:'prospector', name:'Prospector', icon:'💰', color:'#f0c040', desc:'Total coins earned',
    thresholds:[1000,50000,1e6,20e6,500e6,15e9,300e9,5e12,80e12,1.5e15,20e15,250e15,3e18,40e18,500e18,6e21,80e21,1e24,15e24,200e24],
    maxLevel:20, bonusFn:(l)=>`×${(1+l*0.1).toFixed(1)} coin output`, statKey:'totalCoinsEarned' },
  { id:'reborn', name:'Reborn', icon:'♾', color:'#ff9f50', desc:'Total rebirths',
    thresholds:[1,5,10,20,35,55,80,110,150,200,260,330,410,500,600,720,860,1020,1200,1400],
    maxLevel:20, bonusFn:(l)=>`×${(1+l*0.01).toFixed(2)} rebirth coins`, statKey:'rebirthCount' },
  { id:'highroller', name:'High Roller', icon:'👑', color:'#c76af5', desc:'Dice rolled Rare or better',
    thresholds:[50,250,1000,3000,8000,18000,35000,60000,95000,145000,210000,290000,400000,540000,720000,950000,1250000,1650000,2200000,3000000],
    maxLevel:20, bonusFn:(l)=>`+${l} variant luck bonus`, statKey:'betterRollsCount' },
  { id:'breaker', name:'Breaker', icon:'⚡', color:'#ff3cac', desc:'Total Mega Rolls',
    thresholds:[1,10,50,150,350,700,1200,1900,2800,4000,5500,7500,10000,13500,18000,24000,32000,43000,58000,78000],
    maxLevel:20, bonusFn:(l)=>`+${(l*0.05).toFixed(2)}% mega, +${Math.floor(l/5)} dice`, statKey:'totalMegas' },
  { id:'evolution', name:'Evolution', icon:'🌟', color:'#00d4aa', desc:'Highest level ever',
    thresholds:[5,10,18,28,40,55,73,94,120,150,200,270,360,475,620,800,1000,1300,1700,2200],
    maxLevel:20, bonusFn:(l)=>`+${(l*0.25).toFixed(2)}× XP`, statKey:'highestLevel' },
];

// ═══════════════════════════════════════════════════════════════
// CARDS
// ═══════════════════════════════════════════════════════════════
const CARD_DEFS = [
  { id:'common',    name:'Common Card',    rarity:'common',    color:'#9aa0b4', weight:6000,
    desc:'+0.1× coin multiplier', apply:(c)=>{ c.coinMult=(c.coinMult||0)+0.1; } },
  { id:'rare',      name:'Rare Card',      rarity:'rare',      color:'#4f9aff', weight:2500,
    desc:'+0.2× coin multiplier', apply:(c)=>{ c.coinMult=(c.coinMult||0)+0.2; } },
  { id:'epic',      name:'Epic Card',      rarity:'epic',      color:'#c76af5', weight:800,
    desc:'+0.1× XP multiplier',   apply:(c)=>{ c.xpMult=(c.xpMult||0)+0.1; } },
  { id:'legendary', name:'Legendary Card', rarity:'legendary', color:'#f0c040', weight:180,
    desc:'+1 max roll, +1 min roll', apply:(c)=>{ c.maxRoll=(c.maxRoll||0)+1; c.minRoll=(c.minRoll||0)+1; } },
  { id:'mythic',    name:'Mythic Card',    rarity:'mythic',    color:'#ff8c00', weight:0.8,
    desc:'+1 extra dice',          apply:(c)=>{ c.extraDice=(c.extraDice||0)+1; } },
  { id:'divine',    name:'Divine Card',    rarity:'divine',    color:'#ff66cc', weight:0.1,
    desc:'+0.5 luck, +0.1% mega, +0.05× coins',
    apply:(c)=>{ c.luck=(c.luck||0)+0.5; c.megaChance=(c.megaChance||0)+0.1; c.coinMult=(c.coinMult||0)+0.05; } },
];
const CARD_TOTAL_WEIGHT = CARD_DEFS.reduce((s,c)=>s+c.weight,0);
const CARD_COST = 10000;

// ═══════════════════════════════════════════════════════════════
// OVERROLL TIERS
// ═══════════════════════════════════════════════════════════════
const OVERROLL_TIERS = [
  { tier:1, costType:'coins',        cost:10e6,  coinX:3,  xpX:2,  rcX:1.5, acX:1,   extraDice:0, label:'OVERROLL I'   },
  { tier:2, costType:'rebirthCoins', cost:10e6,  coinX:5,  xpX:3,  rcX:2,   acX:1.5, extraDice:2, label:'OVERROLL II'  },
  { tier:3, costType:'ascCoins',     cost:10e6,  coinX:7,  xpX:4,  rcX:2.5, acX:2,   extraDice:3, label:'OVERROLL III' },
];

// ═══════════════════════════════════════════════════════════════
// PATCH NOTES
// ═══════════════════════════════════════════════════════════════
const PATCH_NOTES = [
  { version:'v1.0 — Launch', date:'Day 1', notes:[
    'Core rolling mechanic with 20 dice rarities',
    'Coins, XP, and leveling system',
    'Forge shop: Coin Gain, Coin Multiplier, Auto-Roller',
    'Rebirth system with Rebirth Coins',
    'Save/Load via localStorage',
  ]},
  { version:'v2.0 — Codex & Stars', date:'Day 2', notes:[
    'Roll History drawer (bottom toggle)',
    'Dice Codex: mystery until discovered, shows 1/N odds',
    'Discovery toast on new rarity',
    'Star Shop with 6 upgrades bought with Stars (1/level)',
    'Mastery placeholder button',
    'Forge revamped: Coin Gain, Coin Multiplier, Max Roll',
    'Auto-Roller moved to permanent footer toggle',
  ]},
  { version:'v3.0 — Overhaul & Multiplayer', date:'Day 3', notes:[
    '40 dice rarities — new variants between and beyond existing tiers',
    'Global leaderboard: all-time coins & current coins per player',
    'Account system: register/login with username + password',
    'Progress saved to server database (MySQL) in real-time',
    'Export save as JSON / import JSON to restore progress',
    'Mastery Quests: 6 permanent achievements up to level XX',
    'Cards system: gacha draws for 10K RC, 6 rarities',
    'Ascension prestige layer (1M RC → 100 AC, new permanent shop)',
    'Overroll: 3 tiers wipe all upgrades, grant massive multipliers',
    'Leveling hugely harder: level 50 requires billions of XP',
    'Rebirth now coins-based: 10M coins → 1K RC',
    'Star shop Extra Dice prices: 5 / 10 / 15 ⭐',
    'Time played counts only real active time (offline-safe)',
    'Variant Luck truly shifts rarity weights',
    'Manual roll 700ms cooldown',
    'Reset button hidden inside Profile → danger zone',
    'Patch Notes button added',
  ]},
];

// ═══════════════════════════════════════════════════════════════
// CAPS & CONSTANTS
// ═══════════════════════════════════════════════════════════════
const COINGAIN_CAP=250, COINMULT_CAP=90, MAXROLL_CAP=4;
const S_COINMULT_CAP=40, S_MAXROLL_CAP=10, S_MINROLL_CAP=5;
const S_EXTRADICE_CAP=3, S_MEGACHANCE_CAP=30, S_LUCK_CAP=10;
const A_COINMULT_CAP=150, A_XPMULT_CAP=15, A_MAXROLL_CAP=15, A_MINROLL_CAP=5, A_EXTRADICE_CAP=2;
const AC_COINMULT_CAP=100, AC_PPMULT_CAP=50, AC_XPMULT_CAP=250, AC_MAXROLL_CAP=25, AC_MINROLL_CAP=10, AC_EXTRADICE_CAP=3;
const AUTO_UNLOCK_COST=500;
const ROLL_COOLDOWN_MS=700;
const REBIRTH_COST_COINS=1000;
const ASCENSION_RC_COST=1000000;

// ═══════════════════════════════════════════════════════════════
// XP FORMULA
// ═══════════════════════════════════════════════════════════════
function xpForLevel(lvl) { return Math.floor(50 * Math.pow(lvl, 4.5)); }

// ═══════════════════════════════════════════════════════════════
// DEFAULT STATE
// ═══════════════════════════════════════════════════════════════
const defaultState = () => ({
  coins:0, stars:0, xp:0, level:1,
  rebirthCoins:0, rebirthCount:0,
  ascCoins:0, ascensionCount:0, overrollLevel:0,
  coinGainLevel:0, coinMultLevel:0, maxRollLevel:0,
  s_coinMult:0, s_maxRoll:0, s_minRoll:0, s_extraDice:0, s_megaChance:0, s_luck:0,
  a_coinMult:0, a_xpMult:0, a_maxRoll:0, a_minRoll:0, a_extraDice:0,
  ac_coinMult:0, ac_ppMult:0, ac_xpMult:0, ac_maxRoll:0, ac_minRoll:0, ac_extraDice:0,
  autoUnlocked:false, autoEnabled:false,
  mastery:{ roller:0, prospector:0, reborn:0, highroller:0, breaker:0, evolution:0 },
  cards:{ coinMult:0, xpMult:0, maxRoll:0, minRoll:0, extraDice:0, luck:0, megaChance:0 },
  totalRolls:0, totalCoinsEarned:0, betterRollsCount:0, totalMegas:0,
  highestLevel:1, rarestRolled:null, discovered:[],
  allTimeMaxCoins:0,
  totalPlayedMs:0, sessionLoginTime:Date.now(),
  version:6,
});

let gs = defaultState();
let autoTimer=null, recentRolls=[], historyOpen=false, rollOnCooldown=false;
let pendingOverrollTier=0, lbTab='alltime';
let saveScheduled=false;

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════
function formatNum(n){
  n=Number(n); if(isNaN(n)||n===0) return '0';
  if(n>=1e30) return (n/1e30).toFixed(2)+'No';
  if(n>=1e27) return (n/1e27).toFixed(2)+'Oc';
  if(n>=1e24) return (n/1e24).toFixed(2)+'Sp';
  if(n>=1e21) return (n/1e21).toFixed(2)+'Sx';
  if(n>=1e18) return (n/1e18).toFixed(2)+'Qi';
  if(n>=1e15) return (n/1e15).toFixed(2)+'Q';
  if(n>=1e12) return (n/1e12).toFixed(2)+'T';
  if(n>=1e9)  return (n/1e9).toFixed(2)+'B';
  if(n>=1e6)  return (n/1e6).toFixed(2)+'M';
  if(n>=1e4)  return (n/1e3).toFixed(1)+'K';
  return Math.floor(n).toLocaleString();
}
function formatTime(ms){
  const s=Math.floor(ms/1000);
  if(s<60) return s+'s';
  const m=Math.floor(s/60); if(m<60) return m+'m '+(s%60)+'s';
  const h=Math.floor(m/60); return h+'h '+(m%60)+'m';
}
function romanNumeral(n){
  const v=[10,'X',9,'IX',5,'V',4,'IV',1,'I']; let r='';
  for(let i=0;i<v.length;i+=2){ while(n>=v[i]){r+=v[i+1];n-=v[i];} } return r;
}
function formatOdds(weight){
  const ratio=BASE_TOTAL_WEIGHT/weight;
  if(ratio<2) return '1/1'; if(ratio<10) return '1/'+ratio.toFixed(1);
  if(ratio<100) return '1/'+Math.round(ratio);
  return '1/'+formatNum(Math.round(ratio));
}
function getTotalPlayedMs(){ return gs.totalPlayedMs+(Date.now()-gs.sessionLoginTime); }
function setSyncStatus(msg,cls=''){
  const el=document.getElementById('sync-status');
  if(!el) return;
  el.textContent=msg; el.className=cls;
}

// ═══════════════════════════════════════════════════════════════
// DERIVED STATS
// ═══════════════════════════════════════════════════════════════
function getMasteryLevel(id){ return gs.mastery[id]||0; }
function getMinRoll(){ return 1+gs.s_minRoll+gs.a_minRoll+gs.ac_minRoll+(gs.cards.minRoll||0)+Math.floor(getMasteryLevel('roller')/5); }
function getMaxRoll(){ return 6+gs.maxRollLevel+gs.s_maxRoll+gs.a_maxRoll+gs.ac_maxRoll+(gs.cards.maxRoll||0)+getMasteryLevel('roller')*2; }
function getDiceCount(){
  const or=OVERROLL_TIERS[gs.overrollLevel-1]?.extraDice||0;
  return 1+gs.s_extraDice+gs.a_extraDice+gs.ac_extraDice+(gs.cards.extraDice||0)+Math.floor(getMasteryLevel('roller')/5)+Math.floor(getMasteryLevel('breaker')/5)+or;
}
function getLuckMult(){ return Math.pow(1.2,gs.s_luck)+getMasteryLevel('highroller')+(gs.cards.luck||0); }
function getMegaChancePct(){ return gs.s_megaChance*0.05+getMasteryLevel('breaker')*0.05+(gs.cards.megaChance||0); }
function getCoinMult(){
  const or=OVERROLL_TIERS[gs.overrollLevel-1]?.coinX||1;
  return (1+gs.coinMultLevel*0.5)*Math.pow(1.1,gs.s_coinMult)*Math.pow(1.1,gs.a_coinMult)*(1+gs.ac_coinMult*0.25)*(1+getMasteryLevel('prospector')*0.1)*(1+(gs.cards.coinMult||0))*or;
}
function getXpMult(){
  const or=OVERROLL_TIERS[gs.overrollLevel-1]?.xpX||1;
  return Math.pow(1.1,gs.a_xpMult)*(1+gs.ac_xpMult*0.25)*(1+getMasteryLevel('evolution')*0.25)*(1+(gs.cards.xpMult||0))*or;
}
function getRcMult(){ return (OVERROLL_TIERS[gs.overrollLevel-1]?.rcX||1)*(1+gs.ac_ppMult*0.1)*(1+getMasteryLevel('reborn')*0.01); }
function rebirthCoinsForCoins(coins){ return Math.floor((coins/10e6)*1000*getRcMult()); }
function ascensionCoinsForRC(rc){ return Math.floor(rc/1e6*100); }
function getCoinFlat(){ return gs.coinGainLevel; }

// ═══════════════════════════════════════════════════════════════
// COSTS
// ═══════════════════════════════════════════════════════════════
function coinGainCost(l=gs.coinGainLevel){ return Math.ceil(10*Math.pow(1.12,l)); }
function coinMultCost(l=gs.coinMultLevel){ return Math.ceil(50*Math.pow(1.12,l)); }
function maxRollCost(l=gs.maxRollLevel)  { return 250*Math.pow(10,l); }
function s_extraDiceCosts(){ return [5,10,15]; }
function s_megaChanceCost(l=gs.s_megaChance){ return Math.ceil(Math.pow(1.2,l)); }
function a_coinMultCost(l=gs.a_coinMult){ return Math.ceil(Math.pow(1.2,l)); }
function a_xpMultCost(l=gs.a_xpMult)   { return Math.ceil(Math.pow(1.3,l)); }
function a_maxRollCost(l=gs.a_maxRoll) { return Math.ceil(2*Math.pow(2.045,l)); }
function a_minRollCost(l=gs.a_minRoll) { return Math.ceil(10*Math.pow(25,l)); }
function a_extraDiceCost(l=gs.a_extraDice){ return l===0?250:250000; }
function ac_coinMultCost(l=gs.ac_coinMult){ return Math.ceil(Math.pow(1.25,l)); }
function ac_ppMultCost(l=gs.ac_ppMult)  { return Math.ceil(2*Math.pow(1.25,l)); }
function ac_xpMultCost(l=gs.ac_xpMult) { return Math.ceil(3*Math.pow(1.3,l)); }
function ac_maxRollCost(l=gs.ac_maxRoll){ return Math.ceil(5*Math.pow(1.5,l)); }
function ac_minRollCost(l=gs.ac_minRoll){ return Math.ceil(5*Math.pow(1.5,l)); }
function ac_extraDiceCost(l=gs.ac_extraDice){ return [500,25000,1000000][l]||999999999; }

// ═══════════════════════════════════════════════════════════════
// RARITY ROLL
// ═══════════════════════════════════════════════════════════════
function rollRarity(){
  const luck=getLuckMult(); let total=0;
  const weights=RARITIES.map((r,i)=>{ const w=i===0?r.weight:r.weight*luck; total+=w; return w; });
  let rand=Math.random()*total;
  for(let i=0;i<RARITIES.length;i++){ rand-=weights[i]; if(rand<=0) return RARITIES[i]; }
  return RARITIES[0];
}

// ═══════════════════════════════════════════════════════════════
// CORE ROLL
// ═══════════════════════════════════════════════════════════════
function performRoll(isAuto){
  if(!isAuto&&rollOnCooldown) return;
  if(!isAuto) startCooldown();
  const count=getDiceCount(), minFace=getMinRoll(), maxFace=getMaxRoll();
  const range=maxFace-minFace+1, megaPct=getMegaChancePct();
  const results=[]; let totalCoins=0, topRarity=null, anyMega=false, betterCount=0;
  for(let i=0;i<count;i++){
    const rarity=rollRarity(), face=minFace+Math.floor(Math.random()*range);
    const isMega=megaPct>0&&Math.random()*100<megaPct;
    if(isMega) anyMega=true;
    const base=(face*rarity.mult+getCoinFlat())*getCoinMult();
    const coins=Math.floor(base*(isMega?100:1));
    totalCoins+=coins;
    results.push({rarity,face,coins,isMega});
    if(!topRarity||rarity.mult>topRarity.mult) topRarity=rarity;
    discoverRarity(rarity); trackRarest(rarity);
    if(RARITIES.indexOf(rarity)>=BETTER_THAN_BASIC_IDX) betterCount++;
  }
  gs.coins+=totalCoins; gs.totalCoinsEarned+=totalCoins;
  gs.totalRolls+=count; gs.betterRollsCount+=betterCount;
  if(anyMega) gs.totalMegas++;
  if(gs.totalCoinsEarned>gs.allTimeMaxCoins) gs.allTimeMaxCoins=gs.totalCoinsEarned;
  addXP(Math.floor(totalCoins*getXpMult()));
  checkAllAchievements();
  addRecentRoll(results,totalCoins,anyMega);
  updateDiceDisplay(results,anyMega);
  spawnCoinPop(totalCoins,topRarity.color,anyMega);
  updateUI();
  scheduleSave();
}

function startCooldown(){
  rollOnCooldown=true;
  const btn=document.getElementById('roll-btn'); btn.classList.add('on-cooldown');
  setTimeout(()=>{ rollOnCooldown=false; btn.classList.remove('on-cooldown'); },ROLL_COOLDOWN_MS);
}

function addXP(amount){
  gs.xp+=amount; let leveled=false;
  while(gs.xp>=xpForLevel(gs.level)){
    gs.xp-=xpForLevel(gs.level); gs.level++; gs.stars++;
    if(gs.level>gs.highestLevel) gs.highestLevel=gs.level; leveled=true;
  }
  if(leveled) showLevelUp();
}
function trackRarest(rarity){
  if(!gs.rarestRolled){ gs.rarestRolled=rarity.name; return; }
  const cur=RARITIES.find(r=>r.name===gs.rarestRolled);
  if(!cur||rarity.mult>cur.mult) gs.rarestRolled=rarity.name;
}

// ═══════════════════════════════════════════════════════════════
// AUTO ROLLER
// ═══════════════════════════════════════════════════════════════
function restartAutoRoll(){
  if(autoTimer){ clearInterval(autoTimer); autoTimer=null; }
  if(gs.autoUnlocked&&gs.autoEnabled) autoTimer=setInterval(()=>performRoll(true),1000);
}
function unlockAutoRoller(){
  if(gs.autoUnlocked||gs.coins<AUTO_UNLOCK_COST) return;
  gs.coins-=AUTO_UNLOCK_COST; gs.autoUnlocked=true; gs.autoEnabled=true;
  restartAutoRoll(); updateUI(); updateAutoRollerUI();
}
function toggleAutoRoller(){
  if(!gs.autoUnlocked) return;
  gs.autoEnabled=!gs.autoEnabled; restartAutoRoll(); updateAutoRollerUI();
}

// ═══════════════════════════════════════════════════════════════
// DISCOVERY & CODEX
// ═══════════════════════════════════════════════════════════════
function discoverRarity(rarity){
  if(gs.discovered.includes(rarity.name)) return;
  gs.discovered.push(rarity.name); renderCodex(); showDiscovery(rarity);
}
function showDiscovery(rarity){
  const ov=document.getElementById('discovery-overlay'); ov.classList.remove('hidden');
  const inner=document.getElementById('discovery-inner'), clone=inner.cloneNode(true);
  inner.parentNode.replaceChild(clone,inner);
  document.getElementById('discovery-name').textContent=rarity.name;
  document.getElementById('discovery-name').style.color=rarity.color;
  document.getElementById('discovery-mult').textContent=formatNum(rarity.mult)+'× multiplier';
  clearTimeout(ov._t); ov._t=setTimeout(()=>ov.classList.add('hidden'),2600);
}
function renderCodex(){
  const container=document.getElementById('rarity-table'); container.innerHTML='';
  document.getElementById('codex-fraction').textContent=gs.discovered.length+' / 40';
  for(const r of RARITIES){
    const known=gs.discovered.includes(r.name);
    const row=document.createElement('div'); row.className='rarity-row'+(known?'':' mystery');
    if(known){
      row.innerHTML=`<span class="rarity-dot" style="background:${r.color};box-shadow:0 0 5px ${r.color}88;"></span><span class="rarity-row-name" style="color:${r.color};">${r.name}</span><span class="rarity-row-mult">${formatNum(r.mult)}×<span style="color:var(--text-muted);font-size:.55rem;"> ${formatOdds(r.weight)}</span></span>`;
    } else {
      row.innerHTML=`<span class="rarity-dot"></span><span class="rarity-row-name">???</span><span class="rarity-row-mult" style="color:var(--border-bright);">–</span>`;
    }
    container.appendChild(row);
  }
}

// ═══════════════════════════════════════════════════════════════
// ACHIEVEMENTS
// ═══════════════════════════════════════════════════════════════
function checkAllAchievements(){
  for(const ach of ACHIEVEMENTS){
    const cur=getMasteryLevel(ach.id); if(cur>=ach.maxLevel) continue;
    if((gs[ach.statKey]??0)>=ach.thresholds[cur]){
      gs.mastery[ach.id]=cur+1; showAchievementToast(ach,cur+1);
      renderMasteryPanel(); checkAllAchievements(); return;
    }
  }
}
function showAchievementToast(ach,newLvl){
  const toast=document.getElementById('achievement-toast'); toast.classList.remove('hidden');
  const inner=document.getElementById('achievement-toast-inner'), clone=inner.cloneNode(true);
  inner.parentNode.replaceChild(clone,inner);
  document.getElementById('ach-toast-icon').textContent=ach.icon;
  document.getElementById('ach-toast-name').textContent=ach.name+' '+romanNumeral(newLvl);
  document.getElementById('ach-toast-name').style.color=ach.color;
  document.getElementById('ach-toast-level').textContent='Level '+newLvl+' unlocked';
  document.getElementById('ach-toast-bonus').textContent=ach.bonusFn(newLvl);
  clearTimeout(toast._t); toast._t=setTimeout(()=>toast.classList.add('hidden'),3200);
}
function renderMasteryPanel(){
  const container=document.getElementById('mastery-achievements-list'); if(!container) return;
  container.innerHTML='';
  for(const ach of ACHIEVEMENTS){
    const curLvl=getMasteryLevel(ach.id), maxed=curLvl>=ach.maxLevel;
    const statVal=gs[ach.statKey]??0;
    const threshold=maxed?ach.thresholds[ach.maxLevel-1]:ach.thresholds[curLvl];
    const progress=maxed?1:Math.min(1,statVal/threshold);
    const card=document.createElement('div'); card.className='ach-card'+(maxed?' completed':'');
    card.innerHTML=`<div class="ach-header"><span class="ach-icon">${ach.icon}</span><span class="ach-name" style="color:${ach.color};">${ach.name}</span><span class="ach-level-badge" style="color:${ach.color};border-color:${ach.color}44;background:${ach.color}11;">${curLvl>0?romanNumeral(curLvl):'–'}</span></div>
      <div class="ach-progress-row"><div class="ach-progress-wrap"><div class="ach-progress-fill" style="width:${(progress*100).toFixed(1)}%;background:${ach.color};"></div></div><span class="ach-progress-text">${maxed?'MAXED':formatNum(statVal)+' / '+formatNum(threshold)}</span></div>
      <div class="ach-bonus">${ach.desc} — <span>${curLvl>0?ach.bonusFn(curLvl):'none yet'}</span></div>
      ${!maxed&&curLvl<ach.maxLevel-1?`<div class="ach-next">Next: ${ach.bonusFn(curLvl+1)}</div>`:''}`;
    container.appendChild(card);
  }
}

// ═══════════════════════════════════════════════════════════════
// CARDS
// ═══════════════════════════════════════════════════════════════
function drawCard(count=1){
  if(gs.rebirthCoins<CARD_COST*count) return;
  gs.rebirthCoins-=CARD_COST*count;
  let lastDrawn=null;
  for(let n=0;n<count;n++){
    let rand=Math.random()*CARD_TOTAL_WEIGHT; let drawn=CARD_DEFS[0];
    for(const cd of CARD_DEFS){ rand-=cd.weight; if(rand<=0){drawn=cd;break;} }
    drawn.apply(gs.cards); lastDrawn=drawn;
  }
  if(count===1) showCardToast(lastDrawn);
  else showCardToast(null,count);
  renderCardsPanel(); updateUI(); scheduleSave();
}
function showCardToast(card,multi){
  const toast=document.getElementById('card-draw-toast'); toast.classList.remove('hidden');
  const inner=document.getElementById('card-draw-inner'), clone=inner.cloneNode(true);
  inner.parentNode.replaceChild(clone,inner);
  if(multi){
    document.getElementById('card-draw-label').textContent='🃏 ×'+multi+' CARDS DRAWN';
    document.getElementById('card-draw-name').textContent='Check your active cards!';
    document.getElementById('card-draw-name').style.color='var(--accent2)';
    document.getElementById('card-draw-bonus').textContent='';
  } else {
    document.getElementById('card-draw-label').textContent='🃏 CARD DRAWN';
    document.getElementById('card-draw-name').textContent=card.name;
    document.getElementById('card-draw-name').style.color=card.color;
    document.getElementById('card-draw-bonus').textContent=card.desc;
  }
  clearTimeout(toast._t); toast._t=setTimeout(()=>toast.classList.add('hidden'),2800);
}
function renderCardsPanel(){
  const list=document.getElementById('cards-active-list'); if(!list) return;
  const c=gs.cards;
  const items=[
    {k:'coinMult',  label:'Coin Mult bonus',  val:c.coinMult>0?'+'+c.coinMult.toFixed(2)+'×':null},
    {k:'xpMult',    label:'XP Mult bonus',    val:c.xpMult>0?'+'+c.xpMult.toFixed(2)+'×':null},
    {k:'maxRoll',   label:'Max Roll bonus',   val:c.maxRoll>0?'+'+c.maxRoll:null},
    {k:'minRoll',   label:'Min Roll bonus',   val:c.minRoll>0?'+'+c.minRoll:null},
    {k:'extraDice', label:'Extra Dice',       val:c.extraDice>0?'+'+c.extraDice:null},
    {k:'luck',      label:'Luck bonus',       val:c.luck>0?'+'+c.luck.toFixed(2):null},
    {k:'megaChance',label:'Mega Chance',      val:c.megaChance>0?'+'+c.megaChance.toFixed(2)+'%':null},
  ].filter(i=>i.val!==null);
  const label=document.getElementById('cards-count-label');
  if(label) label.textContent='('+items.length+' bonuses active)';
  if(!items.length){ list.innerHTML='<div class="cards-empty">No cards drawn yet.</div>'; return; }
  list.innerHTML=items.map(i=>`<div class="card-bonus-row"><span class="card-bonus-label">${i.label}</span><span class="card-bonus-val">${i.val}</span></div>`).join('');
}

// ═══════════════════════════════════════════════════════════════
// HISTORY / DISPLAY
// ═══════════════════════════════════════════════════════════════
function addRecentRoll(results,totalCoins,isMega){
  const top=results.reduce((a,b)=>b.rarity.mult>a.rarity.mult?b:a);
  recentRolls.unshift({results,totalCoins,topRarity:top.rarity,isMega});
  if(recentRolls.length>50) recentRolls.pop();
  if(historyOpen) renderHistory();
  const el=document.getElementById('roll-history-count'); if(el) el.textContent=recentRolls.length?`(${recentRolls.length})`:'';
}
function renderHistory(){
  const list=document.getElementById('recent-rolls-list'); list.innerHTML='';
  if(!recentRolls.length){ list.innerHTML='<div class="roll-entry placeholder">– No rolls –</div>'; return; }
  for(const roll of recentRolls){
    const el=document.createElement('div'); el.className='roll-entry';
    const facesStr=roll.results.map(r=>`🎲${r.face}`).join(' ');
    const label=roll.results.length>1?roll.results.map(r=>r.rarity.name).join(', '):roll.topRarity.name;
    el.innerHTML=`<span class="roll-dot" style="background:${roll.topRarity.color};box-shadow:0 0 4px ${roll.topRarity.color}66;"></span><span class="roll-rarity-name" style="color:${roll.topRarity.color};" title="${label}">${label}</span><span class="roll-dice-val">${facesStr}</span>${roll.isMega?'<span class="roll-mega-tag">⚡MEGA</span>':''}<span class="roll-coins">+${formatNum(roll.totalCoins)} ¢</span>`;
    list.appendChild(el);
  }
}
function toggleHistory(forceOpen){
  historyOpen=forceOpen!==undefined?forceOpen:!historyOpen;
  document.getElementById('roll-history-drawer').classList.toggle('drawer-open',historyOpen);
  document.getElementById('roll-history-drawer').classList.toggle('drawer-closed',!historyOpen);
  document.getElementById('history-toggle-btn').classList.toggle('active',historyOpen);
  if(historyOpen) renderHistory();
}
function updateDiceDisplay(results,anyMega){
  const row=document.getElementById('dice-faces-row'), lblEl=document.getElementById('dice-rarity-label');
  const megaEl=document.getElementById('mega-roll-flash');
  while(row.children.length<results.length){ const d=document.createElement('div'); d.className='dice-face-single'; d.innerHTML='<span class="dice-face-val"></span>'; row.appendChild(d); }
  while(row.children.length>results.length) row.removeChild(row.lastChild);
  for(let i=0;i<results.length;i++){
    const {rarity,face,isMega}=results[i]; const dEl=row.children[i]; const vEl=dEl.querySelector('.dice-face-val');
    vEl.textContent=face; vEl.style.color=isMega?'#ff3cac':rarity.color;
    dEl.style.setProperty('--current-color',rarity.color); dEl.style.setProperty('--current-glow',rarity.color+'55');
    dEl.classList.remove('dice-glow','mega-glow'); void dEl.offsetWidth;
    dEl.classList.add(isMega?'mega-glow':'dice-glow');
  }
  const top=results.reduce((a,b)=>b.rarity.mult>a.rarity.mult?b:a);
  lblEl.textContent=(results.length>1?results.length+'× — ':'')+top.rarity.name.toUpperCase(); lblEl.style.color=top.rarity.color;
  megaEl.classList.toggle('hidden',!anyMega);
  const btn=document.getElementById('roll-btn'); btn.classList.remove('rolling'); void btn.offsetWidth; btn.classList.add('rolling');
}
function spawnCoinPop(amount,color,isMega){
  const c=document.getElementById('coin-pop-container'), el=document.createElement('div'); el.className='coin-pop';
  el.textContent=(isMega?'⚡ ':'')+'+'+formatNum(amount)+'¢'; el.style.color=isMega?'#ff3cac':color;
  el.style.fontSize=isMega?'1.1rem':'0.88rem'; el.style.left=(30+Math.random()*140)+'px'; el.style.top=(60+Math.random()*40)+'px';
  el.style.setProperty('--tx',(Math.random()*80-40)+'px'); el.style.setProperty('--ty',-(50+Math.random()*50)+'px');
  c.appendChild(el); setTimeout(()=>el.remove(),950);
}
function showLevelUp(){
  const ov=document.getElementById('levelup-overlay');
  document.getElementById('levelup-sub').textContent='LEVEL '+gs.level+' — ⭐ +1 STAR';
  ov.classList.remove('hidden'); setTimeout(()=>ov.classList.add('hidden'),1300);
}

// ═══════════════════════════════════════════════════════════════
// BUY FUNCTIONS (same as v5)
// ═══════════════════════════════════════════════════════════════
function buyCoinGain(){ if(gs.coinGainLevel>=COINGAIN_CAP) return; const c=coinGainCost(); if(gs.coins<c) return; gs.coins-=c; gs.coinGainLevel++; }
function buyCoinMult(){ if(gs.coinMultLevel>=COINMULT_CAP) return; const c=coinMultCost(); if(gs.coins<c) return; gs.coins-=c; gs.coinMultLevel++; }
function buyMaxRoll() { if(gs.maxRollLevel>=MAXROLL_CAP)   return; const c=maxRollCost();  if(gs.coins<c) return; gs.coins-=c; gs.maxRollLevel++;  }
function buy_s_coinMult()  { if(gs.s_coinMult>=S_COINMULT_CAP||gs.stars<1) return; gs.stars--;  gs.s_coinMult++;  }
function buy_s_maxRoll()   { if(gs.s_maxRoll>=S_MAXROLL_CAP  ||gs.stars<1) return; gs.stars--;  gs.s_maxRoll++;   }
function buy_s_minRoll()   { if(gs.s_minRoll>=S_MINROLL_CAP  ||gs.stars<3) return; gs.stars-=3; gs.s_minRoll++;   }
function buy_s_extraDice() { if(gs.s_extraDice>=S_EXTRADICE_CAP) return; const c=s_extraDiceCosts()[gs.s_extraDice]; if(gs.stars<c) return; gs.stars-=c; gs.s_extraDice++; }
function buy_s_megaChance(){ if(gs.s_megaChance>=S_MEGACHANCE_CAP) return; const c=s_megaChanceCost(); if(gs.stars<c) return; gs.stars-=c; gs.s_megaChance++; }
function buy_s_luck()      { if(gs.s_luck>=S_LUCK_CAP||gs.stars<3) return; gs.stars-=3; gs.s_luck++; }
function buy_a_coinMult()  { if(gs.a_coinMult>=A_COINMULT_CAP) return; const c=a_coinMultCost(); if(gs.rebirthCoins<c) return; gs.rebirthCoins-=c; gs.a_coinMult++; }
function buy_a_xpMult()    { if(gs.a_xpMult>=A_XPMULT_CAP)    return; const c=a_xpMultCost();   if(gs.rebirthCoins<c) return; gs.rebirthCoins-=c; gs.a_xpMult++; }
function buy_a_maxRoll()   { if(gs.a_maxRoll>=A_MAXROLL_CAP)   return; const c=a_maxRollCost();  if(gs.rebirthCoins<c) return; gs.rebirthCoins-=c; gs.a_maxRoll++; }
function buy_a_minRoll()   { if(gs.a_minRoll>=A_MINROLL_CAP)   return; const c=a_minRollCost();  if(gs.rebirthCoins<c) return; gs.rebirthCoins-=c; gs.a_minRoll++; }
function buy_a_extraDice() { if(gs.a_extraDice>=A_EXTRADICE_CAP) return; const c=a_extraDiceCost(); if(gs.rebirthCoins<c) return; gs.rebirthCoins-=c; gs.a_extraDice++; }
function buy_ac_coinMult() { if(gs.ac_coinMult>=AC_COINMULT_CAP) return; const c=ac_coinMultCost(); if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_coinMult++; }
function buy_ac_ppMult()   { if(gs.ac_ppMult>=AC_PPMULT_CAP)     return; const c=ac_ppMultCost();   if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_ppMult++; }
function buy_ac_xpMult()   { if(gs.ac_xpMult>=AC_XPMULT_CAP)     return; const c=ac_xpMultCost();   if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_xpMult++; }
function buy_ac_maxRoll()  { if(gs.ac_maxRoll>=AC_MAXROLL_CAP)    return; const c=ac_maxRollCost();  if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_maxRoll++; }
function buy_ac_minRoll()  { if(gs.ac_minRoll>=AC_MINROLL_CAP)    return; const c=ac_minRollCost();  if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_minRoll++; }
function buy_ac_extraDice(){ if(gs.ac_extraDice>=AC_EXTRADICE_CAP) return; const c=ac_extraDiceCost(); if(gs.ascCoins<c) return; gs.ascCoins-=c; gs.ac_extraDice++; }
function buyMaxLoop(fn,canFn){ let n=0; while(canFn()&&n<500000){fn();n++;} updateUI(); scheduleSave(); }

// ═══════════════════════════════════════════════════════════════
// PRESTIGE ACTIONS
// ═══════════════════════════════════════════════════════════════
function keepPermanent(){
  return {
    rebirthCount:gs.rebirthCount, ascCoins:gs.ascCoins, ascensionCount:gs.ascensionCount,
    ac_coinMult:gs.ac_coinMult, ac_ppMult:gs.ac_ppMult, ac_xpMult:gs.ac_xpMult,
    ac_maxRoll:gs.ac_maxRoll, ac_minRoll:gs.ac_minRoll, ac_extraDice:gs.ac_extraDice,
    autoUnlocked:gs.autoUnlocked, autoEnabled:gs.autoEnabled,
    mastery:JSON.parse(JSON.stringify(gs.mastery)), discovered:gs.discovered.slice(),
    totalRolls:gs.totalRolls, totalCoinsEarned:gs.totalCoinsEarned,
    allTimeMaxCoins:gs.allTimeMaxCoins||0, betterRollsCount:gs.betterRollsCount,
    totalMegas:gs.totalMegas, highestLevel:Math.max(gs.highestLevel,gs.level),
    rarestRolled:gs.rarestRolled, overrollLevel:gs.overrollLevel,
    totalPlayedMs:getTotalPlayedMs(), sessionLoginTime:Date.now(),
  };
}
function openRebirthModal(){
  document.getElementById('rebirth-modal-gain').textContent=formatNum(rebirthCoinsForCoins(gs.coins))+' ✦';
  document.getElementById('rebirth-modal').classList.remove('hidden');
}
function doRebirth(){
  if(gs.coins<REBIRTH_COST_COINS) return;
  const gained=rebirthCoinsForCoins(gs.coins);
  const keep=keepPermanent(); keep.rebirthCoins=(gs.rebirthCoins||0)+gained;
  // Also keep rebirth shop upgrades
  keep.a_coinMult=gs.a_coinMult; keep.a_xpMult=gs.a_xpMult;
  keep.a_maxRoll=gs.a_maxRoll; keep.a_minRoll=gs.a_minRoll; keep.a_extraDice=gs.a_extraDice;
  gs=defaultState(); Object.assign(gs,keep);
  recentRolls=[]; restartAutoRoll(); fullRender(); scheduleSave();
}
function openAscensionModal(){
  document.getElementById('ascension-modal-gain').textContent=formatNum(ascensionCoinsForRC(gs.rebirthCoins))+' 💠';
  document.getElementById('ascension-modal').classList.remove('hidden');
}
function doAscension(){
  if(gs.rebirthCoins<ASCENSION_RC_COST) return;
  const gained=ascensionCoinsForRC(gs.rebirthCoins);
  const keep=keepPermanent(); keep.ascCoins=(gs.ascCoins||0)+gained; keep.ascensionCount=(gs.ascensionCount||0)+1;
  keep.rebirthCoins=0; // Spent on ascension
  gs=defaultState(); Object.assign(gs,keep);
  recentRolls=[]; restartAutoRoll(); fullRender(); scheduleSave();
}
function openOverrollModal(tier){
  const def=OVERROLL_TIERS[tier-1]; pendingOverrollTier=tier;
  const costStr=formatNum(def.cost)+(def.costType==='coins'?' ¢':def.costType==='rebirthCoins'?' ✦':' 💠');
  document.getElementById('overroll-modal-title').textContent='🔄 '+def.label;
  document.getElementById('overroll-modal-desc').innerHTML=
    `<strong>Cost:</strong> ${costStr}<br><strong>Resets:</strong> ALL upgrades, coins, XP, level, cards<br><strong>Grants:</strong> ×${def.coinX} coins, ×${def.xpX} XP, ×${def.rcX} RC, ×${def.acX} AC${def.extraDice?', +'+def.extraDice+' extra dice':''}`;
  document.getElementById('overroll-modal').classList.remove('hidden');
}
function doOverroll(){
  const def=OVERROLL_TIERS[pendingOverrollTier-1]; if(!def) return;
  if(def.costType==='coins'&&gs.coins<def.cost) return;
  if(def.costType==='rebirthCoins'&&gs.rebirthCoins<def.cost) return;
  if(def.costType==='ascCoins'&&gs.ascCoins<def.cost) return;
  const keep=keepPermanent(); keep.overrollLevel=pendingOverrollTier;
  gs=defaultState(); Object.assign(gs,keep);
  recentRolls=[]; restartAutoRoll(); fullRender(); scheduleSave();
}

// ═══════════════════════════════════════════════════════════════
// LEADERBOARD (global DB)
// ═══════════════════════════════════════════════════════════════
async function renderLeaderboard(){
  const list=document.getElementById('leaderboard-list');
  list.innerHTML='<div class="lb-empty">Loading…</div>';
  const res=await apiCall('leaderboard',{tab:lbTab},'GET');
  list.innerHTML='';
  if(!res.ok||!res.rows?.length){ list.innerHTML='<div class="lb-empty">No players yet — start rolling!</div>'; return; }
  res.rows.slice(0,30).forEach((e,i)=>{
    const isSelf=e.nickname===currentNickname&&currentNickname;
    const col=lbTab==='current'?e.current_coins:e.alltime_coins;
    const row=document.createElement('div'); row.className='lb-row'+(isSelf?' lb-self':'');
    row.innerHTML=`<span class="lb-rank">${['🥇','🥈','🥉'][i]||'#'+(i+1)}</span><span class="lb-name">${e.nickname||'???'}${isSelf?' (you)':''}</span><span class="lb-score">${formatNum(col)} ¢</span>`;
    list.appendChild(row);
  });
  const el=document.getElementById('lb-last-update');
  if(el) el.textContent='Last update: '+new Date().toLocaleTimeString();
}

// ═══════════════════════════════════════════════════════════════
// PATCH NOTES
// ═══════════════════════════════════════════════════════════════
function renderPatchNotes(){
  const container=document.getElementById('patchnotes-content'); container.innerHTML='';
  for(const p of [...PATCH_NOTES].reverse()){
    const section=document.createElement('div'); section.className='pn-section';
    section.innerHTML=`<div class="pn-version">${p.version}</div><div class="pn-date">${p.date}</div><ul class="pn-list">${p.notes.map(n=>`<li>${n}</li>`).join('')}</ul>`;
    container.appendChild(section);
  }
}

// ═══════════════════════════════════════════════════════════════
// UI UPDATE
// ═══════════════════════════════════════════════════════════════
function updateUI(){
  document.getElementById('stars-amount').textContent=formatNum(gs.stars);
  document.getElementById('rc-amount').textContent=formatNum(gs.rebirthCoins);
  document.getElementById('ac-amount').textContent=formatNum(gs.ascCoins);
  document.getElementById('coins-display').textContent=formatNum(gs.coins);
  document.getElementById('level-display').textContent=gs.level;
  const xpN=xpForLevel(gs.level);
  document.getElementById('xp-bar-fill').style.width=Math.min(100,gs.xp/xpN*100)+'%';
  document.getElementById('xp-bar-text').textContent=formatNum(gs.xp)+' / '+formatNum(xpN);
  // Forge
  sc('coingain',gs.coinGainLevel,COINGAIN_CAP,coinGainCost(),gs.coins);
  document.getElementById('coingain-display').textContent=getCoinFlat();
  sc('coinmult',gs.coinMultLevel,COINMULT_CAP,coinMultCost(),gs.coins);
  document.getElementById('coinmult-display').textContent=getCoinMult().toFixed(2);
  sc('maxroll',gs.maxRollLevel,MAXROLL_CAP,maxRollCost(),gs.coins);
  document.getElementById('maxroll-display').textContent=getMaxRoll();
  // Star
  sc2('s-coinmult',gs.s_coinMult,S_COINMULT_CAP,1,gs.stars,'s-coinmult-display',Math.pow(1.1,gs.s_coinMult).toFixed(2));
  sc2('s-maxroll',gs.s_maxRoll,S_MAXROLL_CAP,1,gs.stars);
  sc2('s-minroll',gs.s_minRoll,S_MINROLL_CAP,3,gs.stars,'s-minroll-display',getMinRoll());
  const sEdMaxed=gs.s_extraDice>=S_EXTRADICE_CAP, sEdCost=sEdMaxed?0:s_extraDiceCosts()[gs.s_extraDice];
  sc('s-extradice',gs.s_extraDice,S_EXTRADICE_CAP,sEdCost,gs.stars);
  const sEdCostEl=document.getElementById('s-extradice-cost'); if(sEdCostEl) sEdCostEl.textContent=sEdMaxed?'MAX':sEdCost;
  const sEdDEl=document.getElementById('s-extradice-display'); if(sEdDEl) sEdDEl.textContent=gs.s_extraDice;
  const smcCost=s_megaChanceCost(); sc('s-megachance',gs.s_megaChance,S_MEGACHANCE_CAP,smcCost,gs.stars);
  const smcEl=document.getElementById('s-megachance-cost'); if(smcEl) smcEl.textContent=formatNum(smcCost);
  const smcDEl=document.getElementById('s-megachance-display'); if(smcDEl) smcDEl.textContent=getMegaChancePct().toFixed(2);
  sc('s-luck',gs.s_luck,S_LUCK_CAP,3,gs.stars);
  const slEl=document.getElementById('s-luck-display'); if(slEl) slEl.textContent=getLuckMult().toFixed(2);
  // Rebirth shop
  scCost('a-coinmult',gs.a_coinMult,A_COINMULT_CAP,a_coinMultCost(),gs.rebirthCoins,'a-coinmult-display',Math.pow(1.1,gs.a_coinMult).toFixed(2));
  scCost('a-xpmult',gs.a_xpMult,A_XPMULT_CAP,a_xpMultCost(),gs.rebirthCoins,'a-xpmult-display',getXpMult().toFixed(2));
  scCost('a-maxroll',gs.a_maxRoll,A_MAXROLL_CAP,a_maxRollCost(),gs.rebirthCoins);
  scCost('a-minroll',gs.a_minRoll,A_MINROLL_CAP,a_minRollCost(),gs.rebirthCoins);
  scCost('a-extradice',gs.a_extraDice,A_EXTRADICE_CAP,a_extraDiceCost(),gs.rebirthCoins,'a-extradice-display',gs.a_extraDice);
  // Ascension shop
  scCost('ac-coinmult',gs.ac_coinMult,AC_COINMULT_CAP,ac_coinMultCost(),gs.ascCoins,'ac-coinmult-display',(1+gs.ac_coinMult*0.25).toFixed(2));
  scCost('ac-ppmult',gs.ac_ppMult,AC_PPMULT_CAP,ac_ppMultCost(),gs.ascCoins,'ac-ppmult-display',(1+gs.ac_ppMult*0.1).toFixed(2));
  scCost('ac-xpmult',gs.ac_xpMult,AC_XPMULT_CAP,ac_xpMultCost(),gs.ascCoins,'ac-xpmult-display',getXpMult().toFixed(2));
  scCost('ac-maxroll',gs.ac_maxRoll,AC_MAXROLL_CAP,ac_maxRollCost(),gs.ascCoins);
  scCost('ac-minroll',gs.ac_minRoll,AC_MINROLL_CAP,ac_minRollCost(),gs.ascCoins);
  scCost('ac-extradice',gs.ac_extraDice,AC_EXTRADICE_CAP,ac_extraDiceCost(),gs.ascCoins,'ac-extradice-display',gs.ac_extraDice);
  // Overroll
  OVERROLL_TIERS.forEach((def,i)=>{
    const btn=document.getElementById('overroll'+(i+1)+'-btn'); if(!btn) return;
    const have=def.costType==='coins'?gs.coins:def.costType==='rebirthCoins'?gs.rebirthCoins:gs.ascCoins;
    btn.disabled=have<def.cost||(gs.overrollLevel>=def.tier);
    btn.textContent=gs.overrollLevel>=def.tier?'✓ '+def.label+' (ACTIVE)':'🔄 '+def.label;
  });
  // Prestige / cards buttons
  const rTrig=document.getElementById('rebirth-trigger-btn'); if(rTrig) rTrig.disabled=gs.coins<REBIRTH_COST_COINS;
  const aTrig=document.getElementById('ascension-trigger-btn'); if(aTrig) aTrig.disabled=gs.rebirthCoins<ASCENSION_RC_COST;
  const cb=document.getElementById('buy-card-btn'); if(cb) cb.disabled=gs.rebirthCoins<CARD_COST;
  const cb10=document.getElementById('buy-card-x10-btn'); if(cb10) cb10.disabled=gs.rebirthCoins<CARD_COST*10;
  updateAutoRollerUI();
}

// Helpers to reduce repetition
function sc(id,lvl,cap,cost,cur){
  const maxed=lvl>=cap; const btn=document.getElementById('buy-'+id+'-btn');
  const mxBtn=document.getElementById('buymax-'+id+'-btn'); const lvlEl=document.getElementById(id+'-level');
  if(lvlEl) lvlEl.textContent=lvl;
  const costEl=btn?btn.querySelector('.btn-cost'):null;
  if(costEl) costEl.textContent=maxed?'MAX':formatNum(cost);
  if(btn)   btn.disabled  =maxed||cur<cost;
  if(mxBtn) mxBtn.disabled=maxed||cur<cost;
  const card=btn?btn.closest('.upgrade-card'):null;
  if(card) card.classList.toggle('maxed',maxed);
}
function sc2(id,lvl,cap,cost,cur,dispId,dispVal){ sc(id,lvl,cap,cost,cur); if(dispId){ const e=document.getElementById(dispId); if(e) e.textContent=dispVal; } }
function scCost(id,lvl,cap,cost,cur,dispId,dispVal){
  sc(id,lvl,cap,cost,cur);
  const cEl=document.getElementById(id+'-cost'); if(cEl) cEl.textContent=lvl>=cap?'MAX':formatNum(cost);
  if(dispId){ const e=document.getElementById(dispId); if(e) e.textContent=dispVal; }
}

function updateAutoRollerUI(){
  const unlockBtn=document.getElementById('buy-auto-btn'), toggleBtn=document.getElementById('toggle-auto-btn');
  const statusEl=document.getElementById('auto-roller-status');
  if(!gs.autoUnlocked){
    if(unlockBtn){unlockBtn.style.display='';unlockBtn.disabled=gs.coins<AUTO_UNLOCK_COST;}
    if(toggleBtn) toggleBtn.style.display='none';
    if(statusEl){statusEl.textContent='Not unlocked';statusEl.className='ar-status';}
  } else {
    if(unlockBtn) unlockBtn.style.display='none';
    if(toggleBtn){ toggleBtn.style.display=''; }
    if(gs.autoEnabled){
      if(toggleBtn){toggleBtn.textContent='⏸ PAUSE';toggleBtn.className='auto-toggle-btn';}
      if(statusEl){statusEl.textContent='Active — 1/s';statusEl.className='ar-status active';}
    } else {
      if(toggleBtn){toggleBtn.textContent='▶ RESUME';toggleBtn.className='auto-toggle-btn paused-state';}
      if(statusEl){statusEl.textContent='Paused';statusEl.className='ar-status paused';}
    }
  }
}

function switchShop(name){
  document.querySelectorAll('.shop-tab').forEach(t=>t.classList.toggle('active',t.dataset.shop===name));
  document.querySelectorAll('.shop-panel').forEach(p=>p.classList.toggle('active-shop',p.id==='shop-'+name));
}

// ═══════════════════════════════════════════════════════════════
// PROFILE
// ═══════════════════════════════════════════════════════════════
function openProfile(){
  const el=document.getElementById('profile-nickname-input'); if(el) el.value=currentNickname||'';
  document.getElementById('p-time').textContent=formatTime(getTotalPlayedMs());
  document.getElementById('p-rolled').textContent=formatNum(gs.totalRolls);
  document.getElementById('p-maxlevel').textContent=gs.highestLevel;
  document.getElementById('p-rebirths').textContent=gs.rebirthCount;
  document.getElementById('p-alltime').textContent=formatNum(gs.allTimeMaxCoins||0);
  document.getElementById('p-megas').textContent=formatNum(gs.totalMegas);
  document.getElementById('p-dicecount').textContent=getDiceCount();
  const rarestR=gs.rarestRolled?RARITIES.find(r=>r.name===gs.rarestRolled):null;
  const rEl=document.getElementById('p-rarest'); if(rEl){rEl.textContent=gs.rarestRolled||'–';rEl.style.color=rarestR?rarestR.color:'';}
  document.getElementById('p-minroll').textContent=getMinRoll();
  document.getElementById('p-maxroll').textContent=getMaxRoll();
  document.getElementById('p-luck').textContent='×'+getLuckMult().toFixed(2);
  document.getElementById('p-mega').textContent=getMegaChancePct().toFixed(2)+'%';
  const orDef=OVERROLL_TIERS[gs.overrollLevel-1];
  document.getElementById('p-overroll').textContent=orDef?orDef.label:'None';
  document.getElementById('p-or-coin').textContent='×'+(orDef?.coinX||1);
  document.getElementById('p-or-xp').textContent='×'+(orDef?.xpX||1);
  document.getElementById('p-or-rc').textContent='×'+(orDef?.rcX||1);
  document.getElementById('profile-modal').classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════════════
// SAVE / LOAD (DB)
// ═══════════════════════════════════════════════════════════════
function scheduleSave(){
  if(saveScheduled) return;
  saveScheduled=true;
  setTimeout(async()=>{ saveScheduled=false; await saveToServer(); },3000);
}

async function saveToServer(){
  if(!authToken) return;
  setSyncStatus('↑ Saving…','syncing');
  gs.totalPlayedMs=getTotalPlayedMs(); gs.sessionLoginTime=Date.now();
  const res=await apiCall('save',{ state:gs });
  if(res.ok){ setSyncStatus('✓ Saved','synced'); setTimeout(()=>setSyncStatus('',''),3000); }
  else { setSyncStatus('✗ Save failed','error'); }
}

async function loadFromServer(){
  if(!authToken) return false;
  setSyncStatus('↓ Loading…','syncing');
  const res=await apiCall('load',{},'GET');
  if(!res.ok){ setSyncStatus('✗ Load failed','error'); return false; }
  if(res.state){
    gs=Object.assign(defaultState(),res.state);
    if(!Array.isArray(gs.discovered)) gs.discovered=[];
    if(!gs.mastery) gs.mastery={roller:0,prospector:0,reborn:0,highroller:0,breaker:0,evolution:0};
    if(!gs.cards) gs.cards={coinMult:0,xpMult:0,maxRoll:0,minRoll:0,extraDice:0,luck:0,megaChance:0};
    gs.sessionLoginTime=Date.now();
  }
  if(res.nickname) currentNickname=res.nickname;
  setSyncStatus('✓ Loaded','synced'); setTimeout(()=>setSyncStatus('',''),3000);
  return true;
}

// ═══════════════════════════════════════════════════════════════
// EXPORT / IMPORT
// ═══════════════════════════════════════════════════════════════
function exportSave(){
  gs.totalPlayedMs=getTotalPlayedMs(); gs.sessionLoginTime=Date.now();
  const blob=new Blob([JSON.stringify(gs,null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
  a.download='dice_ascendant_save.json'; a.click(); URL.revokeObjectURL(a.href);
}
function importSave(file){
  const reader=new FileReader();
  reader.onload=(e)=>{
    try {
      const data=JSON.parse(e.target.result);
      const newGs=Object.assign(defaultState(),data);
      if(!Array.isArray(newGs.discovered)) newGs.discovered=[];
      if(!newGs.mastery) newGs.mastery={roller:0,prospector:0,reborn:0,highroller:0,breaker:0,evolution:0};
      if(!newGs.cards) newGs.cards={coinMult:0,xpMult:0,maxRoll:0,minRoll:0,extraDice:0,luck:0,megaChance:0};
      newGs.sessionLoginTime=Date.now();
      gs=newGs;
      recentRolls=[]; restartAutoRoll(); fullRender();
      scheduleSave();
      document.getElementById('profile-modal').classList.add('hidden');
      alert('Save imported successfully!');
    } catch(err){ alert('Invalid save file: '+err.message); }
  };
  reader.readAsText(file);
}

// ═══════════════════════════════════════════════════════════════
// HARD RESET
// ═══════════════════════════════════════════════════════════════
async function hardReset(){
  gs=defaultState(); recentRolls=[];
  const row=document.getElementById('dice-faces-row');
  if(row) row.innerHTML='<div class="dice-face-single"><span class="dice-face-val">?</span></div>';
  const lbl=document.getElementById('dice-rarity-label'); if(lbl){lbl.textContent='ROLL TO BEGIN';lbl.style.color='';}
  const mf=document.getElementById('mega-roll-flash'); if(mf) mf.classList.add('hidden');
  if(autoTimer){clearInterval(autoTimer);autoTimer=null;}
  fullRender();
  await saveToServer(); // save blank state to server too
}

function fullRender(){
  renderCodex(); renderHistory(); renderMasteryPanel(); renderCardsPanel();
  const el=document.getElementById('roll-history-count'); if(el) el.textContent='';
  toggleHistory(false); updateAutoRollerUI(); updateUI();
}

// ═══════════════════════════════════════════════════════════════
// AUTH UI
// ═══════════════════════════════════════════════════════════════
function showAuthModal(){
  const m=document.getElementById('auth-modal'); if(m) m.classList.remove('hidden');
}
function hideAuthModal(){
  const m=document.getElementById('auth-modal'); if(m) m.classList.add('hidden');
}
function showAuthError(formType,msg){
  const el=document.getElementById(formType+'-error'); if(!el) return;
  el.textContent=msg; el.classList.remove('hidden');
}
function clearAuthErrors(){
  document.querySelectorAll('.auth-error').forEach(e=>{e.textContent='';e.classList.add('hidden');});
}

async function doLogin(){
  clearAuthErrors();
  const username=(document.getElementById('login-username')?.value||'').trim();
  const password=document.getElementById('login-password')?.value||'';
  if(!username||!password){ showAuthError('login','Please fill in all fields.'); return; }
  const btn=document.getElementById('login-btn'); if(btn) btn.disabled=true;
  const res=await apiCall('login',{username,password});
  if(btn) btn.disabled=false;
  if(!res.ok){ showAuthError('login',res.error||'Login failed.'); return; }
  setAuth(res.token,res.username,res.nickname||res.username);
  hideAuthModal();
  const loaded=await loadFromServer();
  if(!loaded) gs=defaultState();
  restartAutoRoll(); fullRender();
  setInterval(async()=>{ if(!document.getElementById('profile-modal').classList.contains('hidden')) openProfile(); },1000);
}

async function doRegister(){
  clearAuthErrors();
  const username=(document.getElementById('reg-username')?.value||'').trim();
  const nickname=(document.getElementById('reg-nickname')?.value||'').trim();
  const password=document.getElementById('reg-password')?.value||'';
  if(!username||!password){ showAuthError('register','Please fill in all fields.'); return; }
  const btn=document.getElementById('register-btn'); if(btn) btn.disabled=true;
  const res=await apiCall('register',{username,password,nickname:nickname||username});
  if(btn) btn.disabled=false;
  if(!res.ok){ showAuthError('register',res.error||'Registration failed.'); return; }
  setAuth(res.token,res.username,res.nickname||res.username);
  hideAuthModal();
  gs=defaultState();
  restartAutoRoll(); fullRender();
  setInterval(async()=>{ if(!document.getElementById('profile-modal').classList.contains('hidden')) openProfile(); },1000);
}

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
async function init(){
  // Setup dice display
  const row=document.getElementById('dice-faces-row');
  if(row&&!row.children.length) row.innerHTML='<div class="dice-face-single"><span class="dice-face-val">?</span></div>';

  function adjustLayout(){
    const tbH=document.getElementById('shop-tab-bar')?.offsetHeight||40;
    document.documentElement.style.setProperty('--tabbar-h',tbH+'px');
    const ml=document.getElementById('main-layout'); if(ml) ml.style.top=(52+tbH)+'px';
  }
  adjustLayout(); window.addEventListener('resize',adjustLayout);

  // If we have a token, try loading from DB — otherwise show auth modal
  if(authToken){
    const badge=document.getElementById('header-username-badge');
    if(badge) badge.textContent=currentNickname||currentUsername;
    const loaded=await loadFromServer();
    if(!loaded){
      // Token invalid/expired — show login
      clearAuth(); showAuthModal();
    } else {
      restartAutoRoll(); fullRender();
    }
  } else {
    showAuthModal();
    // Show a demo state so it doesn't look broken behind the modal
    fullRender();
  }

  // ── AUTH EVENTS ──
  document.querySelectorAll('.auth-tab').forEach(t=>t.addEventListener('click',()=>{
    document.querySelectorAll('.auth-tab').forEach(x=>x.classList.toggle('active',x===t));
    document.getElementById('auth-login-form').classList.toggle('hidden',t.dataset.authtab!=='login');
    document.getElementById('auth-register-form').classList.toggle('hidden',t.dataset.authtab!=='register');
    clearAuthErrors();
  }));
  document.getElementById('login-btn')?.addEventListener('click',doLogin);
  document.getElementById('register-btn')?.addEventListener('click',doRegister);
  document.getElementById('login-password')?.addEventListener('keydown',e=>{ if(e.key==='Enter') doLogin(); });
  document.getElementById('reg-password')?.addEventListener('keydown',e=>{ if(e.key==='Enter') doRegister(); });

  // Import trigger on auth screen
  document.getElementById('auth-import-trigger-btn')?.addEventListener('click',()=>{
    alert('Log in first, then use the Import button inside your Profile.');
  });

  // ── ROLL ──
  document.getElementById('roll-btn')?.addEventListener('click',()=>performRoll(false));

  // ── FORGE ──
  const forgeMap={
    'coingain':{fn:buyCoinGain,can:()=>gs.coinGainLevel<COINGAIN_CAP&&gs.coins>=coinGainCost()},
    'coinmult':{fn:buyCoinMult,can:()=>gs.coinMultLevel<COINMULT_CAP&&gs.coins>=coinMultCost()},
    'maxroll' :{fn:buyMaxRoll, can:()=>gs.maxRollLevel<MAXROLL_CAP&&gs.coins>=maxRollCost()},
  };
  for(const[id,{fn,can}] of Object.entries(forgeMap)){
    document.getElementById('buy-'+id+'-btn')?.addEventListener('click',()=>{fn();updateUI();scheduleSave();});
    document.getElementById('buymax-'+id+'-btn')?.addEventListener('click',()=>buyMaxLoop(fn,can));
  }

  // ── STAR SHOP ──
  const starMap={
    's-coinmult' :{fn:buy_s_coinMult,  can:()=>gs.s_coinMult<S_COINMULT_CAP&&gs.stars>=1},
    's-maxroll'  :{fn:buy_s_maxRoll,   can:()=>gs.s_maxRoll<S_MAXROLL_CAP&&gs.stars>=1},
    's-minroll'  :{fn:buy_s_minRoll,   can:()=>gs.s_minRoll<S_MINROLL_CAP&&gs.stars>=3},
    's-extradice':{fn:buy_s_extraDice, can:()=>gs.s_extraDice<S_EXTRADICE_CAP&&gs.stars>=(s_extraDiceCosts()[gs.s_extraDice]||99)},
    's-megachance':{fn:buy_s_megaChance,can:()=>gs.s_megaChance<S_MEGACHANCE_CAP&&gs.stars>=s_megaChanceCost()},
    's-luck'     :{fn:buy_s_luck,      can:()=>gs.s_luck<S_LUCK_CAP&&gs.stars>=3},
  };
  for(const[id,{fn,can}] of Object.entries(starMap)){
    document.getElementById('buy-'+id+'-btn')?.addEventListener('click',()=>{fn();updateUI();scheduleSave();});
    document.getElementById('buymax-'+id+'-btn')?.addEventListener('click',()=>buyMaxLoop(fn,can));
  }

  // ── REBIRTH SHOP ──
  const rbMap={
    'a-coinmult' :{fn:buy_a_coinMult, can:()=>gs.a_coinMult<A_COINMULT_CAP&&gs.rebirthCoins>=a_coinMultCost()},
    'a-xpmult'   :{fn:buy_a_xpMult,   can:()=>gs.a_xpMult<A_XPMULT_CAP&&gs.rebirthCoins>=a_xpMultCost()},
    'a-maxroll'  :{fn:buy_a_maxRoll,  can:()=>gs.a_maxRoll<A_MAXROLL_CAP&&gs.rebirthCoins>=a_maxRollCost()},
    'a-minroll'  :{fn:buy_a_minRoll,  can:()=>gs.a_minRoll<A_MINROLL_CAP&&gs.rebirthCoins>=a_minRollCost()},
    'a-extradice':{fn:buy_a_extraDice,can:()=>gs.a_extraDice<A_EXTRADICE_CAP&&gs.rebirthCoins>=a_extraDiceCost()},
  };
  for(const[id,{fn,can}] of Object.entries(rbMap)){
    document.getElementById('buy-'+id+'-btn')?.addEventListener('click',()=>{fn();updateUI();scheduleSave();});
    document.getElementById('buymax-'+id+'-btn')?.addEventListener('click',()=>buyMaxLoop(fn,can));
  }

  // ── ASCENSION SHOP ──
  const acMap={
    'ac-coinmult' :{fn:buy_ac_coinMult, can:()=>gs.ac_coinMult<AC_COINMULT_CAP&&gs.ascCoins>=ac_coinMultCost()},
    'ac-ppmult'   :{fn:buy_ac_ppMult,   can:()=>gs.ac_ppMult<AC_PPMULT_CAP&&gs.ascCoins>=ac_ppMultCost()},
    'ac-xpmult'   :{fn:buy_ac_xpMult,   can:()=>gs.ac_xpMult<AC_XPMULT_CAP&&gs.ascCoins>=ac_xpMultCost()},
    'ac-maxroll'  :{fn:buy_ac_maxRoll,  can:()=>gs.ac_maxRoll<AC_MAXROLL_CAP&&gs.ascCoins>=ac_maxRollCost()},
    'ac-minroll'  :{fn:buy_ac_minRoll,  can:()=>gs.ac_minRoll<AC_MINROLL_CAP&&gs.ascCoins>=ac_minRollCost()},
    'ac-extradice':{fn:buy_ac_extraDice,can:()=>gs.ac_extraDice<AC_EXTRADICE_CAP&&gs.ascCoins>=ac_extraDiceCost()},
  };
  for(const[id,{fn,can}] of Object.entries(acMap)){
    document.getElementById('buy-'+id+'-btn')?.addEventListener('click',()=>{fn();updateUI();scheduleSave();});
    document.getElementById('buymax-'+id+'-btn')?.addEventListener('click',()=>buyMaxLoop(fn,can));
  }

  // ── REBIRTH / ASCENSION / OVERROLL ──
  document.getElementById('rebirth-trigger-btn')?.addEventListener('click',openRebirthModal);
  document.getElementById('confirm-rebirth-btn')?.addEventListener('click',()=>{ document.getElementById('rebirth-modal').classList.add('hidden'); doRebirth(); });
  document.getElementById('cancel-rebirth-btn')?.addEventListener('click',()=>document.getElementById('rebirth-modal').classList.add('hidden'));
  document.getElementById('ascension-trigger-btn')?.addEventListener('click',openAscensionModal);
  document.getElementById('confirm-ascension-btn')?.addEventListener('click',()=>{ document.getElementById('ascension-modal').classList.add('hidden'); doAscension(); });
  document.getElementById('cancel-ascension-btn')?.addEventListener('click',()=>document.getElementById('ascension-modal').classList.add('hidden'));
  [1,2,3].forEach(t=>document.getElementById('overroll'+t+'-btn')?.addEventListener('click',()=>openOverrollModal(t)));
  document.getElementById('confirm-overroll-btn')?.addEventListener('click',()=>{ document.getElementById('overroll-modal').classList.add('hidden'); doOverroll(); });
  document.getElementById('cancel-overroll-btn')?.addEventListener('click',()=>document.getElementById('overroll-modal').classList.add('hidden'));

  // ── CARDS ──
  document.getElementById('buy-card-btn')?.addEventListener('click',()=>drawCard(1));
  document.getElementById('buy-card-x10-btn')?.addEventListener('click',()=>drawCard(10));

  // ── AUTO ──
  document.getElementById('buy-auto-btn')?.addEventListener('click',unlockAutoRoller);
  document.getElementById('toggle-auto-btn')?.addEventListener('click',toggleAutoRoller);

  // ── SHOP TABS ──
  document.querySelectorAll('.shop-tab').forEach(t=>t.addEventListener('click',()=>switchShop(t.dataset.shop)));
  document.getElementById('mastery-tab-btn')?.addEventListener('click',()=>switchShop('mastery'));

  // ── HISTORY ──
  document.getElementById('history-toggle-btn')?.addEventListener('click',()=>toggleHistory());
  document.getElementById('history-close-btn')?.addEventListener('click',()=>toggleHistory(false));

  // ── LEADERBOARD ──
  document.getElementById('leaderboard-btn')?.addEventListener('click',()=>{
    renderLeaderboard(); document.getElementById('leaderboard-modal').classList.remove('hidden');
  });
  document.getElementById('leaderboard-close-btn')?.addEventListener('click',()=>document.getElementById('leaderboard-modal').classList.add('hidden'));
  document.querySelectorAll('.lb-tab').forEach(t=>t.addEventListener('click',()=>{
    lbTab=t.dataset.lbtab;
    document.querySelectorAll('.lb-tab').forEach(x=>x.classList.toggle('active',x===t));
    renderLeaderboard();
  }));

  // ── PROFILE ──
  document.getElementById('profile-btn')?.addEventListener('click',openProfile);
  document.getElementById('profile-close-btn')?.addEventListener('click',()=>document.getElementById('profile-modal').classList.add('hidden'));
  document.getElementById('profile-nickname-save-btn')?.addEventListener('click',async()=>{
    const nick=(document.getElementById('profile-nickname-input')?.value||'').trim();
    if(!nick) return;
    const res=await apiCall('set_nickname',{nickname:nick});
    if(res.ok){ currentNickname=nick; localStorage.setItem('da_nickname',nick); const b=document.getElementById('header-username-badge'); if(b) b.textContent=nick; }
    else alert(res.error||'Failed to update nickname.');
  });

  // ── EXPORT / IMPORT ──
  document.getElementById('export-btn')?.addEventListener('click',exportSave);
  document.getElementById('import-file-input')?.addEventListener('change',(e)=>{
    const file=e.target.files?.[0]; if(file) importSave(file); e.target.value='';
  });

  // ── PATCH NOTES ──
  document.getElementById('patchnotes-btn')?.addEventListener('click',()=>{ renderPatchNotes(); document.getElementById('patchnotes-modal').classList.remove('hidden'); });
  document.getElementById('patchnotes-close-btn')?.addEventListener('click',()=>document.getElementById('patchnotes-modal').classList.add('hidden'));

  // ── RESET ──
  document.getElementById('hard-reset-btn')?.addEventListener('click',()=>document.getElementById('reset-modal').classList.remove('hidden'));
  document.getElementById('confirm-reset-btn')?.addEventListener('click',async()=>{ document.getElementById('reset-modal').classList.add('hidden'); await hardReset(); });
  document.getElementById('cancel-reset-btn')?.addEventListener('click',()=>document.getElementById('reset-modal').classList.add('hidden'));

  // ── AUTO SAVE (server) every 30s ──
  setInterval(saveToServer,30000);
  window.addEventListener('beforeunload',saveToServer);
}

document.addEventListener('DOMContentLoaded',init);
