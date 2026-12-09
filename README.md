# Azkaban Breakout (`hmp-azkaban-br`)

A free, full-world **Wizarding Battle Royale** gamemode resource for **ArcaneMP** (Hogwarts Legacy Multiplayer), built for Node.js 22 and ArcaneMP **v1.15.1–v1.16.0+**.

> **Free Community Release (AS-IS):** This gamemode is shared free for ArcaneMP server owners to host, customize, and build upon. No personal IDs, bot tokens, or credentials are bundled.

---

## Key Features

- **Azkaban Fortress Staging & Warmup Lobby**
  - Spawns joining players inside Azkaban Fortress cellblocks in safe PvP mode wearing the official Azkaban Prisoner Uniform (applied as a cosmetic-first overlay so player inventory stays clean).
  - Includes a toggleable **Prisoner Profile & Top Fugitives Leaderboard** (`P`), a non-lethal courtyard **Warmup Dueling Pit**, and optional Azkaban lobby ambient music + synced lyric subtitles.
- **Aerial Broom Breakout & Full-World Arena**
  - Launches matches across the Hogwarts Highlands with randomized flight paths or perimeter drop rings, automatic broom access, and a clean starting loadout (`Protego` + `Stupefy`).
- **Dynamic Dementor Storm**
  - 5 shrinking storm phases with procedural circle drift, live minimap/world-map overlays, storm fog/atmosphere tint, and escalating damage outside the safe zone.
- **Tiered Loot, Spell Progression & Ministry Evidence Drops**
  - Common, Rare, and Epic chests containing Armored Robes, Combat Potions (`Wiggenweld`, `Edurus`, `Maxima`, `Invisibility`), and Spell Scrolls across multi-loadout spell slots.
  - Periodic **Gold Sky-Beam Evidence Drops** awarding **Felix Felicis** and single-charge Unforgivables (`Crucio`, `Avada Kedavra`).
- **Most Wanted Bounty, Spectator Mode & Auto-Requeue**
  - Highlights the active kill leader with periodic search-zone pings and a crimson nametag for a Galleon bounty.
  - Eliminated players are cleanly isolated from live combat and can spectate survivors or return early to Azkaban before the next match auto-requeues.
- **Built-In Warden Admin & Moderation Console**
  - Server-authoritative staff hierarchy (Server Owner / Admin / Moderator), in-game Admin Panel (`F9`), chat commands (`/br`), and key-proven `accountId` + Discord ID bans.
- **Optional Live Discord Status Bot**
  - Includes a standalone `discord-bot/` utility that polls the resource's built-in status endpoint and edits a **single persistent Discord embed** in place (no channel spam).

---

## Requirements

- **ArcaneMP Server** (v1.15.1 / v1.16.0+ recommended)
- **Node.js 22+** (for building the TypeScript bundles and running the optional Discord bot)
- **ArcaneMP Foundations** modules (optional — automatically detected if installed; falls back cleanly to native ArcaneMP APIs)

---

## Directory Layout

Extract the release ZIP directly into your **ArcaneMP server root** so the files sit in these locations:

```text
<your-arcanemp-server>/
├── data/
│   └── hmp-azkaban-br.json                  # Main gamemode configuration
├── resources/
│   └── hmp-azkaban-br/
│       ├── package.json                     # MafiaHub resource manifest & build scripts
│       ├── server/index.ts                  # Server-authoritative BR controller
│       ├── client/index.ts                  # Client HUD bridge, compass, blips & VFX
│       ├── shared/types.ts                  # Shared event contracts & types
│       └── ui/
│           ├── index.html                   # In-game WebView HUD & modals
│           ├── audio/Cold_Island_Nights.mp3 # Optional Azkaban lobby music
│           └── images/dementor_storm_horizon.jpg
└── discord-bot/                             # Optional live Discord status embed bot
    ├── bot.js
    ├── package.json
    └── .env.example
```

---

## Step-by-Step Setup Tutorial

### 1. Set Your Server Owner (Root Admin) ID
By default, no Root Admin is set. Choose **either** method below to grant yourself Root Admin access (supports a 17–20 digit **Discord User ID** or an ArcaneMP v1.15.1+ **`accountId`**):

- **Option A — Edit `data/hmp-azkaban-br.json`:**
  ```json
  "admin": {
    "enabled": true,
    "rootAdminDiscordId": "YOUR_DISCORD_ID_OR_ACCOUNT_ID",
    "commandPrefix": "/br",
    "enableInGamePanel": true,
    "adminPanelKeybind": "F9"
  }
  ```
