import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'guild-config.json');

function loadAll() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    }
  } catch (err) {
    console.error('[Store] Gagal membaca guild-config.json:', err);
  }
  return {};
}

function saveAll(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_PATH);
}

const cache = loadAll();

export function getGuildConfig(guildId) {
  if (!cache[guildId]) {
    cache[guildId] = {
      avatarLogEnabled: false,
      avatarLogChannelId: null,
      logGlobalAvatar: true,
      logServerAvatar: true,
      modLogEnabled: false,
      modLogChannelId: null,
      warnings: {},
    };
    saveAll(cache);
  }
  return cache[guildId];
}

export function updateGuildConfig(guildId, patch) {
  const current = getGuildConfig(guildId);
  cache[guildId] = { ...current, ...patch };
  saveAll(cache);
  return cache[guildId];
}

export function addUserWarning(guildId, userId, moderatorName, reason) {
  const cfg = getGuildConfig(guildId);
  if (!cfg.warnings[userId]) cfg.warnings[userId] = [];
  cfg.warnings[userId].unshift({
    reason,
    moderator: moderatorName,
    timestamp: new Date().toISOString(),
  });
  saveAll(cache);
  return cfg.warnings[userId];
}
