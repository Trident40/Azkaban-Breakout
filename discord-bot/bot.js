// Live Discord Server Status Bot for Azkaban Breakout (hmp-azkaban-br)
// Updates a SINGLE persistent status message in place (never spams new posts)
// and responds to /status slash commands.

require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const {
  ActivityType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} = require('discord.js');

const BOT_TOKEN = process.env["DISCORD_BOT_TOKEN"] || process.env.DISCORD_BOT_TOKEN || '';
const CLIENT_ID = process.env.DISCORD_CLIENT_ID || '';
const GUILD_ID = process.env.DISCORD_GUILD_ID || "";
const STATUS_CHANNEL_ID =
  process.env.DISCORD_STATUS_CHANNEL_ID || "";
const SERVER_STATUS_URL = process.env.SERVER_STATUS_URL || "http://127.0.0.1:3777/status";
const STATUS_AUTH_SECRET = process.env["AZKABAN_STATUS_SECRET"] || process.env.AZKABAN_STATUS_SECRET || '';
const POLL_INTERVAL_MS = 15000;
const UPDATE_PRESENCE = true;
const SHOW_MATCH_DETAILS = true;
const DEFAULT_ACCENT_COLOR = 13938487;
const SERVER_DISPLAY_NAME = "Azkaban Breakout · Highlands BR";
const STATE_FILE = path.join(__dirname, 'status-message.json');
const EMBED_FOOTER_TAG = 'Azkaban Breakout · Live Status Monitor';

if (!BOT_TOKEN) {
  console.error('[discord-bot] Missing bot token in environment (' + "DISCORD_BOT_TOKEN" + ').');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

let cachedStatusMessage = null;
let pollInFlight = false;
let pollTimer = null;

function readSavedMessageRef() {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (raw && typeof raw.channelId === 'string' && typeof raw.messageId === 'string') {
      return raw;
    }
  } catch {
    // ignore corrupt state file
  }
  return null;
}

