import { PRICE_TABLE } from './priceTable';

const listeners = new Set();

const state = {
  sessionStartTs: null,
  lastUpdateTs: null,
  battleId: null,
  players: [],
  monsters: [],
  playerDamage: {},
  playerDamageTaken: {},
  partyDamage: 0,
  partyDamageTaken: 0,
  encountersCompleted: 0,
  coinsGained: 0,
  revenueGained: 0,
  estimatedValueGained: 0,
  loot: {},
  unknownValueLoot: {},
  xpGainedBySkill: {},
  totalExpGained: 0,
  totalLevelExpGained: 0,
  lastAbilityByPlayer: {},
  isInCombat: false,
};

const internal = {
  lastActionCount: null,
  lastItemCountsByHash: {},
  lastSkillExp: {},
  lastPlayerDmg: {},
  lastMonsterDmg: {},
  lastPlayerHP: {},
  playerIndexToName: {},
  monsterIndexToName: {},
};

function emit() {
  const snapshot = getWsState();
  listeners.forEach((cb) => cb(snapshot));
}

function toNumber(value) {
  if (typeof value === 'number') return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function updateSessionStart(timestamp) {
  if (!state.sessionStartTs) state.sessionStartTs = timestamp || Date.now();
}

function updateLastTimestamp(timestamp) {
  state.lastUpdateTs = timestamp || Date.now();
}

function normalizeName(text, fallback) {
  if (typeof text === 'string' && text.trim()) return text.trim();
  return fallback;
}

function handleNewBattle(data, timestamp) {
  updateSessionStart(timestamp);
  state.isInCombat = true;
  state.battleId = data.battleId || state.battleId;

  const players = Array.isArray(data.players) ? data.players : [];
  internal.playerIndexToName = {};
  state.players = players.map((p, idx) => {
    const name = normalizeName(p?.name, `Player ${idx + 1}`);
    internal.playerIndexToName[idx] = name;
    return {
      name,
      currentHP: toNumber(p?.currentHitpoints),
      maxHP: toNumber(p?.maxHitpoints),
      currentMP: toNumber(p?.currentManapoints),
      maxMP: toNumber(p?.maxManapoints),
      combatStyle: p?.combatStyleHrid || p?.primaryTraining || '',
    };
  });

  const monsters = Array.isArray(data.monsters) ? data.monsters : [];
  internal.monsterIndexToName = {};
  state.monsters = monsters.map((m, idx) => {
    const name = normalizeName(m?.name, m?.hrid?.split('/').pop()?.replace(/_/g, ' ') || `Monster ${idx + 1}`);
    internal.monsterIndexToName[idx] = name;
    return {
      name,
      hrid: m?.hrid || '',
    };
  });

  internal.lastPlayerDmg = {};
  internal.lastMonsterDmg = {};
  internal.lastPlayerHP = {};
  emit();
}

function updatePlayerVitalsFromBattle(pMap) {
  if (!pMap) return;
  const updatedPlayers = [...state.players];
  Object.entries(pMap).forEach(([idx, entry]) => {
    const index = Number(idx);
    const name = internal.playerIndexToName[index] || `Player ${index + 1}`;
    const playerIndex = updatedPlayers.findIndex((p) => p.name === name);
    const current = {
      name,
      currentHP: toNumber(entry.cHP),
      maxHP: toNumber(entry.mHP),
      currentMP: toNumber(entry.cMP),
      maxMP: toNumber(entry.mMP),
      combatStyle: updatedPlayers[playerIndex]?.combatStyle || '',
    };

    if (playerIndex >= 0) {
      updatedPlayers[playerIndex] = current;
    } else {
      updatedPlayers.push(current);
    }

    if (entry.abilityHrid) state.lastAbilityByPlayer[name] = entry.abilityHrid;
  });
  state.players = updatedPlayers;
}

function handleBattleUpdated(data, timestamp) {
  updateSessionStart(timestamp);
  state.isInCombat = true;
  state.battleId = data.battleId || state.battleId;

  const pMap = data.pMap || {};
  const mMap = data.mMap || {};

  updatePlayerVitalsFromBattle(pMap);

  Object.entries(pMap).forEach(([idx, entry]) => {
    const index = Number(idx);
    const name = internal.playerIndexToName[index] || `Player ${index + 1}`;
    const dmg = toNumber(entry.dmgCounter);
    const prev = internal.lastPlayerDmg[index] || 0;
    const delta = Math.max(0, dmg - prev);
    internal.lastPlayerDmg[index] = dmg;

    if (delta > 0) {
      state.playerDamage[name] = (state.playerDamage[name] || 0) + delta;
      state.partyDamage += delta;
    }

    const currentHP = toNumber(entry.cHP);
    const prevHP = internal.lastPlayerHP[index];
    if (typeof prevHP === 'number') {
      const taken = Math.max(0, prevHP - currentHP);
      if (taken > 0) {
        state.playerDamageTaken[name] = (state.playerDamageTaken[name] || 0) + taken;
        state.partyDamageTaken += taken;
      }
    }
    internal.lastPlayerHP[index] = currentHP;
  });

  Object.entries(mMap).forEach(([idx, entry]) => {
    const index = Number(idx);
    const dmg = toNumber(entry.dmgCounter);
    const prev = internal.lastMonsterDmg[index] || 0;
    const delta = Math.max(0, dmg - prev);
    internal.lastMonsterDmg[index] = dmg;

    if (delta > 0) state.partyDamageTaken += delta;
  });

  emit();
}

function applyItemDelta(item, delta) {
  if (delta <= 0) return;
  if (item.itemHrid === '/items/coin') {
    state.coinsGained += delta;
    state.revenueGained += delta;
    state.estimatedValueGained += delta;
    return;
  }
  state.loot[item.itemHrid] = (state.loot[item.itemHrid] || 0) + delta;

  const price = PRICE_TABLE[item.itemHrid];
  if (typeof price === 'number') {
    state.estimatedValueGained += delta * price;
  } else {
    state.unknownValueLoot[item.itemHrid] = (state.unknownValueLoot[item.itemHrid] || 0) + delta;
  }
}

function handleItemsUpdated(data) {
  const items = Array.isArray(data.endCharacterItems) ? data.endCharacterItems : [];
  items.forEach((item) => {
    if (item.itemLocationHrid !== '/item_locations/inventory') return;
    const hash = item.hash || `${item.characterID || '0'}::${item.itemHrid}::${item.enhancementLevel || 0}`;
    const count = toNumber(item.count);
    const prev = internal.lastItemCountsByHash[hash] || 0;
    const delta = count - prev;
    internal.lastItemCountsByHash[hash] = count;
    applyItemDelta(item, delta);
  });
}

function handleSkillsUpdated(skills) {
  const skillList = Array.isArray(skills) ? skills : [];
  skillList.forEach((skill) => {
    const hrid = skill.skillHrid || '';
    if (!hrid) return;
    const exp = toNumber(skill.experience);
    const prev = internal.lastSkillExp[hrid] || 0;
    const delta = exp - prev;
    internal.lastSkillExp[hrid] = exp;
    if (delta <= 0) return;

    state.xpGainedBySkill[hrid] = (state.xpGainedBySkill[hrid] || 0) + delta;
    state.totalExpGained += delta;
    if (hrid === '/skills/total_level') state.totalLevelExpGained += delta;
  });
}

function handleActionCompleted(data, timestamp) {
  updateSessionStart(timestamp);
  const action = data.endCharacterAction || {};
  const currentCount = toNumber(action.currentCount);
  if (currentCount && internal.lastActionCount !== null) {
    const delta = Math.max(0, currentCount - internal.lastActionCount);
    state.encountersCompleted += delta;
  }
  if (currentCount) internal.lastActionCount = currentCount;

  handleItemsUpdated(data);
  handleSkillsUpdated(data.endCharacterSkills);
  emit();
}

function handleMessage(payload, timestamp) {
  if (!payload || typeof payload !== 'object') return;
  const message = payload.data && payload.type === 'message' ? payload.data : payload;
  const type = message?.type || payload?.eventType;
  if (!type) return;
  updateLastTimestamp(timestamp);

  if (type === 'new_battle') return handleNewBattle(message, timestamp);
  if (type === 'battle_updated') return handleBattleUpdated(message, timestamp);
  if (type === 'items_updated') return handleItemsUpdated(message);
  if (type === 'action_completed') return handleActionCompleted(message, timestamp);
}

function parseMessageData(messageEvent) {
  const raw = messageEvent?.data;
  if (!raw) return null;

  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (raw instanceof ArrayBuffer) {
    try {
      const decoded = new TextDecoder('utf-8').decode(raw);
      return JSON.parse(decoded);
    } catch {
      return null;
    }
  }

  if (raw instanceof Blob) {
    return raw.text().then((text) => {
      try {
        return JSON.parse(text);
      } catch {
        return null;
      }
    });
  }

  return null;
}

export function initWebSocketTracker() {
  if (typeof window === 'undefined' || window.__mwiWsPatched) return;
  window.__mwiWsPatched = true;

  const OriginalWebSocket = window.WebSocket;
  window.WebSocket = function (...args) {
    const ws = new OriginalWebSocket(...args);
    ws.addEventListener('message', (event) => {
      const maybePromise = parseMessageData(event);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then((data) => handleMessage(data, Date.now()));
      } else {
        handleMessage(maybePromise, Date.now());
      }
    });
    return ws;
  };

  window.WebSocket.prototype = OriginalWebSocket.prototype;
  Object.setPrototypeOf(window.WebSocket, OriginalWebSocket);
}

