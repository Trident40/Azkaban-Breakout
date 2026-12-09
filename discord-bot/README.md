# Azkaban Breakout — Discord Status Bot

A lightweight **discord.js v14** status bot that tracks your **ArcaneMP (`hmp-azkaban-br`)** server and updates **one single persistent Discord embed** in place (never spamming new messages) plus an ephemeral `/status` slash command.

## What It Shows
- **Server Status**: Online/Offline indicator + server uptime
- **Players In Server**: Live connected player count vs max capacity (`X / 100`), plus Alive / Eliminated / Staged breakdown
- **Current Match Stage**:
  - `LOBBY`: Azkaban Staging (awaiting min 30 players)
  - `COUNTDOWN`: Breakout Launch Countdown timer
  - `DROPPING`: Aerial Deployment phase
  - `ACTIVE`: Current Dementor Storm phase, shrink state, safe radius, HP/s drain, Most Wanted bounty, and Gold Evidence beams
  - `FINISHED`: Victory Podium & countdown back to Azkaban

## Single-Message Anti-Spam Design
- On first startup, the bot posts **one** embed in `DISCORD_STATUS_CHANNEL_ID` and saves its message ID to `status-message.json`.
- Every `15s`, the bot **edits that exact message in place** instead of posting new messages.
- If the bot restarts, it reads `status-message.json` (and also scans the channel for its footer signature) so it resumes editing the exact same message.

## Quick Setup (Node.js 20+)
1. Copy `.env.example` to `.env` and fill in:
   - `DISCORD_BOT_TOKEN`: Your Discord Bot token
   - `DISCORD_CLIENT_ID`: Your Discord Application ID
   - `DISCORD_GUILD_ID`: Your Discord server ID (for instant `/status` command sync)
   - `DISCORD_STATUS_CHANNEL_ID`: Channel ID where the single live embed will live
   - `SERVER_STATUS_URL`: `http://127.0.0.1:3777/status` (already hosted automatically by `hmp-azkaban-br`!)
2. Install dependencies and start the bot:
```bash
cd discord-bot
npm install
npm start
```