function writeSavedMessageRef(channelId, messageId) {
  try {
    fs.writeFileSync(
      STATE_FILE,
      JSON.stringify({ channelId, messageId, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('[discord-bot] Failed to persist status-message.json:', err?.message || err);
  }
}

function formatDuration(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return h + 'h ' + m + 'm';
  if (m > 0) return m + 'm ' + s + 's';
  return s + 's';
}

function formatStageDisplay(status) {
  if (!status || !status.online) {
    return {
      badge: '🔴 Server Offline',
      stageName: 'Offline / Restarting',
      stageDetail: 'Unable to reach the ArcaneMP server status feed.',
      color: 0xe11d48,
      presenceText: 'Server Offline',
    };
  }

  const playersOnline = Number(status.playersOnline) || 0;
  const maxPlayers = Math.max(1, Number(status.maxPlayers) || 100);
  const minPlayers = Math.max(1, Number(status.minPlayers) || 2);
  const stage = String(status.stage || 'LOBBY').toUpperCase();

  if (stage === 'LOBBY') {
    return {
      badge: '🟢 Online · Azkaban Staging',
      stageName: 'Azkaban Staging Lobby',
      stageDetail:
        'Awaiting prisoners (' +
        Number(status.queuedCount ?? playersOnline) +
        '/' +
        minPlayers +
        ' needed to start countdown)',
      color: 0x10b981,
      presenceText: playersOnline + '/' + maxPlayers + ' · Azkaban Staging',
    };
  }

  if (stage === 'COUNTDOWN') {
    const cd = Math.max(0, Math.ceil(Number(status.countdownSec) || 0));
    return {
      badge: '🟡 Online · Launch Countdown',
      stageName: 'Breakout Countdown (' + cd + 's)',
      stageDetail: 'Minimum players reached — launching to ' + (status.arenaName || 'Hogwarts Highlands'),
      color: 0xf59e0b,
      presenceText: playersOnline + '/' + maxPlayers + ' · Launching in ' + cd + 's',
    };
  }

  if (stage === 'DROPPING') {
    return {
      badge: '🔵 Online · Match Deploying',
      stageName: 'Aerial Breakout Deployment',
      stageDetail: (Number(status.aliveCount) || playersOnline) + ' prisoners deploying into the arena',
      color: 0x38bdf8,
      presenceText: (Number(status.aliveCount) || playersOnline) + '/' + maxPlayers + ' · Deploying',
    };
  }

  if (stage === 'ACTIVE') {
    const alive = Number(status.aliveCount) || 0;
    const storm = status.storm;
    const phaseLabel = storm
      ? 'Phase ' +
        storm.phaseNumber +
        '/' +
        storm.totalPhases +
        ' · ' +
        (storm.isShrinking ? 'Storm Closing' : 'Safe Wait') +
        ' (' +
        formatDuration(storm.secondsRemaining) +
        ')'
      : 'Battle In Progress';
    return {
      badge: storm && storm.isShrinking ? '🟣 Online · Storm Closing' : '⚔️ Online · Active Match',
      stageName: 'Active Match · ' + phaseLabel,
      stageDetail: storm
        ? 'Safe radius: ' + storm.currentRadiusMeters + 'm · Storm damage: ' + storm.damagePerSecond + ' HP/s'
        : alive + ' survivors remaining in match',
      color: storm && storm.isShrinking ? 0x8b5cf6 : 0xef4444,
      presenceText: alive + ' Alive · ' + (storm ? 'Storm Phase ' + storm.phaseNumber + '/' + storm.totalPhases : 'Active Match'),
    };
  }

  if (stage === 'FINISHED') {
    const req = Math.max(0, Math.ceil(Number(status.requeueCountdownSec) || 0));
    return {
      badge: '🏆 Online · Victory Podium',
      stageName: 'Victory Summary',
      stageDetail: 'Match concluded — returning all players to Azkaban in ' + req + 's',
      color: DEFAULT_ACCENT_COLOR,
      presenceText: playersOnline + '/' + maxPlayers + ' · Match Complete',
    };
  }

  return {
    badge: '🟢 Online',
    stageName: status.stageLabel || stage,
    stageDetail: playersOnline + '/' + maxPlayers + ' players connected',
    color: DEFAULT_ACCENT_COLOR,
    presenceText: playersOnline + '/' + maxPlayers + ' Online',
  };
}

function buildStatusEmbed(status) {
  const info = formatStageDisplay(status);
  const embed = new EmbedBuilder()
    .setColor(info.color)
    .setTitle(SERVER_DISPLAY_NAME)
    .setDescription('**' + info.badge + '**\n' + info.stageDetail)
    .setFooter({ text: EMBED_FOOTER_TAG })
    .setTimestamp();

  if (!status || !status.online) {
    embed.addFields(
      { name: 'Server Status', value: '🔴 Offline', inline: true },
      { name: 'Players In Server', value: '0 / —', inline: true },
      { name: 'Current Stage', value: 'Offline', inline: true }
    );
    return embed;
  }

  const playersOnline = Number(status.playersOnline) || 0;
  const maxPlayers = Number(status.maxPlayers) || 100;
  const stagedCount = Number(status.stagedCount) || 0;
  const aliveCount = Number(status.aliveCount) || 0;
  const eliminatedCount = Number(status.eliminatedCount) || 0;

  let playerSummary = '**' + playersOnline + ' / ' + maxPlayers + '** connected';
  if (status.stage === 'ACTIVE' || status.stage === 'DROPPING') {
    playerSummary += '\n' + aliveCount + ' Alive · ' + eliminatedCount + ' Eliminated';
    if (stagedCount > 0) playerSummary += ' · ' + stagedCount + ' Staged';
  } else {
    playerSummary += '\n' + (Number(status.queuedCount) || playersOnline) + ' Queued (Min ' + (Number(status.minPlayers) || 2) + ')';
  }

  embed.addFields(
    { name: 'Server Status', value: '🟢 Online (Up ' + formatDuration(status.uptimeSec) + ')', inline: true },
    { name: 'Players In Server', value: playerSummary, inline: true },
    { name: 'Current Match Stage', value: info.stageName, inline: false }
  );

  if (SHOW_MATCH_DETAILS) {
    const extras = [];
    if (status.arenaName) extras.push('**Arena:** ' + status.arenaName);
    if (status.storm && status.stage === 'ACTIVE') {
      extras.push(
        '**Dementor Storm:** ' +
          status.storm.phaseLabel +
          ' (' +
          status.storm.currentRadiusMeters +
          'm radius · ' +
          status.storm.damagePerSecond +
          ' HP/s)'
      );
    }
    if (status.mostWanted && status.mostWanted.name) {
      extras.push(
        '**Most Wanted:** ' +
          status.mostWanted.name +
          ' (' +
          status.mostWanted.eliminations +
          ' elims · +' +
          status.mostWanted.rewardGalleons +
          'G)'
      );
    }
    if (Number(status.activeEvidenceBeams) > 0) {
      extras.push('**Active Gold Evidence Beams:** ' + status.activeEvidenceBeams);
    }
    if (extras.length > 0) {
      embed.addFields({ name: 'Live Match Intel', value: extras.join('\n'), inline: false });
    }
  }

  return embed;
}

async function fetchServerStatus() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const headers = { Accept: 'application/json' };
    if (STATUS_AUTH_SECRET) {
      headers.Authorization = 'Bearer ' + STATUS_AUTH_SECRET;
    }
    const res = await fetch(SERVER_STATUS_URL, { headers, signal: controller.signal });
    if (!res.ok) {
      return { online: false, error: 'HTTP ' + res.status };
    }
    const json = await res.json();
    return { ...json, online: true };
  } catch (err) {
    return { online: false, error: err?.message || 'Unreachable' };
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveSingleStatusMessage(channel) {
  // 1. Reuse in-memory message handle if we already have it for this channel
  if (cachedStatusMessage && cachedStatusMessage.channelId === channel.id) {
    return cachedStatusMessage;
  }

  // 2. Check persisted status-message.json so restarts/redeploys keep editing the SAME message
  const saved = readSavedMessageRef();
  if (saved && saved.channelId === channel.id) {
    try {
      const existing = await channel.messages.fetch(saved.messageId);
      if (existing) {
        cachedStatusMessage = existing;
        return existing;
      }
    } catch {
      // Message was deleted manually; continue to scan/create fallback
    }
  }

  // 3. Scan recent channel messages for our bot's status card to prevent duplicates even if state file was lost
  try {
    const recent = await channel.messages.fetch({ limit: 25 });
    const botMatch = recent.find(
      (msg) =>
        msg.author?.id === client.user?.id &&
        Array.isArray(msg.embeds) &&
        msg.embeds.some((e) => e.footer?.text === EMBED_FOOTER_TAG)
    );
    if (botMatch) {
      cachedStatusMessage = botMatch;
      writeSavedMessageRef(channel.id, botMatch.id);
      return botMatch;
    }
  } catch (err) {
    console.warn('[discord-bot] Could not scan recent channel messages:', err?.message || err);
  }

  return null;
}

async function updateSingleStatusMessage(status) {
  if (!STATUS_CHANNEL_ID) return;
  const channel = await client.channels.fetch(STATUS_CHANNEL_ID).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    console.warn('[discord-bot] Status channel not found or not text-based:', STATUS_CHANNEL_ID);
    return;
  }

  const embed = buildStatusEmbed(status);
  const existing = await resolveSingleStatusMessage(channel);
  if (existing) {
    try {
      const edited = await existing.edit({ embeds: [embed] });
      cachedStatusMessage = edited;
      writeSavedMessageRef(channel.id, edited.id);
      return;
    } catch (err) {
      // Only create a new message if the tracked message no longer exists (code 10008)
      if (err && err.code !== 10008) {
        throw err;
      }
      cachedStatusMessage = null;
    }
  }

  const created = await channel.send({ embeds: [embed] });
  cachedStatusMessage = created;
  writeSavedMessageRef(channel.id, created.id);
}

async function runPollCycle() {
  if (pollInFlight) return;
  pollInFlight = true;
  try {
    const status = await fetchServerStatus();
    if (UPDATE_PRESENCE && client.user) {
      const info = formatStageDisplay(status);
      client.user.setPresence({
        status: status.online ? 'online' : 'dnd',
        activities: [{ name: info.presenceText, type: ActivityType.Watching }],
      });
    }
    await updateSingleStatusMessage(status);
  } catch (err) {
    console.warn('[discord-bot] Poll cycle failed:', err?.message || err);
  } finally {
    pollInFlight = false;
  }
}

async function registerSlashCommands() {
  const appId = CLIENT_ID || client.user?.id;
  if (!appId) return;

  const commands = [
    new SlashCommandBuilder()
      .setName('status')
      .setDescription('Check live server status, connected players, and current match stage')
      .toJSON(),
  ];

  const rest = new REST({ version: '10' }).setToken(BOT_TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(appId, GUILD_ID), { body: commands });
      console.log('[discord-bot] Registered /status slash command for guild ' + GUILD_ID);
    } else {
      await rest.put(Routes.applicationCommands(appId), { body: commands });
      console.log('[discord-bot] Registered global /status slash command');
    }
  } catch (err) {
    console.warn('[discord-bot] Slash command registration warning:', err?.message || err);
  }
}

client.once('ready', async () => {
  console.log('[discord-bot] Logged in as ' + client.user.tag + ' | Polling ' + SERVER_STATUS_URL);
  await registerSlashCommands();
  await runPollCycle();
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(runPollCycle, POLL_INTERVAL_MS);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'status') return;

  // Ephemeral reply so /status checks never spam public channels either
  await interaction.deferReply({ ephemeral: true });
  const status = await fetchServerStatus();
  const embed = buildStatusEmbed(status);
  await interaction.editReply({ embeds: [embed] });
});

client.login(BOT_TOKEN);