- **Option B — Set an environment variable on your server host:**
  ```bash
  AZKABAN_ROOT_ADMIN_ID=YOUR_DISCORD_ID_OR_ACCOUNT_ID
  ```
  *(If both are set, `AZKABAN_ROOT_ADMIN_ID` takes priority.)*

### 2. Customize Match & Lobby Settings (Optional)
Open `data/hmp-azkaban-br.json` to adjust match rules before starting:

- **Player Counts & Timers:** `minPlayers`, `maxPlayers`, `lobbyCountdownSec`, `fullLobbyFastStartSec`
- **Lobby Music & Subtitles:** Inside `"staging"`:
  ```json
  "staging": {
    "enableLobbyMusic": true,
    "enableLobbySubtitles": true
  }
  ```
  - Set `"enableLobbyMusic": false` for a completely silent Azkaban lobby.
  - Set `"enableLobbySubtitles": false` to hide the bottom-screen song lyric subtitles while keeping music on (or turn both off).

### 3. Install Dependencies & Build the Resource
Open a terminal inside the resource folder and compile the server (`dist/server/index.js`) and client (`dist/client/index.js`) bundles:

```bash
cd resources/hmp-azkaban-br
npm install
npm run build
```

### 4. Enable the Resource in ArcaneMP
Add `"hmp-azkaban-br"` to the resources list in your ArcaneMP `server.toml` (or run `refresh` followed by `ensure hmp-azkaban-br` in the server console).

When the server boots, confirm you see these lines in the console:
```text
[hmp-azkaban-br] Loaded config from .../data/hmp-azkaban-br.json
[hmp-azkaban-br] Bootstrapped Azkaban Breakout! ... | Root Admin: <your-id>
[hmp-azkaban-br] === READY === Commands active: /br status | ...
```

### 5. Join & Test
1. Connect to your server and select/create your character — you will automatically stage into Azkaban Fortress.
2. Type `/br status` in chat to verify your role shows `root_admin`.
3. Press **`F9`** (or type `/br admin`) to open the Warden Admin Console, or type `/br forcestart` to launch a test match immediately.

---

## Controls & Commands

### Default Keybinds
| Key | Action |
| :--- | :--- |
| **`P`** | Toggle Prisoner Profile & Top Fugitives Leaderboard (in Azkaban lobby) |
| **`F`** | Open nearby Loot Chest / claim Evidence Trunk |
| **`F9`** | Open Warden Admin Console (Staff only) |

### Chat Commands (`/br`)
- **All Players:** `/br status`, `/br stage`, `/br outfit`, `/br loot`, `/br potion [wiggenweld|edurus|maxima|invisibility]`
- **Match Control (Staff):** `/br forcestart`, `/br skipdrop`, `/br forceend`, `/br nextstorm`, `/br spawndrop`, `/br setmin <n>`, `/br announce <msg>`
- **Moderation (Staff):** `/br admin`, `/br kick`, `/br ban [min] [reason]`, `/br unban <id>`, `/br freeze`, `/br mute`, `/br heal`, `/br slay`, `/br revive`, `/br tp`, `/br bring`, `/br givegalleons`, `/br givespell`, `/br resetprofile`
- **Server Owner Only:** `/br addstaff <discordId> [admin|moderator]`, `/br removestaff <discordId>`

---

## Optional: Live Discord Status Bot Setup

`hmp-azkaban-br` automatically hosts a lightweight JSON status endpoint (default `http://127.0.0.1:3777/status`).

1. Copy `discord-bot/.env.example` to `discord-bot/.env` and fill in your bot credentials:
   ```env
   DISCORD_BOT_TOKEN=your_bot_token
   DISCORD_CLIENT_ID=your_application_client_id
   DISCORD_GUILD_ID=your_discord_server_id
   DISCORD_STATUS_CHANNEL_ID=your_status_channel_id
   SERVER_STATUS_URL=http://127.0.0.1:3777/status
   AZKABAN_STATUS_SECRET=optional_shared_secret
   ```
2. *(Recommended if exposing the status port beyond `127.0.0.1`)* Set the same `AZKABAN_STATUS_SECRET` environment variable on your ArcaneMP game server host.
3. Start the bot:
   ```bash
   cd discord-bot
   npm install
   npm start
   ```

The bot posts one status embed in your chosen channel and updates it automatically with online state, player count, and current match phase (`LOBBY`, `COUNTDOWN`, `DROPPING`, `ACTIVE`, `FINISHED`).

---

## Disclaimer & License

Provided **free and AS-IS** with no warranty or guaranteed support. Server owners are free to host, modify, and adapt this gamemode for their own ArcaneMP communities.