export function onWsUpdate(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getWsState() {
  return {
    ...state,
    players: [...state.players],
    monsters: [...state.monsters],
    playerDamage: { ...state.playerDamage },
    playerDamageTaken: { ...state.playerDamageTaken },
    loot: { ...state.loot },
    unknownValueLoot: { ...state.unknownValueLoot },
    xpGainedBySkill: { ...state.xpGainedBySkill },
    lastAbilityByPlayer: { ...state.lastAbilityByPlayer },
  };
}

export function resetWsSession() {
  state.sessionStartTs = null;
  state.lastUpdateTs = null;
  state.battleId = null;
  state.players = [];
  state.monsters = [];
  state.playerDamage = {};
  state.playerDamageTaken = {};
  state.partyDamage = 0;
  state.partyDamageTaken = 0;
  state.encountersCompleted = 0;
  state.coinsGained = 0;
  state.revenueGained = 0;
  state.estimatedValueGained = 0;
  state.loot = {};
  state.unknownValueLoot = {};
  state.xpGainedBySkill = {};
  state.totalExpGained = 0;
  state.totalLevelExpGained = 0;
  state.lastAbilityByPlayer = {};
  state.isInCombat = false;

  internal.lastActionCount = null;
  internal.lastItemCountsByHash = {};
  internal.lastSkillExp = {};
  internal.lastPlayerDmg = {};
  internal.lastMonsterDmg = {};
  internal.lastPlayerHP = {};
  internal.playerIndexToName = {};
  internal.monsterIndexToName = {};

  emit();
}
