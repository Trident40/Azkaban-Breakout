import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ActiveEvidenceBeam,
  AdminActionName,
  AdminActionRequest,
  AdminAuditEntry,
  AdminBanRecord,
  AdminRole,
  AdminRosterPlayer,
  AdminStaffEntry,
  AdminStateSyncPayload,
  AzkabanBrConfig,
  BrHudSnapshot,
  CareerStatsMetadata,
  CombatPotionId,
  FinalCircleConfig,
  FoundationsEvents,
  HogwartsHouse,
  KillFeedNotice,
  LobbyLeaderboardEntry,
  LootTier,
  MatchFlightPath,
  MatchHotZoneInfo,
  MatchPlacementEntry,
  MatchState,
  MatchVictoryPayload,
  MostWantedBountyState,
  NetEvents,
  PlayerDeployedPayload,
  PlayerProfilePayload,
  PlayerStagedPayload,
  RESOURCE_NAME,
  SingleChargeSpellState,
  SpectatorStatePayload,
  SpellPoolItem,
  StormRuntimeState,
  UnforgivableSpellName,
  Vector3,
} from '../shared/types';

/**
 * ArcaneMP Foundations resource exports consumed by hmp-azkaban-br.
 * Reuses hmp-core, hmp-spawn, hmp-characters, hmp-inventory, hmp-mounts,
 * hmp-activities, hmp-pvp, hmp-spells, hmp-loot, hmp-blips, and hmp-ui.
 */
interface FoundationsPlayer {
  id: string;
  characterId: string;
  name: string;
  discordId?: string;
  accountId?: string;
  getPosition(): Vector3;
  teleport(pos: Vector3): void;
  getHealth(): number;
  getMaxHealth?(): number;
  setHealth(value: number): void;
  restoreFullHealth?(): void;
  getArmor(): number;
  setArmor(value: number): void;
  applyDamage(amount: number, source: string): void;
  setFallDamageImmune(immune: boolean): void;
  applyTimedBuff(buffId: string, durationSec: number): void;
  clearTimedBuffs(): void;
  setFrozen?(frozen: boolean): void;
  setMuted?(muted: boolean): void;
  kick?(reason: string): void;
  sendChat?(message: string): void;
  setNametag?(text: string | null, colorArgb?: number, visible?: boolean): void;
  emit(eventName: string, payload: unknown): void;
}

interface FoundationsBridge {
  core: {
    on(eventName: string, handler: (...args: any[]) => void): void;
    setCharacterMetadata(characterId: string, key: string, value: unknown): void;
    getCharacterMetadata<T>(characterId: string, key: string): T | undefined;
    addCurrency(characterId: string, currencyId: string, amount: number, reason: string): void;
    getPlayerDiscordId?(playerId: string): string | undefined;
    registerCommand?(
      commandName: string,
      handler: (player: FoundationsPlayer, args: string[]) => void
    ): void;
    kickPlayer?(playerId: string, reason: string): void;
    setPlayerFrozen?(playerId: string, frozen: boolean): void;
    setPlayerMuted?(playerId: string, muted: boolean): void;
  };
  spawn: {
    registerSpawnOverride(
      resourceName: string,
      resolver: (player: FoundationsPlayer) => { label: string; position: Vector3 } | null
    ): void;
    setPersistLastLocation(characterId: string, persist: boolean): void;
    spawnPlayerAt(
      player: FoundationsPlayer,
      position: Vector3,
      opts?: { targetMap?: 'azkaban' | 'overland'; yaw?: number; forceTravel?: boolean }
    ): void;
    holdDeathForStaging?(playerId: string): void;
    isPlayerInAzkaban?(playerId: string): boolean;
  };
  characters: {
    snapshotAppearance(characterId: string): Record<string, unknown>;
    getCharacterProfile?(characterId: string): { house?: HogwartsHouse; wandDesc?: string } | undefined;
    applyOutfitOverride(
      playerId: string,
      opts: {
        outfitGearId: string;
        stripSlots: ('hat' | 'cloak' | 'scarf' | 'facewear' | 'gloves')[];
        lockWardrobe: boolean;
      }
    ): void;
    restoreAppearance(playerId: string, snapshot: Record<string, unknown>): void;
  };
  /** hmp-inventory: temporary match gear, Armored Robes (+25..+100), Combat Potions & Felix Felicis */
  inventory: {
    grantTemporaryMatchItem(
      playerId: string,
      sessionId: string,
      opts: { itemId: string; displayName: string; amount: number; autoEquip?: boolean }
    ): void;
    revokeTemporaryItem(playerId: string, sessionId: string, itemId: string): void;
    clearTemporaryMatchItems(playerId: string, sessionId: string): void;
  };
  /** hmp-mounts: always-on Stolen Guard Broom access during matches */
  mounts: {
    forceMountBroom(
      playerId: string,
      opts: {
        broomItemId: string;
        altitudeZ: number;
        allowDismountEarly: boolean;
        autoMount?: boolean;
        alwaysAllowed?: boolean;
      }
    ): void;
    dismountPlayer(playerId: string): void;
  };
  /** hmp-activities: queue readiness (30 min / 100 cap) */
  activities: {
    registerActivity(opts: {
      id: string;
      name: string;
      minPlayers: number;
      maxPlayers: number;
      onQueueReady(sessionId: string, players: FoundationsPlayer[]): void;
      onPlayerLeave(sessionId: string, player: FoundationsPlayer): void;
    }): void;
    enqueuePlayer(activityId: string, player: FoundationsPlayer): void;
    dequeuePlayer(activityId: string, playerId: string): void;
    getQueuedPlayers(activityId: string): FoundationsPlayer[];
    setQueueLocked(activityId: string, locked: boolean): void;
    startSession(activityId: string, players: FoundationsPlayer[]): string;
    endSession(sessionId: string, winnerId?: string): void;
  };
  pvp: {
    setFailClosedMode(enabled: boolean): void;
    setPlayerSafeMode(playerId: string, safe: boolean): void;
    setSessionPolicy(sessionId: string, mode: 'safe' | 'lethal_match_only'): void;
    registerPracticeZone?(opts: {
      id: string;
      center: Vector3;
      radius: number;
      nonLethal: boolean;
      allowedSpells: string[];
    }): void;
  };
  /** hmp-spells: Stolen Wand loadout (Protego + Stupefy), scroll unlocks & 1x confiscated Unforgivables */
  spells: {
    wipePlayerSpells(playerId: string): void;
    grantSpells(playerId: string, spellIds: string[]): void;
    unlockSpell(playerId: string, spellId: string): void;
    grantTemporaryChargeSpell(playerId: string, spellId: string, charges: number): void;
    revokeSpell(playerId: string, spellId: string): void;
  };
  /** hmp-loot: Common/Rare/Epic chests and contested Ministry Evidence Trunks */
  loot: {
    spawnTemporaryChest(opts: {
      sessionId: string;
      chestId: string;
      tier: LootTier;
      position: Vector3;
      onOpened(player: FoundationsPlayer): void;
    }): void;
    spawnEvidenceTrunk(opts: {
      sessionId: string;
      dropId: string;
      label: string;
      position: Vector3;
      channelSeconds: number;
      onClaimed(player: FoundationsPlayer): void;
    }): void;
    clearSessionChests(sessionId: string): void;
  };
  /** hmp-blips: Owner-scoped native Hogwarts Legacy minimap, world map, compass, and search-area markers */
  blips: {
    upsertSearchArea(opts: {
      ownerId: string;
      markerId: string;
      center: Vector3;
      radius: number;
      colorHex: string;
      label?: string;
      showOnMinimap: boolean;
      showOnWorldMap: boolean;
      pulseEdge?: boolean;
    }): void;
    upsertCompassMarker(opts: {
      ownerId: string;
      markerId: string;
      position: Vector3;
      icon: string;
      colorHex: string;
      label: string;
      showOnMinimap: boolean;
      showOnCompass: boolean;
      showSkyBeam?: boolean;
    }): void;
    removeMarker(ownerId: string, markerId: string): void;
    clearOwnerMarkers(ownerId: string): void;
  };
  ui: {
    broadcastHud(playerIds: string[], payload: BrHudSnapshot): void;
    notify(playerIds: string[], message: string, tone?: 'info' | 'warn' | 'danger'): void;
  };
  worldFx?: {
    syncStormDementorVfx(opts: {
      active: boolean;
      center: Vector3;
      radiusMeters: number;
      dtSec: number;
    }): void;
    clearStormDementorVfx(): void;
  };
  events: {
    broadcast(playerIds: string[], eventName: string, payload: unknown): void;
    onClient?<T>(eventName: string, handler: (player: FoundationsPlayer, payload: T) => void): void;
  };
}

declare function getFoundations(): FoundationsBridge;

interface StagedPrisoner {
  player: FoundationsPlayer;
  prisonerId: string;
  cellLabel: string;
  cellPos: Vector3;
  stagedAtMs: number;
  uniformEquipped: boolean;
  house: HogwartsHouse;
  wandDesc: string;
  readyForMatch: boolean;
}

interface ParticipantRuntime {
  player: FoundationsPlayer;
  prisonerId: string;
  uniformEquipped: boolean;
  hasArmoredRobe: boolean;
  onStolenBroom: boolean;
  alive: boolean;
  disconnected: boolean;
  returnedEarlyToStaging: boolean;
  spectatingTargetId: string | null;
  eliminatedRank?: number;
  eliminatedCause?: string;
  eliminations: number;
  armor: number;
  robeLabel: string;
  unlockedSpells: string[];
  combatPotions: Record<CombatPotionId, number>;
  felixFelicisRemainingSec: number;
  singleChargeSpells: SingleChargeSpellState[];
}

const MODULE_DIR = typeof __dirname === 'string' ? __dirname : process.cwd();
const CONFIG_CANDIDATES = [
  resolve(process.cwd(), 'data', 'hmp-azkaban-br.json'),
  resolve(process.cwd(), 'resources', 'hmp-azkaban-br', 'data', 'hmp-azkaban-br.json'),
  resolve(MODULE_DIR, '..', '..', '..', '..', 'data', 'hmp-azkaban-br.json'),
  resolve(MODULE_DIR, '..', '..', '..', 'data', 'hmp-azkaban-br.json'),
  resolve(MODULE_DIR, '..', '..', 'data', 'hmp-azkaban-br.json'),
];
const META_PRISONER_ID = 'hmp-azkaban-br:prisonerId';
const META_SAVED_APPEARANCE = 'hmp-azkaban-br:preMatchAppearance';
const META_CAREER_STATS = 'hmp-azkaban-br:careerStats';

const EMBEDDED_CONFIG: AzkabanBrConfig = {
  "resourceName": "hmp-azkaban-br",
  "displayName": "Azkaban Breakout",
  "arenaName": "Hogwarts Highlands (Full World)",
  "arenaWorldExtent": 2400,
  "staging": {
    "placeAllPlayersInAzkabanOnJoin": true,
    "zoneName": "Azkaban Fortress Cellblocks",
    "enforcePrisonClothing": true,
    "uniformGearId": "gear_Outfit_119",
    "uniformLabel": "Azkaban Prisoner Uniform + Coat (gear_Outfit_119 + gear_Back_135)",
    "stripOuterCosmetics": true,
    "lockClothingDuringMatch": true,
    "pvpSafeInStaging": true,
    "autoEnlistInQueue": true,
    "enableLobbyMusic": true,
    "enableLobbySubtitles": true,
    "arrivalBannerText": "Remanded to Azkaban Fortress — Prison Attire Issued",
    "stagingSpawns": [
      {
        "id": "stg-1",
        "label": "Cellblock North-01",
        "x": -1880,
        "y": -1940,
        "z": 68
      },
      {
        "id": "stg-2",
        "label": "Cellblock East-02",
        "x": -1760,
        "y": -1840,
        "z": 68
      },
      {
        "id": "stg-3",
        "label": "Cellblock West-03",
        "x": -1980,
        "y": -1820,
        "z": 68
      },
      {
        "id": "stg-4",
        "label": "Inner Rotunda Floor",
        "x": -1865,
        "y": -1855,
        "z": 66
      },
      {
        "id": "stg-5",
        "label": "Lower Holding Tier",
        "x": -1815,
        "y": -1920,
        "z": 62
      },
      {
        "id": "stg-6",
        "label": "South Cell Gallery",
        "x": -1895,
        "y": -1760,
        "z": 64
      }
    ],
    "profileUi": {
      "enabled": true,
      "panelTitle": "Azkaban Prisoner Profile",
      "showOnJoinLobby": true,
      "toggleKeybind": "P",
      "showHouseAndWand": true,
      "showWantedRank": true,
      "showCareerStats": true,
      "showLobbyLeaderboard": true,
      "allowReadyToggle": true
    },
    "duelingPit": {
      "enabled": true,
      "label": "Azkaban Courtyard Dueling Pit",
      "x": -1865,
      "y": -1855,
      "z": 66,
      "radius": 120,
      "allowedSpells": [
        "Stupefy",
        "Protego"
      ],
      "nonLethalAutoHeal": true,
      "trackWarmupWins": true
    }
  },
  "deployment": {
    "deployInAirOnBroom": false,
    "dropPattern": "flight_path",
    "flightPathRandomAngleEachMatch": true,
    "flightPathSpanRatio": 0.78,
    "broomItemId": "BroomDarkWizard1",
    "broomDisplayName": "Stolen Guard Broom",
    "dropAltitude": 66,
    "dropRingRadius": 1750,
    "dropDurationSec": 5,
    "dismountBroomOnLanding": false,
    "fallDamageImmuneDuringDrop": true,
    "wandItemId": "stolen_wand_azkaban",
    "wandDisplayName": "Stolen Auror Wand",
    "startingSpells": [
      "Protego",
      "Stupefy"
    ],
    "wipeExistingSpells": true,
    "disableCombatWhileAirborne": false,
    "deploymentBannerText": "Breakout Underway — Random Highlands Spawn · Broom Access Active"
  },
  "minPlayers": 30,
  "maxPlayers": 100,
  "lobbyCountdownSec": 30,
  "fullLobbyFastStartSec": 10,
  "cancelCountdownBelowMin": true,
  "keepOverflowStagedForNextMatch": true,
  "dropDurationSec": 5,
  "dropMode": "broom_descent",
  "dropAltitude": 66,
  "lethalPvpOnlyInActive": true,
  "failClosedPvpProtection": true,
  "wipeSpellsOnStart": true,
  "stormTickIntervalMs": 1000,
  "startingWiggenweldCount": 1,
  "baseSpells": [
    "Protego",
    "Stupefy"
  ],
  "stormPhases": [
    {
      "phase": 1,
      "label": "Outer Highlands Squall",
      "radius": 2200,
      "waitSeconds": 180,
      "shrinkSeconds": 180,
      "damagePerSecond": 1
    },
    {
      "phase": 2,
      "label": "Valley Dementor Fog",
      "radius": 1420,
      "waitSeconds": 120,
      "shrinkSeconds": 120,
      "damagePerSecond": 2
    },
    {
      "phase": 3,
      "label": "Highlands Chill",
      "radius": 820,
      "waitSeconds": 90,
      "shrinkSeconds": 90,
      "damagePerSecond": 5
    },
    {
      "phase": 4,
      "label": "Dementor Swarm",
      "radius": 360,
      "waitSeconds": 60,
      "shrinkSeconds": 60,
      "damagePerSecond": 8
    },
    {
      "phase": 5,
      "label": "Soul Collapse",
      "radius": 75,
      "waitSeconds": 45,
      "shrinkSeconds": 60,
      "damagePerSecond": 10
    }
  ],
  "stormDynamics": {
    "mode": "full_procedural_random",
    "avoidRepeatingLastCircle": true,
    "perPhaseDriftPulls": true,
    "phasePullEccentricity": 0.76,
    "finalCenterJitterMeters": 360,
    "proceduralBoundsRatio": 0.78,
    "timingVariancePct": 18,
    "enableMovingFinalZone": true,
    "finalZoneShiftMeters": 220
  },
  "armorTiers": [
    {
      "tier": "common",
      "robeName": "Reinforced Prison Tunic",
      "itemId": "armor_robe_common",
      "armorMin": 25,
      "armorMax": 35
    },
    {
      "tier": "rare",
      "robeName": "Stolen Auror Mantle",
      "itemId": "armor_robe_rare",
      "armorMin": 50,
      "armorMax": 70
    },
    {
      "tier": "epic",
      "robeName": "Ministry Battle Robes",
      "itemId": "armor_robe_epic",
      "armorMin": 80,
      "armorMax": 100
    }
  ],
  "potionTiers": {
    "common": [
      {
        "id": "wiggenweld",
        "name": "Wiggenweld",
        "effect": "Restores health (+50 HP)",
        "weight": 42
      },
      {
        "id": "edurus",
        "name": "Edurus",
        "effect": "Rocky skin defense (+30 temporary shield)",
        "weight": 26
      }
    ],
    "rare": [
      {
        "id": "wiggenweld",
        "name": "Wiggenweld",
        "effect": "Restores health (+50 HP)",
        "weight": 42
      },
      {
        "id": "edurus",
        "name": "Edurus",
        "effect": "Rocky skin defense (+30 temporary shield)",
        "weight": 26
      },
      {
        "id": "maxima",
        "name": "Maxima",
        "effect": "Empowers spell damage (+35% for 20s)",
        "weight": 18
      },
      {
        "id": "invisibility",
        "name": "Invisibility",
        "effect": "Conceals prisoner from sight & blips (12s)",
        "weight": 14
      }
    ],
    "epic": [
      {
        "id": "wiggenweld",
        "name": "Wiggenweld",
        "effect": "Restores health (+50 HP)",
        "weight": 42
      },
      {
        "id": "edurus",
        "name": "Edurus",
        "effect": "Rocky skin defense (+30 temporary shield)",
        "weight": 26
      },
      {
        "id": "maxima",
        "name": "Maxima",
        "effect": "Empowers spell damage (+35% for 20s)",
        "weight": 18
      },
      {
        "id": "invisibility",
        "name": "Invisibility",
        "effect": "Conceals prisoner from sight & blips (12s)",
        "weight": 14
      }
    ]
  },
  "spellTiers": {
    "common": [
      {
        "id": "confringo",
        "name": "Confringo",
        "category": "Damage",
        "weight": 28,
        "cooldownSec": 12
      },
      {
        "id": "diffindo",
        "name": "Diffindo",
        "category": "Damage",
        "weight": 26,
        "cooldownSec": 14
      },
      {
        "id": "expelliarmus",
        "name": "Expelliarmus",
        "category": "Damage",
        "weight": 24,
        "cooldownSec": 10
      },
      {
        "id": "accio",
        "name": "Accio",
        "category": "Force",
        "weight": 20,
        "cooldownSec": 9
      },
      {
        "id": "depulso",
        "name": "Depulso",
        "category": "Force",
        "weight": 18,
        "cooldownSec": 10
      },
      {
        "id": "levioso",
        "name": "Levioso",
        "category": "Control",
        "weight": 18,
        "cooldownSec": 8
      }
    ],
    "rare": [
      {
        "id": "confringo",
        "name": "Confringo",
        "category": "Damage",
        "weight": 28,
        "cooldownSec": 12
      },
      {
        "id": "diffindo",
        "name": "Diffindo",
        "category": "Damage",
        "weight": 26,
        "cooldownSec": 14
      },
      {
        "id": "bombarda",
        "name": "Bombarda",
        "category": "Damage",
        "weight": 20,
        "cooldownSec": 18
      },
      {
        "id": "transformation",
        "name": "Transformation",
        "category": "Transfiguration",
        "weight": 16,
        "cooldownSec": 20
      },
      {
        "id": "expelliarmus",
        "name": "Expelliarmus",
        "category": "Damage",
        "weight": 24,
        "cooldownSec": 10
      },
      {
        "id": "accio",
        "name": "Accio",
        "category": "Force",
        "weight": 20,
        "cooldownSec": 9
      },
      {
        "id": "depulso",
        "name": "Depulso",
        "category": "Force",
        "weight": 18,
        "cooldownSec": 10
      }
    ],
    "epic": [
      {
        "id": "confringo",
        "name": "Confringo",
        "category": "Damage",
        "weight": 28,
        "cooldownSec": 12
      },
      {
        "id": "diffindo",
        "name": "Diffindo",
        "category": "Damage",
        "weight": 26,
        "cooldownSec": 14
      },
      {
        "id": "bombarda",
        "name": "Bombarda",
        "category": "Damage",
        "weight": 20,
        "cooldownSec": 18
      },
      {
        "id": "transformation",
        "name": "Transformation",
        "category": "Transfiguration",
        "weight": 16,
        "cooldownSec": 20
      }
    ]
  },
  "lootWeights": {
    "common": {
      "armoredRobe": 30,
      "combatPotion": 40,
      "spellScroll": 30
    },
    "rare": {
      "armoredRobe": 28,
      "combatPotion": 32,
      "spellScroll": 40
    },
    "epic": {
      "armoredRobe": 30,
      "combatPotion": 25,
      "spellScroll": 45
    }
  },
  "lootRotation": {
    "randomizeEachMatch": true,
    "activeChestSpawnPct": 75,
    "shuffleChestTiersPerMatch": true,
    "tierDistribution": {
      "common": 50,
      "rare": 32,
      "epic": 18
    },
    "chestPositionJitterMeters": 48,
    "wildBonusChestCount": 6,
    "rotateHotLootZone": true,
    "hotZoneRadiusMeters": 440,
    "randomizeEvidenceOrder": true
  },
  "evidenceDrops": {
    "enabled": true,
    "beamLabel": "Ministry Evidence Drop",
    "beamColorHex": "#FBBF24",
    "announceGlobally": true,
    "startOnStormPhase": 2,
    "spawnIntervalSec": 90,
    "maxActiveDrops": 2,
    "unlockChannelSec": 6,
    "felixFelicisChancePct": 85,
    "felixFelicisDurationSec": 45,
    "unforgivableSpells": [
      "Crucio",
      "Avada Kedavra"
    ],
    "unforgivableCharges": 1,
    "revokeAfterSingleCast": true
  },
  "bounty": {
    "enabled": true,
    "minEliminationsToTrigger": 3,
    "rewardGalleons": 150,
    "pingIntervalSec": 20,
    "pingRadiusMeters": 145,
    "announceGlobally": true
  },
  "matchEnd": {
    "victorySummarySec": 12,
    "victoryBannerTitle": "Azkaban Escaped — Breakout Champion",
    "showMatchLeaderboard": true,
    "announceWinnerGlobally": true,
    "eliminatedMode": "spectate_until_end",
    "allowEliminatedSpectatorToggle": true,
    "persistMatchStats": true,
    "grantWinnerGalleonBonus": true,
    "winnerGalleonReward": 500,
    "cleanupLootAndBeams": true,
    "wipeMatchGearAndSpells": true,
    "returnAllToAzkaban": true,
    "reapplyPrisonClothing": true,
    "autoRequeueSurvivors": true,
    "postMatchIntermissionSec": 8
  },
  "admin": {
    "enabled": true,
    "rootAdminDiscordId": "",
    "commandPrefix": "/br",
    "enableInGamePanel": true,
    "adminPanelKeybind": "F9",
    "staffMembers": [],
    "allowModeratorsForceStart": false,
    "allowModeratorsBan": false,
    "announceAdminActionsToStaff": true,
    "logAuditTrail": true,
    "protectRootAdmin": true
  },
  "discordBot": {
    "enabled": true,
    "serverDisplayName": "Azkaban Breakout · Highlands BR",
    "bindHost": "127.0.0.1",
    "statusPort": 3777,
    "statusEndpointPath": "/status",
    "pollIntervalSec": 15,
    "guildId": "",
    "statusChannelId": "",
    "updatePresence": true,
    "showMatchDetails": true,
    "accentColorHex": "#D4AF37",
    "botTokenEnvVar": "DISCORD_BOT_TOKEN",
    "statusAuthEnvVar": "AZKABAN_STATUS_SECRET"
  },
  "spawnPoints": [
    {
      "id": "sp-1",
      "label": "North Ford Bog",
      "x": -180,
      "y": -1680,
      "z": 28
    },
    {
      "id": "sp-2",
      "label": "Forbidden Forest West",
      "x": -960,
      "y": -880,
      "z": 46
    },
    {
      "id": "sp-3",
      "label": "Hogsmeade Station",
      "x": 520,
      "y": -740,
      "z": 54
    },
    {
      "id": "sp-4",
      "label": "Hogwarts Quidditch Pitch",
      "x": -340,
      "y": -260,
      "z": 72
    },
    {
      "id": "sp-5",
      "label": "Feldcroft Hamlet",
      "x": -1240,
      "y": 460,
      "z": 38
    },
    {
      "id": "sp-6",
      "label": "Hogwarts Valley Bridge",
      "x": 240,
      "y": 420,
      "z": 42
    },
    {
      "id": "sp-7",
      "label": "South Sea Bog",
      "x": 880,
      "y": 740,
      "z": 26
    },
    {
      "id": "sp-8",
      "label": "Poidsear Coast Cliffs",
      "x": 1120,
      "y": 1320,
      "z": 48
    },
    {
      "id": "sp-9",
      "label": "Manor Cape Ruins",
      "x": 260,
      "y": 1640,
      "z": 34
    },
    {
      "id": "sp-10",
      "label": "Clagmar Castle Overlook",
      "x": 1520,
      "y": 1680,
      "z": 62
    },
    {
      "id": "sp-11",
      "label": "Upper Hogsfield Ridge",
      "x": 760,
      "y": -1280,
      "z": 52
    },
    {
      "id": "sp-12",
      "label": "Aranshire Meadow",
      "x": 920,
      "y": -180,
      "z": 44
    },
    {
      "id": "sp-13",
      "label": "Brocburrow Clearing",
      "x": 1260,
      "y": 240,
      "z": 46
    },
    {
      "id": "sp-14",
      "label": "Irondale Valley",
      "x": -340,
      "y": 1080,
      "z": 36
    }
  ],
  "lootChests": [
    {
      "id": "ch-1",
      "label": "Hogwarts Bell Tower Vault",
      "tier": "epic",
      "x": -190,
      "y": -120,
      "z": 98
    },
    {
      "id": "ch-2",
      "label": "Hogsmeade Auror Post",
      "tier": "epic",
      "x": 380,
      "y": -690,
      "z": 58
    },
    {
      "id": "ch-3",
      "label": "Forbidden Forest Lair",
      "tier": "epic",
      "x": -820,
      "y": -760,
      "z": 44
    },
    {
      "id": "ch-4",
      "label": "Clagmar Castle Treasury",
      "tier": "epic",
      "x": 1460,
      "y": 1610,
      "z": 66
    },
    {
      "id": "ch-5",
      "label": "Feldcroft Catacomb Arch",
      "tier": "rare",
      "x": -1160,
      "y": 520,
      "z": 40
    },
    {
      "id": "ch-6",
      "label": "Black Lake Boathouse",
      "tier": "rare",
      "x": -240,
      "y": 160,
      "z": 22
    },
    {
      "id": "ch-7",
      "label": "Keenbridge Watchtower",
      "tier": "rare",
      "x": 160,
      "y": 560,
      "z": 46
    },
    {
      "id": "ch-8",
      "label": "Poidsear Coastal Fort",
      "tier": "rare",
      "x": 1080,
      "y": 1220,
      "z": 52
    },
    {
      "id": "ch-9",
      "label": "Pitt-Upon-Ford Mill",
      "tier": "common",
      "x": -240,
      "y": -1580,
      "z": 30
    },
    {
      "id": "ch-10",
      "label": "Upper Hogsfield Barn",
      "tier": "common",
      "x": 640,
      "y": -1120,
      "z": 48
    },
    {
      "id": "ch-11",
      "label": "Lower Hogsfield Cottage",
      "tier": "common",
      "x": 240,
      "y": 40,
      "z": 36
    },
    {
      "id": "ch-12",
      "label": "Brocburrow Market Cart",
      "tier": "common",
      "x": 960,
      "y": 120,
      "z": 42
    },
    {
      "id": "ch-13",
      "label": "Irondale Mine Shaft",
      "tier": "common",
      "x": -420,
      "y": 980,
      "z": 34
    },
    {
      "id": "ch-14",
      "label": "Marunweem Lake Pier",
      "tier": "common",
      "x": 760,
      "y": 1420,
      "z": 24
    }
  ],
  "evidenceDropZones": [
    {
      "id": "ev-1",
      "label": "Hogwarts Courtyard Plaza",
      "x": -120,
      "y": -210,
      "z": 74
    },
    {
      "id": "ev-2",
      "label": "Hogsmeade Town Square",
      "x": 420,
      "y": -640,
      "z": 56
    },
    {
      "id": "ev-3",
      "label": "Forbidden Forest Clearing",
      "x": -640,
      "y": -620,
      "z": 48
    },
    {
      "id": "ev-4",
      "label": "Central Valley Crossroads",
      "x": 110,
      "y": 360,
      "z": 44
    },
    {
      "id": "ev-5",
      "label": "Feldcroft Overlook",
      "x": -940,
      "y": 420,
      "z": 52
    },
    {
      "id": "ev-6",
      "label": "Poidsear Ridge",
      "x": 940,
      "y": 1080,
      "z": 58
    }
  ],
  "finalCircles": [
    {
      "id": "fc-1",
      "zoneName": "Hogwarts Castle Grounds",
      "x": -180,
      "y": -160,
      "z": 76,
      "weight": 15
    },
    {
      "id": "fc-2",
      "zoneName": "Hogsmeade Village Square",
      "x": 440,
      "y": -690,
      "z": 56,
      "weight": 15
    },
    {
      "id": "fc-3",
      "zoneName": "Forbidden Forest Sanctuary",
      "x": -920,
      "y": -860,
      "z": 48,
      "weight": 15
    },
    {
      "id": "fc-4",
      "zoneName": "North Ford Bog Heights",
      "x": -160,
      "y": -1580,
      "z": 34,
      "weight": 12
    },
    {
      "id": "fc-5",
      "zoneName": "Upper Hogsfield Valley",
      "x": 760,
      "y": -1240,
      "z": 52,
      "weight": 12
    },
    {
      "id": "fc-6",
      "zoneName": "Brocburrow Outskirts",
      "x": 1220,
      "y": 220,
      "z": 46,
      "weight": 12
    },
    {
      "id": "fc-7",
      "zoneName": "Hogwarts Valley Ruins",
      "x": 210,
      "y": 460,
      "z": 44,
      "weight": 14
    },
    {
      "id": "fc-8",
      "zoneName": "Feldcroft Highlands",
      "x": -1120,
      "y": 480,
      "z": 42,
      "weight": 14
    },
    {
      "id": "fc-9",
      "zoneName": "Irondale Gorge",
      "x": -360,
      "y": 1080,
      "z": 38,
      "weight": 12
    },
    {
      "id": "fc-10",
      "zoneName": "Poidsear Coastline",
      "x": 1040,
      "y": 1260,
      "z": 48,
      "weight": 12
    },
    {
      "id": "fc-11",
      "zoneName": "Manor Cape Overlook",
      "x": 280,
      "y": 1580,
      "z": 38,
      "weight": 12
    },
    {
      "id": "fc-12",
      "zoneName": "Clagmar Bluff",
      "x": 1480,
      "y": 1620,
      "z": 62,
      "weight": 12
    }
  ]
} as unknown as AzkabanBrConfig;

export function loadConfig(): AzkabanBrConfig {
  const found = CONFIG_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) {
    console.warn(
      `[hmp-azkaban-br] data/hmp-azkaban-br.json not found on disk (checked ${CONFIG_CANDIDATES.join(', ')}) — using embedded config fallback.`
    );
    return structuredClone(EMBEDDED_CONFIG);
  }
  const raw = readFileSync(found, 'utf-8');
  console.log(`[hmp-azkaban-br] Loaded config from ${found}`);
  return JSON.parse(raw) as AzkabanBrConfig;
}

function toSpellId(nameOrId: string): string {
  return nameOrId.trim().toLowerCase().replace(/\s+/g, '_');
}

function pickWeighted<T extends { weight: number }>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  const total = items.reduce((acc, item) => acc + Math.max(1, item.weight), 0);
  let cursor = Math.random() * total;
  for (const item of items) {
    cursor -= Math.max(1, item.weight);
    if (cursor <= 0) return item;
  }
  return items[0];
}

function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function distance2D(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function computeWantedRank(wins: number, totalEliminations: number): string {
  const score = wins * 12 + totalEliminations;
  if (score >= 160) return 'Most Wanted';
  if (score >= 95) return 'Notorious Escapee';
  if (score >= 50) return 'Highlands Fugitive';
  if (score >= 20) return 'Cellblock Rebel';
  return 'Remanded Inmate';
}

const DEFAULT_HOUSES: HogwartsHouse[] = ['Gryffindor', 'Slytherin', 'Ravenclaw', 'Hufflepuff'];
const DEFAULT_WANDS = [
  '12" Elder · Thestral Tail Hair',
  '11" Holly · Phoenix Feather',
  '13" Yew · Dragon Heartstring',
  '10.5" Hawthorn · Unicorn Hair',
];

export class AzkabanBreakoutController {
  private readonly foundations: FoundationsBridge;
  private readonly config: AzkabanBrConfig;

  private state: MatchState = MatchState.LOBBY;
  private sessionId: string | null = null;
  private stagedPrisoners = new Map<string, StagedPrisoner>();
  private participants = new Map<string, ParticipantRuntime>();
  private activeEvidenceBeams = new Map<string, ActiveEvidenceBeam>();
  private openedChests = new Set<string>();
  private applyingOutfit = new Set<string>();
  private stagingCursor = 0;
  private prisonerSequence = 1041;
  private evidenceSequence = 1;
  private evidenceCooldownSec = 0;
  private lobbyTimer: ReturnType<typeof setInterval> | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private requeueTimer: ReturnType<typeof setInterval> | null = null;
  private intermissionTimer: ReturnType<typeof setTimeout> | null = null;
  private postSpawnGuardTimers = new Map<string, ReturnType<typeof setTimeout>[]>();
  private readonly startedAtMs = Date.now();
  private countdownSec = 0;
  private requeueCountdownSec = 0;
  private isFastStart = false;

  private stormOriginCenter: Vector3 = { x: 0, y: 0, z: 72 };
  private stormTargetCenter: Vector3 = { x: 0, y: 0, z: 72 };
  private stormCenter: Vector3 = { x: 0, y: 0, z: 72 };
  private stormPhaseCenters: Vector3[] = [];
  private stormPhaseTimings: { waitSeconds: number; shrinkSeconds: number }[] = [];
  private finalShiftTarget: Vector3 | null = null;
  private lastFinalCircleId: string | null = null;
  private currentFinalCircleId = 'fc-default';
  private currentFinalZoneName = 'Hogwarts Castle Grounds';
  private activeHotZone: MatchHotZoneInfo | null = null;
  private lastHotZoneId: string | null = null;
  private lastEvidenceZoneId: string | null = null;
  private lastSpawnedChests: { chestId: string; tier: LootTier; position: Vector3 }[] = [];
  private currentFlightPath: MatchFlightPath = {
    start: { x: -1650, y: -1200, z: 260 },
    end: { x: 1650, y: 1200, z: 260 },
    headingDeg: 36,
  };
  private lastFlightHeadingDeg: number | null = null;
  private lastStormQuadrant: number | null = null;
  private matchStartedAtMs = 0;
  private mostWantedState: MostWantedBountyState | null = null;
  private bountyPingElapsedSec = 0;
  private stormPhaseIndex = 0;
  private stormPhaseElapsedSec = 0;
  private lastShrinkAlertPhase = 0;
  private stormCurrentRadius = 2400;
  private stormStartRadius = 2400;

  // Server-authoritative Admin & Moderation runtime state (Owner ID configured in data JSON or AZKABAN_ROOT_ADMIN_ID env)
  private staffRoster = new Map<string, AdminStaffEntry>();
  private activeBans = new Map<string, AdminBanRecord>();
  private frozenPlayers = new Set<string>();
  private mutedPlayers = new Set<string>();
  private adminAuditLog: AdminAuditEntry[] = [];
  private auditSequence = 1;

  constructor(foundations: FoundationsBridge, config: AzkabanBrConfig) {
    this.foundations = foundations;
    this.config = config;
    const configuredRootId = this.getRootAdminId();
    for (const member of config.admin?.staffMembers ?? []) {
      const cleanId = normalizeDiscordId(member.discordId);
      if (cleanId && (!configuredRootId || cleanId !== configuredRootId)) {
        this.staffRoster.set(cleanId, {
          discordId: cleanId,
          label: member.label,
          role: member.role,
        });
      }
    }
  }

  public register(): void {
    this.foundations.pvp.setFailClosedMode(this.config.failClosedPvpProtection);

    // Stage 1: Spawn all connecting players inside Azkaban Fortress holding cells
    if (this.config.staging.placeAllPlayersInAzkabanOnJoin) {
      this.foundations.spawn.registerSpawnOverride(RESOURCE_NAME, () => {
        const cell = this.nextStagingCell();
        return {
          label: cell.label,
          position: { x: cell.x, y: cell.y, z: cell.z },
        };
      });
    }

    this.foundations.core.on(
      FoundationsEvents.CORE_CHARACTER_LOADED,
      (player: FoundationsPlayer) => {
        this.stagePlayerInAzkaban(player);
      }
    );

    this.foundations.core.on(
      FoundationsEvents.CHARACTER_APPEARANCE_APPLIED,
      (player: FoundationsPlayer) => {
        // Guard against recursive event firing when our own applyOutfitOverride completes
        if (this.applyingOutfit.has(player.id)) return;
        if (!this.config.staging.enforcePrisonClothing) return;

        const isStaged = this.stagedPrisoners.has(player.id);
        const participant = this.participants.get(player.id);
        const lockedWithoutArmor =
          this.config.staging.lockClothingDuringMatch &&
          participant !== undefined &&
          !participant.hasArmoredRobe;

        if (isStaged || lockedWithoutArmor) {
          this.applyPrisonClothing(player);
        }
      }
    );

    this.foundations.core.on(
      FoundationsEvents.CORE_CHARACTER_UNLOADED,
      (player: FoundationsPlayer) => {
        this.stagedPrisoners.delete(player.id);
        this.foundations.activities.dequeuePlayer(RESOURCE_NAME, player.id);

        const entry = this.participants.get(player.id);
        if (entry) {
          entry.disconnected = true;
          if (this.state === MatchState.ACTIVE || this.state === MatchState.DROPPING) {
            this.handleElimination(player, null, 'Disconnected', false);
          }
          if (this.state === MatchState.FINISHED) {
            this.participants.delete(player.id);
          }
        }

        if (this.state === MatchState.LOBBY || this.state === MatchState.COUNTDOWN) {
          this.evaluateLobbyReadiness();
        }
      }
    );

    // Stage 2: Reuse hmp-activities queue & countdown (30 min / 100 cap)
    this.foundations.activities.registerActivity({
      id: RESOURCE_NAME,
      name: this.config.displayName,
      minPlayers: this.config.minPlayers,
      maxPlayers: this.config.maxPlayers,
      onQueueReady: () => this.evaluateLobbyReadiness(),
      onPlayerLeave: (sessionId, player) => {
        if (this.sessionId === sessionId) {
          this.handleElimination(player, null, 'Abandoned Match', false);
        } else {
          this.evaluateLobbyReadiness();
        }
      },
    });

    this.foundations.core.on(FoundationsEvents.ACTIVITIES_QUEUE_UPDATED, (activityId: string) => {
      if (activityId === RESOURCE_NAME) {
        this.evaluateLobbyReadiness();
      }
    });

    this.foundations.core.on(FoundationsEvents.ACTIVITIES_PLAYER_LEFT_QUEUE, (activityId: string) => {
      if (activityId === RESOURCE_NAME) {
        this.evaluateLobbyReadiness();
      }
    });

    // Stage 3: Auto-dismount Stolen Guard Broom on touchdown via hmp-mounts:playerLanded or client Broom.mounted()
    const onPlayerLanded = (player: FoundationsPlayer) => {
      if (this.state !== MatchState.DROPPING || !this.sessionId) return;
      const entry = this.participants.get(player.id);
      if (!entry || !entry.onStolenBroom) return;
      if (this.config.deployment.dismountBroomOnLanding) {
        this.revokeStolenBroom(entry, this.sessionId);
      }

      // If every alive prisoner has already landed, transition cleanly to ACTIVE
      const stillAirborne = Array.from(this.participants.values()).some(
        (p) => p.alive && !p.disconnected && p.onStolenBroom
      );
      if (!stillAirborne) {
        this.transitionToActive();
      }
    };

    this.foundations.core.on(FoundationsEvents.MOUNTS_PLAYER_LANDED, onPlayerLanded);
    this.foundations.events.onClient?.<unknown>(NetEvents.BROOM_LANDED, (player) => {
      onPlayerLanded(player);
    });

    // Stage 4: Consume & revoke single-charge confiscated Unforgivables after casting
    const onSpellCast = (player: FoundationsPlayer, spellNameOrId: string) => {
      if (this.state !== MatchState.ACTIVE) return;
      if (!this.config.evidenceDrops.revokeAfterSingleCast) return;
      const entry = this.participants.get(player.id);
      if (!entry) return;

      const normalized = toSpellId(spellNameOrId).replace(/^spell_/, '');
      const slot = entry.singleChargeSpells.find(
        (s) => toSpellId(s.name).replace(/_/g, '') === normalized.replace(/_/g, '')
      );
      if (!slot) return;

      slot.charges = Math.max(0, slot.charges - 1);
      if (slot.charges <= 0) {
        entry.singleChargeSpells = entry.singleChargeSpells.filter((s) => s !== slot);
        this.foundations.spells.revokeSpell(player.id, toSpellId(slot.name));
        this.foundations.ui.notify(
          [player.id],
          `Confiscated ${slot.name} charge expended and revoked.`,
          'warn'
        );
      }
      this.sendPlayerHud(entry);
    };

    this.foundations.core.on(FoundationsEvents.SPELLS_SPELL_CAST, onSpellCast);
    this.foundations.events.onClient?.<{ spellId?: string }>(
      NetEvents.CLIENT_SPELL_CAST,
      (player, payload) => {
        if (payload && typeof payload.spellId === 'string') {
          onSpellCast(player, payload.spellId);
        }
      }
    );

    // Stage 1/2: Register optional non-lethal Azkaban Warmup Dueling Pit
    const pit = this.config.staging.duelingPit;
    if (pit.enabled) {
      this.foundations.pvp.registerPracticeZone?.({
        id: `${RESOURCE_NAME}:dueling-pit`,
        center: { x: pit.x, y: pit.y, z: pit.z },
        radius: pit.radius,
        nonLethal: pit.nonLethalAutoHeal,
        allowedSpells: pit.allowedSpells.map(toSpellId),
      });
    }

    this.foundations.core.on(
      FoundationsEvents.PVP_PLAYER_DAMAGED,
      (victim: FoundationsPlayer, attacker: FoundationsPlayer | null, damage: number) => {
        if (pit.enabled) {
          this.handleWarmupDuelingPitHit(victim, attacker, damage);
        }
        this.handleActiveArmorHit(victim, damage);
      }
    );

    // Stage 1/2: Profile Ready toggle & on-demand WebView sync handlers
    this.foundations.events.onClient?.<unknown>(NetEvents.PROFILE_READY_TOGGLE, (player) => {
      this.togglePlayerReady(player.id);
    });

    this.foundations.events.onClient?.<unknown>(NetEvents.CLIENT_REQUEST_PROFILE, (player) => {
      if (!this.stagedPrisoners.has(player.id) && (this.state === MatchState.LOBBY || this.state === MatchState.COUNTDOWN)) {
        this.stagePlayerInAzkaban(player);
      } else {
        this.broadcastLobbyProfiles();
      }
    });

    this.foundations.events.onClient?.<unknown>(NetEvents.CLIENT_REQUEST_ADMIN, (player) => {
      const ok = this.syncAdminStateToPlayer(player, true);
      if (!ok) {
        player.emit(NetEvents.ADMIN_NOTIFY, {
          ok: false,
          message: 'Access denied: verified Discord staff role required.',
        });
      }
    });

    this.foundations.events.onClient?.<{ id?: string; kind?: string }>(
      NetEvents.CLIENT_INTERACT_LOOT,
      (player, payload) => {
        if (this.state !== MatchState.ACTIVE) return;
        const pos = player.getPosition();
        const reqId = typeof payload?.id === 'string' ? payload.id : '';
        const reqKind = payload?.kind === 'evidence' ? 'evidence' : 'chest';

        if (reqId && reqKind === 'evidence') {
          const beam = this.activeEvidenceBeams.get(reqId);
          if (beam && beam.status === 'active' && distance2D(pos, beam.position) <= 180) {
            this.handleEvidenceDropClaimed(player, beam.dropId);
            return;
          }
        }
        if (reqId && reqKind === 'chest') {
          const target = this.lastSpawnedChests.find(
            (c) => c.chestId === reqId && !this.openedChests.has(c.chestId)
          );
          if (target && distance2D(pos, target.position) <= 180) {
            this.handleChestOpened(player, target.chestId, target.tier);
            return;
          }
        }
        // Fallback: open closest unopened Evidence Trunk or Chest within generous 2D range
        const activeBeam = Array.from(this.activeEvidenceBeams.values())
          .filter((b) => b.status === 'active')
          .sort((a, b) => distance2D(pos, a.position) - distance2D(pos, b.position))[0];
        if (activeBeam && distance2D(pos, activeBeam.position) <= 120) {
          this.handleEvidenceDropClaimed(player, activeBeam.dropId);
          return;
        }
        const nearestChest = this.lastSpawnedChests
          .filter((c) => !this.openedChests.has(c.chestId))
          .sort((a, b) => distance2D(pos, a.position) - distance2D(pos, b.position))[0];
        if (nearestChest && distance2D(pos, nearestChest.position) <= 120) {
          this.handleChestOpened(player, nearestChest.chestId, nearestChest.tier);
        }
      }
    );

    this.foundations.events.onClient?.<{ potionId?: string }>(
      NetEvents.CLIENT_CONSUME_POTION,
      (player, payload) => {
        const pid = typeof payload?.potionId === 'string' ? payload.potionId : 'wiggenweld';
        this.handleAdminChatCommand(player, ['potion', pid]);
      }
    );

    this.foundations.events.onClient?.<unknown>(NetEvents.CLIENT_REQUEST_STAGE, (player) => {
      this.handleAdminChatCommand(player, ['stage']);
    });

    this.foundations.events.onClient?.<unknown>(NetEvents.CLIENT_REQUEST_OUTFIT, (player) => {
      this.handleAdminChatCommand(player, ['outfit']);
    });

    // Stage 4/5: Eliminated Spectator target cycling & early return to Azkaban
    this.foundations.events.onClient?.<{ direction?: number }>(
      NetEvents.SPECTATOR_CYCLE,
      (player, payload) => {
        const dir: -1 | 1 = payload?.direction === -1 ? -1 : 1;
        this.cycleSpectator(player.id, dir);
      }
    );

    this.foundations.events.onClient?.<unknown>(NetEvents.RETURN_TO_AZKABAN_EARLY, (player) => {
      this.returnEliminatedEarlyToAzkaban(player.id);
    });

    // Stage 4: Reuse hmp-pvp lethal eliminations
    this.foundations.core.on(
      FoundationsEvents.PVP_PLAYER_ELIMINATED,
      (victim: FoundationsPlayer, killer: FoundationsPlayer | null, spellName?: string) => {
        if (this.state !== MatchState.ACTIVE) return;
        if (!this.participants.has(victim.id)) return;
        this.handleElimination(victim, killer, spellName ?? 'Stupefy', false);
      }
    );

    // Admin System: server-authoritative commands & client admin UI actions
    if (this.config.admin?.enabled !== false) {
      const cmdName = (this.config.admin?.commandPrefix ?? '/br').replace(/^\/+/, '') || 'br';
      this.foundations.core.registerCommand?.(cmdName, (player, args) => {
        this.handleAdminChatCommand(player, args);
      });

      this.foundations.events.onClient?.<AdminActionRequest>(
        NetEvents.ADMIN_ACTION,
        (player, req) => {
          if (!req || typeof req !== 'object' || typeof req.action !== 'string') return;
          this.executeAdminAction(player, req);
        }
      );
    }
  }

  public destroy(): void {
    this.stopLobbyCountdownLoop();
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.requeueTimer) {
      clearInterval(this.requeueTimer);
      this.requeueTimer = null;
    }
    if (this.intermissionTimer) {
      clearTimeout(this.intermissionTimer);
      this.intermissionTimer = null;
    }
    for (const timers of this.postSpawnGuardTimers.values()) {
      for (const timer of timers) clearTimeout(timer);
    }
    this.postSpawnGuardTimers.clear();
    this.foundations.worldFx?.clearStormDementorVfx();
  }

  private nextStagingCell() {
    const spawns = this.config.staging.stagingSpawns;
    const cell = spawns[this.stagingCursor % Math.max(1, spawns.length)] ?? {
      id: 'stg-default',
      label: this.config.staging.zoneName,
      x: -1865,
      y: -1855,
      z: 66,
    };
    this.stagingCursor++;
    return cell;
  }

  public applyPrisonClothing(player: FoundationsPlayer): void {
    if (this.applyingOutfit.has(player.id)) return;
    const staging = this.config.staging;
    this.applyingOutfit.add(player.id);
    try {
      if (!this.foundations.core.getCharacterMetadata(player.characterId, META_SAVED_APPEARANCE)) {
        const snapshot = this.foundations.characters.snapshotAppearance(player.characterId);
        this.foundations.core.setCharacterMetadata(
          player.characterId,
          META_SAVED_APPEARANCE,
          snapshot
        );
      }

      this.foundations.characters.applyOutfitOverride(player.id, {
        outfitGearId: staging.uniformGearId,
        stripSlots: staging.stripOuterCosmetics
          ? ['hat', 'cloak', 'scarf', 'facewear', 'gloves']
          : [],
        lockWardrobe: staging.lockClothingDuringMatch,
      });
    } finally {
      this.applyingOutfit.delete(player.id);
    }
  }

  public isActiveMatchParticipant(playerId: string): boolean {
    if (this.state !== MatchState.DROPPING && this.state !== MatchState.ACTIVE) return false;
    const entry = this.participants.get(playerId);
    return Boolean(entry && entry.alive && !entry.returnedEarlyToStaging && !entry.disconnected);
  }

  public isEliminatedParticipant(playerId: string): boolean {
    if (this.state !== MatchState.DROPPING && this.state !== MatchState.ACTIVE) return false;
    const entry = this.participants.get(playerId);
    return Boolean(entry && !entry.alive && !entry.returnedEarlyToStaging && !entry.disconnected);
  }

  public isManagedInMatchOrEnding(playerId: string): boolean {
    if (
      this.state !== MatchState.DROPPING &&
      this.state !== MatchState.ACTIVE &&
      this.state !== MatchState.FINISHED
    ) {
      return false;
    }
    const entry = this.participants.get(playerId);
    return Boolean(entry && !entry.returnedEarlyToStaging && !entry.disconnected);
  }

  public stagePlayerInAzkaban(
    player: FoundationsPlayer,
    opts?: { forceTravel?: boolean; skipEnqueue?: boolean; skipReadinessCheck?: boolean }
  ): void {
    // CRITICAL: Never pull an active/dropping Overland match participant back into Azkaban
    // when Overland fires loadingFinished / worldReady / hmp:spawn:complete!
    if (this.isActiveMatchParticipant(player.id)) {
      return;
    }

    // Enforce active bans (Discord ID OR ArcaneMP v1.15.1+ key-proven accountId) before staging
    const discordId = this.resolvePlayerDiscordId(player);
    const accountId = this.resolvePlayerAccountId(player);
    if (!this.isRootAdminPlayer(player)) {
      const activeBan =
        (discordId ? this.getActiveBan(discordId) : null) ??
        (accountId ? this.getActiveBan(accountId) : null);
      if (activeBan) {
        const expText = activeBan.expiresAtMs
          ? ` (expires in ${Math.max(1, Math.ceil((activeBan.expiresAtMs - Date.now()) / 60000))}m)`
          : ' (Permanent)';
        const reason = `Banned from ${this.config.displayName}: ${activeBan.reason}${expText}`;
        this.kickPlayerInternal(player, reason);
        return;
      }
    }

    const staging = this.config.staging;
    if (!staging.placeAllPlayersInAzkabanOnJoin) return;

    // If multiple spawn/character events fire back-to-back for the same player,
    // do NOT re-issue a redundant staging pass (unless explicitly forcing post-match/death travel).
    const existingStaged = this.stagedPrisoners.get(player.id);
    if (!opts?.forceTravel && existingStaged && Date.now() - existingStaged.stagedAtMs < 4000) {
      existingStaged.player = player;
      return;
    }

    let prisonerId = this.foundations.core.getCharacterMetadata<string>(
      player.characterId,
      META_PRISONER_ID
    );
    if (!prisonerId) {
      prisonerId = `AZK-${String(this.prisonerSequence++).padStart(4, '0')}`;
      this.foundations.core.setCharacterMetadata(player.characterId, META_PRISONER_ID, prisonerId);
    }

    const cell = this.nextStagingCell();
    const cellPos: Vector3 = { x: cell.x, y: cell.y, z: cell.z };
    this.foundations.spawn.setPersistLastLocation(player.characterId, false);
    this.foundations.spawn.holdDeathForStaging?.(player.id);
    player.setArmor(0);
    this.foundations.spawn.spawnPlayerAt(player, cellPos, {
      targetMap: 'azkaban',
      forceTravel: Boolean(opts?.forceTravel),
    });

    // Post-spawn clothing & spell-lockout safeguards (1500ms & 3500ms): re-assert prison uniform
    // and zero-spell lockout after hmp-characters/hmp-spells finish applying saved DB state.
    const prevGuards = this.postSpawnGuardTimers.get(player.id);
    if (prevGuards) {
      for (const t of prevGuards) clearTimeout(t);
    }
    const guardTimers = [1500, 3500].map((delayMs) =>
      setTimeout(() => {
        if (this.isActiveMatchParticipant(player.id)) return;
        const current = this.stagedPrisoners.get(player.id);
        if (!current) return;
        if (this.config.staging.enforcePrisonClothing) {
          this.applyPrisonClothing(current.player);
        }
        this.foundations.spells.wipePlayerSpells(current.player.id);
      }, delayMs)
    );
    this.postSpawnGuardTimers.set(player.id, guardTimers);

    let uniformEquipped = false;
    if (staging.enforcePrisonClothing) {
      this.applyPrisonClothing(player);
      uniformEquipped = true;
    }

    if (staging.pvpSafeInStaging) {
      this.foundations.pvp.setPlayerSafeMode(player.id, true);
    }

    // Strict Battle Royale spell lockout in Azkaban waiting screen: zero spells until looted in match!
    this.foundations.spells.wipePlayerSpells(player.id);

    const charProfile = this.foundations.characters.getCharacterProfile?.(player.characterId);
    const seedIdx = Math.abs(player.characterId.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0));
    const house: HogwartsHouse =
      charProfile?.house ?? DEFAULT_HOUSES[seedIdx % DEFAULT_HOUSES.length] ?? 'Gryffindor';
    const wandDesc =
      charProfile?.wandDesc ?? DEFAULT_WANDS[seedIdx % DEFAULT_WANDS.length] ?? '11" Holly · Phoenix Feather';

    this.stagedPrisoners.set(player.id, {
      player,
      prisonerId,
      cellLabel: cell.label,
      cellPos,
      stagedAtMs: Date.now(),
      uniformEquipped,
      house,
      wandDesc,
      readyForMatch: true,
    });

    if (staging.autoEnlistInQueue && !opts?.skipEnqueue) {
      this.foundations.activities.enqueuePlayer(RESOURCE_NAME, player);
    }

    const queuedCount = this.getQueuedPlayers().length;
    const stagedPayload: PlayerStagedPayload = {
      playerId: player.id,
      prisonerId,
      zoneName: staging.zoneName,
      cellLabel: cell.label,
      uniformGearId: staging.uniformGearId,
      uniformLabel: staging.uniformLabel,
      uniformLocked: staging.lockClothingDuringMatch,
      bannerText: staging.arrivalBannerText,
      queuedCount,
      minPlayers: this.config.minPlayers,
      maxPlayers: this.config.maxPlayers,
      enableLobbyMusic: staging.enableLobbyMusic !== false,
      enableLobbySubtitles: staging.enableLobbySubtitles !== false,
    };

    const role = this.getPlayerAdminRole(player);
    if (role === 'root_admin' || role === 'admin') {
      player.setNametag?.(`[WARDEN] ${player.name}`, 0xffd4af37, true);
    } else {
      player.setNametag?.(`[${prisonerId}] ${player.name}`, 0xffcbd5e1, true);
    }

    player.emit(NetEvents.PLAYER_STAGED, stagedPayload);
    this.foundations.ui.notify(
      [player.id],
      `${staging.arrivalBannerText} (${cell.label} · ${prisonerId} · Queue ${queuedCount}/${this.config.maxPlayers}).`,
      'info'
    );
    if (!opts?.skipReadinessCheck) {
      this.evaluateLobbyReadiness();
    }
    this.broadcastLobbyProfiles();
    this.broadcastStagingHud();
  }

  private getCareerStats(characterId: string): CareerStatsMetadata {
    const raw = this.foundations.core.getCharacterMetadata<Partial<CareerStatsMetadata>>(
      characterId,
      META_CAREER_STATS
    );
    return {
      wins: raw?.wins ?? 0,
      matchesPlayed: raw?.matchesPlayed ?? 0,
      totalEliminations: raw?.totalEliminations ?? 0,
      bestPlacement: raw?.bestPlacement ?? 100,
      winStreak: raw?.winStreak ?? 0,
      galleons: raw?.galleons ?? 0,
      warmupDuelWins: raw?.warmupDuelWins ?? 0,
      bountiesClaimed: raw?.bountiesClaimed ?? 0,
      lastMatchId: raw?.lastMatchId ?? '',
    };
  }

  public togglePlayerReady(playerId: string): void {
    const staged = this.stagedPrisoners.get(playerId);
    if (!staged || !this.config.staging.profileUi.allowReadyToggle) return;
    staged.readyForMatch = !staged.readyForMatch;
    this.broadcastLobbyProfiles();
  }

  public handleWarmupDuelingPitHit(
    victim: FoundationsPlayer,
    attacker: FoundationsPlayer | null,
    damage: number
  ): void {
    const pit = this.config.staging.duelingPit;
    if (!pit.enabled) return;
    if (this.state !== MatchState.LOBBY && this.state !== MatchState.COUNTDOWN) return;
    if (!this.stagedPrisoners.has(victim.id)) return;

    const pitCenter: Vector3 = { x: pit.x, y: pit.y, z: pit.z };
    const victimInPit = distance2D(victim.getPosition(), pitCenter) <= pit.radius;
    const attackerInPit =
      attacker !== null && distance2D(attacker.getPosition(), pitCenter) <= pit.radius;
    if (!victimInPit || !attackerInPit || !attacker || attacker.id === victim.id) return;

    const projectedHp = victim.getHealth() - Math.max(0, damage);
    if (projectedHp <= 1 && pit.nonLethalAutoHeal) {
      victim.setHealth(100);
      attacker.setHealth(100);

      if (pit.trackWarmupWins) {
        const prev = this.getCareerStats(attacker.characterId);
        this.foundations.core.setCharacterMetadata(attacker.characterId, META_CAREER_STATS, {
          ...prev,
          warmupDuelWins: prev.warmupDuelWins + 1,
        });
      }

      this.foundations.ui.notify(
        [attacker.id, victim.id],
        `Warmup Duel: ${attacker.name} bested ${victim.name} in ${pit.label} (Non-lethal auto-heal).`,
        'info'
      );
      this.broadcastLobbyProfiles();
    }
  }

  private handleActiveArmorHit(victim: FoundationsPlayer, damage: number): void {
    if (this.state !== MatchState.ACTIVE) return;
    const entry = this.participants.get(victim.id);
    if (!entry || !entry.alive || entry.armor <= 0) return;

    const currentHp = victim.getHealth();
    if (currentHp <= 0) return;

    const incoming = Math.max(0, Math.round(damage));
    if (incoming <= 0) return;

    const absorbed = Math.min(entry.armor, incoming);
    entry.armor = Math.max(0, entry.armor - absorbed);
    victim.setArmor(entry.armor);
    if (absorbed > 0) {
      const maxHp = Math.max(100, victim.getMaxHealth?.() ?? currentHp, currentHp);
      const restoredHp = Math.min(maxHp, currentHp + absorbed);
      victim.setHealth(restoredHp);
    }
    this.sendPlayerHud(entry);
  }

  public broadcastLobbyProfiles(): void {
    const uiCfg = this.config.staging.profileUi;
    if (!uiCfg.enabled) return;
    if (this.state !== MatchState.LOBBY && this.state !== MatchState.COUNTDOWN) return;

    const stagedList = Array.from(this.stagedPrisoners.values());
    const queuedCount = this.getQueuedPlayers().length;

    const leaderboard: LobbyLeaderboardEntry[] = stagedList
      .map((s) => {
        const stats = this.getCareerStats(s.player.characterId);
        return {
          playerId: s.player.id,
          name: s.player.name,
          prisonerId: s.prisonerId,
          house: s.house,
          wins: stats.wins,
          totalEliminations: stats.totalEliminations,
          warmupDuelWins: stats.warmupDuelWins,
          readyForMatch: s.readyForMatch,
        };
      })
      .sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.totalEliminations !== a.totalEliminations) {
          return b.totalEliminations - a.totalEliminations;
        }
        return b.warmupDuelWins - a.warmupDuelWins;
      })
      .slice(0, 8);

    for (const staged of stagedList) {
      const stats = this.getCareerStats(staged.player.characterId);
      const payload: PlayerProfilePayload = {
        panelTitle: uiCfg.panelTitle,
        toggleKeybind: uiCfg.toggleKeybind?.toLowerCase() === 'tab' ? 'P' : (uiCfg.toggleKeybind || 'P'),
        showOnJoinLobby: uiCfg.showOnJoinLobby,
        playerId: staged.player.id,
        name: staged.player.name,
        prisonerId: staged.prisonerId,
        house: staged.house,
        wandDesc: staged.wandDesc,
        wantedRank: computeWantedRank(stats.wins, stats.totalEliminations),
        readyForMatch: staged.readyForMatch,
        stats,
        queuedCount,
        minPlayers: this.config.minPlayers,
        maxPlayers: this.config.maxPlayers,
        countdownSec: Math.ceil(this.countdownSec),
        duelingPitLabel: this.config.staging.duelingPit.enabled
          ? this.config.staging.duelingPit.label
          : null,
        leaderboard: uiCfg.showLobbyLeaderboard ? leaderboard : [],
      };
      staged.player.emit(NetEvents.PROFILE_SYNC, payload);
    }
  }

  public cycleSpectator(playerId: string, direction: -1 | 1): void {
    if (!this.config.matchEnd.allowEliminatedSpectatorToggle) return;
    if (this.state !== MatchState.ACTIVE) return;
    const entry = this.participants.get(playerId);
    if (!entry || entry.alive || entry.returnedEarlyToStaging) return;

    const alive = Array.from(this.participants.values()).filter(
      (p) => p.alive && !p.disconnected
    );
    if (alive.length === 0) {
      entry.spectatingTargetId = null;
      return;
    }

    const idx = alive.findIndex((p) => p.player.id === entry.spectatingTargetId);
    const base = idx === -1 ? 0 : idx;
    const nextIdx = (base + direction + alive.length) % alive.length;
    entry.spectatingTargetId = alive[nextIdx]?.player.id ?? null;
    this.sendPlayerHud(entry);
  }

  public returnEliminatedEarlyToAzkaban(playerId: string): void {
    if (!this.config.matchEnd.allowEliminatedSpectatorToggle) return;
    if (this.state !== MatchState.ACTIVE || !this.sessionId) return;
    const entry = this.participants.get(playerId);
    if (!entry || entry.alive || entry.disconnected || entry.returnedEarlyToStaging) return;

    entry.spectatingTargetId = null;
    entry.returnedEarlyToStaging = true;
    this.foundations.spawn.holdDeathForStaging?.(entry.player.id);
    this.cleanupParticipantRuntime(entry.player, this.sessionId);
    this.stagePlayerInAzkaban(entry.player, { forceTravel: true });
    this.foundations.ui.notify(
      [entry.player.id],
      `Returning early to ${this.config.staging.zoneName} — awaiting next breakout.`,
      'info'
    );
  }

  private getQueuedPlayers(): FoundationsPlayer[] {
    const queued = this.foundations.activities
      .getQueuedPlayers(RESOURCE_NAME)
      .filter((p) => !this.participants.has(p.id));
    if (queued.length > 0 || !this.config.staging.autoEnlistInQueue) {
      return queued;
    }
    return Array.from(this.stagedPrisoners.values())
      .map((s) => s.player)
      .filter((p) => !this.participants.has(p.id));
  }

  public evaluateLobbyReadiness(): void {
    if (this.state !== MatchState.LOBBY && this.state !== MatchState.COUNTDOWN) return;

    const queued = this.getQueuedPlayers();
    const queuedCount = queued.length;
    const allStagedIds = Array.from(this.stagedPrisoners.keys());

    if (this.state === MatchState.LOBBY && queuedCount >= this.config.minPlayers) {
      this.state = MatchState.COUNTDOWN;
      this.isFastStart = queuedCount >= this.config.maxPlayers;
      this.countdownSec = this.isFastStart
        ? this.config.fullLobbyFastStartSec
        : this.config.lobbyCountdownSec;

      this.foundations.ui.notify(
        allStagedIds,
        `Minimum ${this.config.minPlayers} prisoners reached (${queuedCount}/${this.config.maxPlayers}) — Breakout begins in ${this.countdownSec}s.`,
        'warn'
      );
      this.startLobbyCountdownLoop();
      this.broadcastStagingHud();
      return;
    }

    if (
      this.state === MatchState.COUNTDOWN &&
      this.config.cancelCountdownBelowMin &&
      queuedCount < this.config.minPlayers
    ) {
      this.stopLobbyCountdownLoop();
      this.state = MatchState.LOBBY;
      this.isFastStart = false;
      this.countdownSec = this.config.lobbyCountdownSec;
      this.broadcastStagingHud();
      return;
    }

    if (
      this.state === MatchState.COUNTDOWN &&
      queuedCount >= this.config.maxPlayers &&
      !this.isFastStart &&
      this.countdownSec > this.config.fullLobbyFastStartSec
    ) {
      this.isFastStart = true;
      this.countdownSec = this.config.fullLobbyFastStartSec;
      this.foundations.ui.notify(
        allStagedIds,
        `Lobby full (${this.config.maxPlayers}/${this.config.maxPlayers}) — fast-starting in ${this.countdownSec}s!`,
        'warn'
      );
    }

    this.broadcastStagingHud();
  }

  private startLobbyCountdownLoop(): void {
    this.stopLobbyCountdownLoop();
    this.lobbyTimer = setInterval(() => {
      if (this.state !== MatchState.COUNTDOWN) {
        this.stopLobbyCountdownLoop();
        return;
      }
      this.countdownSec = Math.max(0, this.countdownSec - 1);
      if (this.countdownSec <= 0) {
        this.stopLobbyCountdownLoop();
        this.launchSessionFromQueue();
        return;
      }
      this.broadcastStagingHud();
    }, 1000);
  }

  private stopLobbyCountdownLoop(): void {
    if (this.lobbyTimer) {
      clearInterval(this.lobbyTimer);
      this.lobbyTimer = null;
    }
  }

  private launchSessionFromQueue(): void {
    if (this.state !== MatchState.COUNTDOWN && this.state !== MatchState.LOBBY) return;

    const queued = this.getQueuedPlayers();
    if (queued.length < this.config.minPlayers) {
      this.state = MatchState.LOBBY;
      this.isFastStart = false;
      this.broadcastStagingHud();
      return;
    }

    if (this.intermissionTimer) {
      clearTimeout(this.intermissionTimer);
      this.intermissionTimer = null;
    }

    const matchPlayers = queued.slice(0, this.config.maxPlayers);
    this.foundations.activities.setQueueLocked(RESOURCE_NAME, true);
    const sessionId = this.foundations.activities.startSession(RESOURCE_NAME, matchPlayers);
    this.beginMatchSession(sessionId, matchPlayers);
  }

  private beginMatchSession(sessionId: string, players: FoundationsPlayer[]): void {
    this.sessionId = sessionId;
    this.participants.clear();
    this.activeEvidenceBeams.clear();
    this.openedChests.clear();
    this.mostWantedState = null;
    this.bountyPingElapsedSec = 0;
    this.lastShrinkAlertPhase = 0;
    this.evidenceCooldownSec = this.config.evidenceDrops.spawnIntervalSec;

    const startingSpells = [...this.config.deployment.startingSpells];

    for (const player of players) {
      const staged = this.stagedPrisoners.get(player.id);
      const prisonerId =
        staged?.prisonerId ?? `AZK-${String(this.prisonerSequence++).padStart(4, '0')}`;

      // Remove deployed players from staging map & queue (overflow > maxPlayers stays staged)
      this.stagedPrisoners.delete(player.id);
      this.foundations.activities.dequeuePlayer(RESOURCE_NAME, player.id);

      if (this.config.staging.enforcePrisonClothing) {
        this.applyPrisonClothing(player);
      }

      this.participants.set(player.id, {
        player,
        prisonerId,
        uniformEquipped: this.config.staging.enforcePrisonClothing,
        hasArmoredRobe: false,
        onStolenBroom: this.config.deployment.deployInAirOnBroom,
        alive: true,
        disconnected: false,
        returnedEarlyToStaging: false,
        spectatingTargetId: null,
        eliminations: 0,
        armor: 0,
        robeLabel: 'Prison Robes (0 Armor)',
        unlockedSpells: [...startingSpells],
        combatPotions: {
          wiggenweld: this.config.startingWiggenweldCount,
          maxima: 0,
          edurus: 0,
          invisibility: 0,
        },
        felixFelicisRemainingSec: 0,
        singleChargeSpells: [],
      });
    }

    this.foundations.pvp.setSessionPolicy(sessionId, 'safe');

    // Stage 4: Build a unique per-match dynamic Storm Pull trajectory (never repeats last match)
    this.buildDynamicStormPlan();

    this.transitionToDropping();
  }

  private clampCoord(v: number): number {
    const maxBound = Math.round(this.config.arenaWorldExtent * 0.88);
    return Math.max(-maxBound, Math.min(maxBound, Math.round(v)));
  }

  private isNearAzkabanStaging(x: number, y: number): boolean {
    const spawns = this.config.staging.stagingSpawns;
    if (spawns.length === 0) return x < -1450 && y < -1450;
    const avgX = spawns.reduce((a, b) => a + b.x, 0) / spawns.length;
    const avgY = spawns.reduce((a, b) => a + b.y, 0) / spawns.length;
    return Math.hypot(x - avgX, y - avgY) < 520;
  }

  private isLikelyWaterZone(x: number, y: number): boolean {
    // Black Lake basin southwest of Hogwarts Castle & outer sea edges
    if (x >= -980 && x <= -260 && y >= -120 && y <= 620) return true;
    const distFromCenter = Math.hypot(x, y);
    return distFromCenter > this.config.arenaWorldExtent * 0.86;
  }

  private buildDynamicStormPlan(): void {
    const sd = this.config.stormDynamics;
    const phases = this.config.stormPhases;
    const extent = Math.max(800, this.config.arenaWorldExtent);
    const prevFinal = { ...this.stormTargetCenter };

    let chosenId = 'procedural';
    let chosenName = 'Procedural Highlands Pull';
    let finalCenter: Vector3 = { x: 0, y: 0, z: 54 };

    // Rotate quadrants across matches so consecutive games never feel like the same zone
    const targetQuadrant =
      this.lastStormQuadrant === null
        ? Math.floor(Math.random() * 4)
        : (this.lastStormQuadrant + 1 + Math.floor(Math.random() * 3)) % 4;
    this.lastStormQuadrant = targetQuadrant;
    const quadrantCenterAngle = targetQuadrant * (Math.PI / 2) + Math.PI / 4;

    if (sd.mode === 'full_procedural_random' || this.config.finalCircles.length === 0) {
      const maxR = extent * Math.max(0.32, Math.min(0.84, sd.proceduralBoundsRatio));
      let px = Math.round(Math.cos(quadrantCenterAngle) * maxR * 0.55);
      let py = Math.round(Math.sin(quadrantCenterAngle) * maxR * 0.55);
      for (let attempt = 0; attempt < 28; attempt++) {
        const angleSpread = attempt < 18 ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * Math.PI * 2;
        const angle = quadrantCenterAngle + angleSpread;
        const dist = (0.28 + Math.sqrt(Math.random()) * 0.72) * maxR;
        const cx = this.clampCoord(Math.cos(angle) * dist);
        const cy = this.clampCoord(Math.sin(angle) * dist);
        if (this.isNearAzkabanStaging(cx, cy) || this.isLikelyWaterZone(cx, cy)) continue;
        if (Math.hypot(cx - prevFinal.x, cy - prevFinal.y) >= extent * 0.45 || attempt >= 20) {
          px = cx;
          py = cy;
          break;
        }
      }
      const sectorNames = [
        'Southeast Highlands Drift',
        'Southwest Valley Rift',
        'Northwest Forbidden Reach',
        'Northeast Hogsfield Ridge',
      ];
      chosenId = `proc-${Date.now()}-${randomInt(100, 999)}`;
      chosenName = sectorNames[targetQuadrant] ?? 'Procedural Highlands Pull';
      finalCenter = { x: px, y: py, z: 54 };
    } else {
      const nonRepeat =
        sd.avoidRepeatingLastCircle &&
        this.lastFinalCircleId &&
        this.config.finalCircles.length > 1
          ? this.config.finalCircles.filter((c) => c.id !== this.lastFinalCircleId)
          : this.config.finalCircles;
      const farCandidates = nonRepeat.filter(
        (c) => Math.hypot(c.x - prevFinal.x, c.y - prevFinal.y) >= extent * 0.35
      );
      const pool = farCandidates.length > 0 ? farCandidates : nonRepeat;
      const chosenFinal: FinalCircleConfig =
        pickWeighted(pool.length > 0 ? pool : this.config.finalCircles) ?? {
          id: 'fc-fallback',
          zoneName: 'Hogwarts Castle Grounds',
          x: -180,
          y: -160,
          z: 76,
          weight: 100,
        };
      chosenId = chosenFinal.id;
      chosenName = chosenFinal.zoneName;
      const jitterR = Math.max(0, sd.finalCenterJitterMeters) * Math.sqrt(Math.random());
      const jitterAngle = Math.random() * Math.PI * 2;
      finalCenter = {
        x: this.clampCoord(chosenFinal.x + Math.cos(jitterAngle) * jitterR),
        y: this.clampCoord(chosenFinal.y + Math.sin(jitterAngle) * jitterR),
        z: chosenFinal.z,
      };
    }

    this.lastFinalCircleId = chosenId;
    this.currentFinalCircleId = chosenId;
    this.currentFinalZoneName = chosenName;

    // Pick an independent off-center Phase 1 starting circle so every game opens & pulls differently
    const originAngle = quadrantCenterAngle + Math.PI + (Math.random() - 0.5) * 1.9;
    const originDist = extent * (0.2 + Math.random() * 0.28);
    const dynamicOrigin: Vector3 = {
      x: this.clampCoord(Math.cos(originAngle) * originDist),
      y: this.clampCoord(Math.sin(originAngle) * originDist),
      z: finalCenter.z,
    };

    // Build curved asymmetric Fortnite-style storm pulls across Phases 1..N
    const phaseCount = Math.max(1, phases.length);
    const centers: Vector3[] = new Array<Vector3>(phaseCount);
    centers[phaseCount - 1] = { ...finalCenter };

    if (sd.perPhaseDriftPulls && phaseCount > 1) {
      const ecc = Math.max(0.2, Math.min(0.88, sd.phasePullEccentricity));
      const curveSign = Math.random() < 0.5 ? 1 : -1;
      for (let i = phaseCount - 2; i >= 0; i--) {
        const nextCenter = centers[i + 1]!;
        const outerR = phases[i]?.radius ?? 1400;
        const innerR = phases[i + 1]?.radius ?? 300;
        const maxShift = Math.max(60, (outerR - innerR * 0.72) * ecc);
        const shiftDist = maxShift * (0.45 + Math.random() * 0.55);
        const baseBackAngle = Math.atan2(dynamicOrigin.y - nextCenter.y, dynamicOrigin.x - nextCenter.x);
        const curvedAngle = baseBackAngle + curveSign * (0.35 + Math.random() * 0.95);
        const blendFactor = i === 0 ? 0.55 : 0.22;
        const rawX = nextCenter.x + Math.cos(curvedAngle) * shiftDist;
        const rawY = nextCenter.y + Math.sin(curvedAngle) * shiftDist;
        centers[i] = {
          x: this.clampCoord(rawX * (1 - blendFactor) + dynamicOrigin.x * blendFactor),
          y: this.clampCoord(rawY * (1 - blendFactor) + dynamicOrigin.y * blendFactor),
          z: nextCenter.z,
        };
      }
    } else {
      for (let i = 0; i < phaseCount - 1; i++) {
        const t = (i + 1) / phaseCount;
        centers[i] = {
          x: Math.round(dynamicOrigin.x * (1 - t) + finalCenter.x * t),
          y: Math.round(dynamicOrigin.y * (1 - t) + finalCenter.y * t),
          z: finalCenter.z,
        };
      }
    }

    // Per-match storm timing jitter (±timingVariancePct)
    const variance = Math.max(0, Math.min(35, sd.timingVariancePct)) / 100;
    this.stormPhaseTimings = phases.map((p) => ({
      waitSeconds: Math.max(10, Math.round(p.waitSeconds * (1 + (Math.random() * 2 - 1) * variance))),
      shrinkSeconds: Math.max(12, Math.round(p.shrinkSeconds * (1 + (Math.random() * 2 - 1) * variance))),
    }));

    // Optional Phase 5 Moving Final Zone shift
    if (sd.enableMovingFinalZone && sd.finalZoneShiftMeters > 0) {
      const angle = Math.random() * Math.PI * 2;
      this.finalShiftTarget = {
        x: this.clampCoord(finalCenter.x + Math.cos(angle) * sd.finalZoneShiftMeters),
        y: this.clampCoord(finalCenter.y + Math.sin(angle) * sd.finalZoneShiftMeters),
        z: finalCenter.z,
      };
    } else {
      this.finalShiftTarget = null;
    }

    // Generate fresh Rotating Breakout Flight Path across Highlands (never repeating within 35°)
    const spanRatio = Math.max(0.45, Math.min(0.95, this.config.deployment.flightPathSpanRatio));
    const halfSpan = extent * spanRatio;
    let headingRad = Math.PI * 0.2;
    if (this.config.deployment.flightPathRandomAngleEachMatch) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidateRad = Math.random() * Math.PI * 2;
        const candidateDeg = Math.round(((candidateRad * 180) / Math.PI + 360) % 360);
        if (this.lastFlightHeadingDeg === null) {
          headingRad = candidateRad;
          break;
        }
        const diff = Math.abs(((candidateDeg - this.lastFlightHeadingDeg + 540) % 360) - 180);
        if (diff >= 35 || attempt === 9) {
          headingRad = candidateRad;
          break;
        }
      }
    }
    const headingDeg = Math.round(((headingRad * 180) / Math.PI + 360) % 360);
    this.lastFlightHeadingDeg = headingDeg;
    const lateralShift = (Math.random() * 2 - 1) * extent * 0.16;
    const fpMidX = Math.cos(headingRad + Math.PI / 2) * lateralShift;
    const fpMidY = Math.sin(headingRad + Math.PI / 2) * lateralShift;
    const fpZ = this.config.deployment.dropAltitude;
    this.currentFlightPath = {
      start: {
        x: this.clampCoord(fpMidX - Math.cos(headingRad) * halfSpan),
        y: this.clampCoord(fpMidY - Math.sin(headingRad) * halfSpan),
        z: fpZ,
      },
      end: {
        x: this.clampCoord(fpMidX + Math.cos(headingRad) * halfSpan),
        y: this.clampCoord(fpMidY + Math.sin(headingRad) * halfSpan),
        z: fpZ,
      },
      headingDeg,
    };

    this.stormPhaseCenters = centers;
    this.stormOriginCenter = { ...dynamicOrigin };
    this.stormTargetCenter = { ...finalCenter };
    this.stormCenter = { ...this.stormOriginCenter };
    this.stormPhaseIndex = 0;
    this.stormPhaseElapsedSec = 0;
    this.stormCurrentRadius = Math.max(
      this.config.arenaWorldExtent,
      (phases[0]?.radius ?? 2200) + 250
    );
    this.stormStartRadius = this.stormCurrentRadius;
  }

  private transitionToDropping(): void {
    if (!this.sessionId) return;
    const sessionId = this.sessionId;
    const deploy = this.config.deployment;

    // Random Safe Ground Spawns across dry Highlands hubs + immediate ACTIVE match with 6s spawn grace!
    this.state = MatchState.ACTIVE;
    this.matchStartedAtMs = Date.now();
    this.countdownSec = 0;

    const participantList = Array.from(this.participants.values());
    const p1Center = this.stormPhaseCenters[0] ?? this.stormCenter;
    const p1Radius = Math.min(
      (this.config.stormPhases[0]?.radius ?? 2200) * 0.72,
      this.config.arenaWorldExtent * 0.72
    );

    // Shuffle curated dry Overland spawn hubs so every player lands in varied dry regions
    const shuffledDryHubs = [...this.config.spawnPoints].filter(
      (sp) => !this.isNearAzkabanStaging(sp.x, sp.y) && !this.isLikelyWaterZone(sp.x, sp.y)
    );
    for (let i = shuffledDryHubs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffledDryHubs[i]!;
      shuffledDryHubs[i] = shuffledDryHubs[j]!;
      shuffledDryHubs[j] = tmp;
    }

    const chosenSpawns: Vector3[] = [];
    const pickRandomGroundSpawn = (idx: number): { pos: Vector3; yaw: number } => {
      for (let attempt = 0; attempt < 28; attempt++) {
        let cx: number;
        let cy: number;
        // Blend jittered dry Highlands hubs (attempts 0..11) with full procedural dry spots (attempts 12..27)
        if (attempt < 12 && shuffledDryHubs.length > 0) {
          const hub = shuffledDryHubs[(idx + attempt) % shuffledDryHubs.length]!;
          const jAngle = Math.random() * Math.PI * 2;
          const jDist = 35 + Math.random() * 115;
          cx = this.clampCoord(hub.x + Math.cos(jAngle) * jDist);
          cy = this.clampCoord(hub.y + Math.sin(jAngle) * jDist);
        } else {
          const angle = Math.random() * Math.PI * 2;
          const r = (0.14 + Math.sqrt(Math.random()) * 0.86) * p1Radius;
          cx = this.clampCoord(p1Center.x + Math.cos(angle) * r);
          cy = this.clampCoord(p1Center.y + Math.sin(angle) * r);
        }
        const candidate: Vector3 = { x: cx, y: cy, z: 66 };
        if (this.isNearAzkabanStaging(cx, cy) || this.isLikelyWaterZone(cx, cy)) continue;
        const tooClose = chosenSpawns.some((other) => distance2D(candidate, other) < 180);
        if (!tooClose || attempt >= 20) {
          chosenSpawns.push(candidate);
          return { pos: candidate, yaw: Math.floor(Math.random() * 360) };
        }
      }
      const sp =
        shuffledDryHubs[idx % Math.max(1, shuffledDryHubs.length)] ?? {
          x: -180,
          y: -160,
          z: 66,
        };
      const fallback: Vector3 = { x: sp.x, y: sp.y, z: 66 };
      chosenSpawns.push(fallback);
      return { pos: fallback, yaw: Math.floor(Math.random() * 360) };
    };

    const assignedSpawns = participantList.map((entry, idx) => ({
      entry,
      spawn: pickRandomGroundSpawn(idx),
    }));

    // Spawn 3 guaranteed ground-snapped starter loot chests around EVERY player's random spawn + full arena loot!
    this.spawnTemporaryLootChests(
      sessionId,
      assignedSpawns.map((item) => item.spawn.pos)
    );

    assignedSpawns.forEach(({ entry, spawn }) => {
      // Battle Royale spell rule:
      // - 0 combat spells in the 4-slot diamond until looted from chests!
      // - Protego (Q shield), Stupefy (hold Q counter), and Basic Cast / Aim (Left-Click) unlocked right away!
      entry.unlockedSpells = [];
      this.foundations.spells.wipePlayerSpells(entry.player.id);
      this.foundations.spells.grantSpells(entry.player.id, ['protego', 'stupefy', 'aim_mode']);

      this.foundations.inventory.grantTemporaryMatchItem(entry.player.id, sessionId, {
        itemId: deploy.wandItemId,
        displayName: deploy.wandDisplayName,
        amount: 1,
        autoEquip: true,
      });

      if (this.config.startingWiggenweldCount > 0) {
        this.foundations.inventory.grantTemporaryMatchItem(entry.player.id, sessionId, {
          itemId: 'potion_wiggenweld',
          displayName: 'Wiggenweld Potion',
          amount: this.config.startingWiggenweldCount,
        });
      }

      // Brief 5-second PvP grace while Overland finishes streaming in, then lethal PvP activates!
      this.foundations.pvp.setPlayerSafeMode(entry.player.id, true);

      if (entry.player.restoreFullHealth) {
        entry.player.restoreFullHealth();
      } else {
        entry.player.setHealth(100);
      }
      entry.player.setArmor(0);
      entry.player.setNametag?.(null, undefined, false);
      entry.player.setFallDamageImmune(true);
      entry.onStolenBroom = false;

      // Travel out of Azkaban onto solid Overland ground at each prisoner's random spawn location
      this.foundations.spawn.spawnPlayerAt(entry.player, spawn.pos, {
        targetMap: 'overland',
        yaw: spawn.yaw,
      });

      // Grant broom & enable always-on broom access for the entire match (mount/dismount anytime!)
      this.foundations.inventory.grantTemporaryMatchItem(entry.player.id, sessionId, {
        itemId: deploy.broomItemId,
        displayName: deploy.broomDisplayName,
        amount: 1,
        autoEquip: true,
      });
      this.foundations.mounts.forceMountBroom(entry.player.id, {
        broomItemId: deploy.broomItemId,
        altitudeZ: spawn.pos.z,
        allowDismountEarly: true,
        autoMount: false,
        alwaysAllowed: true,
      });

      const payload: PlayerDeployedPayload = {
        playerId: entry.player.id,
        dropPattern: deploy.dropPattern,
        flightPath: this.currentFlightPath,
        broomDisplayName: deploy.broomDisplayName,
        wandDisplayName: deploy.wandDisplayName,
        startingSpells: ['Protego', 'Basic Cast'],
        dropAltitude: spawn.pos.z,
        dropDurationSec: 0,
        bannerText: deploy.deploymentBannerText,
      };
      entry.player.emit(NetEvents.PLAYER_DEPLOYED, payload);
    });

    if (this.config.lethalPvpOnlyInActive) {
      this.foundations.pvp.setSessionPolicy(sessionId, 'lethal_match_only');
    }

    // Lift 6.5-second spawn protection once Overland terrain & Safe Ground Guard settle
    setTimeout(() => {
      if (this.sessionId !== sessionId || this.state !== MatchState.ACTIVE) return;
      for (const entry of this.participants.values()) {
        if (entry.disconnected) continue;
        entry.player.setFallDamageImmune(false);
        if (this.config.lethalPvpOnlyInActive) {
          this.foundations.pvp.setPlayerSafeMode(entry.player.id, false);
        }
      }
      this.foundations.ui.notify(
        this.getAllPlayerIds(),
        `Lethal PvP active! Protego [Q], Basic Cast [LMB], and Broom Flight unlocked. Loot glowing 3D markers [F] for spells & armor!`,
        'warn'
      );
    }, 6500);

    this.startLoop();
    this.broadcastHudState();
  }

  public getMatchElapsedSec(): number {
    if (this.matchStartedAtMs <= 0) return 999;
    return (Date.now() - this.matchStartedAtMs) / 1000;
  }

  private revokeStolenBroom(entry: ParticipantRuntime, sessionId: string): void {
    entry.onStolenBroom = false;
    // Brooms remain usable at all times during matches unless dismountBroomOnLanding is explicitly enabled
    if (!this.config.deployment.dismountBroomOnLanding) return;
    this.foundations.mounts.dismountPlayer(entry.player.id);
    this.foundations.inventory.revokeTemporaryItem(
      entry.player.id,
      sessionId,
      this.config.deployment.broomItemId
    );
    setTimeout(() => {
      if (!entry.disconnected) {
        entry.player.setFallDamageImmune(false);
      }
    }, 1500);
  }

  private transitionToActive(): void {
    if (!this.sessionId || this.state !== MatchState.DROPPING) return;
    const sessionId = this.sessionId;
    this.state = MatchState.ACTIVE;

    for (const entry of this.participants.values()) {
      if (entry.disconnected) continue;
      if (entry.onStolenBroom && this.config.deployment.dismountBroomOnLanding) {
        this.revokeStolenBroom(entry, sessionId);
      } else {
        entry.player.setFallDamageImmune(false);
      }

      if (this.config.lethalPvpOnlyInActive) {
        this.foundations.pvp.setPlayerSafeMode(entry.player.id, false);
      }
    }

    if (this.config.lethalPvpOnlyInActive) {
      this.foundations.pvp.setSessionPolicy(sessionId, 'lethal_match_only');
    }

    this.foundations.ui.notify(
      this.getAllPlayerIds(),
      `Lethal PvP active across ${this.config.arenaName}. ${
        this.activeHotZone
          ? `High-Loot Hot Zone: ${this.activeHotZone.label} (upgraded chests). `
          : ''
      }Watch for Gold Sky-Beams!`,
      'warn'
    );
    this.broadcastHudState();
  }

  private rollDynamicChestTier(): LootTier {
    const dist = this.config.lootRotation.tierDistribution;
    const c = Math.max(0, dist.common);
    const r = Math.max(0, dist.rare);
    const e = Math.max(0, dist.epic);
    const total = c + r + e;
    if (total <= 0) return 'common';
    const roll = Math.random() * total;
    if (roll < c) return 'common';
    if (roll < c + r) return 'rare';
    return 'epic';
  }

  private upgradeLootTier(tier: LootTier): LootTier {
    return tier === 'common' ? 'rare' : 'epic';
  }

  /**
   * Stage 4: Dynamic Per-Match Tiered Chest Rotation + Guaranteed Starter Ground Loot + Wild Caches
   */
  private spawnTemporaryLootChests(sessionId: string, starterCenters: Vector3[] = []): void {
    this.foundations.loot.clearSessionChests(sessionId);
    this.openedChests.clear();
    this.lastSpawnedChests = [];
    this.activeHotZone = null;

    // 0. Guarantee 3 visible ground-snapped starter chests within 14m–36m of EVERY player's random spawn!
    const starterTiers: LootTier[] = ['common', 'rare', 'common'];
    starterCenters.forEach((center, pIdx) => {
      starterTiers.forEach((tier, sIdx) => {
        const angle = (sIdx / starterTiers.length) * Math.PI * 2 + Math.random() * 0.9;
        const dist = 85 + Math.random() * 145;
        const position: Vector3 = {
          x: this.clampCoord(center.x + Math.cos(angle) * dist),
          y: this.clampCoord(center.y + Math.sin(angle) * dist),
          z: 66,
        };
        const chestId = `starter-${sessionId}-p${pIdx + 1}-${sIdx + 1}`;
        this.lastSpawnedChests.push({ chestId, tier, position });
        this.foundations.loot.spawnTemporaryChest({
          sessionId,
          chestId,
          tier,
          position,
          onOpened: (player) => this.handleChestOpened(player, chestId, tier),
        });
      });
    });

    const lr = this.config.lootRotation;
    if (!lr.randomizeEachMatch) {
      for (const chest of this.config.lootChests) {
        const position = { x: chest.x, y: chest.y, z: chest.z };
        this.lastSpawnedChests.push({ chestId: chest.id, tier: chest.tier, position });
        this.foundations.loot.spawnTemporaryChest({
          sessionId,
          chestId: chest.id,
          tier: chest.tier,
          position,
          onOpened: (player) => this.handleChestOpened(player, chest.id, chest.tier),
        });
      }
      return;
    }

    // 1. Rotate High-Loot Hot Zone (never repeats last match's Hot Zone)
    if (lr.rotateHotLootZone) {
      const candidates = [
        ...this.config.evidenceDropZones,
        ...this.config.spawnPoints.slice(0, 6),
      ].filter((z) => !this.isNearAzkabanStaging(z.x, z.y));
      const pool =
        this.lastHotZoneId && candidates.length > 1
          ? candidates.filter((c) => c.id !== this.lastHotZoneId)
          : candidates;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        this.lastHotZoneId = picked.id;
        this.activeHotZone = {
          id: picked.id,
          label: picked.label,
          position: { x: picked.x, y: picked.y, z: picked.z },
          radius: Math.max(180, lr.hotZoneRadiusMeters),
        };
        this.foundations.blips.upsertSearchArea({
          ownerId: sessionId,
          markerId: 'hot-zone',
          center: this.activeHotZone.position,
          radius: this.activeHotZone.radius,
          colorHex: '#F59E0B',
          label: `High-Loot Hot Zone · ${picked.label}`,
          showOnMinimap: true,
          showOnWorldMap: true,
        });
      }
    }

    // 2. Fisher-Yates shuffle configured chest anchors & spawn activeChestSpawnPct%
    const anchors = [...this.config.lootChests];
    for (let i = anchors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = anchors[i]!;
      anchors[i] = anchors[j]!;
      anchors[j] = tmp;
    }

    const spawnRatio = Math.max(25, Math.min(100, lr.activeChestSpawnPct)) / 100;
    const chosenAnchors = anchors.slice(0, Math.max(1, Math.round(anchors.length * spawnRatio)));

    for (const anchor of chosenAnchors) {
      const jitterR = Math.max(0, lr.chestPositionJitterMeters) * Math.sqrt(Math.random());
      const jitterAngle = Math.random() * Math.PI * 2;
      const position: Vector3 = {
        x: this.clampCoord(anchor.x + Math.cos(jitterAngle) * jitterR),
        y: this.clampCoord(anchor.y + Math.sin(jitterAngle) * jitterR),
        z: anchor.z,
      };

      let tier: LootTier = lr.shuffleChestTiersPerMatch
        ? this.rollDynamicChestTier()
        : anchor.tier;
      if (
        this.activeHotZone &&
        distance2D(position, this.activeHotZone.position) <= this.activeHotZone.radius
      ) {
        tier = this.upgradeLootTier(tier);
      }

      const chestId = `${anchor.id}-${sessionId}`;
      this.lastSpawnedChests.push({ chestId, tier, position });
      this.foundations.loot.spawnTemporaryChest({
        sessionId,
        chestId,
        tier,
        position,
        onOpened: (player) => this.handleChestOpened(player, chestId, tier),
      });
    }

    // 3. Spawn procedural Wild Bonus Chests across this match's active storm corridor
    const wildCount = Math.max(0, Math.min(24, lr.wildBonusChestCount));
    const p1Center = this.stormPhaseCenters[0] ?? this.stormTargetCenter;
    const p1Radius = Math.min(
      (this.config.stormPhases[0]?.radius ?? 2000) * 0.88,
      this.config.arenaWorldExtent * 0.8
    );

    for (let i = 0; i < wildCount; i++) {
      let wx = 0;
      let wy = 0;
      for (let attempt = 0; attempt < 12; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * p1Radius;
        const cx = this.clampCoord(p1Center.x + Math.cos(angle) * r);
        const cy = this.clampCoord(p1Center.y + Math.sin(angle) * r);
        if (!this.isNearAzkabanStaging(cx, cy)) {
          wx = cx;
          wy = cy;
          break;
        }
      }

      const position: Vector3 = { x: wx, y: wy, z: 44 };
      let tier = this.rollDynamicChestTier();
      if (
        this.activeHotZone &&
        distance2D(position, this.activeHotZone.position) <= this.activeHotZone.radius
      ) {
        tier = this.upgradeLootTier(tier);
      }

      const chestId = `wild-${sessionId}-${i + 1}`;
      this.lastSpawnedChests.push({ chestId, tier, position });
      this.foundations.loot.spawnTemporaryChest({
        sessionId,
        chestId,
        tier,
        position,
        onOpened: (player) => this.handleChestOpened(player, chestId, tier),
      });
    }
  }

  /**
   * Stage 4: Tiered Looting — Armored Robes (+25 to +100), Combat Potions & Spell Scrolls
   */
  private handleChestOpened(player: FoundationsPlayer, chestId: string, tier: LootTier): void {
    const participant = this.participants.get(player.id);
    if (!participant || !participant.alive || this.state !== MatchState.ACTIVE || !this.sessionId) return;
    if (this.openedChests.has(chestId)) return;
    this.openedChests.add(chestId);

    const weights = this.config.lootWeights[tier];
    const total = Math.max(1, weights.armoredRobe + weights.combatPotion + weights.spellScroll);
    const forceFirstSpellScroll = participant.unlockedSpells.length === 0;
    const roll = forceFirstSpellScroll ? total : Math.random() * total;

    // 1. Armored Robe (+25 to +100 Armor) — never downgrades existing stronger armor
    if (!forceFirstSpellScroll && roll < weights.armoredRobe) {
      const armorTier =
        this.config.armorTiers.find((a) => a.tier === tier) ?? this.config.armorTiers[0];
      if (armorTier) {
        const grantedArmor = randomInt(armorTier.armorMin, armorTier.armorMax);
        if (grantedArmor > participant.armor) {
          const nextArmor = Math.min(100, grantedArmor);
          participant.armor = nextArmor;
          participant.hasArmoredRobe = true;
          participant.robeLabel = `${armorTier.robeName} (+${nextArmor})`;
          player.setArmor(nextArmor);
          this.applyingOutfit.add(player.id);
          try {
            this.foundations.inventory.grantTemporaryMatchItem(player.id, this.sessionId, {
              itemId: armorTier.itemId,
              displayName: armorTier.robeName,
              amount: 1,
              autoEquip: true,
            });
          } finally {
            this.applyingOutfit.delete(player.id);
          }
          player.emit(NetEvents.LOOT_CLAIMED, {
            kind: 'armor',
            tier,
            tierLabel: tier.toUpperCase(),
            category: 'ARMORED ROBE EQUIPPED',
            itemName: armorTier.robeName,
            statLine: `+${nextArmor} Shield Armor · ${tier.toUpperCase()} Cache`,
          });
          this.foundations.ui.notify(
            [player.id],
            `Equipped ${armorTier.robeName} (+${nextArmor} Armor · ${tier.toUpperCase()})`,
            'info'
          );
          this.sendPlayerHud(participant);
          return;
        }
      }
    }

    // 2. Combat Potions (Wiggenweld, Maxima, Edurus, Invisibility)
    if (!forceFirstSpellScroll && roll < weights.armoredRobe + weights.combatPotion) {
      const potionPool = this.config.potionTiers[tier];
      const picked = pickWeighted(potionPool);
      if (picked) {
        participant.combatPotions[picked.id] += 1;
        this.foundations.inventory.grantTemporaryMatchItem(player.id, this.sessionId, {
          itemId: `potion_${picked.id}`,
          displayName: `${picked.name} Potion`,
          amount: 1,
        });
        player.emit(NetEvents.LOOT_CLAIMED, {
          kind: 'potion',
          tier,
          tierLabel: tier.toUpperCase(),
          category: 'APOTHECARY SUPPLY',
          itemName: `${picked.name} Potion`,
          statLine: `Stock: ${participant.combatPotions[picked.id]}× · Hold [TAB] Wheel or [P] Profile to drink`,
        });
        this.foundations.ui.notify(
          [player.id],
          `Looted ${picked.name} Potion (${tier.toUpperCase()} chest)`,
          'info'
        );
        this.sendPlayerHud(participant);
        return;
      }
    }

    // 3. Spell Scrolls (Confringo, Diffindo, Bombarda, Transformation, etc.)
    const spellPool = this.config.spellTiers[tier];
    const locked = spellPool.filter((s) => !participant.unlockedSpells.includes(s.name));
    const candidates: SpellPoolItem[] = locked.length > 0 ? locked : spellPool;
    const unlocked = pickWeighted(candidates);
    if (unlocked) {
      if (!participant.unlockedSpells.includes(unlocked.name)) {
        participant.unlockedSpells.push(unlocked.name);
      }
      const idxZero = Math.max(0, participant.unlockedSpells.length - 1);
      const setIdx = Math.floor(idxZero / 4) + 1;
      const slotIdx = (idxZero % 4) + 1;
      this.foundations.spells.unlockSpell(player.id, toSpellId(unlocked.id));
      player.emit(NetEvents.SPELL_UNLOCKED, {
        spellId: toSpellId(unlocked.id),
        spellName: unlocked.name,
        tier,
      });
      player.emit(NetEvents.LOOT_CLAIMED, {
        kind: 'spell',
        tier,
        tierLabel: tier.toUpperCase(),
        category: 'SPELL SCROLL UNLOCKED',
        itemName: unlocked.name,
        statLine: `Slotted in Spell Set ${setIdx} · Slot ${slotIdx} · ${tier.toUpperCase()} Cache`,
      });
      this.foundations.ui.notify(
        [player.id],
        `Unlocked ${unlocked.name} (${tier.toUpperCase()} chest)`,
        tier === 'epic' ? 'warn' : 'info'
      );
      this.sendPlayerHud(participant);
      return;
    }

    // Fallback: grant a Wiggenweld potion so no chest is ever empty
    participant.combatPotions.wiggenweld += 1;
    this.foundations.inventory.grantTemporaryMatchItem(player.id, this.sessionId, {
      itemId: 'potion_wiggenweld',
      displayName: 'Wiggenweld Potion',
      amount: 1,
    });
    player.emit(NetEvents.LOOT_CLAIMED, {
      kind: 'potion',
      tier,
      tierLabel: tier.toUpperCase(),
      category: 'APOTHECARY SUPPLY',
      itemName: 'Wiggenweld Potion',
      statLine: `Stock: ${participant.combatPotions.wiggenweld}× · Restores Health`,
    });
    this.sendPlayerHud(participant);
  }

  /**
   * Stage 4: Ministry Evidence Drops — Gold Sky-Beams with Felix Felicis & 1x Unforgivables
   */
  private trySpawnEvidenceDrop(): void {
    const cfg = this.config.evidenceDrops;
    if (!cfg.enabled || !this.sessionId) return;

    const currentPhaseNum = (this.config.stormPhases[this.stormPhaseIndex]?.phase ?? 1);
    if (currentPhaseNum < cfg.startOnStormPhase) return;

    const activeCount = Array.from(this.activeEvidenceBeams.values()).filter(
      (b) => b.status === 'active'
    ).length;
    if (activeCount >= cfg.maxActiveDrops) return;

    // Prefer a configured drop zone currently inside the active safe zone (never repeating last landmark when enabled)
    const inZone = this.config.evidenceDropZones.filter(
      (z) => distance2D(z, this.stormCenter) <= this.stormCurrentRadius * 0.85
    );
    const nonRepeating =
      this.config.lootRotation.randomizeEvidenceOrder &&
      this.lastEvidenceZoneId &&
      inZone.length > 1
        ? inZone.filter((z) => z.id !== this.lastEvidenceZoneId)
        : inZone;
    const pool = nonRepeating.length > 0 ? nonRepeating : inZone;
    const chosen =
      pool.length > 0
        ? pool[Math.floor(Math.random() * pool.length)]!
        : {
            id: `ev-dyn-${this.evidenceSequence}`,
            label: 'Highlands Evidence Drop',
            x: Math.round(this.stormCenter.x + (Math.random() - 0.5) * this.stormCurrentRadius * 0.6),
            y: Math.round(this.stormCenter.y + (Math.random() - 0.5) * this.stormCurrentRadius * 0.6),
            z: 56,
          };
    this.lastEvidenceZoneId = chosen.id;

    const dropId = `evidence-${this.evidenceSequence++}`;
    const beam: ActiveEvidenceBeam = {
      dropId,
      label: `${cfg.beamLabel} · ${chosen.label}`,
      position: { x: chosen.x, y: chosen.y, z: chosen.z },
      beamColorHex: cfg.beamColorHex,
      status: 'active',
    };

    this.activeEvidenceBeams.set(dropId, beam);
    this.foundations.blips.upsertCompassMarker({
      ownerId: this.sessionId,
      markerId: dropId,
      position: beam.position,
      icon: 'evidence_trunk',
      colorHex: cfg.beamColorHex,
      label: beam.label,
      showOnMinimap: true,
      showOnCompass: true,
      showSkyBeam: true,
    });

    this.foundations.loot.spawnEvidenceTrunk({
      sessionId: this.sessionId,
      dropId,
      label: beam.label,
      position: beam.position,
      channelSeconds: cfg.unlockChannelSec,
      onClaimed: (player) => this.handleEvidenceDropClaimed(player, dropId),
    });

    this.foundations.events.broadcast(this.getAllPlayerIds(), NetEvents.EVIDENCE_BEAM_SPAWNED, beam);
    if (cfg.announceGlobally) {
      this.foundations.ui.notify(
        this.getAllPlayerIds(),
        `Gold Sky-Beam sighted at ${chosen.label} — Ministry Evidence Drop incoming!`,
        'warn'
      );
    }
  }

  private handleEvidenceDropClaimed(player: FoundationsPlayer, dropId: string): void {
    const beam = this.activeEvidenceBeams.get(dropId);
    const participant = this.participants.get(player.id);
    if (!beam || beam.status !== 'active' || !participant || !participant.alive || !this.sessionId) return;

    const cfg = this.config.evidenceDrops;
    beam.status = 'claimed';
    this.foundations.blips.removeMarker(this.sessionId, dropId);

    const rewards: string[] = [];

    // 1. Roll Felix Felicis (Liquid Luck)
    if (Math.random() * 100 <= cfg.felixFelicisChancePct) {
      participant.felixFelicisRemainingSec = cfg.felixFelicisDurationSec;
      player.applyTimedBuff('felix_felicis', cfg.felixFelicisDurationSec);
      this.foundations.inventory.grantTemporaryMatchItem(player.id, this.sessionId, {
        itemId: 'felix_felicis',
        displayName: 'Felix Felicis',
        amount: 1,
      });
      rewards.push(`Felix Felicis (${cfg.felixFelicisDurationSec}s)`);
    }

    // 2. Grant Confiscated Single-Charge Unforgivable (Crucio or Avada Kedavra)
    if (cfg.unforgivableSpells.length > 0) {
      const picked: UnforgivableSpellName =
        cfg.unforgivableSpells[Math.floor(Math.random() * cfg.unforgivableSpells.length)]!;
      const spellId = picked.toLowerCase().replace(/\s+/g, '_');
      const charges = Math.max(1, cfg.unforgivableCharges);

      this.foundations.spells.grantTemporaryChargeSpell(player.id, spellId, charges);
      const existing = participant.singleChargeSpells.find((s) => s.name === picked);
      if (existing) existing.charges += charges;
      else participant.singleChargeSpells.push({ name: picked, charges });
      rewards.push(`${picked} (${charges}x Charge)`);
    }

    player.emit(NetEvents.LOOT_CLAIMED, {
      kind: 'evidence',
      tier: 'unforgivable',
      tierLabel: 'MINISTRY EVIDENCE',
      category: 'CONTRABAND TRUNK SECURED',
      itemName: rewards.join(' + ') || 'Ministry Contraband',
      statLine: 'Confiscated Auror Evidence · High-Priority Loot',
    });
    this.foundations.events.broadcast(this.getAllPlayerIds(), NetEvents.EVIDENCE_BEAM_CLAIMED, {
      dropId,
      claimedBy: player.name,
      rewards,
    });
    this.foundations.ui.notify(
      [player.id],
      `Evidence Trunk Secured: ${rewards.join(' + ')}`,
      'danger'
    );
    this.broadcastHudState();
  }

  private startLoop(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    const intervalMs = Math.max(250, this.config.stormTickIntervalMs);
    const dtSec = intervalMs / 1000;

    this.tickTimer = setInterval(() => {
      if (this.state === MatchState.DROPPING) {
        this.countdownSec = Math.max(0, this.countdownSec - dtSec);
        this.foundations.worldFx?.syncStormDementorVfx({
          active: true,
          center: this.stormCenter,
          radiusMeters: this.stormCurrentRadius,
          dtSec,
        });
        if (this.countdownSec <= 0) {
          this.transitionToActive();
        }
        this.broadcastHudState();
        return;
      }

      if (this.state === MatchState.ACTIVE) {
        this.stepStorm(dtSec);
        this.applyStormDamage(dtSec);
        this.checkProximityLootAndEvidence();
        this.foundations.worldFx?.syncStormDementorVfx({
          active: true,
          center: this.stormCenter,
          radiusMeters: this.stormCurrentRadius,
          dtSec,
        });

        // Tick Felix Felicis buffs & Evidence Drop schedule
        for (const entry of this.participants.values()) {
          if (entry.felixFelicisRemainingSec > 0) {
            entry.felixFelicisRemainingSec = Math.max(0, entry.felixFelicisRemainingSec - dtSec);
          }
        }
        this.evidenceCooldownSec -= dtSec;
        if (this.evidenceCooldownSec <= 0) {
          this.trySpawnEvidenceDrop();
          const jitterMult = this.config.lootRotation.randomizeEvidenceOrder
            ? 0.85 + Math.random() * 0.3
            : 1;
          this.evidenceCooldownSec = Math.max(
            15,
            Math.round(this.config.evidenceDrops.spawnIntervalSec * jitterMult)
          );
        }

        // Refresh Most Wanted Bounty crimson search-area ping on Hogwarts Legacy native minimap
        if (this.config.bounty.enabled) {
          this.bountyPingElapsedSec += dtSec;
          if (this.bountyPingElapsedSec >= Math.max(3, this.config.bounty.pingIntervalSec)) {
            this.bountyPingElapsedSec = 0;
            this.refreshMostWantedBounty(false);
          }
        }

        this.broadcastHudState();
      }
    }, intervalMs);
  }

  private checkProximityLootAndEvidence(): void {
    if (this.state !== MatchState.ACTIVE || !this.sessionId) return;

    for (const entry of this.participants.values()) {
      if (!entry.alive || entry.disconnected) continue;
      const pos = entry.player.getPosition();

      for (const chest of this.lastSpawnedChests) {
        if (this.openedChests.has(chest.chestId)) continue;
        if (distance2D(pos, chest.position) <= 8) {
          this.handleChestOpened(entry.player, chest.chestId, chest.tier);
          break;
        }
      }

      for (const beam of this.activeEvidenceBeams.values()) {
        if (beam.status !== 'active') continue;
        if (distance2D(pos, beam.position) <= 10) {
          this.handleEvidenceDropClaimed(entry.player, beam.dropId);
          break;
        }
      }
    }
  }

  private refreshMostWantedBounty(announceChange: boolean): void {
    const cfg = this.config.bounty;
    if (!cfg.enabled || !this.sessionId || this.state !== MatchState.ACTIVE) return;

    let leader: ParticipantRuntime | null = null;
    for (const p of this.participants.values()) {
      if (!p.alive || p.disconnected) continue;
      if (p.eliminations < cfg.minEliminationsToTrigger) continue;
      if (!leader || p.eliminations > leader.eliminations) {
        leader = p;
      }
    }

    if (!leader) {
      if (this.mostWantedState) {
        const prevEntry = this.participants.get(this.mostWantedState.playerId);
        prevEntry?.player.setNametag?.(null, undefined, false);
        this.mostWantedState = null;
        this.foundations.blips.removeMarker(this.sessionId, 'most-wanted-bounty');
      }
      return;
    }

    const prevLeaderId = this.mostWantedState?.playerId ?? null;
    const changedLeader = prevLeaderId !== leader.player.id;
    if (changedLeader && prevLeaderId) {
      const prevEntry = this.participants.get(prevLeaderId);
      prevEntry?.player.setNametag?.(null, undefined, false);
    }
    const pos = leader.player.getPosition();
    this.mostWantedState = {
      playerId: leader.player.id,
      name: leader.player.name,
      eliminations: leader.eliminations,
      rewardGalleons: cfg.rewardGalleons,
      lastPingCenter: { x: Math.round(pos.x), y: Math.round(pos.y), z: Math.round(pos.z) },
      searchRadiusMeters: cfg.pingRadiusMeters,
    };

    // Highlight the Most Wanted bounty carrier with a visible crimson tag within streaming range
    leader.player.setNametag?.(
      `[MOST WANTED · ${cfg.rewardGalleons}G] ${leader.player.name}`,
      0xffef4444,
      true
    );

    this.foundations.blips.upsertSearchArea({
      ownerId: this.sessionId,
      markerId: 'most-wanted-bounty',
      center: this.mostWantedState.lastPingCenter,
      radius: cfg.pingRadiusMeters,
      colorHex: '#EF4444',
      label: `Most Wanted · ${leader.player.name} (${cfg.rewardGalleons}G)`,
      showOnMinimap: true,
      showOnWorldMap: true,
      pulseEdge: changedLeader,
    });

    if (changedLeader && announceChange && cfg.announceGlobally) {
      this.foundations.ui.notify(
        this.getAllPlayerIds(),
        `Most Wanted Bounty: ${leader.player.name} (${leader.eliminations} elims) marked on minimap for ${cfg.rewardGalleons} Galleons!`,
        'danger'
      );
    }
  }

  private stepStorm(dtSec: number): void {
    const phases = this.config.stormPhases;
    const phase = phases[this.stormPhaseIndex];
    if (!phase) return;

    const timing = this.stormPhaseTimings[this.stormPhaseIndex] ?? {
      waitSeconds: phase.waitSeconds,
      shrinkSeconds: phase.shrinkSeconds,
    };

    this.stormPhaseElapsedSec += dtSec;

    let phaseRatio = 0;
    let triggeredShrinkNow = false;
    if (this.stormPhaseElapsedSec > timing.waitSeconds) {
      if (this.lastShrinkAlertPhase !== phase.phase) {
        this.lastShrinkAlertPhase = phase.phase;
        triggeredShrinkNow = true;
        const playerIds = this.getAllPlayerIds();
        const shrinkNotice: KillFeedNotice = {
          killerName: `Phase ${phase.phase} Storm`,
          victimName: `Safe zone shrinking to ${phase.radius}m (${this.currentFinalZoneName})`,
          cause: `Storm Shrink · ${phase.damagePerSecond} HP/s`,
          isStorm: true,
          timestampMs: Date.now(),
        };
        this.foundations.events.broadcast(playerIds, NetEvents.KILL_FEED, shrinkNotice);
        this.foundations.ui.notify(
          playerIds,
          `Phase ${phase.phase} Closing — Safe zone shrinking to ${phase.radius}m (${phase.damagePerSecond} HP/s).`,
          'warn'
        );
      }

      const shrinkElapsed = this.stormPhaseElapsedSec - timing.waitSeconds;
      phaseRatio = Math.min(1, shrinkElapsed / Math.max(1, timing.shrinkSeconds));
      this.stormCurrentRadius =
        this.stormStartRadius + (phase.radius - this.stormStartRadius) * phaseRatio;

      if (phaseRatio >= 1 && this.stormPhaseIndex < phases.length - 1) {
        this.stormPhaseIndex += 1;
        this.stormPhaseElapsedSec = 0;
        this.stormStartRadius = this.stormCurrentRadius;
        phaseRatio = 0;
        if (this.stormPhaseIndex + 1 === this.config.evidenceDrops.startOnStormPhase) {
          this.trySpawnEvidenceDrop();
        }
      }
    }

    // Interpolate storm center dynamically along this match's unique nested phase pull centers
    const prevCenter =
      this.stormPhaseIndex === 0
        ? this.stormOriginCenter
        : this.stormPhaseCenters[this.stormPhaseIndex - 1] ?? this.stormTargetCenter;
    const isFinalPhase = this.stormPhaseIndex === phases.length - 1;
    const targetCenter =
      isFinalPhase && this.finalShiftTarget
        ? this.finalShiftTarget
        : this.stormPhaseCenters[this.stormPhaseIndex] ?? this.stormTargetCenter;

    this.stormCenter = {
      x: Math.round(prevCenter.x + (targetCenter.x - prevCenter.x) * phaseRatio),
      y: Math.round(prevCenter.y + (targetCenter.y - prevCenter.y) * phaseRatio),
      z: targetCenter.z,
    };

    // Update Hogwarts Legacy's default minimap & world map via native hmp-blips search-area circles
    if (this.sessionId) {
      this.foundations.blips.upsertSearchArea({
        ownerId: this.sessionId,
        markerId: 'storm-safe-zone',
        center: this.stormCenter,
        radius: Math.round(this.stormCurrentRadius),
        colorHex: triggeredShrinkNow ? '#FBBF24' : '#38BDF8',
        label: `Phase ${phase.phase} Safe Zone`,
        showOnMinimap: true,
        showOnWorldMap: true,
        pulseEdge: triggeredShrinkNow,
      });
      this.foundations.blips.upsertSearchArea({
        ownerId: this.sessionId,
        markerId: 'storm-next-zone',
        center: targetCenter,
        radius: phase.radius,
        colorHex: '#F59E0B',
        label: `Next Ring · ${this.currentFinalZoneName}`,
        showOnMinimap: true,
        showOnWorldMap: true,
      });
    }
  }

  private applyStormDamage(dtSec: number): void {
    if (this.getMatchElapsedSec() < 8) return;
    const phase = this.config.stormPhases[this.stormPhaseIndex];
    if (!phase) return;

    for (const entry of this.participants.values()) {
      if (!entry.alive || entry.disconnected) continue;
      const dist = distance2D(entry.player.getPosition(), this.stormCenter);
      if (dist > this.stormCurrentRadius) {
        const dmg = phase.damagePerSecond * dtSec;
        entry.player.applyDamage(dmg, 'Dementor Storm');
        if (entry.player.getHealth() <= 0) {
          this.handleElimination(entry.player, null, 'Dementor Storm', true);
        }
      }
    }
  }

  private handleElimination(
    victim: FoundationsPlayer,
    killer: FoundationsPlayer | null,
    cause: string,
    isStorm: boolean
  ): void {
    const victimState = this.participants.get(victim.id);
    if (!victimState || !victimState.alive) return;

    const aliveBefore = Array.from(this.participants.values()).filter((p) => p.alive).length;
    victimState.alive = false;
    victimState.eliminatedRank = aliveBefore;
    victimState.eliminatedCause = cause;

    const wasMostWanted = this.mostWantedState?.playerId === victim.id;

    if (killer && killer.id !== victim.id) {
      const killerState = this.participants.get(killer.id);
      if (killerState) killerState.eliminations += 1;

      // Award Most Wanted Galleon bounty if killer eliminated the marked kill leader
      if (wasMostWanted && this.config.bounty.enabled && this.config.bounty.rewardGalleons > 0) {
        const reward = this.config.bounty.rewardGalleons;
        this.foundations.core.addCurrency(
          killer.characterId,
          'galleons',
          reward,
          `${RESOURCE_NAME}:most_wanted_bounty`
        );
        const prevStats = this.getCareerStats(killer.characterId);
        this.foundations.core.setCharacterMetadata(killer.characterId, META_CAREER_STATS, {
          ...prevStats,
          galleons: prevStats.galleons + reward,
          bountiesClaimed: prevStats.bountiesClaimed + 1,
        });
        if (this.config.bounty.announceGlobally) {
          this.foundations.ui.notify(
            this.getAllPlayerIds(),
            `${killer.name} claimed the Most Wanted bounty on ${victim.name} (+${reward} Galleons)!`,
            'warn'
          );
        }
      }
    }

    const notice: KillFeedNotice = {
      killerName: killer ? killer.name : 'Dementor Fog',
      victimName: victim.name,
      cause,
      isStorm,
      timestampMs: Date.now(),
    };

    this.foundations.spawn.holdDeathForStaging?.(victim.id);
    // Immediately disarm & place eliminated players into safe PvP so they can NEVER interfere with active fighters
    this.foundations.pvp.setPlayerSafeMode(victim.id, true);
    this.foundations.spells.wipePlayerSpells(victim.id);
    this.foundations.mounts.dismountPlayer(victim.id);
    if (this.sessionId && !victimState.disconnected) {
      this.foundations.inventory.clearTemporaryMatchItems(victim.id, this.sessionId);
    }
    this.foundations.events.broadcast(this.getAllPlayerIds(), NetEvents.KILL_FEED, notice);

    // Stage 5 option: remand eliminated prisoners immediately to Azkaban holding cells, or assign spectator target
    if (
      !victimState.disconnected &&
      this.config.matchEnd.eliminatedMode === 'immediate_azkaban_return' &&
      this.sessionId &&
      aliveBefore > 2
    ) {
      victimState.returnedEarlyToStaging = true;
      this.cleanupParticipantRuntime(victim, this.sessionId);
      this.stagePlayerInAzkaban(victim, { forceTravel: true });
      this.foundations.ui.notify(
        [victim.id],
        `Eliminated (#${aliveBefore}) — Remanded to ${this.config.staging.zoneName} for the next match.`,
        'info'
      );
    } else if (!victimState.disconnected) {
      const killerEntry = killer ? this.participants.get(killer.id) : undefined;
      const fallbackAlive = Array.from(this.participants.values()).find(
        (p) => p.alive && !p.disconnected
      );
      victimState.spectatingTargetId =
        killerEntry && killerEntry.alive ? killerEntry.player.id : fallbackAlive?.player.id ?? null;
    }

    // Reassign any spectators who were watching the eliminated victim
    const alive = Array.from(this.participants.values()).filter((p) => p.alive && !p.disconnected);
    for (const p of this.participants.values()) {
      if (p.spectatingTargetId === victim.id) {
        p.spectatingTargetId = alive[0]?.player.id ?? null;
      }
    }

    this.refreshMostWantedBounty(true);

    if (
      alive.length <= 1 &&
      (this.state === MatchState.ACTIVE || this.state === MatchState.DROPPING)
    ) {
      this.finishMatch(alive[0] ?? null);
    } else {
      this.broadcastHudState();
    }
  }

  /**
   * Stage 5: Match End, Victory Podium, Foundations Teardown & Return to Azkaban / Requeue
   */
  private finishMatch(winner: ParticipantRuntime | null): void {
    if (!this.sessionId || this.state === MatchState.FINISHED) return;
    this.state = MatchState.FINISHED;

    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }

    const completedSession = this.sessionId;
    const cfg = this.config.matchEnd;

    // 1. Immediately flip PvP back to fail-closed safe mode
    this.foundations.pvp.setSessionPolicy(completedSession, 'safe');

    // 2. Build ranked podium (#1 Winner + last eliminated runners-up)
    const ranked = Array.from(this.participants.values())
      .map((entry): MatchPlacementEntry => ({
        rank: entry.player.id === winner?.player.id ? 1 : (entry.eliminatedRank ?? this.participants.size),
        playerId: entry.player.id,
        name: entry.player.name,
        prisonerId: entry.prisonerId,
        eliminations: entry.eliminations,
        cause: entry.player.id === winner?.player.id ? 'Breakout Survivor' : (entry.eliminatedCause ?? 'Eliminated'),
      }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3);

    // 3. Persist career Profile stats in hmp-core character metadata & grant champion bonus
    const galleonBonus =
      winner && cfg.grantWinnerGalleonBonus ? Math.max(0, cfg.winnerGalleonReward) : 0;

    if (cfg.persistMatchStats) {
      for (const entry of this.participants.values()) {
        const prev = this.getCareerStats(entry.player.characterId);
        const isWinner = entry.player.id === winner?.player.id;
        const rank = isWinner ? 1 : (entry.eliminatedRank ?? this.participants.size);

        const updated: CareerStatsMetadata = {
          wins: prev.wins + (isWinner ? 1 : 0),
          matchesPlayed: prev.matchesPlayed + 1,
          totalEliminations: prev.totalEliminations + entry.eliminations,
          bestPlacement: Math.min(prev.bestPlacement, rank),
          winStreak: isWinner ? prev.winStreak + 1 : 0,
          galleons: prev.galleons + (isWinner ? galleonBonus : 0),
          warmupDuelWins: prev.warmupDuelWins,
          bountiesClaimed: prev.bountiesClaimed,
          lastMatchId: completedSession,
        };
        this.foundations.core.setCharacterMetadata(
          entry.player.characterId,
          META_CAREER_STATS,
          updated
        );
      }
    }

    if (winner && galleonBonus > 0) {
      this.foundations.core.addCurrency(
        winner.player.characterId,
        'galleons',
        galleonBonus,
        `${RESOURCE_NAME}:victory`
      );
    }

    // 4. Broadcast Victory Podium & countdown to Azkaban return
    this.requeueCountdownSec = Math.max(3, cfg.victorySummarySec);
    const victoryPayload: MatchVictoryPayload = {
      sessionId: completedSession,
      bannerTitle: cfg.victoryBannerTitle,
      winnerId: winner?.player.id ?? null,
      winnerName: winner?.player.name ?? 'No Survivor',
      winnerPrisonerId: winner?.prisonerId ?? null,
      winnerEliminations: winner?.eliminations ?? 0,
      galleonBonus,
      podium: cfg.showMatchLeaderboard ? ranked : ranked.slice(0, 1),
      returnCountdownSec: this.requeueCountdownSec,
      returnToZoneName: this.config.staging.zoneName,
      autoRequeue: cfg.autoRequeueSurvivors,
    };

    const activeScreenIds = Array.from(this.participants.values())
      .filter((p) => !p.disconnected && !p.returnedEarlyToStaging)
      .map((p) => p.player.id);
    this.foundations.events.broadcast(activeScreenIds, NetEvents.MATCH_VICTORY, victoryPayload);
    if (cfg.announceWinnerGlobally && winner) {
      this.foundations.ui.notify(
        activeScreenIds,
        `${winner.player.name} escaped Azkaban (${winner.eliminations} elims)! Returning to ${this.config.staging.zoneName} in ${this.requeueCountdownSec}s.`,
        'warn'
      );
    }

    this.broadcastHudState();

    // 5. Tick victory summary countdown, then execute full Foundations teardown & requeue
    if (this.requeueTimer) clearInterval(this.requeueTimer);
    this.requeueTimer = setInterval(() => {
      this.requeueCountdownSec = Math.max(0, this.requeueCountdownSec - 1);
      this.broadcastHudState();

      if (this.requeueCountdownSec <= 0) {
        if (this.requeueTimer) {
          clearInterval(this.requeueTimer);
          this.requeueTimer = null;
        }
        const winnerId = winner?.player.id;
        if (winnerId !== undefined) {
          this.teardownAndReturnToAzkaban(completedSession, winnerId);
        } else {
          this.teardownAndReturnToAzkaban(completedSession);
        }
      }
    }, 1000);
  }

  private cleanupParticipantRuntime(player: FoundationsPlayer, sessionId: string): void {
    this.foundations.mounts.dismountPlayer(player.id);
    player.setFallDamageImmune(false);
    player.clearTimedBuffs();
    player.setArmor(0);
    if (player.restoreFullHealth) {
      player.restoreFullHealth();
    } else {
      player.setHealth(100);
    }

    if (this.config.matchEnd.wipeMatchGearAndSpells) {
      this.foundations.inventory.clearTemporaryMatchItems(player.id, sessionId);
      this.foundations.spells.wipePlayerSpells(player.id);
    }
  }

  private teardownAndReturnToAzkaban(completedSession: string, winnerId?: string): void {
    const cfg = this.config.matchEnd;
    const onlineParticipants = Array.from(this.participants.values()).filter(
      (entry) => !entry.disconnected
    );

    // Clear arena chests, Evidence Trunks, Dementor VFX emitters, and native hmp-blips markers
    this.foundations.worldFx?.clearStormDementorVfx();
    if (cfg.cleanupLootAndBeams) {
      this.foundations.loot.clearSessionChests(completedSession);
      this.foundations.blips.clearOwnerMarkers(completedSession);
    }

    // Wipe temporary Armored Robes, Combat Potions, Stolen Wands, and 1x Unforgivables
    for (const entry of onlineParticipants) {
      if (!entry.returnedEarlyToStaging) {
        this.cleanupParticipantRuntime(entry.player, completedSession);
      }
    }

    // Close Foundations activity session and unlock queue for the next round
    if (winnerId !== undefined) {
      this.foundations.activities.endSession(completedSession, winnerId);
    } else {
      this.foundations.activities.endSession(completedSession);
    }
    this.foundations.activities.setQueueLocked(RESOURCE_NAME, false);

    this.participants.clear();
    this.activeEvidenceBeams.clear();
    this.openedChests.clear();
    this.mostWantedState = null;
    this.bountyPingElapsedSec = 0;
    this.sessionId = null;
    this.state = MatchState.LOBBY;
    this.isFastStart = false;
    this.requeueCountdownSec = 0;

    // Teleport everyone back to Azkaban holding cells, re-apply prison clothing, and requeue
    for (const entry of onlineParticipants) {
      const player = entry.player;
      const alreadyInAzkaban =
        entry.returnedEarlyToStaging &&
        this.stagedPrisoners.has(player.id) &&
        (this.foundations.spawn.isPlayerInAzkaban?.(player.id) ?? true);
      if (cfg.returnAllToAzkaban && !alreadyInAzkaban) {
        this.stagePlayerInAzkaban(player, {
          forceTravel: true,
          skipEnqueue: !cfg.autoRequeueSurvivors,
          skipReadinessCheck: true,
        });
      } else if (cfg.reapplyPrisonClothing && this.config.staging.enforcePrisonClothing) {
        this.applyPrisonClothing(player);
      }
      if (!cfg.autoRequeueSurvivors) {
        this.foundations.activities.dequeuePlayer(RESOURCE_NAME, player.id);
      } else if (alreadyInAzkaban && this.config.staging.autoEnlistInQueue) {
        this.foundations.activities.enqueuePlayer(RESOURCE_NAME, player);
      }
      if (!entry.returnedEarlyToStaging) {
        player.emit(NetEvents.MATCH_REQUEUE, {
          zoneName: this.config.staging.zoneName,
          requeued: cfg.autoRequeueSurvivors,
          intermissionSec: cfg.postMatchIntermissionSec,
        });
      }
    }

    this.broadcastStagingHud();
    this.broadcastLobbyProfiles();

    // Brief post-match intermission before checking if >= minPlayers are ready for the next launch
    if (this.intermissionTimer) {
      clearTimeout(this.intermissionTimer);
      this.intermissionTimer = null;
    }
    const intermissionMs = Math.max(0, cfg.postMatchIntermissionSec) * 1000;
    this.intermissionTimer = setTimeout(() => {
      this.intermissionTimer = null;
      if (this.state === MatchState.LOBBY && cfg.autoRequeueSurvivors) {
        this.evaluateLobbyReadiness();
      }
    }, intermissionMs);
  }

  private buildStormSnapshot(): StormRuntimeState {
    const phase = this.config.stormPhases[this.stormPhaseIndex] ?? this.config.stormPhases[0]!;
    const timing = this.stormPhaseTimings[this.stormPhaseIndex] ?? {
      waitSeconds: phase.waitSeconds,
      shrinkSeconds: phase.shrinkSeconds,
    };
    const isShrinking = this.stormPhaseElapsedSec > timing.waitSeconds;
    const totalPhaseSec = timing.waitSeconds + timing.shrinkSeconds;
    const remaining = isShrinking
      ? Math.max(0, totalPhaseSec - this.stormPhaseElapsedSec)
      : Math.max(0, timing.waitSeconds - this.stormPhaseElapsedSec);
    const isFinalPhase = this.stormPhaseIndex === this.config.stormPhases.length - 1;
    const nextCenter =
      isFinalPhase && this.finalShiftTarget
        ? this.finalShiftTarget
        : this.stormPhaseCenters[this.stormPhaseIndex] ?? this.stormTargetCenter;

    return {
      phaseIndex: this.stormPhaseIndex,
      phaseNumber: phase.phase,
      phaseLabel: phase.label,
      center: this.stormCenter,
      nextCenter,
      currentRadius: Math.round(this.stormCurrentRadius),
      targetRadius: phase.radius,
      damagePerSecond: phase.damagePerSecond,
      isShrinking,
      secondsRemaining: Math.ceil(remaining),
    };
  }

  public broadcastStagingHud(): void {
    const storm = this.buildStormSnapshot();
    const queuedCount = this.getQueuedPlayers().length;
    const pit = this.config.staging.duelingPit;
    const worldTransform = {
      anchorX: OVERLAND_ANCHOR.x,
      anchorY: OVERLAND_ANCHOR.y,
      anchorZ: OVERLAND_ANCHOR.z,
      originX: STAGE1_LOGICAL_ORIGIN.x,
      originY: STAGE1_LOGICAL_ORIGIN.y,
      originZ: STAGE1_LOGICAL_ORIGIN.z,
      scaleCm: OVERLAND_SCALE_CM,
      zScaleCm: 80,
    };

    const stagingHudState =
      this.state === MatchState.COUNTDOWN ? MatchState.COUNTDOWN : MatchState.LOBBY;

    for (const staged of this.stagedPrisoners.values()) {
      const snapshot: BrHudSnapshot = {
        matchId: null,
        state: stagingHudState,
        arenaName: this.config.arenaName,
        aliveCount: queuedCount,
        totalCount: queuedCount,
        queuedCount,
        minPlayers: this.config.minPlayers,
        maxPlayers: this.config.maxPlayers,
        countdownSec: Math.ceil(this.countdownSec),
        isFastStart: this.isFastStart,
        prisonerId: staged.prisonerId,
        uniformLabel: this.config.staging.uniformLabel,
        uniformEquipped: staged.uniformEquipped,
        onStolenBroom: false,
        altitudeMeters: 0,
        wandLabel: this.config.deployment.wandDisplayName,
        armor: 0,
        maxArmor: 100,
        robeLabel: 'Prison Robes (0 Armor)',
        felixFelicisRemainingSec: 0,
        combatPotions: {
          wiggenweld: this.config.startingWiggenweldCount,
          maxima: 0,
          edurus: 0,
          invisibility: 0,
        },
        singleChargeSpells: [],
        activeEvidenceBeams: [],
        mostWanted: null,
        spectating: null,
        storm,
        unlockedSpells: [],
        eliminations: 0,
        outsideStorm: false,
        requeueCountdownSec: 0,
        isAdmin: this.getPlayerAdminRole(staged.player) !== null,
        enableLobbyMusic: this.config.staging.enableLobbyMusic !== false,
        enableLobbySubtitles: this.config.staging.enableLobbySubtitles !== false,
        duelingPit: pit.enabled
          ? { enabled: true, x: pit.x, y: pit.y, z: pit.z, radius: pit.radius, label: pit.label }
          : null,
        nearbyInteractable: null,
        activeLootChests: [],
        worldTransform,
      };

      this.foundations.ui.broadcastHud([staged.player.id], snapshot);
    }
  }

  private sendPlayerHud(entry: ParticipantRuntime): void {
    if (entry.disconnected) return;
    const aliveCount = Array.from(this.participants.values()).filter(
      (p) => p.alive && !p.disconnected
    ).length;
    const totalCount = this.participants.size;
    const storm = this.buildStormSnapshot();
    const activeBeams = Array.from(this.activeEvidenceBeams.values()).filter(
      (b) => b.status === 'active'
    );
    const pos = entry.player.getPosition();
    const outsideStorm =
      this.state === MatchState.ACTIVE &&
      entry.alive &&
      distance2D(pos, this.stormCenter) > this.stormCurrentRadius;

    let nearbyInteractable: BrHudSnapshot['nearbyInteractable'] = null;
    if (this.state === MatchState.ACTIVE && entry.alive) {
      let bestDist = 28;
      for (const beam of activeBeams) {
        const d = distance2D(pos, beam.position);
        if (d < bestDist) {
          bestDist = d;
          nearbyInteractable = {
            id: beam.dropId,
            kind: 'evidence',
            label: `Claim ${beam.label}`,
            position: beam.position,
          };
        }
      }
      if (!nearbyInteractable) {
        for (const chest of this.lastSpawnedChests) {
          if (this.openedChests.has(chest.chestId)) continue;
          const d = distance2D(pos, chest.position);
          if (d < bestDist) {
            bestDist = d;
            nearbyInteractable = {
              id: chest.chestId,
              kind: 'chest',
              label: `Open ${chest.tier.toUpperCase()} Chest`,
              position: chest.position,
            };
          }
        }
      }
    }

    let spectating: SpectatorStatePayload | null = null;
    if (!entry.alive && !entry.returnedEarlyToStaging && entry.spectatingTargetId) {
      const target = this.participants.get(entry.spectatingTargetId);
      if (target && target.alive) {
        spectating = {
          targetPlayerId: target.player.id,
          targetName: target.player.name,
          targetEliminations: target.eliminations,
          targetHealth: Math.round(target.player.getHealth()),
          allowToggleAndEarlyReturn: this.config.matchEnd.allowEliminatedSpectatorToggle,
        };
      }
    }

    const snapshot: BrHudSnapshot = {
      matchId: this.sessionId,
      state: this.state,
      arenaName: this.config.arenaName,
      aliveCount,
      totalCount,
      queuedCount: this.getQueuedPlayers().length,
      minPlayers: this.config.minPlayers,
      maxPlayers: this.config.maxPlayers,
      countdownSec: Math.ceil(this.countdownSec),
      isFastStart: this.isFastStart,
      prisonerId: entry.prisonerId,
      uniformLabel: this.config.staging.uniformLabel,
      uniformEquipped: entry.uniformEquipped,
      onStolenBroom: entry.onStolenBroom,
      altitudeMeters: Math.max(0, Math.round(pos.z)),
      wandLabel: this.config.deployment.wandDisplayName,
      armor: entry.armor,
      maxArmor: 100,
      robeLabel: entry.robeLabel,
      felixFelicisRemainingSec: Math.ceil(entry.felixFelicisRemainingSec),
      combatPotions: entry.combatPotions,
      singleChargeSpells: entry.singleChargeSpells,
      activeEvidenceBeams: activeBeams,
      mostWanted: this.mostWantedState,
      spectating,
      storm,
      unlockedSpells: entry.unlockedSpells,
      eliminations: entry.eliminations,
      outsideStorm,
      requeueCountdownSec: Math.ceil(this.requeueCountdownSec),
      isAdmin: this.getPlayerAdminRole(entry.player) !== null,
      enableLobbyMusic: this.config.staging.enableLobbyMusic !== false,
      enableLobbySubtitles: this.config.staging.enableLobbySubtitles !== false,
      duelingPit: null,
      nearbyInteractable,
      activeLootChests:
        this.state === MatchState.ACTIVE
          ? this.lastSpawnedChests
              .filter((c) => !this.openedChests.has(c.chestId))
              .sort((a, b) => distance2D(pos, a.position) - distance2D(pos, b.position))
              .slice(0, 40)
              .map((c) => ({
                chestId: c.chestId,
                tier: c.tier,
                label:
                  c.tier === 'epic'
                    ? 'Epic Vault Chest'
                    : c.tier === 'rare'
                      ? 'Rare Spell Chest'
                      : 'Common Supply Cache',
                position: c.position,
              }))
          : [],
      worldTransform: {
        anchorX: OVERLAND_ANCHOR.x,
        anchorY: OVERLAND_ANCHOR.y,
        anchorZ: OVERLAND_ANCHOR.z,
        originX: STAGE1_LOGICAL_ORIGIN.x,
        originY: STAGE1_LOGICAL_ORIGIN.y,
        originZ: STAGE1_LOGICAL_ORIGIN.z,
        scaleCm: OVERLAND_SCALE_CM,
        zScaleCm: 80,
      },
    };

    this.foundations.ui.broadcastHud([entry.player.id], snapshot);
  }

  private broadcastHudState(): void {
    for (const entry of this.participants.values()) {
      if (!entry.disconnected && !entry.returnedEarlyToStaging) {
        this.sendPlayerHud(entry);
      }
    }
  }

  private getAllPlayerIds(): string[] {
    return Array.from(this.participants.values())
      .filter((p) => !p.disconnected)
      .map((p) => p.player.id);
  }
  // =========================================================================
  // Server-Authoritative Admin & Moderation System
  // Root Admin configured via AZKABAN_ROOT_ADMIN_ID env or data JSON
  // =========================================================================

  public getRootAdminId(): string | null {
    const envRaw =
      typeof process !== 'undefined' && process.env
        ? (process.env.AZKABAN_ROOT_ADMIN_ID ?? '').trim()
        : '';
    const cfgRaw = (this.config.admin?.rootAdminDiscordId ?? '').trim();
    const raw = envRaw || cfgRaw;
    if (!raw) return null;
    const asDiscord = normalizeDiscordId(raw);
    if (asDiscord) return asDiscord;
    if (raw.startsWith('acc:')) {
      return raw.slice(4).trim() ? raw : null;
    }
    return raw;
  }

  public isRootAdminPlayer(player: FoundationsPlayer): boolean {
    const rootId = this.getRootAdminId();
    if (!rootId) return false;
    const discordId = this.resolvePlayerDiscordId(player);
    if (discordId && discordId === rootId) return true;
    const accountId = this.resolvePlayerAccountId(player);
    if (accountId && (accountId === rootId || accountId === `acc:${rootId}`)) return true;
    return false;
  }

  public resolvePlayerDiscordId(player: FoundationsPlayer): string | null {
    const fromCore = this.foundations.core.getPlayerDiscordId?.(player.id);
    return normalizeDiscordId(fromCore ?? player.discordId ?? '');
  }

  public resolvePlayerAccountId(player: FoundationsPlayer): string | null {
    const rawAcc = player.accountId;
    if (typeof rawAcc === 'string' && rawAcc.trim().length > 0) {
      return `acc:${rawAcc.trim()}`;
    }
    return null;
  }

  public getPlayerAdminRole(player: FoundationsPlayer): AdminRole | null {
    if (this.isRootAdminPlayer(player)) return 'root_admin';
    const discordId = this.resolvePlayerDiscordId(player);
    if (discordId) {
      const entry = this.staffRoster.get(discordId);
      if (entry) return entry.role;
    }
    const accountId = this.resolvePlayerAccountId(player);
    if (accountId) {
      const accEntry = this.staffRoster.get(accountId);
      if (accEntry) return accEntry.role;
    }
    return null;
  }

  private getRoleRank(role: AdminRole | null): number {
    if (role === 'root_admin') return 3;
    if (role === 'admin') return 2;
    if (role === 'moderator') return 1;
    return 0;
  }

  private canExecuteAction(role: AdminRole | null, action: AdminActionName): boolean {
    if (!role) return false;
    if (role === 'root_admin') return true;
    const adminCfg = this.config.admin;
    if (action === 'addstaff' || action === 'removestaff' || action === 'resetprofile') {
      return false;
    }
    if (role === 'admin') return true;
    // Moderator permissions
    if (action === 'forcestart') return Boolean(adminCfg?.allowModeratorsForceStart);
    if (action === 'ban' || action === 'unban') return Boolean(adminCfg?.allowModeratorsBan);
    const modAllowed: AdminActionName[] = [
      'announce',
      'kick',
      'freeze',
      'mute',
      'heal',
      'slay',
      'revive',
      'tp',
      'bring',
      'sync',
    ];
    return modAllowed.includes(action);
  }

  private canTargetForPunishment(caller: FoundationsPlayer, target: FoundationsPlayer): { ok: boolean; reason?: string } {
    if (this.isRootAdminPlayer(target) && this.config.admin?.protectRootAdmin !== false) {
      return { ok: false, reason: 'Server Owner (Root Admin) cannot be targeted.' };
    }
    const callerRole = this.getPlayerAdminRole(caller);
    const targetRole = this.getPlayerAdminRole(target);
    if (callerRole !== 'root_admin' && this.getRoleRank(targetRole) >= this.getRoleRank(callerRole)) {
      return { ok: false, reason: 'Cannot target a staff member with equal or higher rank.' };
    }
    return { ok: true };
  }

  private getActiveBan(discordId: string): AdminBanRecord | null {
    const record = this.activeBans.get(discordId);
    if (!record) return null;
    if (record.expiresAtMs !== null && Date.now() >= record.expiresAtMs) {
      this.activeBans.delete(discordId);
      return null;
    }
    return record;
  }

  private kickPlayerInternal(player: FoundationsPlayer, reason: string): void {
    this.stagedPrisoners.delete(player.id);
    this.foundations.activities.dequeuePlayer(RESOURCE_NAME, player.id);
    const part = this.participants.get(player.id);
    if (part) {
      part.disconnected = true;
      if (this.state === MatchState.ACTIVE || this.state === MatchState.DROPPING) {
        this.handleElimination(player, null, 'Kicked by Admin', false);
      }
    }
    if (this.foundations.core.kickPlayer) {
      this.foundations.core.kickPlayer(player.id, reason);
    } else {
      player.kick?.(reason);
    }
  }

  private getAllKnownPlayers(): FoundationsPlayer[] {
    const byId = new Map<string, FoundationsPlayer>();
    for (const s of this.stagedPrisoners.values()) byId.set(s.player.id, s.player);
    for (const p of this.participants.values()) {
      if (!p.disconnected) byId.set(p.player.id, p.player);
    }
    for (const q of this.getQueuedPlayers()) byId.set(q.id, q);
    return Array.from(byId.values());
  }

  private findOnlinePlayer(query: string): FoundationsPlayer | null {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const all = this.getAllKnownPlayers();
    const exact = all.find(
      (p) =>
        p.id.toLowerCase() === q ||
        p.name.toLowerCase() === q ||
        this.resolvePlayerDiscordId(p) === q
    );
    if (exact) return exact;
    return all.find((p) => p.name.toLowerCase().includes(q)) ?? null;
  }

  private recordAdminAudit(
    actor: FoundationsPlayer,
    actorRole: AdminRole,
    action: string,
    target: string,
    detail: string
  ): void {
    const actorDiscordId = this.resolvePlayerDiscordId(actor) ?? 'unknown';
    if (this.config.admin?.logAuditTrail !== false) {
      this.adminAuditLog.unshift({
        id: `audit-${this.auditSequence++}`,
        timestampMs: Date.now(),
        actorDiscordId,
        actorName: actor.name,
        actorRole,
        action,
        target,
        detail,
      });
      if (this.adminAuditLog.length > 100) this.adminAuditLog.pop();
    }

    if (this.config.admin?.announceAdminActionsToStaff !== false) {
      const staffIds = this.getAllKnownPlayers()
        .filter((p) => this.getPlayerAdminRole(p) !== null)
        .map((p) => p.id);
      if (staffIds.length > 0) {
        this.foundations.ui.notify(
          staffIds,
          `[Admin · ${actor.name}] ${action} → ${target}: ${detail}`,
          'info'
        );
      }
    }
  }

  private buildAdminStatePayload(caller: FoundationsPlayer, callerRole: AdminRole): AdminStateSyncPayload {
    const players: AdminRosterPlayer[] = this.getAllKnownPlayers().map((p) => {
      const part = this.participants.get(p.id);
      const staged = this.stagedPrisoners.get(p.id);
      return {
        playerId: p.id,
        name: p.name,
        discordId: this.resolvePlayerDiscordId(p) ?? 'unlinked',
        prisonerId: part?.prisonerId ?? staged?.prisonerId ?? 'AZK-0000',
        alive: part ? part.alive : true,
        health: Math.round(p.getHealth()),
        armor: part ? part.armor : Math.round(p.getArmor()),
        eliminations: part?.eliminations ?? 0,
        frozen: this.frozenPlayers.has(p.id),
        muted: this.mutedPlayers.has(p.id),
        role: this.getPlayerAdminRole(p),
      };
    });

    return {
      callerRole,
      callerDiscordId: this.resolvePlayerDiscordId(caller) ?? this.resolvePlayerAccountId(caller) ?? '',
      rootAdminDiscordId: this.getRootAdminId() ?? '',
      commandPrefix: this.config.admin?.commandPrefix ?? '/br',
      keybind: this.config.admin?.adminPanelKeybind ?? 'F9',
      matchState: this.state,
      minPlayers: this.config.minPlayers,
      maxPlayers: this.config.maxPlayers,
      players,
      staff: Array.from(this.staffRoster.values()),
      bans: Array.from(this.activeBans.values()),
      auditLog: this.adminAuditLog.slice(0, 30),
    };
  }

  public syncAdminStateToPlayer(player: FoundationsPlayer, openModal = false): boolean {
    const role = this.getPlayerAdminRole(player);
    if (!role || this.config.admin?.enableInGamePanel === false) return false;
    player.emit(NetEvents.ADMIN_STATE_SYNC, {
      ...this.buildAdminStatePayload(player, role),
      openModal,
    });
    return true;
  }

  public handleAdminChatCommand(player: FoundationsPlayer, args: string[]): { ok: boolean; message: string } {
    const sub = (args[0] ?? 'status').toLowerCase();
    if (sub === 'status' || sub === 'debug' || sub === 'help') {
      const role = this.getPlayerAdminRole(player) ?? 'player';
      const pos = player.getPosition();
      const queued = this.getQueuedPlayers().length;
      const alive = Array.from(this.participants.values()).filter((p) => p.alive && !p.disconnected).length;
      const staged = this.stagedPrisoners.has(player.id);
      const summary = `State: ${this.state} | Staged: ${staged ? 'Yes' : 'No'} | Queue: ${queued}/${this.config.maxPlayers} (Min ${this.config.minPlayers}) | Alive: ${alive} | Role: ${role} | Pos: (${Math.round(pos.x)},${Math.round(pos.y)},${Math.round(pos.z)})`;
      const helpLine = 'Cmds: /br stage | /br outfit | /br outfits | /br setoutfit <id> | /br forcestart | /br forceend';
      this.foundations.ui.notify([player.id], summary, 'info');
      this.foundations.ui.notify([player.id], helpLine, 'info');
      player.emit(NetEvents.ADMIN_NOTIFY, { ok: true, message: summary });
      return { ok: true, message: summary };
    }
    if (sub === 'stage' || sub === 'join' || sub === 'azkaban') {
      if (this.state === MatchState.LOBBY || this.state === MatchState.COUNTDOWN) {
        this.stagedPrisoners.delete(player.id);
        this.stagePlayerInAzkaban(player);
        return { ok: true, message: `Staged ${player.name} in ${this.config.staging.zoneName}.` };
      }
      const busyMsg = `Match is currently ${this.state}. You will stage in ${this.config.staging.zoneName} once it finishes.`;
      this.foundations.ui.notify([player.id], busyMsg, 'warn');
      return { ok: false, message: busyMsg };
    }
    if (sub === 'outfit' || sub === 'uniform') {
      this.applyPrisonClothing(player);
      const msg = `Applied ${this.config.staging.uniformLabel} to ${player.name}.`;
      this.foundations.ui.notify([player.id], msg, 'info');
      return { ok: true, message: msg };
    }
    if (sub === 'loot' || sub === 'chest' || sub === 'claim') {
      if (this.state !== MatchState.ACTIVE) {
        const msg = 'Chests and Evidence Trunks can only be looted during ACTIVE combat.';
        this.foundations.ui.notify([player.id], msg, 'warn');
        return { ok: false, message: msg };
      }
      const pos = player.getPosition();
      const activeBeam = Array.from(this.activeEvidenceBeams.values())
        .filter((b) => b.status === 'active')
        .sort((a, b) => distance2D(pos, a.position) - distance2D(pos, b.position))[0];
      if (activeBeam && distance2D(pos, activeBeam.position) <= 45) {
        this.handleEvidenceDropClaimed(player, activeBeam.dropId);
        return { ok: true, message: `Claimed ${activeBeam.label}.` };
      }
      const nearestChest = this.lastSpawnedChests
        .filter((c) => !this.openedChests.has(c.chestId))
        .sort((a, b) => distance2D(pos, a.position) - distance2D(pos, b.position))[0];
      if (nearestChest) {
        this.handleChestOpened(player, nearestChest.chestId, nearestChest.tier);
        return { ok: true, message: `Opened ${nearestChest.tier.toUpperCase()} chest (${nearestChest.chestId}).` };
      }
      const noneMsg = 'No unopened chests remaining in the arena.';
      this.foundations.ui.notify([player.id], noneMsg, 'warn');
      return { ok: false, message: noneMsg };
    }
    if (sub === 'potion' || sub === 'healme' || sub === 'wiggenweld') {
      const entry = this.participants.get(player.id);
      if (!entry || !entry.alive || this.state !== MatchState.ACTIVE) {
        const msg = 'Combat potions can only be consumed by alive prisoners during ACTIVE combat.';
        this.foundations.ui.notify([player.id], msg, 'warn');
        return { ok: false, message: msg };
      }
      const requested = (args[1] ?? 'wiggenweld').toLowerCase() as CombatPotionId;
      const potionId: CombatPotionId =
        requested === 'maxima' || requested === 'edurus' || requested === 'invisibility'
          ? requested
          : 'wiggenweld';
      const count = entry.combatPotions[potionId] ?? 0;
      if (count <= 0) {
        const msg = `You have 0 ${potionId} potions.`;
        this.foundations.ui.notify([player.id], msg, 'warn');
        return { ok: false, message: msg };
      }
      entry.combatPotions[potionId] = count - 1;
      if (this.sessionId) {
        this.foundations.inventory.revokeTemporaryItem(
          player.id,
          this.sessionId,
          `potion_${potionId}`
        );
      }
      if (potionId === 'wiggenweld') {
        const nextHp = Math.min(100, player.getHealth() + 50);
        player.setHealth(nextHp);
      } else if (potionId === 'edurus') {
        const nextArmor = Math.min(100, entry.armor + 35);
        entry.armor = nextArmor;
        player.setArmor(nextArmor);
      } else {
        player.applyTimedBuff(potionId, 15);
      }
      const msg = `Consumed ${potionId} potion (${entry.combatPotions[potionId]} remaining).`;
      this.foundations.ui.notify([player.id], msg, 'info');
      this.sendPlayerHud(entry);
      return { ok: true, message: msg };
    }
    if (sub === 'admin' || sub === 'panel') {
      return this.executeAdminAction(player, { action: 'sync' });
    }
    if (sub === 'forcestart' || sub === 'start') {
      return this.executeAdminAction(player, { action: 'forcestart' });
    }
    if (sub === 'skipdrop') {
      return this.executeAdminAction(player, { action: 'skipdrop' });
    }
    if (sub === 'forceend' || sub === 'end') {
      return this.executeAdminAction(player, { action: 'forceend' });
    }
    if (sub === 'nextstorm' || sub === 'storm') {
      return this.executeAdminAction(player, { action: 'nextstorm' });
    }
    if (sub === 'spawndrop' || sub === 'evidence') {
      return this.executeAdminAction(player, { action: 'spawndrop' });
    }
    if (sub === 'setmin') {
      const amount = Number(args[1]);
      return this.executeAdminAction(player, { action: 'setmin', amount });
    }
    if (sub === 'announce' || sub === 'say') {
      return this.executeAdminAction(player, { action: 'announce', message: args.slice(1).join(' ') });
    }
    if (sub === 'kick') {
      return this.executeAdminAction(player, {
        action: 'kick',
        target: args[1] ?? '',
        reason: args.slice(2).join(' ') || 'Kicked by Admin',
      });
    }
    if (sub === 'ban') {
      const maybeDuration = Number(args[2]);
      const hasDuration = Number.isFinite(maybeDuration) && maybeDuration > 0;
      const req: AdminActionRequest = {
        action: 'ban',
        target: args[1] ?? '',
        reason: (hasDuration ? args.slice(3) : args.slice(2)).join(' ') || 'Banned by Admin',
      };
      if (hasDuration) req.durationMin = maybeDuration;
      return this.executeAdminAction(player, req);
    }
    if (sub === 'unban') {
      return this.executeAdminAction(player, { action: 'unban', target: args[1] ?? '' });
    }
    if (
      sub === 'freeze' ||
      sub === 'mute' ||
      sub === 'heal' ||
      sub === 'slay' ||
      sub === 'revive' ||
      sub === 'tp' ||
      sub === 'bring' ||
      sub === 'resetprofile'
    ) {
      return this.executeAdminAction(player, { action: sub, target: args[1] ?? '' });
    }
    if (sub === 'givegalleons') {
      return this.executeAdminAction(player, {
        action: 'givegalleons',
        target: args[1] ?? '',
        amount: Number(args[2]),
      });
    }
    if (sub === 'givespell') {
      return this.executeAdminAction(player, {
        action: 'givespell',
        target: args[1] ?? '',
        spellId: args[2] ?? '',
      });
    }
    if (sub === 'addstaff') {
      const roleArg = args[2]?.toLowerCase() === 'moderator' ? 'moderator' : 'admin';
      return this.executeAdminAction(player, {
        action: 'addstaff',
        target: args[1] ?? '',
        role: roleArg,
        reason: args.slice(3).join(' '),
      });
    }
    if (sub === 'removestaff') {
      return this.executeAdminAction(player, { action: 'removestaff', target: args[1] ?? '' });
    }

    const msg = `Unknown admin subcommand "${sub}". Try forcestart, forceend, nextstorm, spawndrop, kick, ban, unban, freeze, mute, heal, slay, revive, tp, bring, givegalleons, addstaff, removestaff.`;
    player.emit(NetEvents.ADMIN_NOTIFY, { ok: false, message: msg });
    return { ok: false, message: msg };
  }

  public executeAdminAction(
    caller: FoundationsPlayer,
    req: AdminActionRequest
  ): { ok: boolean; message: string } {
    if (this.config.admin?.enabled === false) {
      return { ok: false, message: 'Admin system is disabled.' };
    }

    const role = this.getPlayerAdminRole(caller);
    if (!this.canExecuteAction(role, req.action)) {
      const denied = 'Permission denied: verified Discord staff role required.';
      caller.emit(NetEvents.ADMIN_NOTIFY, { ok: false, message: denied });
      return { ok: false, message: denied };
    }
    const callerRole = role!;

    const finish = (ok: boolean, message: string, auditTarget?: string) => {
      if (ok && auditTarget) {
        this.recordAdminAudit(caller, callerRole, req.action, auditTarget, message);
      }
      caller.emit(NetEvents.ADMIN_NOTIFY, { ok, message });
      if (ok) this.syncAdminStateToPlayer(caller);
      return { ok, message };
    };

    switch (req.action) {
      case 'sync': {
        this.syncAdminStateToPlayer(caller, true);
        return { ok: true, message: 'Admin console synced.' };
      }

      case 'forcestart': {
        if (this.state !== MatchState.LOBBY && this.state !== MatchState.COUNTDOWN) {
          return finish(false, `Cannot force-start while match is ${this.state}.`);
        }
        const candidates = this.getAllKnownPlayers().slice(0, this.config.maxPlayers);
        if (candidates.length === 0) {
          candidates.push(caller);
        }
        this.stopLobbyCountdownLoop();
        const sid = this.foundations.activities.startSession(RESOURCE_NAME, candidates);
        this.beginMatchSession(sid, candidates);
        return finish(
          true,
          `Force-started match with ${candidates.length} prisoners (bypassed min ${this.config.minPlayers}).`,
          'Match Session'
        );
      }

      case 'skipdrop': {
        if (this.state !== MatchState.DROPPING) {
          return finish(false, 'Match is not currently in DROPPING phase.');
        }
        this.transitionToActive();
        return finish(true, 'Skipped broom drop window — Active Arena combat live.', 'Match Session');
      }

      case 'forceend': {
        if (this.state === MatchState.LOBBY) {
          return finish(false, 'Match is already in LOBBY.');
        }
        const activeSession = this.sessionId ?? `admin-end-${Date.now()}`;
        this.stopLobbyCountdownLoop();
        if (this.tickTimer) {
          clearInterval(this.tickTimer);
          this.tickTimer = null;
        }
        this.teardownAndReturnToAzkaban(activeSession);
        return finish(true, 'Force-ended match and returned all prisoners to Azkaban.', 'Match Session');
      }

      case 'nextstorm': {
        if (this.state !== MatchState.ACTIVE) {
          return finish(false, 'Dementor Storm can only advance during ACTIVE combat.');
        }
        const phases = this.config.stormPhases;
        if (this.stormPhaseIndex < phases.length - 1) {
          const currPhase = phases[this.stormPhaseIndex];
          this.stormPhaseIndex += 1;
          this.stormPhaseElapsedSec = 0;
          this.stormStartRadius = currPhase ? currPhase.radius : this.stormCurrentRadius;
          this.stormCurrentRadius = this.stormStartRadius;
          this.broadcastHudState();
          return finish(
            true,
            `Advanced Dementor Storm to Phase ${this.stormPhaseIndex + 1}.`,
            'Dementor Storm'
          );
        }
        return finish(false, 'Dementor Storm is already on the final phase.');
      }

      case 'spawndrop': {
        if (this.state !== MatchState.ACTIVE) {
          return finish(false, 'Evidence Drops can only be spawned during ACTIVE combat.');
        }
        const prevPhaseIdx = this.stormPhaseIndex;
        const minIdx = Math.max(0, this.config.evidenceDrops.startOnStormPhase - 1);
        if (this.stormPhaseIndex < minIdx) this.stormPhaseIndex = minIdx;
        this.evidenceCooldownSec = 0;
        this.trySpawnEvidenceDrop();
        this.stormPhaseIndex = prevPhaseIdx;
        this.broadcastHudState();
        return finish(true, 'Spawned a Gold Sky-Beam Evidence Drop.', 'Evidence Drop');
      }

      case 'setmin': {
        const nextMin = Math.floor(Number(req.amount));
        if (!Number.isFinite(nextMin) || nextMin < 2 || nextMin > this.config.maxPlayers) {
          return finish(false, `minPlayers must be between 2 and ${this.config.maxPlayers}.`);
        }
        this.config.minPlayers = nextMin;
        if (this.state === MatchState.LOBBY || this.state === MatchState.COUNTDOWN) {
          this.evaluateLobbyReadiness();
        }
        return finish(true, `Updated minimum players to ${nextMin}.`, 'Queue Config');
      }

      case 'announce': {
        const cleanMsg = (req.message ?? '').trim().slice(0, 160);
        if (!cleanMsg) return finish(false, 'Announcement message cannot be empty.');
        const ids = this.getAllKnownPlayers().map((p) => p.id);
        this.foundations.ui.notify(ids, `[Ministry Alert] ${cleanMsg}`, 'warn');
        return finish(true, cleanMsg, 'All Players');
      }

      case 'unban': {
        const cleanId = normalizeDiscordId(req.target ?? '');
        if (!cleanId) return finish(false, 'Provide a valid 17–20 digit Discord ID to unban.');
        const existing = this.activeBans.get(cleanId);
        if (!existing) return finish(false, `Discord ID ${cleanId} is not currently banned.`);
        this.activeBans.delete(cleanId);
        return finish(true, `Unbanned ${existing.playerName} (${cleanId}).`, existing.playerName);
      }

      case 'addstaff': {
        const cleanId = normalizeDiscordId(req.target ?? '');
        if (!cleanId) return finish(false, 'Provide a valid 17–20 digit Discord ID.');
        const rootId = this.getRootAdminId();
        if (rootId && cleanId === rootId) {
          return finish(false, 'That ID is already configured as Server Owner (Root Admin).');
        }
        const staffRole: 'admin' | 'moderator' = req.role === 'moderator' ? 'moderator' : 'admin';
        const label = (req.reason ?? '').trim() || `${staffRole}_${cleanId.slice(-4)}`;
        this.staffRoster.set(cleanId, { discordId: cleanId, label, role: staffRole });
        return finish(true, `Granted ${staffRole} role to Discord ID ${cleanId}.`, cleanId);
      }

      case 'removestaff': {
        const cleanId = normalizeDiscordId(req.target ?? '');
        if (!cleanId) return finish(false, 'Provide a valid 17–20 digit Discord ID.');
        const rootId = this.getRootAdminId();
        if (rootId && cleanId === rootId) {
          return finish(false, 'Server Owner (Root Admin) cannot be removed via chat command.');
        }
        if (!this.staffRoster.delete(cleanId)) {
          return finish(false, `Discord ID ${cleanId} is not in the staff roster.`);
        }
        return finish(true, `Removed staff privileges from Discord ID ${cleanId}.`, cleanId);
      }

      default:
        break;
    }

    // Player-targeted actions
    const targetQuery = (req.target ?? '').trim();
    const targetPlayer = this.findOnlinePlayer(targetQuery);

    if (req.action === 'ban' && !targetPlayer) {
      const offlineId = normalizeDiscordId(targetQuery);
      if (!offlineId) return finish(false, `Player or Discord ID "${targetQuery}" not found.`);
      const rootId = this.getRootAdminId();
      if (rootId && offlineId === rootId) {
        return finish(false, 'Server Owner (Root Admin) cannot be banned.');
      }
      const durationMin =
        typeof req.durationMin === 'number' && Number.isFinite(req.durationMin) && req.durationMin > 0
          ? Math.min(525600, Math.floor(req.durationMin))
          : null;
      const reason = (req.reason ?? 'Banned by Admin').trim().slice(0, 140);
      this.activeBans.set(offlineId, {
        discordId: offlineId,
        playerName: `Discord:${offlineId}`,
        reason,
        bannedByDiscordId: this.resolvePlayerDiscordId(caller) ?? this.resolvePlayerAccountId(caller) ?? 'admin',
        bannedByName: caller.name,
        bannedAtMs: Date.now(),
        expiresAtMs: durationMin ? Date.now() + durationMin * 60_000 : null,
      });
      return finish(
        true,
        `Offline-banned Discord ID ${offlineId} (${durationMin ? `${durationMin}m` : 'Permanent'}): ${reason}`,
        offlineId
      );
    }

    if (!targetPlayer) {
      return finish(false, `Target player "${targetQuery}" not found online.`);
    }

    const punitive: AdminActionName[] = ['kick', 'ban', 'freeze', 'mute', 'slay', 'resetprofile'];
    if (punitive.includes(req.action)) {
      const check = this.canTargetForPunishment(caller, targetPlayer);
      if (!check.ok) return finish(false, check.reason ?? 'Action blocked by rank protection.');
    }

    switch (req.action) {
      case 'kick': {
        const reason = (req.reason ?? 'Kicked by Admin').trim().slice(0, 140);
        this.kickPlayerInternal(targetPlayer, reason);
        return finish(true, `Kicked ${targetPlayer.name}: ${reason}`, targetPlayer.name);
      }

      case 'ban': {
        const targetDiscord = this.resolvePlayerDiscordId(targetPlayer);
        const targetAccountId = this.resolvePlayerAccountId(targetPlayer);
        const banKey = targetDiscord ?? targetAccountId;
        if (!banKey) {
          return finish(false, `Cannot ban ${targetPlayer.name}: no linked Discord ID or ArcaneMP Account ID.`);
        }
        const durationMin =
          typeof req.durationMin === 'number' && Number.isFinite(req.durationMin) && req.durationMin > 0
            ? Math.min(525600, Math.floor(req.durationMin))
            : null;
        const reason = (req.reason ?? 'Banned by Admin').trim().slice(0, 140);
        const banRecord: AdminBanRecord = {
          discordId: banKey,
          playerName: targetPlayer.name,
          reason,
          bannedByDiscordId: this.resolvePlayerDiscordId(caller) ?? this.resolvePlayerAccountId(caller) ?? 'admin',
          bannedByName: caller.name,
          bannedAtMs: Date.now(),
          expiresAtMs: durationMin ? Date.now() + durationMin * 60_000 : null,
        };
        this.activeBans.set(banKey, banRecord);
        // Also key by ArcaneMP v1.15.1+ cryptographic accountId so unlinking Discord cannot bypass a ban
        if (targetAccountId && targetAccountId !== banKey) {
          this.activeBans.set(targetAccountId, { ...banRecord, discordId: targetAccountId });
        }
        this.kickPlayerInternal(targetPlayer, `Banned: ${reason}`);
        return finish(
          true,
          `Banned ${targetPlayer.name} (${banKey}, ${durationMin ? `${durationMin}m` : 'Permanent'}): ${reason}`,
          targetPlayer.name
        );
      }

      case 'freeze': {
        const nextFrozen = !this.frozenPlayers.has(targetPlayer.id);
        if (nextFrozen) this.frozenPlayers.add(targetPlayer.id);
        else this.frozenPlayers.delete(targetPlayer.id);
        this.foundations.core.setPlayerFrozen?.(targetPlayer.id, nextFrozen);
        targetPlayer.setFrozen?.(nextFrozen);
        return finish(
          true,
          `${nextFrozen ? 'Froze' : 'Unfroze'} ${targetPlayer.name}.`,
          targetPlayer.name
        );
      }

      case 'mute': {
        const nextMuted = !this.mutedPlayers.has(targetPlayer.id);
        if (nextMuted) this.mutedPlayers.add(targetPlayer.id);
        else this.mutedPlayers.delete(targetPlayer.id);
        this.foundations.core.setPlayerMuted?.(targetPlayer.id, nextMuted);
        targetPlayer.setMuted?.(nextMuted);
        return finish(
          true,
          `${nextMuted ? 'Muted' : 'Unmuted'} ${targetPlayer.name}.`,
          targetPlayer.name
        );
      }

      case 'heal': {
        targetPlayer.setHealth(100);
        targetPlayer.setArmor(100);
        const part = this.participants.get(targetPlayer.id);
        if (part) {
          part.armor = 100;
          this.sendPlayerHud(part);
        }
        return finish(true, `Restored ${targetPlayer.name} to 100 HP & 100 Armor.`, targetPlayer.name);
      }

      case 'slay': {
        targetPlayer.setHealth(0);
        if (this.participants.has(targetPlayer.id) && this.state === MatchState.ACTIVE) {
          this.handleElimination(targetPlayer, null, 'Admin Slay', false);
        }
        return finish(true, `Eliminated ${targetPlayer.name}.`, targetPlayer.name);
      }

      case 'revive': {
        const part = this.participants.get(targetPlayer.id);
        targetPlayer.setHealth(100);
        targetPlayer.setArmor(50);
        if (part) {
          part.alive = true;
          part.armor = 50;
          part.returnedEarlyToStaging = false;
          part.spectatingTargetId = null;
          targetPlayer.teleport({ ...this.stormCenter });
          this.foundations.pvp.setPlayerSafeMode(targetPlayer.id, this.state !== MatchState.ACTIVE);
          this.sendPlayerHud(part);
        }
        return finish(true, `Revived ${targetPlayer.name} into the safe zone.`, targetPlayer.name);
      }

      case 'tp': {
        caller.teleport(targetPlayer.getPosition());
        return finish(true, `Teleported to ${targetPlayer.name}.`, targetPlayer.name);
      }

      case 'bring': {
        targetPlayer.teleport(caller.getPosition());
        return finish(true, `Summoned ${targetPlayer.name} to your location.`, targetPlayer.name);
      }

      case 'givegalleons': {
        const amt = Math.floor(Number(req.amount));
        if (!Number.isFinite(amt) || amt < 1 || amt > 100000) {
          return finish(false, 'Galleon grant amount must be between 1 and 100,000.');
        }
        this.foundations.core.addCurrency(
          targetPlayer.characterId,
          'galleons',
          amt,
          `${RESOURCE_NAME}:admin_grant`
        );
        const prev = this.getCareerStats(targetPlayer.characterId);
        this.foundations.core.setCharacterMetadata(targetPlayer.characterId, META_CAREER_STATS, {
          ...prev,
          galleons: prev.galleons + amt,
        });
        return finish(true, `Granted +${amt} Galleons to ${targetPlayer.name}.`, targetPlayer.name);
      }

      case 'givespell': {
        const rawSpell = (req.spellId ?? '').trim();
        if (!rawSpell) return finish(false, 'Specify a spell name or ID.');
        const spellId = toSpellId(rawSpell);
        this.foundations.spells.unlockSpell(targetPlayer.id, spellId);
        const part = this.participants.get(targetPlayer.id);
        if (part && !part.unlockedSpells.includes(rawSpell)) {
          part.unlockedSpells.push(rawSpell);
          this.sendPlayerHud(part);
        }
        return finish(true, `Unlocked spell "${rawSpell}" for ${targetPlayer.name}.`, targetPlayer.name);
      }

      case 'resetprofile': {
        this.foundations.core.setCharacterMetadata(targetPlayer.characterId, META_CAREER_STATS, {
          wins: 0,
          matchesPlayed: 0,
          totalEliminations: 0,
          bestPlacement: 0,
          winStreak: 0,
          galleons: 0,
          warmupDuelWins: 0,
          bountiesClaimed: 0,
          lastMatchId: '',
        } satisfies CareerStatsMetadata);
        this.broadcastLobbyProfiles();
        return finish(true, `Reset Profile stats for ${targetPlayer.name}.`, targetPlayer.name);
      }

      default:
        return finish(false, `Unsupported admin action: ${String(req.action)}`);
    }
  }

  public getAdminAuditLog(): AdminAuditEntry[] {
    return [...this.adminAuditLog];
  }

  public getActiveBans(): AdminBanRecord[] {
    return Array.from(this.activeBans.values());
  }

  public getState(): MatchState {
    return this.state;
  }

  public getStagedPrisoners(): StagedPrisoner[] {
    return Array.from(this.stagedPrisoners.values());
  }

  public getActiveMatchVariance() {
    return {
      finalCircleId: this.currentFinalCircleId,
      finalZoneName: this.currentFinalZoneName,
      finalCenter: { ...this.stormTargetCenter },
      phaseCenters: this.stormPhaseCenters.map((c) => ({ ...c })),
      flightPath: { ...this.currentFlightPath },
      mostWanted: this.mostWantedState ? { ...this.mostWantedState } : null,
      hotZone: this.activeHotZone ? { ...this.activeHotZone } : null,
      spawnedChests: this.lastSpawnedChests.map((c) => ({ ...c })),
    };
  }

  public getStatusSnapshot(playersOnlineOverride?: number) {
    const storm = this.buildStormSnapshot();
    const allParticipants = Array.from(this.participants.values());
    const activeParticipants = allParticipants.filter((p) => !p.disconnected);
    const aliveCount = activeParticipants.filter((p) => p.alive).length;
    const eliminatedCount = activeParticipants.filter((p) => !p.alive).length;
    const stagedCount = this.stagedPrisoners.size;
    const queuedCount = this.getQueuedPlayers().length;
    const fallbackConnected =
      this.state === MatchState.LOBBY || this.state === MatchState.COUNTDOWN
        ? stagedCount
        : stagedCount + activeParticipants.length;
    const playersOnline = Math.max(
      fallbackConnected,
      typeof playersOnlineOverride === 'number' && Number.isFinite(playersOnlineOverride)
        ? Math.max(0, Math.floor(playersOnlineOverride))
        : 0
    );

    const stageLabelMap: Record<MatchState, string> = {
      [MatchState.LOBBY]: 'Azkaban Staging Lobby',
      [MatchState.COUNTDOWN]: 'Breakout Launch Countdown',
      [MatchState.DROPPING]: 'Aerial Breakout Deployment',
      [MatchState.ACTIVE]: storm
        ? `Active Match · ${storm.phaseLabel}`
        : 'Active Match',
      [MatchState.FINISHED]: 'Victory Podium',
    };

    return {
      online: true,
      resourceName: this.config.resourceName,
      serverName: this.config.discordBot?.serverDisplayName || this.config.displayName,
      arenaName: this.config.arenaName,
      stage: this.state,
      stageLabel: stageLabelMap[this.state] ?? String(this.state),
      playersOnline,
      maxPlayers: this.config.maxPlayers,
      minPlayers: this.config.minPlayers,
      stagedCount,
      queuedCount,
      aliveCount,
      eliminatedCount,
      participantCount: activeParticipants.length,
      countdownSec: Math.ceil(this.countdownSec),
      requeueCountdownSec: Math.ceil(this.requeueCountdownSec),
      storm: storm
        ? {
            phaseNumber: storm.phaseNumber,
            totalPhases: Math.max(1, this.config.stormPhases.length),
            phaseLabel: storm.phaseLabel,
            isShrinking: storm.isShrinking,
            secondsRemaining: Math.ceil(storm.secondsRemaining),
            currentRadiusMeters: Math.round(storm.currentRadius),
            targetRadiusMeters: Math.round(storm.targetRadius),
            damagePerSecond: storm.damagePerSecond,
          }
        : null,
      mostWanted: this.mostWantedState
        ? {
            name: this.mostWantedState.name,
            eliminations: this.mostWantedState.eliminations,
            rewardGalleons: this.mostWantedState.rewardGalleons,
          }
        : null,
      activeEvidenceBeams: Array.from(this.activeEvidenceBeams.values()).filter(
        (b) => b.status === 'active'
      ).length,
      uptimeSec: Math.max(0, Math.floor((Date.now() - this.startedAtMs) / 1000)),
      updatedAt: new Date().toISOString(),
    };
  }
}

interface RawArcanePlayer {
  id?: string | number;
  guid?: string | number;
  networkId?: string | number;
  accountId?: string | number;
  characterId?: string | number;
  character?: { id?: string | number; name?: string; house?: HogwartsHouse; wandDesc?: string };
  __hmpCharacterId?: string;
  __hmpCharacterName?: string;
  __hmpDiscordId?: string;
  nickname?: string;
  name?: string;
  discordId?: string;
  identifiers?: Record<string, string | undefined>;
  position?: { x: number; y: number; z: number };
  health?: number;
  armor?: number;
  getPosition?: () => { x: number; y: number; z: number };
  getDiscordId?: () => string | undefined;
  teleport?: (...args: any[]) => void;
  setPosition?: (...args: any[]) => void;
  state?: {
    get?: (key: string) => unknown;
    set?: (key: string, value: unknown) => void;
  };
  appearance?: Record<string, any>;
  inventory?: {
    give?: (
      itemId: string,
      count?: number,
      opts?: { identified?: boolean; equipped?: boolean; appearanceOverride?: string },
      cb?: (err?: any, res?: any) => void
    ) => void;
    remove?: (
      itemId: string,
      count?: number,
      optsOrCb?: any,
      cb?: (err?: any, res?: any) => void
    ) => void;
    list?: () => {
      itemId?: string;
      count?: number;
      variation?: string;
      equipped?: boolean;
      kind?: string;
    }[];
    waitForRevision?: (revision: number) => Promise<unknown>;
    equipGear?: (...args: any[]) => void;
    setGear?: (...args: any[]) => void;
    [key: string]: any;
  };
  gear?: {
    slots?: () => string[];
    equipped?: () => Record<string, { itemId?: string; variation?: string } | null> | null;
    available?: (slot: string) => { itemId?: string; variation?: string; equipped?: boolean }[];
    apply?: (
      changes: Record<string, string | null>,
      cb?: (err?: any, res?: any) => void
    ) => void;
    equip?: (
      itemId: string,
      opts?: { variation?: string; expectedSlot?: string },
      cb?: (err?: any, res?: any) => void
    ) => number;
    unequip?: (slot: string, cb?: (err?: any, res?: any) => void) => number;
    get?: () => Record<string, string | null>;
    [key: string]: any;
  };
  getLook?: () => {
    presets?: string[] | Record<string, string>;
    gear?: Record<string, string> | readonly string[];
    house?: string;
    hood?: string | boolean;
    [key: string]: any;
  };
  setLook?: (look: Record<string, any>, cb?: (res?: any) => void) => void;
  setCosmetic?: (slot: string, cosmetic: { gear: string; hides?: string[] } | null) => void;
  setTransmog?: (characterId: string) => void;
  getTransmog?: () => string;
  house?: string;
  location?: () => { areaId?: string; regionId?: string; destinationId?: string } | null;
  setSpawn?: (
    spawn: { position: { x: number; y: number; z: number }; yaw?: number } | null
  ) => void;
  setBroomUpgradeTier?: (tier: number) => void;
  travelToMap?: (mapPath: string, opts?: Record<string, unknown>) => number | void;
  isDead?: () => boolean;
  setAutoRespawn?: (on: boolean | null) => void;
  getAutoRespawn?: () => boolean;
  revive?: (options?: { health?: number | 'max' }) => boolean;
  respawn?: (options?: { position?: { x: number; y: number; z: number }; yaw?: number }) => boolean;
  connected?: boolean;
  maxHealth?: number;
  setOutfit?: (...args: any[]) => void;
  setGear?: (...args: any[]) => void;
  equipGear?: (...args: any[]) => void;
  setGearLook?: (...args: any[]) => void;
  clearGear?: (...args: any[]) => void;
  getHealth?: () => number;
  setHealth?: (value: number | 'max') => void;
  getArmor?: () => number;
  setArmor?: (value: number) => void;
  applyDamage?: (amount: number, source?: string) => void;
  setFallDamageImmune?: (immune: boolean) => void;
  applyTimedBuff?: (buffId: string, durationSec: number) => void;
  clearTimedBuffs?: () => void;
  setFrozen?: (frozen: boolean) => void;
  setMuted?: (muted: boolean) => void;
  kick?: (reason?: string) => void;
  sendChat?: (message: string) => void;
  setNametagText?: (text: string) => void;
  setNametagColor?: (colorArgb: number) => void;
  setNametagVisible?: (visible: boolean) => void;
  setCastingEnabled?: (enabled: boolean) => void;
  setAimEnabled?: (enabled: boolean) => void;
  potions?: {
    give?: (...args: any[]) => void;
    add?: (...args: any[]) => void;
    set?: (...args: any[]) => void;
    list?: () => any;
  };
  emit?: (eventName: string, payload?: unknown) => void;
}

interface RawArcaneGlobals {
  Events?: {
    on?: (eventName: string, handler: (...args: any[]) => void) => void;
    onClient?: (eventName: string, handler: (...args: any[]) => void) => void;
    emit?: (eventName: string, ...args: unknown[]) => void;
    emitAllClients?: (eventName: string, ...args: unknown[]) => void;
  };
  Imports?: {
    get?: (resourceName: string) => Record<string, any> | undefined;
  };
  Exports?: {
    get?: (resourceName: string, exportName?: string) => any;
    add?: (exportName: string, value: unknown) => void;
  };
  PlayerManager?: {
    getAll?: () => RawArcanePlayer[];
    getById?: (id: number | string) => RawArcanePlayer | undefined;
    getCount?: () => number;
  };
  Players?: {
    getAll?: () => RawArcanePlayer[];
    getById?: (id: string | number) => RawArcanePlayer | undefined;
    get?: (id: string | number) => RawArcanePlayer | undefined;
  };
  InventoryCatalog?: {
    has?: (itemId: string) => boolean;
    get?: (itemId: string) => {
      itemId?: string;
      itemType?: string;
      kind?: string;
      slot?: string;
      name?: string;
      displayName?: string;
      label?: string;
      holder?: string;
      defaultHolder?: string;
    } | undefined;
    list?: (filter?: { kind?: string; inventoryable?: boolean }) => {
      itemId?: string;
      itemType?: string;
      kind?: string;
      slot?: string;
      name?: string;
      displayName?: string;
      label?: string;
      holder?: string;
      defaultHolder?: string;
    }[];
  };
  Lootables?: {
    place?: (
      type: string,
      x: number,
      y: number,
      z: number,
      yaw?: number,
      opts?: Record<string, unknown>
    ) => number;
    destroy?: (handle: number) => boolean;
    get?: (handle: number) => Record<string, unknown> | undefined;
  };
  Pvp?: {
    configure?: (opts: {
      who?: 'none' | 'everyone' | 'consent';
      defeat?: 'death' | 'kneel';
      kneelSeconds?: number;
      enabled?: boolean;
      defaultRelation?: 'friendly' | 'neutral' | 'hostile';
      defaultDamageScale?: number;
      defeatMinHealth?: number;
      friendlyFire?: boolean;
    }) => void;
    getRules?: () => { who?: string } | undefined;
    clearRules?: () => void;
    setRelation?: (a: any, b: any, relation: 'friendly' | 'neutral' | 'hostile') => void;
  };
  Chat?: {
    sendToAll?: (message: string, opts?: { author?: string; color?: number }) => void;
    sendToPlayer?: (
      player: RawArcanePlayer,
      message: string,
      opts?: { author?: string; color?: number }
    ) => void;
    send?: (player: RawArcanePlayer, message: string) => void;
    registerCommand?: (name: string, handler: (...args: any[]) => void) => void;
    onCommand?: (name: string, handler: (...args: any[]) => void) => void;
    addCommand?: (name: string, handler: (...args: any[]) => void) => void;
  };
  World?: {
    setSpawn?: (...args: any[]) => void;
  };
  Commands?: {
    register?: (name: string, handler: (...args: any[]) => void) => void;
    add?: (name: string, handler: (...args: any[]) => void) => void;
    on?: (name: string, handler: (...args: any[]) => void) => void;
  };
  Fx?: {
    create?: (key: string, path: string, opts: Record<string, unknown>) => any;
    destroy?: (key: string) => boolean;
    catalog?: () => Array<{ category?: string; name?: string; path?: string }>;
  };
  WorldObject?: {
    create?: (key: string, model: string | number, opts: Record<string, unknown>) => any;
    destroy?: (key: string) => boolean;
  };
  Vector3?: new (x: number, y: number, z: number) => any;
}

/**
 * Official Hogwarts Legacy Overland coordinates anchor from arcane-mp/foundations (hmp-spawn.json):
 * Verified solid stone courtyard ground origin in Unreal Engine centimetres (cm).
 * Stage 1 Azkaban Holding Cells & Dueling Pit (-1865, -1855, 66) anchor directly onto this dry courtyard,
 * and Stages 2–5 map along the dry Hogwarts-to-Hogsmeade overland valley so players never spawn over water.
 */
const OVERLAND_ANCHOR = {
  x: 366784,
  y: -461527,
  z: -82610,
} as const;

const STAGE1_LOGICAL_ORIGIN = {
  x: -1865,
  y: -1855,
  z: 66,
} as const;

const OVERLAND_SCALE_CM = 26;
const SAFE_SKY_SNAP_Z = OVERLAND_ANCHOR.z + 24000;

// Official Hogwarts Legacy / ArcaneMP internal spell LockIDs
// NOTE: In Hogwarts Legacy's native spell table:
//   - Bombarda is internally named "Expulso" -> LockID "Spell_Expulso"
//   - Transformation is internally named "TransformationOverland" -> LockID "Spell_TransformationOverland"
//   - Wingardium Leviosa is internally named "Wingardium" -> LockID "Spell_Wingardium"
const HOGWARTS_SPELL_LOCK_MAP: Record<string, string> = {
  aim_mode: 'Spell_AimMode',
  aimmode: 'Spell_AimMode',
  stupefy: 'Spell_Stupefy',
  protego: 'Spell_Protego',
  confringo: 'Spell_Confringo',
  diffindo: 'Spell_Diffindo',
  bombarda: 'Spell_Expulso',
  expulso: 'Spell_Expulso',
  expelliarmus: 'Spell_Expelliarmus',
  arresto_momentum: 'Spell_ArrestoMomentum',
  arrestomomentum: 'Spell_ArrestoMomentum',
  glacius: 'Spell_Glacius',
  levioso: 'Spell_Levioso',
  accio: 'Spell_Accio',
  depulso: 'Spell_Depulso',
  descendo: 'Spell_Descendo',
  flipendo: 'Spell_Flipendo',
  incendio: 'Spell_Incendio',
  transformation: 'Spell_TransformationOverland',
  transformation_overland: 'Spell_TransformationOverland',
  transformationoverland: 'Spell_TransformationOverland',
  crucio: 'Spell_Crucio',
  avada_kedavra: 'Spell_AvadaKedavra',
  avadakedavra: 'Spell_AvadaKedavra',
  imperio: 'Spell_Imperio',
  lumos: 'Spell_Lumos',
  disillusionment: 'Spell_Disillusionment',
  reparo: 'Spell_Reparo',
  wingardium: 'Spell_Wingardium',
  wingardium_leviosa: 'Spell_Wingardium',
  wingardiumleviosa: 'Spell_Wingardium',
  alohomora: 'Spell_Alohomora',
  petrificus_totalus: 'Spell_PetrificusTotalus',
  petrificustotalus: 'Spell_PetrificusTotalus',
  revelio: 'Spell_Revelio',
  conjuration: 'Spell_Conjuration',
  vanishing: 'Spell_Vanishing',
  alteration: 'Spell_Alteration',
  nab_sack: 'Spell_NabSack',
  nabsack: 'Spell_NabSack',
  beast_brush: 'Spell_BeastBrush',
  beastbrush: 'Spell_BeastBrush',
  beast_feed: 'Spell_BeastFeed',
  beastfeed: 'Spell_BeastFeed',
  ancient_magic_throw: 'Spell_AncientMagicThrow',
  ancientmagicthrow: 'Spell_AncientMagicThrow',
};

const ALL_KNOWN_SPELL_LOCK_IDS: string[] = Array.from(new Set(Object.values(HOGWARTS_SPELL_LOCK_MAP)));
const MATCH_BASELINE_SPELL_LOCK_SET = new Set<string>([
  'Spell_Protego',
  'Spell_Stupefy',
  'Spell_AimMode',
]);

function toHogwartsSpellLockId(spellNameOrId: string): string {
  const trimmed = spellNameOrId.trim();
  const stripped = trimmed.replace(/^Spell_/i, '');
  const key = toSpellId(stripped);
  if (HOGWARTS_SPELL_LOCK_MAP[key]) return HOGWARTS_SPELL_LOCK_MAP[key]!;
  const compactKey = key.replace(/_/g, '');
  if (HOGWARTS_SPELL_LOCK_MAP[compactKey]) return HOGWARTS_SPELL_LOCK_MAP[compactKey]!;
  if (trimmed.startsWith('Spell_')) return trimmed;
  return `Spell_${stripped.replace(/\s+/g, '')}`;
}

function normalizeDiscordId(raw: string): string | null {
  const cleaned = raw.trim().replace(/^discord:/i, '');
  return /^\d{17,20}$/.test(cleaned) ? cleaned : null;
}

function safeImportModule(globals: RawArcaneGlobals, name: string): Record<string, any> | null {
  try {
    const mod =
      globals.Imports?.get?.(name) ??
      globals.Exports?.get?.(name) ??
      (globals as any).Resources?.exports?.(name);
    return mod && typeof mod === 'object' ? (mod as Record<string, any>) : null;
  } catch {
    return null;
  }
}

/**
 * Extracts a RawArcanePlayer from either a direct BasePlayer object OR a Foundations
 * session/character payload ({ session: { player, account, principal }, character: { id, name } }).
 */
function extractRawPlayer(arg: unknown): RawArcanePlayer | null {
  if (!arg || typeof arg !== 'object') return null;
  const obj = arg as Record<string, any>;

  // 1. Foundations hmp-characters / hmp-spawn event payload: { session: { player, account }, character: { id, name } }
  if (obj.session && typeof obj.session === 'object' && obj.session.player && typeof obj.session.player === 'object') {
    const raw = obj.session.player as RawArcanePlayer;
    if (obj.character && typeof obj.character === 'object') {
      if (obj.character.id !== undefined && obj.character.id !== null) {
        raw.__hmpCharacterId = String(obj.character.id);
      }
      if (typeof obj.character.name === 'string' && obj.character.name.trim()) {
        raw.__hmpCharacterName = obj.character.name.trim();
      }
    }
    const accDiscord =
      obj.session.account?.discordId ??
      obj.session.account?.discord_id ??
      obj.session.principal?.discordId;
    if (typeof accDiscord === 'string' && accDiscord.trim()) {
      raw.__hmpDiscordId = accDiscord.trim();
    }
    return raw;
  }

  // 2. Payload with direct { player, character? }
  if (obj.player && typeof obj.player === 'object') {
    const raw = obj.player as RawArcanePlayer;
    if (obj.character && typeof obj.character === 'object' && obj.character.id !== undefined) {
      raw.__hmpCharacterId = String(obj.character.id);
    }
    return raw;
  }

  // 3. Direct BasePlayer object
  if (
    'nickname' in obj ||
    'name' in obj ||
    'discordId' in obj ||
    'teleport' in obj ||
    'emit' in obj ||
    'sendChat' in obj ||
    'id' in obj ||
    'guid' in obj
  ) {
    return obj as unknown as RawArcanePlayer;
  }
  return null;
}

/**
 * Adapts ArcaneMP's native Node.js globals (Events, Imports, Exports, PlayerManager, World,
 * InventoryCatalog, Lootables, Pvp) and sibling arcane-mp/foundations resources
 * (hmp-lib, hmp-core, hmp-characters, hmp-spawn, hmp-inventory, hmp-pvp, hmp-spells,
 * hmp-loot, hmp-blips, hmp-ui) into the typed FoundationsBridge consumed by AzkabanBreakoutController.
 */
export function createArcaneMpRuntimeBridge(
  config: AzkabanBrConfig,
  customGlobals?: RawArcaneGlobals
): {
  bridge: FoundationsBridge;
  detectedModules: string[];
  bindLifecycleHooks: (controller: AzkabanBreakoutController) => void;
  destroyBridge: () => void;
  inspectRuntimeSummary: (raw?: RawArcanePlayer | null) => string;
} {
  const g = customGlobals ?? (globalThis as unknown as RawArcaneGlobals);

  // Detect whether we are running on a real ArcaneMP server (Overland centimetre coordinates)
  // vs a metre-based unit test mock.
  const useOverlandCentimetres = Boolean(
    g.PlayerManager || g.InventoryCatalog || g.Lootables || g.Pvp
  );

  const toEngineCoords = (pos: Vector3): { x: number; y: number; z: number; isAerial: boolean } => {
    if (Math.abs(pos.x) > 20000 || Math.abs(pos.y) > 20000 || pos.z < -10000) {
      return {
        x: Math.round(pos.x),
        y: Math.round(pos.y),
        z: Math.round(pos.z),
        isAerial: false,
      };
    }
    const isAerial = pos.z >= 140;
    if (!useOverlandCentimetres) {
      return { x: pos.x, y: pos.y, z: pos.z, isAerial };
    }
    return {
      x: Math.round(OVERLAND_ANCHOR.x + (pos.x - STAGE1_LOGICAL_ORIGIN.x) * OVERLAND_SCALE_CM),
      y: Math.round(OVERLAND_ANCHOR.y - (pos.y - STAGE1_LOGICAL_ORIGIN.y) * OVERLAND_SCALE_CM),
      // For ground teleports, use exact verified Overland courtyard elevation (-82610 cm)
      // with snapToGround: true and groundSnapDistance: 2000 cm.
      z: isAerial
        ? Math.round(OVERLAND_ANCHOR.z + (pos.z - STAGE1_LOGICAL_ORIGIN.z) * 80)
        : OVERLAND_ANCHOR.z,
      isAerial,
    };
  };

  const fromEngineCoords = (pos: { x: number; y: number; z?: number }): Vector3 => {
    const rawZ = typeof pos.z === 'number' ? pos.z : 72;
    if (Math.abs(pos.x) > 20000 || Math.abs(pos.y) > 20000 || rawZ < -10000) {
      return {
        x:
          Math.round(
            ((pos.x - OVERLAND_ANCHOR.x) / OVERLAND_SCALE_CM + STAGE1_LOGICAL_ORIGIN.x) * 10
          ) / 10,
        y:
          Math.round(
            ((OVERLAND_ANCHOR.y - pos.y) / OVERLAND_SCALE_CM + STAGE1_LOGICAL_ORIGIN.y) * 10
          ) / 10,
        z: Math.max(
          0,
          Math.round(((rawZ - OVERLAND_ANCHOR.z) / 80 + STAGE1_LOGICAL_ORIGIN.z) * 10) / 10
        ),
      };
    }
    return { x: pos.x, y: pos.y, z: rawZ };
  };

  const moduleNames = [
    'hmp-mysql',
    'hmp-lib',
    'hmp-core',
    'hmp-characters',
    'hmp-spawn',
    'hmp-inventory',
    'hmp-mounts',
    'hmp-activities',
    'hmp-pvp',
    'hmp-spells',
    'hmp-loot',
    'hmp-blips',
    'hmp-ui',
    'hmp-moderation',
  ] as const;

  const mods: Record<string, Record<string, any> | null> = {};
  const detectedModules: string[] = [];
  for (const name of moduleNames) {
    const mod = safeImportModule(g, name);
    mods[name] = mod;
    if (mod) detectedModules.push(name);
  }

  const hmpMysql = mods['hmp-mysql'];
  const hmpLib = mods['hmp-lib'];
  const hmpCore = mods['hmp-core'];
  const hmpCharacters = mods['hmp-characters'];
  const hmpSpawn = mods['hmp-spawn'];
  const hmpInventory = mods['hmp-inventory'];
  const hmpMounts = mods['hmp-mounts'];
  const hmpActivities = mods['hmp-activities'];
  const hmpPvp = mods['hmp-pvp'];
  const hmpSpells = mods['hmp-spells'];
  const hmpLoot = mods['hmp-loot'];
  const hmpBlips = mods['hmp-blips'];
  const hmpUi = mods['hmp-ui'];
  const hmpModeration = mods['hmp-moderation'];

  const AZKABAN_MAP_PATH = '/Game/Environment/Azkaban/Maps/Azkaban_Dungeon';
  const OVERLAND_MAP_PATH = '/Game/Levels/Overland/Overland';
  const azkabanTravelAtById = new Map<string, number>();
  const playersInAzkaban = new Set<string>();
  const activePrisonOutfitById = new Map<string, string>();
  const activePrisonBackById = new Map<string, string | null>();
  const grantedTempPotionCatalogIdByPlayer = new Map<string, Map<string, string>>();
  const gearEnforceAtById = new Map<string, number>();

  // Slowly orbiting Dementor Niagara VFX state (Fx.create + interpolated micro-scale WorldObject carriers)
  const DEMENTOR_VFX_COUNT = 6;
  const DEMENTOR_CARRIER_MODEL =
    '/Game/Environment/BanditCamps/Interactables/SM_Int_BCProps_Barrel_001_W.SM_Int_BCProps_Barrel_001_W';
  let dementorFxPathsResolved = false;
  let dementorCoreFxPath: string | null = null;
  let dementorAuraFxPath: string | null = null;
  let dementorOrbitAngleRad = 0;
  let lastDementorVfxSyncMs = 0;
  const dementorCarriers = new Map<number, any>();
  const dementorCoreEffects = new Map<number, any>();
  const dementorAuraEffects = new Map<number, any>();

  const scoreDementorCatalogEntry = (entry: { category?: string; name?: string; path?: string }): number => {
    const text = `${entry.category ?? ''} ${entry.name ?? ''} ${entry.path ?? ''}`.toLowerCase();
    let score = 0;
    if (/dementor|wraith|obscur|shadow|ghost|spectr|phantom/.test(text)) score += 140;
    if (/dark|curse|void|abyss|soul|death|black|ash|cinder|void/.test(text)) score += 85;
    if (/smoke|fog|mist|storm|swirl|whirl|cloud|haze/.test(text)) score += 60;
    const cat = String(entry.category ?? '').toLowerCase();
    if (cat === 'smoke') score += 40;
    else if (cat === 'weather') score += 32;
    else if (cat === 'ambient') score += 26;
    else if (cat === 'magic') score += 20;
    if (/campfire|torch|candle|lantern|sunny|day|confetti|sparkler|heal|gold|firework|water|splash|fountain|bird|butterfly/.test(text)) {
      score -= 100;
    }
    return score;
  };

  const resolveDementorVfxPaths = (): { core: string | null; aura: string | null } => {
    if (dementorFxPathsResolved) {
      return { core: dementorCoreFxPath, aura: dementorAuraFxPath };
    }
    dementorFxPathsResolved = true;
    try {
      const catalog = typeof g.Fx?.catalog === 'function' ? g.Fx.catalog() : [];
      if (Array.isArray(catalog) && catalog.length > 0) {
        const ranked = catalog
          .filter((e) => e && typeof e.path === 'string' && e.path.startsWith('/Game/'))
          .map((e) => ({ entry: e, score: scoreDementorCatalogEntry(e) }))
          .sort((a, b) => b.score - a.score);
        if (ranked[0] && ranked[0].score > 0) {
          dementorCoreFxPath = ranked[0].entry.path!;
          const second = ranked.find(
            (r, idx) =>
              idx > 0 &&
              r.score > 0 &&
              r.entry.path !== dementorCoreFxPath &&
              /smoke|fog|mist|storm|magic|ambient|weather/i.test(`${r.entry.category ?? ''} ${r.entry.name ?? ''}`)
          );
          dementorAuraFxPath = second?.entry.path ?? null;
          console.log(
            `[${RESOURCE_NAME}] Dementor Storm VFX selected from Fx.catalog(): core=${dementorCoreFxPath}${dementorAuraFxPath ? `, aura=${dementorAuraFxPath}` : ''}`
          );
        } else {
          console.log(`[${RESOURCE_NAME}] Fx.catalog() has ${catalog.length} entries but no dark smoke/mist candidate matched.`);
        }
      }
    } catch {
      // ignore optional Fx.catalog error
    }
    return { core: dementorCoreFxPath, aura: dementorAuraFxPath };
  };

  const assignEntityWorldPos = (entity: any, x: number, y: number, z: number, yawDeg: number): void => {
    if (!entity) return;
    try {
      if (typeof g.Vector3 === 'function') {
        entity.position = new g.Vector3(x, y, z);
        entity.rotation = new g.Vector3(0, yawDeg, 0);
        return;
      }
      if (typeof entity.position?.set === 'function') {
        const pos = entity.position;
        pos.set(x, y, z);
        entity.position = pos;
      } else {
        entity.position = { x, y, z };
      }
      entity.rotation = { pitch: 0, yaw: yawDeg, roll: 0 };
    } catch {
      // ignore invalid position setter in minimal mocks
    }
  };

  const clearDementorVfxEntities = (): void => {
    for (let i = 0; i < DEMENTOR_VFX_COUNT; i++) {
      try {
        dementorCoreEffects.get(i)?.destroy?.();
      } catch {}
      try {
        g.Fx?.destroy?.(`${RESOURCE_NAME}:dementor-fx:${i}`);
      } catch {}
      try {
        dementorAuraEffects.get(i)?.destroy?.();
      } catch {}
      try {
        g.Fx?.destroy?.(`${RESOURCE_NAME}:dementor-aura:${i}`);
      } catch {}
      try {
        dementorCarriers.get(i)?.destroy?.();
      } catch {}
      try {
        g.WorldObject?.destroy?.(`${RESOURCE_NAME}:dementor-carrier:${i}`);
      } catch {}
    }
    dementorCoreEffects.clear();
    dementorAuraEffects.clear();
    dementorCarriers.clear();
  };

  const syncDementorVfxEntities = (opts: {
    active: boolean;
    center: Vector3;
    radiusMeters: number;
    dtSec: number;
  }): void => {
    if (!opts.active) {
      clearDementorVfxEntities();
      return;
    }
    if (typeof g.Fx?.create !== 'function') return;
    const { core, aura } = resolveDementorVfxPaths();
    if (!core) return;

    const dt = Math.max(0.1, Number(opts.dtSec) || 1);
    dementorOrbitAngleRad = (dementorOrbitAngleRad + dt * 0.032) % (Math.PI * 2);

    const nowMs = Date.now();
    if (dementorCoreEffects.size === DEMENTOR_VFX_COUNT && nowMs - lastDementorVfxSyncMs < 900) {
      return;
    }
    lastDementorVfxSyncMs = nowMs;

    const engCenter = toEngineCoords(opts.center);
    const radiusCm = useOverlandCentimetres
      ? Math.round(opts.radiusMeters * OVERLAND_SCALE_CM)
      : Math.round(opts.radiusMeters);

    for (let i = 0; i < DEMENTOR_VFX_COUNT; i++) {
      const orbitRad = dementorOrbitAngleRad + (i * Math.PI * 2) / DEMENTOR_VFX_COUNT;
      const radialOutCm = 1500 + (i % 3) * 1150;
      const orbitRCm = radiusCm + radialOutCm;
      const wx = Math.round(engCenter.x + Math.cos(orbitRad) * orbitRCm);
      const wy = Math.round(engCenter.y + Math.sin(orbitRad) * orbitRCm);
      const bobCm = Math.round(Math.sin(dementorOrbitAngleRad * 2.2 + i * 1.15) * 850);
      const wz = Math.round(engCenter.z + 3400 + (i % 3) * 1150 + bobCm);
      const tangentYaw = ((orbitRad * 180) / Math.PI + 90) % 360;

      let carrier = dementorCarriers.get(i);
      if (!carrier && typeof g.WorldObject?.create === 'function') {
        try {
          carrier = g.WorldObject.create(`${RESOURCE_NAME}:dementor-carrier:${i}`, DEMENTOR_CARRIER_MODEL, {
            x: wx,
            y: wy,
            z: wz,
            yaw: tangentYaw,
            scale: 0.001,
            collision: false,
            streamRange: 200000,
            drawDistance: 0,
          });
          if (carrier) {
            dementorCarriers.set(i, carrier);
          }
        } catch {
          carrier = undefined;
        }
      } else if (carrier) {
        assignEntityWorldPos(carrier, wx, wy, wz, tangentYaw);
      }

      let coreFx = dementorCoreEffects.get(i);
      if (!coreFx) {
        try {
          coreFx = g.Fx.create(`${RESOURCE_NAME}:dementor-fx:${i}`, core, {
            x: wx,
            y: wy,
            z: wz,
            yaw: tangentYaw,
            scale: 4.5,
            streamRange: 200000,
            drawDistance: 0,
          });
          if (coreFx) {
            try { coreFx.setColor?.('User.Color', { r: 0.06, g: 0.03, b: 0.14, a: 0.95 }); } catch {}
            try { coreFx.setColor?.('Color', { r: 0.06, g: 0.03, b: 0.14, a: 0.95 }); } catch {}
            if (carrier) {
              try { coreFx.attachTo?.(carrier, { x: 0, y: 0, z: 0 }); } catch {}
            }
            dementorCoreEffects.set(i, coreFx);
          }
        } catch {
          coreFx = undefined;
        }
      } else if (!carrier) {
        assignEntityWorldPos(coreFx, wx, wy, wz, tangentYaw);
      }

      if (aura) {
        let auraFx = dementorAuraEffects.get(i);
        if (!auraFx) {
          try {
            auraFx = g.Fx.create(`${RESOURCE_NAME}:dementor-aura:${i}`, aura, {
              x: wx,
              y: wy,
              z: wz - 220,
              yaw: tangentYaw,
              scale: 3.4,
              streamRange: 200000,
              drawDistance: 0,
            });
            if (auraFx) {
              try { auraFx.setColor?.('User.Color', { r: 0.24, g: 0.36, b: 0.88, a: 0.72 }); } catch {}
              try { auraFx.setColor?.('Color', { r: 0.24, g: 0.36, b: 0.88, a: 0.72 }); } catch {}
              if (carrier) {
                try { auraFx.attachTo?.(carrier, { x: 0, y: 0, z: -220 }); } catch {}
              }
              dementorAuraEffects.set(i, auraFx);
            }
          } catch {
            auraFx = undefined;
          }
        } else if (!carrier) {
          assignEntityWorldPos(auraFx, wx, wy, wz - 220, tangentYaw);
        }
      }
    }
  };
  const pendingOverlandDrop = new Map<
    string,
    {
      broomItemId: string;
      altitudeZ: number;
      allowDismountEarly: boolean;
      autoMount?: boolean;
      alwaysAllowed?: boolean;
      yaw?: number;
      dropEngPos?: { x: number; y: number; z: number };
    }
  >();
  const deadPlayers = new Set<string>();
  const inFlightAzkabanTravelAtById = new Map<string, number>();
  const pendingAzkabanReturn = new Map<
    string,
    {
      pos: Vector3;
      attempts: number;
      reviveAttempts: number;
      requestedAtMs: number;
      retryTimer: ReturnType<typeof setTimeout> | null;
      watchdogTimer: ReturnType<typeof setTimeout> | null;
    }
  >();
  const handledTravelKeys = new Set<string>();

  const clearAzkabanReturnState = (pid: string) => {
    const req = pendingAzkabanReturn.get(pid);
    if (req) {
      if (req.retryTimer) clearTimeout(req.retryTimer);
      if (req.watchdogTimer) clearTimeout(req.watchdogTimer);
      pendingAzkabanReturn.delete(pid);
    }
    inFlightAzkabanTravelAtById.delete(pid);
  };

  const isPlayerDeadNow = (raw: RawArcanePlayer | undefined, pid: string): boolean => {
    if (deadPlayers.has(pid)) return true;
    try {
      return Boolean(raw?.isDead?.());
    } catch {
      return false;
    }
  };

  // Register a top-priority deny-all rule in Foundations hmp-spells so Freeride/character
  // spell grants never bypass Azkaban BR's loot-only spell progression!
  // NOTE: Per hmp-spells/server/config.ts, bonusLoadouts is ONLY valid on action: 'allow'.
  try {
    hmpSpells?.rules?.register?.({
      id: 'azkaban-br-deny-all',
      resource: RESOURCE_NAME,
      priority: 10000,
      action: 'deny',
      spells: '*',
    });
    hmpSpells?.rules?.refresh?.();
  } catch (err) {
    console.warn(`[hmp-azkaban-br] Optional hmp-spells deny rule registration skipped:`, err);
  }

  // Non-destructive MySQL auto-heal: strips corrupted Outfit_001_Basic@ActorBackpack rows
  // that cause hmp-inventory NATIVE_APPLY_FAILED errors on character login.
  const healCorruptedUndergarmentsInDb = async () => {
    const queryFn =
      typeof hmpMysql?.query === 'function'
        ? hmpMysql.query.bind(hmpMysql)
        : typeof hmpMysql?.rawQuery === 'function'
          ? hmpMysql.rawQuery.bind(hmpMysql)
          : null;
    if (!queryFn) return;
    try {
      const rows = await Promise.resolve(
        queryFn("SELECT character_id, items_json FROM hmp_inventory_native WHERE items_json LIKE '%Outfit_001_Basic%'")
      );
      const list = Array.isArray(rows) ? rows : Array.isArray(rows?.[0]) ? rows[0] : [];
      let healed = 0;
      for (const row of list) {
        const charId = row?.character_id;
        const rawJson = typeof row?.items_json === 'string' ? row.items_json : '';
        if (!charId || !rawJson) continue;
        try {
          const parsed = JSON.parse(rawJson);
          if (!Array.isArray(parsed)) continue;
          const cleaned = parsed.filter(
            (entry: any) => !(entry && typeof entry.itemId === 'string' && /^Outfit_001(_|$)/i.test(entry.itemId.trim()))
          );
          if (cleaned.length !== parsed.length) {
            await Promise.resolve(
              queryFn('UPDATE hmp_inventory_native SET items_json = ? WHERE character_id = ?', [
                JSON.stringify(cleaned),
                charId,
              ])
            );
            healed++;
          }
        } catch {
          // ignore malformed row
        }
      }
      if (healed > 0) {
        console.log(`[hmp-azkaban-br] Auto-healed ${healed} character inventory record(s) in MySQL (removed invalid Outfit_001_Basic rows).`);
      }
    } catch {
      // ignore if hmp_inventory_native table or hmp-mysql pool is unavailable
    }
  };
  void healCorruptedUndergarmentsInDb();

  const playerCache = new Map<string, FoundationsPlayer>();
  const rawPlayersById = new Map<string, RawArcanePlayer>();
  const characterMetadataStore = new Map<string, Map<string, unknown>>();
  const queuedByActivity = new Map<string, Map<string, FoundationsPlayer>>();
  const appearanceStore = new Map<string, Record<string, unknown>>();
  const localListeners = new Map<string, ((...args: any[]) => void)[]>();
  const commandHandlers = new Map<string, (player: FoundationsPlayer, args: string[]) => void>();
  const playerUnlockedSpells = new Map<string, Set<string>>();
  const playerTemporaryItems = new Map<string, Set<string>>();
  const sessionLootHandles = new Map<string, number[]>();
  const lootHandleCallbacks = new Map<number, (player: FoundationsPlayer) => void>();
  let fallbackSessionCounter = 1;
  let activeCharacterPollTimer: ReturnType<typeof setInterval> | null = null;

  const emitLocal = (eventName: string, ...args: unknown[]) => {
    const list = localListeners.get(eventName);
    if (!list) return;
    for (const fn of list) {
      try {
        fn(...args);
      } catch (err) {
        console.error(`[hmp-azkaban-br] Error in listener for ${eventName}:`, err);
      }
    }
  };

  const outfitGrantInFlight = new Set<string>();
  const outfitGrantedAtMs = new Map<string, number>();
  const cleanedUndergarments = new Set<string>();
  let runtimeOutfitOverrideId: string | null = null;
  let runtimeBackOverrideId: string | null | undefined = undefined;

  const isUndergarmentOutfit = (itemId: string): boolean =>
    /^(?:gear_)?Outfit_001(_|$)/i.test(itemId.trim());

  const stripGearPrefix = (itemId: string): string => itemId.trim().replace(/^gear_/i, '');

  const isLegacyPrisonPreset = (itemId: string): boolean =>
    /^(azkaban_prisoner_robes|azkaban_tattered_tunic|azkaban_high_security_coat)$/i.test(itemId.trim());

  const isNoCoatPreset = (itemId: string): boolean =>
    /_(only|nocoat)$/i.test(itemId.trim());

  const normalizeRequestedGearBase = (itemId: string): string =>
    itemId.trim().replace(/_(only|nocoat)$/i, '');

  const expandGearVariants = (id: string): string[] => {
    const clean = normalizeRequestedGearBase(id);
    if (!clean || isLegacyPrisonPreset(clean)) {
      return [
        'gear_Outfit_119',
        'Outfit_119',
        'Outfit_119_Common',
        'Outfit_119_Basic',
        'Outfit_119_Legendary',
        'gear_Outfit_119_Common',
        'gear_Outfit_119_Basic',
      ];
    }
    const bare = stripGearPrefix(clean);
    const out = [
      clean,
      bare,
      `gear_${bare}`,
      `${bare}_Common`,
      `${bare}_Basic`,
      `${bare}_Uncommon`,
      `${bare}_Rare`,
      `${bare}_Legendary`,
      `gear_${bare}_Common`,
      `gear_${bare}_Basic`,
    ];
    return Array.from(new Set(out.filter(Boolean)));
  };

  const expandBackCoatVariants = (id?: string): string[] => {
    if (id && id.trim()) {
      const clean = id.trim();
      const bare = stripGearPrefix(clean);
      return Array.from(
        new Set([
          clean,
          bare,
          `gear_${bare}`,
          `${bare}_Common`,
          `${bare}_Basic`,
          `${bare}_Uncommon`,
          `${bare}_Rare`,
          `${bare}_Legendary`,
          `gear_${bare}_Common`,
        ])
      );
    }
    return [
      'gear_Back_135',
      'Back_135',
      'Back_135_Common',
      'Back_135_Basic',
      'Back_135_Uncommon',
      'Back_135_Rare',
      'Back_135_Legendary',
      'gear_Back_135_Common',
      'gear_Back_135_Basic',
    ];
  };

  const matchesGearVariant = (equippedId: string | undefined | null, targetId: string | null | undefined): boolean => {
    if (!equippedId || !targetId) return false;
    const eqBare = stripGearPrefix(equippedId).toLowerCase();
    const tgtBare = stripGearPrefix(normalizeRequestedGearBase(targetId)).toLowerCase();
    return (
      eqBare === tgtBare ||
      eqBare.startsWith(`${tgtBare}_`) ||
      tgtBare.startsWith(`${eqBare}_`)
    );
  };

  const getAllCatalogEntries = () => {
    const merged: {
      itemId?: string;
      itemType?: string;
      kind?: string;
      slot?: string;
      name?: string;
      displayName?: string;
      label?: string;
    }[] = [];
    const seen = new Set<string>();
    const collect = (arr: unknown) => {
      if (!Array.isArray(arr)) return;
      for (const item of arr) {
        if (item && typeof item.itemId === 'string' && !seen.has(item.itemId)) {
          seen.add(item.itemId);
          merged.push(item);
        }
      }
    };
    try {
      collect(g.InventoryCatalog?.list?.());
      for (const kind of ['gear', 'potion', 'consumable', 'tool', 'item', 'misc', 'resource']) {
        collect(g.InventoryCatalog?.list?.({ kind }));
      }
    } catch {
      // ignore catalog list errors
    }
    return merged;
  };

  const listCatalogOutfits = (): string[] => {
    return getAllCatalogEntries()
      .map((item) => item?.itemId)
      .filter(
        (id): id is string =>
          typeof id === 'string' &&
          /^(?:gear_)?Outfit_/i.test(id) &&
          !isUndergarmentOutfit(id)
      );
  };

  const listCatalogBackPieces = (): string[] => {
    return getAllCatalogEntries()
      .map((item) => item?.itemId)
      .filter((id): id is string => typeof id === 'string' && /^(?:gear_)?Back_/i.test(id));
  };

  const resolveFromCatalogVariants = (
    variants: string[],
    slotFilter: (item: ReturnType<typeof getAllCatalogEntries>[number]) => boolean,
    keywordRegex: RegExp
  ): string | null => {
    try {
      for (const candidate of variants) {
        if (!isUndergarmentOutfit(candidate) && g.InventoryCatalog?.has?.(candidate)) {
          return candidate;
        }
      }
      const catalogList = getAllCatalogEntries().filter(
        (item) => item && typeof item.itemId === 'string' && !isUndergarmentOutfit(item.itemId)
      );
      if (catalogList.length > 0) {
        for (const candidate of variants) {
          const lower = candidate.toLowerCase();
          const bareLower = stripGearPrefix(candidate).toLowerCase();
          const found = catalogList.find((item) => {
            const idL = (item.itemId ?? '').toLowerCase();
            return (
              idL === lower ||
              idL === bareLower ||
              idL.startsWith(`${bareLower}_`) ||
              stripGearPrefix(idL) === bareLower ||
              stripGearPrefix(idL).startsWith(`${bareLower}_`)
            );
          });
          if (found?.itemId) return found.itemId;
        }
        const scoped = catalogList.filter(slotFilter);
        const byKeyword = scoped.find((item) => {
          const text = `${item.itemId ?? ''} ${item.name ?? ''} ${item.displayName ?? ''} ${item.label ?? ''}`;
          return keywordRegex.test(text);
        });
        if (byKeyword?.itemId) return byKeyword.itemId;
      }
    } catch {
      // ignore catalog lookup error
    }
    return null;
  };

  const resolveCatalogOutfitId = (preferredId: string): string => {
    const requested = runtimeOutfitOverrideId || preferredId || 'gear_Outfit_119';
    const variants = expandGearVariants(requested);
    const matched = resolveFromCatalogVariants(
      variants,
      (item) => item.slot === 'Outfit' || /^(?:gear_)?Outfit_/i.test(item.itemId ?? '') || /outfit/i.test(item.itemType ?? ''),
      /azkaban|prison|inmate|convict|outfit_119/i
    );
    if (matched) return matched;
    if (variants[0] && !isUndergarmentOutfit(variants[0])) {
      return variants[0];
    }
    return 'gear_Outfit_119';
  };

  const resolveCatalogBackId = (preferredOutfitId: string): string | null => {
    if (runtimeBackOverrideId === null) return null;
    if (!runtimeBackOverrideId && isNoCoatPreset(preferredOutfitId)) return null;
    const variants = expandBackCoatVariants(runtimeBackOverrideId ?? undefined);
    const matched = resolveFromCatalogVariants(
      variants,
      (item) => item.slot === 'Back' || /^(?:gear_)?Back_/i.test(item.itemId ?? '') || /back|cloak|robe|coat/i.test(item.itemType ?? ''),
      /azkaban|prison|inmate|convict|back_135/i
    );
    if (matched) return matched;
    return variants[0] ?? 'gear_Back_135';
  };

  const POTION_CANDIDATES: Record<string, { candidates: string[]; regex: RegExp }> = {
    wiggenweld: {
      candidates: [
        'Wiggenweld',
        'WiggenweldPotion',
        'Potion_Wiggenweld',
        'HealthPotion',
        'Potion_Health',
        'HealingPotion',
        'Wiggenweld_Potion',
        'Item_Potion_Health',
        'potion_wiggenweld',
      ],
      regex: /wiggen|health.*pot|heal.*pot/i,
    },
    edurus: {
      candidates: [
        'Edurus',
        'EdurusPotion',
        'Potion_Edurus',
        'Edurus_Potion',
        'DefensePotion',
        'Potion_Defense',
        'RockskinPotion',
        'potion_edurus',
      ],
      regex: /edurus|rockskin|stone.*pot/i,
    },
    maxima: {
      candidates: [
        'Maxima',
        'MaximaPotion',
        'Potion_Maxima',
        'Maxima_Potion',
        'DamagePotion',
        'Potion_Damage',
        'potion_maxima',
      ],
      regex: /maxima/i,
    },
    invisibility: {
      candidates: [
        'Invisibility',
        'InvisibilityPotion',
        'Potion_Invisibility',
        'Invisibility_Potion',
        'StealthPotion',
        'Potion_Stealth',
        'potion_invisibility',
      ],
      regex: /invisib|stealth.*pot/i,
    },
    felix: {
      candidates: [
        'FelixFelicis',
        'FelixFelicisPotion',
        'Potion_FelixFelicis',
        'Felix_Felicis',
        'LuckPotion',
        'felix_felicis',
      ],
      regex: /felix/i,
    },
  };

  const extractPotionKey = (itemId: string): string | null => {
    const low = itemId.toLowerCase();
    if (/wiggen/.test(low)) return 'wiggenweld';
    if (/edurus/.test(low)) return 'edurus';
    if (/maxima/.test(low)) return 'maxima';
    if (/invisib/.test(low)) return 'invisibility';
    if (/felix/.test(low)) return 'felix';
    return null;
  };

  const resolveCatalogPotionInfo = (
    itemId: string
  ): { key: string; catalogId: string; candidates: string[]; matchedCatalog: boolean } => {
    const key = extractPotionKey(itemId) ?? 'wiggenweld';
    const def = POTION_CANDIDATES[key] ?? POTION_CANDIDATES.wiggenweld!;
    const allEntries = getAllCatalogEntries();

    for (const c of def.candidates) {
      if (g.InventoryCatalog?.has?.(c)) {
        return {
          key,
          catalogId: c,
          candidates: [c, ...def.candidates.filter((x) => x !== c)],
          matchedCatalog: true,
        };
      }
    }
    const found = allEntries.find((item) => {
      const text = `${item.itemId ?? ''} ${item.name ?? ''} ${item.displayName ?? ''} ${item.label ?? ''}`;
      return def.regex.test(text);
    });
    if (found?.itemId) {
      return {
        key,
        catalogId: found.itemId,
        candidates: [found.itemId, ...def.candidates.filter((x) => x !== found.itemId)],
        matchedCatalog: true,
      };
    }
    return {
      key,
      catalogId: def.candidates[0]!,
      candidates: def.candidates,
      matchedCatalog: false,
    };
  };

  const resolveCatalogBroomId = (preferredId: string): string => {
    try {
      if (g.InventoryCatalog?.has?.(preferredId)) return preferredId;
      for (const candidate of ['BroomDarkWizard1', 'BroomHouse', 'Broomhippogriff', 'BroomMoontrimmer']) {
        if (g.InventoryCatalog?.has?.(candidate)) return candidate;
      }
      const list = getAllCatalogEntries();
      const found = list.find(
        (item) => item && typeof item.itemId === 'string' && /^Broom/i.test(item.itemId)
      );
      if (found?.itemId) return found.itemId;
    } catch {
      // ignore
    }
    return useOverlandCentimetres ? 'BroomDarkWizard1' : preferredId;
  };

  const syncPlayerSpellPolicy = (playerId: string) => {
    const raw = rawPlayersById.get(playerId);
    const unlockedSet = playerUnlockedSpells.get(playerId) ?? new Set<string>();
    const unlocked = Array.from(unlockedSet);
    const castingLocked = unlocked.length === 0;
    // Keep Protego (Q), Stupefy (hold Q), and AimMode/Basic Cast (LMB) unlocked in the lock table
    // WITHOUT filling the 4-slot spell diamond — only looted combat Spell Scrolls fill the diamond!
    const slottable = unlocked.filter((id) => !MATCH_BASELINE_SPELL_LOCK_SET.has(id));
    const bonusLoadouts =
      slottable.length > 4 ? Math.min(3, Math.floor((slottable.length - 1) / 4)) : 0;
    const buildSet = (offset: number): [string | null, string | null, string | null, string | null] => [
      slottable[offset] ?? null,
      slottable[offset + 1] ?? null,
      slottable[offset + 2] ?? null,
      slottable[offset + 3] ?? null,
    ];
    const slot0 = buildSet(0);
    const slot1 = buildSet(4);
    const slot2 = buildSet(8);
    const slot3 = buildSet(12);
    const revoked = ALL_KNOWN_SPELL_LOCK_IDS.filter((id) => !unlockedSet.has(id));

    // Synchronize Foundations hmp-spells + ArcaneMP v1.16.0 native casting/aim lockout & Spells.fizzle
    if (raw) {
      try {
        raw.setCastingEnabled?.(!castingLocked);
        raw.setAimEnabled?.(!castingLocked);
        if (castingLocked) {
          (g as any).Spells?.fizzle?.(raw);
          Promise.resolve(hmpSpells?.grants?.clear?.(raw)).catch(() => {});
          Promise.resolve(
            hmpSpells?.casting?.lock?.(raw, {
              resource: RESOURCE_NAME,
              id: 'azkaban-br-no-spells',
              aim: true,
            })
          ).catch(() => {});
        } else {
          Promise.resolve(
            hmpSpells?.casting?.unlock?.(raw, RESOURCE_NAME, 'azkaban-br-no-spells')
          ).catch(() => {});
        }
        const toNameOrNull = (s: string | null): string | null =>
          s ? s.replace(/^Spell_/, '') : null;
        const mapSet = (
          set: [string | null, string | null, string | null, string | null]
        ): [string | null, string | null, string | null, string | null] => [
          toNameOrNull(set[0]),
          toNameOrNull(set[1]),
          toNameOrNull(set[2]),
          toNameOrNull(set[3]),
        ];
        const assignments: [
          [string | null, string | null, string | null, string | null],
          [string | null, string | null, string | null, string | null],
          [string | null, string | null, string | null, string | null],
          [string | null, string | null, string | null, string | null],
        ] = [mapSet(slot0), mapSet(slot1), mapSet(slot2), mapSet(slot3)];
        Promise.resolve(hmpSpells?.loadouts?.setAssignments?.(raw, assignments)).catch(() => {});
      } catch {
        // ignore optional hmp-spells API differences
      }
    }

    const policyPayload = {
      unlocked,
      slottable,
      revoked,
      bonusLoadouts,
      castingLocked,
      spellSets: [slot0, slot1, slot2, slot3],
    };
    playerCache.get(playerId)?.emit(NetEvents.SPELLS_POLICY, policyPayload);
  };

  const resolveRawCharacterId = (raw: RawArcanePlayer, pid: string): string => {
    const direct = raw.__hmpCharacterId ?? raw.characterId ?? raw.character?.id;
    if (direct !== undefined && direct !== null && String(direct).length > 0) {
      return String(direct);
    }
    try {
      const charSession = hmpCharacters?.session?.get?.(raw) ?? hmpCharacters?.session?.get?.(Number(pid));
      if (charSession?.character?.id !== undefined) {
        return String(charSession.character.id);
      }
      const activeChar =
        hmpCharacters?.getActiveCharacter?.(raw) ??
        hmpCharacters?.getActiveCharacter?.(pid) ??
        hmpCore?.getActiveCharacter?.(raw) ??
        hmpCore?.getActiveCharacter?.(pid);
      if (activeChar && typeof activeChar === 'object' && activeChar.id !== undefined) {
        return String(activeChar.id);
      }
      if (typeof activeChar === 'string' && activeChar.length > 0) {
        return activeChar;
      }
    } catch {
      // ignore optional Foundations lookup mismatch
    }
    return `char:${pid}`;
  };

  const resolveRawDiscordId = (raw: RawArcanePlayer, pid: string): string | undefined => {
    const direct =
      raw.__hmpDiscordId ?? raw.discordId ?? raw.getDiscordId?.() ?? raw.identifiers?.discord;
    if (direct && String(direct).trim()) return String(direct).trim();
    try {
      const coreSession = hmpCore?.sessions?.get?.(raw) ?? hmpCore?.sessions?.get?.(Number(pid));
      const fromSession =
        coreSession?.account?.discordId ??
        coreSession?.account?.discord_id ??
        coreSession?.principal?.discordId;
      if (fromSession && String(fromSession).trim()) return String(fromSession).trim();
    } catch {
      // ignore
    }
    return undefined;
  };

  const wrapPlayer = (raw: RawArcanePlayer): FoundationsPlayer => {
    const pid = String(raw.id ?? raw.guid ?? raw.networkId ?? raw.accountId ?? raw.nickname ?? raw.name ?? 'unknown');
    rawPlayersById.set(pid, raw);

    const existing = playerCache.get(pid);
    if (existing) {
      const updatedCharId = resolveRawCharacterId(raw, pid);
      if (updatedCharId !== `char:${pid}`) {
        existing.characterId = updatedCharId;
      }
      const updatedName = raw.__hmpCharacterName ?? raw.nickname ?? raw.name;
      if (updatedName) {
        existing.name = String(updatedName);
      }
      const dId = resolveRawDiscordId(raw, pid);
      if (dId) existing.discordId = dId;
      return existing;
    }

    let cachedPos: Vector3 = raw.position
      ? fromEngineCoords({
          x: Number(raw.position.x) || 0,
          y: Number(raw.position.y) || 0,
          z: Number(raw.position.z) || 72,
        })
      : { x: 0, y: 0, z: 72 };
    let cachedHp = typeof raw.health === 'number' ? raw.health : 100;
    let cachedArmor = typeof raw.armor === 'number' ? raw.armor : 0;
    let lastTeleportEng: { x: number; y: number; z: number } | null = null;
    let lastTeleportAtMs = 0;

    const dId = resolveRawDiscordId(raw, pid);
    const accId =
      raw.accountId !== undefined && raw.accountId !== null && String(raw.accountId).trim().length > 0
        ? String(raw.accountId).trim()
        : undefined;

    const wrapped: FoundationsPlayer = {
      id: pid,
      characterId: resolveRawCharacterId(raw, pid),
      name: String(raw.__hmpCharacterName ?? raw.nickname ?? raw.name ?? `Prisoner-${pid.slice(0, 6)}`),
      ...(dId ? { discordId: dId } : {}),
      ...(accId ? { accountId: accId } : {}),
      getPosition(): Vector3 {
        try {
          const live =
            raw.getPosition?.() ??
            (typeof (raw as any).position === 'function' ? (raw as any).position() : raw.position);
          if (live && typeof live.x === 'number' && typeof live.y === 'number') {
            cachedPos = fromEngineCoords(live);
          }
        } catch {
          // fallback to cachedPos
        }
        return { ...cachedPos };
      },
      teleport(pos: Vector3): void {
        cachedPos = { x: pos.x, y: pos.y, z: pos.z };
        const eng = toEngineCoords(pos);
        const now = Date.now();
        // Prevent duplicate back-to-back teleports to the same destination within 2000ms,
        // which would cancel the active streamed DestinationTeleport with status 1.
        if (
          lastTeleportEng &&
          now - lastTeleportAtMs < 2000 &&
          Math.hypot(eng.x - lastTeleportEng.x, eng.y - lastTeleportEng.y) < 300 &&
          Math.abs(eng.z - lastTeleportEng.z) < 500
        ) {
          return;
        }
        // If hmp-spawn just teleported the player to this exact ground cell, skip issuing
        // a redundant second teleport.
        if (useOverlandCentimetres && !eng.isAerial) {
          try {
            const live =
              raw.getPosition?.() ??
              (typeof (raw as any).position === 'function' ? (raw as any).position() : raw.position);
            if (
              live &&
              typeof live.x === 'number' &&
              typeof live.y === 'number' &&
              Math.hypot(eng.x - live.x, eng.y - live.y) < 400
            ) {
              lastTeleportEng = { x: eng.x, y: eng.y, z: eng.z };
              lastTeleportAtMs = now;
              return;
            }
          } catch {
            // ignore
          }
        }
        lastTeleportEng = { x: eng.x, y: eng.y, z: eng.z };
        lastTeleportAtMs = now;
        try {
          // If deploying mid-air into the Highlands while the player is inside Azkaban_Dungeon,
          // travel back to Overland at the exact aerial drop position first!
          const currentArea = raw.location?.()?.areaId ?? '';
          if (
            eng.isAerial &&
            typeof raw.travelToMap === 'function' &&
            (/azkaban/i.test(currentArea) || playersInAzkaban.has(pid))
          ) {
            const existingDrop = pendingOverlandDrop.get(pid);
            pendingOverlandDrop.set(pid, {
              broomItemId: existingDrop?.broomItemId ?? resolveCatalogBroomId(config.deployment.broomItemId),
              altitudeZ: existingDrop?.altitudeZ ?? pos.z,
              allowDismountEarly: existingDrop?.allowDismountEarly ?? true,
              dropEngPos: { x: eng.x, y: eng.y, z: eng.z },
            });
            console.log(
              `[hmp-azkaban-br] Launching ${wrapped.name} from Azkaban to Overland aerial drop (${eng.x}, ${eng.y}, ${eng.z})`
            );
            raw.travelToMap(OVERLAND_MAP_PATH, {
              position: { x: eng.x, y: eng.y, z: eng.z },
              yaw: 0,
            });
            return;
          }
          if (typeof raw.teleport === 'function') {
            if (raw.teleport.length === 1 && !useOverlandCentimetres) {
              raw.teleport({ x: eng.x, y: eng.y, z: eng.z });
            } else {
              raw.teleport(eng.x, eng.y, eng.z, {
                yaw: 0,
                snapToGround: !eng.isAerial,
                groundSnapDistance: 35000,
              });
            }
          } else if (typeof raw.setPosition === 'function') {
            raw.setPosition(eng.x, eng.y, eng.z);
          } else if (raw.position && typeof raw.position === 'object') {
            raw.position = { x: eng.x, y: eng.y, z: eng.z };
          }
        } catch (err) {
          console.error(`[hmp-azkaban-br] Failed to teleport ${wrapped.name}:`, err);
        }
      },
      getHealth(): number {
        try {
          if (typeof raw.getHealth === 'function') return raw.getHealth();
          if (typeof raw.health === 'number') return raw.health;
        } catch {
          // ignore
        }
        return cachedHp;
      },
      getMaxHealth(): number {
        try {
          if (typeof raw.maxHealth === 'number' && raw.maxHealth > 0) return raw.maxHealth;
        } catch {
          // ignore
        }
        return Math.max(100, wrapped.getHealth());
      },
      setHealth(value: number): void {
        cachedHp = value;
        try {
          if (isPlayerDeadNow(raw, pid)) return;
          if (typeof raw.setHealth === 'function') raw.setHealth(value);
          else if ('health' in raw) raw.health = value;
        } catch {
          // ignore
        }
      },
      restoreFullHealth(): void {
        try {
          if (isPlayerDeadNow(raw, pid)) return;
          if (typeof raw.setHealth === 'function') {
            raw.setHealth('max');
            cachedHp = typeof raw.maxHealth === 'number' && raw.maxHealth > 0 ? raw.maxHealth : 100;
            return;
          }
        } catch {
          // fallback to numeric health
        }
        wrapped.setHealth(wrapped.getMaxHealth?.() ?? 100);
      },
      getArmor(): number {
        try {
          if (typeof raw.getArmor === 'function') return raw.getArmor();
          if (typeof raw.armor === 'number') return raw.armor;
        } catch {
          // ignore
        }
        return cachedArmor;
      },
      setArmor(value: number): void {
        cachedArmor = value;
        try {
          if (typeof raw.setArmor === 'function') raw.setArmor(value);
          else if ('armor' in raw) raw.armor = value;
        } catch {
          // ignore
        }
      },
      applyDamage(amount: number, source: string): void {
        const nextHp = Math.max(0, wrapped.getHealth() - Math.max(0, amount));
        cachedHp = nextHp;
        try {
          if (typeof raw.applyDamage === 'function') {
            raw.applyDamage(amount, source);
            return;
          }
        } catch {
          // fallback to setHealth
        }
        wrapped.setHealth(nextHp);
      },
      setFallDamageImmune(immune: boolean): void {
        try {
          raw.setFallDamageImmune?.(immune);
        } catch {
          // ignore
        }
      },
      applyTimedBuff(buffId: string, durationSec: number): void {
        try {
          raw.applyTimedBuff?.(buffId, durationSec);
        } catch {
          // ignore
        }
      },
      clearTimedBuffs(): void {
        try {
          raw.clearTimedBuffs?.();
        } catch {
          // ignore
        }
      },
      setFrozen(frozen: boolean): void {
        try {
          raw.setFrozen?.(frozen);
        } catch {
          // ignore
        }
      },
      setMuted(muted: boolean): void {
        try {
          raw.setMuted?.(muted);
        } catch {
          // ignore
        }
      },
      kick(reason: string): void {
        try {
          raw.kick?.(reason);
        } catch {
          // ignore
        }
      },
      sendChat(message: string): void {
        try {
          const text = String(message ?? '').trim();
          if (!text) return;
          const chunks: string[] = [];
          const maxLen = 185;
          let remaining = text;
          while (remaining.length > maxLen) {
            let cut = remaining.lastIndexOf(' ', maxLen);
            if (cut < 40) cut = maxLen;
            chunks.push(remaining.slice(0, cut).trim());
            remaining = remaining.slice(cut).trim();
          }
          if (remaining) chunks.push(remaining);

          for (const chunk of chunks) {
            if (typeof g.Chat?.sendToPlayer === 'function') {
              const cleanChunk = chunk.replace(/^\[Azkaban BR\]\s*/i, '');
              g.Chat.sendToPlayer(raw, cleanChunk, {
                author: 'Azkaban BR',
                color: 0xffd700ff,
              });
            } else if (typeof raw.sendChat === 'function') {
              raw.sendChat(chunk);
            } else {
              g.Chat?.send?.(raw, chunk);
            }
          }
        } catch {
          // ignore
        }
      },
      setNametag(text: string | null, colorArgb?: number, visible?: boolean): void {
        try {
          if (typeof visible === 'boolean') {
            raw.setNametagVisible?.(visible);
          }
          if (text !== null) {
            raw.setNametagText?.(text.slice(0, 64));
          } else {
            raw.setNametagText?.('');
          }
          if (typeof colorArgb === 'number') {
            raw.setNametagColor?.(colorArgb);
          }
        } catch {
          // ignore
        }
      },
      emit(eventName: string, payload: unknown): void {
        try {
          // Official ArcaneMP events.md: "Player.emit accepts JSON text, so serialize its payload explicitly."
          if (payload !== undefined && typeof payload !== 'string') {
            raw.emit?.(eventName, JSON.stringify(payload));
          } else {
            raw.emit?.(eventName, payload);
          }
        } catch {
          // ignore
        }
      },
    };

    playerCache.set(pid, wrapped);
    return wrapped;
  };

  const subscribeGlobalAndCore = (eventName: string, handler: (...args: any[]) => void) => {
    const existing = localListeners.get(eventName) ?? [];
    existing.push(handler);
    localListeners.set(eventName, existing);

    const wrappedInvoker = (...args: any[]) => {
      const maybeRaw = extractRawPlayer(args[0]);
      if (maybeRaw) {
        handler(wrapPlayer(maybeRaw), ...args.slice(1));
      } else {
        handler(...args);
      }
    };

    try {
      g.Events?.on?.(eventName, wrappedInvoker);
    } catch {
      // ignore
    }
    try {
      hmpCore?.on?.(eventName, wrappedInvoker);
    } catch {
      // ignore
    }
    try {
      hmpLib?.events?.on?.(eventName, wrappedInvoker);
    } catch {
      // ignore
    }
  };

  const bridge: FoundationsBridge = {
    core: {
      on(eventName, handler) {
        subscribeGlobalAndCore(eventName, handler);
      },
      setCharacterMetadata(characterId, key, value) {
        let map = characterMetadataStore.get(characterId);
        if (!map) {
          map = new Map<string, unknown>();
          characterMetadataStore.set(characterId, map);
        }
        map.set(key, value);
        try {
          hmpCore?.setCharacterMetadata?.(characterId, key, value);
        } catch {
          // fallback stored in memory
        }
      },
      getCharacterMetadata<T>(characterId: string, key: string): T | undefined {
        try {
          const fromCore = hmpCore?.getCharacterMetadata?.(characterId, key);
          if (fromCore !== undefined) return fromCore as T;
        } catch {
          // fallback to local store
        }
        return characterMetadataStore.get(characterId)?.get(key) as T | undefined;
      },
      addCurrency(characterId, currencyId, amount, reason) {
        try {
          hmpCore?.addCurrency?.(characterId, currencyId, amount, reason);
        } catch {
          // ignore
        }
      },
      getPlayerDiscordId(playerId) {
        const cached = playerCache.get(playerId);
        if (cached?.discordId) return cached.discordId;
        const raw = rawPlayersById.get(playerId);
        if (raw) {
          const resolved = resolveRawDiscordId(raw, playerId);
          if (resolved) return resolved;
        }
        try {
          const fromCore = hmpCore?.getPlayerDiscordId?.(playerId);
          if (typeof fromCore === 'string' && fromCore.length > 0) return fromCore;
        } catch {
          // ignore
        }
        return undefined;
      },
      registerCommand(commandName, handler) {
        const clean = commandName.replace(/^\/+/, '').toLowerCase();
        commandHandlers.set(clean, handler);
        const rawAdapter = (rawPlayer: RawArcanePlayer, args: string[] = []) => {
          const p = wrapPlayer(rawPlayer);
          handler(p, Array.isArray(args) ? args : []);
        };
        try {
          hmpCore?.registerCommand?.(clean, rawAdapter);
        } catch {
          // ignore
        }
        try {
          hmpLib?.commands?.register?.(clean, rawAdapter);
          hmpLib?.registerCommand?.(clean, rawAdapter);
        } catch {
          // ignore
        }
        try {
          g.Commands?.register?.(clean, rawAdapter);
          g.Commands?.add?.(clean, rawAdapter);
        } catch {
          // ignore
        }
      },
      kickPlayer(playerId, reason) {
        const raw = rawPlayersById.get(playerId);
        try {
          if (raw) {
            hmpModeration?.kick?.(raw, reason);
          }
          hmpCore?.kickPlayer?.(playerId, reason);
        } catch {
          // ignore
        }
        raw?.kick?.(reason);
      },
      setPlayerFrozen(playerId, frozen) {
        const raw = rawPlayersById.get(playerId);
        try {
          if (raw) {
            if (frozen) hmpModeration?.freeze?.(raw);
            else hmpModeration?.unfreeze?.(raw);
          }
          hmpCore?.setPlayerFrozen?.(playerId, frozen);
        } catch {
          // ignore
        }
        raw?.setFrozen?.(frozen);
      },
      setPlayerMuted(playerId, muted) {
        try {
          hmpCore?.setPlayerMuted?.(playerId, muted);
        } catch {
          // ignore
        }
        rawPlayersById.get(playerId)?.setMuted?.(muted);
      },
    },
    spawn: {
      registerSpawnOverride(resourceName, resolver) {
        try {
          hmpSpawn?.registerSpawnOverride?.(resourceName, (raw: RawArcanePlayer) =>
            resolver(wrapPlayer(raw))
          );
        } catch {
          // ignore
        }
        const firstCell = config.staging.stagingSpawns[0];
        if (firstCell) {
          const eng = toEngineCoords(firstCell);
          try {
            // Register 'azkaban' with Foundations hmp-spawn location registry using exact
            // HmpSpawnLocationDefinition schema (key, label, x, y, z, snapToGround, groundSnapDistance).
            // Omit areaId/regionId so matchesContext(player, location) in hmp-spawn always returns true
            // even before the client's first playerLocationChanged report arrives.
            hmpSpawn?.locations?.register?.({
              key: 'azkaban',
              label: config.staging.zoneName,
              description: config.staging.arrivalBannerText,
              x: eng.x,
              y: eng.y,
              z: eng.z,
              yaw: 0,
              snapToGround: true,
              groundSnapDistance: 2000,
              resource: RESOURCE_NAME,
            });
          } catch {
            // ignore if already registered
          }
          try {
            // Official ArcaneMP World.setSpawn({ position: { x, y, z }, yaw: 0 }) signature
            g.World?.setSpawn?.({
              position: { x: eng.x, y: eng.y, z: eng.z },
              yaw: 0,
            });
          } catch {
            // ignore
          }
        }
      },
      setPersistLastLocation(characterId, persist) {
        try {
          hmpSpawn?.setPersistLastLocation?.(characterId, persist);
        } catch {
          // ignore
        }
      },
      holdDeathForStaging(playerId) {
        const raw = rawPlayersById.get(playerId);
        if (!raw) return;
        try {
          raw.setAutoRespawn?.(false);
        } catch {
          // ignore
        }
        try {
          if (raw.isDead?.()) {
            deadPlayers.add(playerId);
          }
        } catch {
          // ignore
        }
      },
      isPlayerInAzkaban(playerId) {
        const raw = rawPlayersById.get(playerId);
        const currentArea = String(raw?.location?.()?.areaId ?? '');
        if (currentArea) return /azkaban/i.test(currentArea);
        return playersInAzkaban.has(playerId) && !pendingAzkabanReturn.has(playerId);
      },
      spawnPlayerAt(player, position, opts) {
        const raw = rawPlayersById.get(player.id);
        const eng = toEngineCoords(position);
        const yaw = typeof opts?.yaw === 'number' ? opts.yaw : 0;
        const targetMap = opts?.targetMap ?? (eng.isAerial ? 'overland' : 'azkaban');

        // Case A: Explicit Overland Match Spawn (sky-down ground snap + Safe Ground Guard!)
        if (targetMap === 'overland') {
          clearAzkabanReturnState(player.id);
          deadPlayers.delete(player.id);
          try {
            // Hold native Overland auto-respawn while in a Battle Royale match so deaths
            // stay under Azkaban BR's control until spectating/victory finishes and travel begins.
            raw?.setAutoRespawn?.(false);
          } catch {
            // ignore
          }
          try {
            raw?.setSpawn?.({
              position: { x: eng.x, y: eng.y, z: eng.z },
              yaw,
            });
          } catch {
            // ignore
          }
          const currentArea = raw?.location?.()?.areaId ?? '';
          const spawnGroundZ = useOverlandCentimetres ? SAFE_SKY_SNAP_Z : eng.z;
          if (
            raw &&
            typeof raw.travelToMap === 'function' &&
            (/azkaban/i.test(currentArea) || playersInAzkaban.has(player.id))
          ) {
            const existingDrop = pendingOverlandDrop.get(player.id);
            pendingOverlandDrop.set(player.id, {
              broomItemId:
                existingDrop?.broomItemId ?? resolveCatalogBroomId(config.deployment.broomItemId),
              altitudeZ: existingDrop?.altitudeZ ?? position.z,
              allowDismountEarly: existingDrop?.allowDismountEarly ?? true,
              autoMount: false,
              alwaysAllowed: true,
              yaw,
              dropEngPos: { x: eng.x, y: eng.y, z: spawnGroundZ },
            });
            console.log(
              `[hmp-azkaban-br] Launching ${player.name} from Azkaban to safe Overland ground spawn (${eng.x}, ${eng.y}, skyZ=${spawnGroundZ}, yaw=${yaw})`
            );
            raw.travelToMap(OVERLAND_MAP_PATH, {
              position: { x: eng.x, y: eng.y, z: spawnGroundZ },
              yaw,
            });
            return;
          }
          // Already in Overland: trace sky-down onto solid terrain ground (never start below hills!)
          if (raw && typeof raw.teleport === 'function') {
            try {
              if (raw.teleport.length === 1 && !useOverlandCentimetres) {
                raw.teleport({ x: eng.x, y: eng.y, z: spawnGroundZ });
              } else {
                raw.teleport(eng.x, eng.y, spawnGroundZ, {
                  yaw,
                  snapToGround: true,
                  groundSnapDistance: 68000,
                });
              }
              return;
            } catch {
              // fall through to wrapped teleport
            }
          }
          player.teleport(position);
          return;
        }

        // Case B: Official ArcaneMP travel.md — real Azkaban Prison is its own dungeon map
        // ("/Game/Environment/Azkaban/Maps/Azkaban_Dungeon"). Revive dead pawns first, then travel cleanly!
        try {
          raw?.setSpawn?.(null);
        } catch {
          // ignore
        }
        if (raw && typeof raw.travelToMap === 'function') {
          const currentArea = String(raw.location?.()?.areaId ?? '');
          pendingOverlandDrop.delete(player.id);
          if (currentArea && !/azkaban/i.test(currentArea)) {
            playersInAzkaban.delete(player.id);
          }

          const actuallyInAzkaban =
            /azkaban/i.test(currentArea) ||
            (!currentArea && playersInAzkaban.has(player.id) && !opts?.forceTravel);

          if (actuallyInAzkaban) {
            clearAzkabanReturnState(player.id);
            deadPlayers.delete(player.id);
            playersInAzkaban.add(player.id);
            try {
              raw.setAutoRespawn?.(null);
              raw.setHealth?.('max');
            } catch {
              // ignore
            }
            return;
          }

          const prevReq = pendingAzkabanReturn.get(player.id);
          if (prevReq?.retryTimer) clearTimeout(prevReq.retryTimer);
          if (prevReq?.watchdogTimer) clearTimeout(prevReq.watchdogTimer);
          pendingAzkabanReturn.set(player.id, {
            pos: position,
            attempts: 0,
            reviveAttempts: 0,
            requestedAtMs: Date.now(),
            retryTimer: null,
            watchdogTimer: null,
          });
          attemptAzkabanTravel(player.id);
          return;
        }
        try {
          raw?.setAutoRespawn?.(false);
          if (isPlayerDeadNow(raw, player.id)) {
            raw?.revive?.({ health: 'max' });
            deadPlayers.delete(player.id);
          } else {
            raw?.setHealth?.(100);
          }
        } catch {
          // ignore
        }
        try {
          if (raw && typeof hmpSpawn?.spawnPlayerAt === 'function') {
            hmpSpawn.spawnPlayerAt(raw, position);
          }
        } catch {
          // ignore
        }
        player.teleport(position);
      },
    },
    characters: {
      snapshotAppearance(characterId) {
        try {
          const snap = hmpCharacters?.snapshotAppearance?.(characterId);
          if (snap && typeof snap === 'object') {
            appearanceStore.set(characterId, snap as Record<string, unknown>);
            return snap as Record<string, unknown>;
          }
        } catch {
          // ignore
        }
        const existing = appearanceStore.get(characterId) ?? {};
        appearanceStore.set(characterId, existing);
        return existing;
      },
      getCharacterProfile(characterId) {
        try {
          const profile = hmpCharacters?.getCharacterProfile?.(characterId);
          if (profile && typeof profile === 'object') {
            return profile as { house?: HogwartsHouse; wandDesc?: string };
          }
        } catch {
          // ignore
        }
        return undefined;
      },
      applyOutfitOverride(playerId, opts) {
        const raw = rawPlayersById.get(playerId);
        const appliedVia: string[] = [];
        const resolvedOutfitId = resolveCatalogOutfitId(opts.outfitGearId);
        const resolvedBackId = resolveCatalogBackId(opts.outfitGearId);

        const tryCall = (label: string, fn: (() => void) | undefined) => {
          if (!fn) return;
          try {
            fn();
            appliedVia.push(label);
          } catch (err) {
            console.warn(`[hmp-azkaban-br] Outfit API '${label}' failed for player ${playerId}:`, err);
          }
        };

        if (raw) {
          const stripOuter = opts.stripSlots.length > 0;
          const outerSlotsToClear = resolvedBackId
            ? ['Head', 'Face', 'Neck', 'Hand']
            : ['Back', 'Head', 'Face', 'Neck', 'Hand'];

          // 0. Auto-clean any previously spammed Outfit_001_Basic undergarments once per session
          if (!cleanedUndergarments.has(playerId) && typeof raw.inventory?.list === 'function') {
            cleanedUndergarments.add(playerId);
            try {
              const rows = raw.inventory.list() ?? [];
              let removedCount = 0;
              for (const row of rows) {
                if (row && typeof row.itemId === 'string' && isUndergarmentOutfit(row.itemId)) {
                  const qty = Math.max(1, Number(row.count) || 1);
                  raw.inventory?.remove?.(row.itemId, qty, {}, () => {});
                  removedCount += qty;
                }
              }
              if (removedCount > 0) {
                console.log(
                  `[hmp-azkaban-br] Cleaned ${removedCount} leftover undergarment (Outfit_001_Basic) item(s) from player ${playerId}`
                );
              }
            } catch {
              // ignore cleanup errors
            }
          }

          // 1. Clear Hogwarts house affiliation & set Azkaban Prisoner Uniform (gear_Outfit_119) + Coat (gear_Back_135)
          try {
            if ('house' in raw) raw.house = 'Unaffiliated';
          } catch {
            // ignore read-only house property
          }
          activePrisonOutfitById.set(playerId, resolvedOutfitId);
          activePrisonBackById.set(playerId, resolvedBackId);

          const outfitCosmeticCandidates = Array.from(
            new Set([resolvedOutfitId, stripGearPrefix(resolvedOutfitId), `gear_${stripGearPrefix(resolvedOutfitId)}`])
          );
          const backCosmeticCandidates = resolvedBackId
            ? Array.from(
                new Set([resolvedBackId, stripGearPrefix(resolvedBackId), `gear_${stripGearPrefix(resolvedBackId)}`])
              )
            : [];

          let cosmeticOverlayApplied = false;
          if (typeof raw.setCosmetic === 'function') {
            tryCall(`player.setCosmetic(AzkabanUniform:${outfitCosmeticCandidates[0]})`, () => {
              raw.setCosmetic?.('AzkabanUniform', {
                gear: outfitCosmeticCandidates[0]!,
                hides: stripOuter
                  ? backCosmeticCandidates.length > 0
                    ? ['Head', 'Face', 'Neck', 'Hand']
                    : ['Head', 'Face', 'Neck', 'Hand', 'Back']
                  : [],
              });
              cosmeticOverlayApplied = true;
            });
            if (backCosmeticCandidates.length > 0) {
              tryCall(`player.setCosmetic(AzkabanCoat:${backCosmeticCandidates[0]})`, () => {
                raw.setCosmetic?.('AzkabanCoat', { gear: backCosmeticCandidates[0]! });
              });
            } else {
              try { raw.setCosmetic?.('AzkabanCoat', null); } catch {}
            }
          } else if (typeof hmpCharacters?.appearance?.setCosmetic === 'function') {
            tryCall(`hmp-characters.appearance.setCosmetic(AzkabanUniform:${outfitCosmeticCandidates[0]})`, () => {
              hmpCharacters?.appearance?.setCosmetic?.(raw, 'AzkabanUniform', {
                gear: outfitCosmeticCandidates[0]!,
              });
              cosmeticOverlayApplied = true;
            });
            if (backCosmeticCandidates.length > 0) {
              tryCall(`hmp-characters.appearance.setCosmetic(AzkabanCoat:${backCosmeticCandidates[0]})`, () =>
                hmpCharacters?.appearance?.setCosmetic?.(raw, 'AzkabanCoat', {
                  gear: backCosmeticCandidates[0]!,
                })
              );
            }
          }

          // ArcaneMP v1.16.0+: Cosmetic gear overlays cleanly sit on top of regular gear without
          // overwriting or mutating the player's saved Foundations inventory/equipment!
          // Only fall back to legacy inventory.give + gear.apply when setCosmetic is unavailable.
          if (!cosmeticOverlayApplied) {

          // 2. Bump gearCapacity & apply BOTH Outfit (gear_Outfit_119) + Back Coat (gear_Back_135)
          try {
            if (raw.inventory && typeof raw.inventory.gearCapacity === 'number' && raw.inventory.gearCapacity < 60) {
              raw.inventory.gearCapacity = 60;
            } else if (raw.inventory && raw.inventory.gearCapacity === undefined) {
              raw.inventory.gearCapacity = 60;
            }
          } catch {
            // ignore read-only gearCapacity
          }

          const equipUniformGear = (outfitIdToApply: string, backIdToApply: string | null, variation?: string) => {
            try {
              const equippedMap =
                typeof raw.gear?.equipped === 'function' ? raw.gear.equipped() : undefined;
              const currentOutfit = equippedMap?.Outfit?.itemId;
              const currentBack = equippedMap?.Back?.itemId;

              if (typeof raw.gear?.apply === 'function') {
                const changes: Record<string, string | null> = {
                  Outfit: outfitIdToApply,
                  Back: backIdToApply ?? null,
                };
                if (stripOuter) {
                  for (const slot of ['Head', 'Face', 'Neck', 'Hand']) {
                    changes[slot] = null;
                  }
                }
                raw.gear.apply(changes, (applyErr?: any) => {
                  if (applyErr) {
                    console.warn(
                      `[hmp-azkaban-br] player.gear.apply(Outfit=${outfitIdToApply}, Back=${backIdToApply ?? 'null'}) error for ${playerId}:`,
                      applyErr
                    );
                  }
                });
              } else {
                if (typeof raw.gear?.equip === 'function' && currentOutfit !== outfitIdToApply) {
                  raw.gear.equip(
                    outfitIdToApply,
                    variation ? { variation, expectedSlot: 'Outfit' } : { expectedSlot: 'Outfit' },
                    () => {}
                  );
                }
                if (backIdToApply && typeof raw.gear?.equip === 'function' && currentBack !== backIdToApply) {
                  raw.gear.equip(
                    backIdToApply,
                    { expectedSlot: 'Back' },
                    () => {}
                  );
                }
                if (stripOuter && typeof raw.gear?.unequip === 'function') {
                  for (const slot of outerSlotsToClear) {
                    if (!equippedMap || equippedMap[slot]) {
                      raw.gear.unequip(slot, () => {});
                    }
                  }
                }
              }
            } catch (err) {
              console.warn(`[hmp-azkaban-br] equipUniformGear(${outfitIdToApply}) threw for ${playerId}:`, err);
            }
          };

          const existingRows =
            typeof raw.inventory?.list === 'function' ? raw.inventory.list() ?? [] : [];
          const ownedOutfitRow = existingRows.find(
            (row) => row && typeof row.itemId === 'string' && matchesGearVariant(row.itemId, resolvedOutfitId)
          );
          const ownedBackRow = resolvedBackId
            ? existingRows.find(
                (row) => row && typeof row.itemId === 'string' && matchesGearVariant(row.itemId, resolvedBackId)
              )
            : undefined;

          const effectiveOutfitId = ownedOutfitRow?.itemId ?? resolvedOutfitId;
          const effectiveBackId = ownedBackRow?.itemId ?? resolvedBackId;
          if (effectiveOutfitId) activePrisonOutfitById.set(playerId, effectiveOutfitId);
          if (resolvedBackId) activePrisonBackById.set(playerId, effectiveBackId);

          const giveSlotWithFallback = (
            candidates: string[],
            onGranted: (grantedId: string, variation?: string) => void
          ) => {
            if (typeof raw.inventory?.give !== 'function' || candidates.length === 0) return;
            const tryIdx = (idx: number) => {
              const cand = candidates[idx];
              if (!cand || isUndergarmentOutfit(cand)) {
                if (idx + 1 < candidates.length) tryIdx(idx + 1);
                return;
              }
              raw.inventory?.give?.(
                cand,
                1,
                { identified: true, equipped: true },
                (err, result) => {
                  if (err) {
                    if (idx + 1 < candidates.length) {
                      tryIdx(idx + 1);
                    } else {
                      outfitGrantInFlight.delete(playerId);
                      console.warn(
                        `[hmp-azkaban-br] player.inventory.give failed for all variants [${candidates.join(', ')}] on ${playerId}:`,
                        err
                      );
                    }
                    return;
                  }
                  const rev = result?.revision;
                  const variation = result?.variation;
                  const finish = () => onGranted(cand, variation);
                  if (typeof rev === 'number' && typeof raw.inventory?.waitForRevision === 'function') {
                    try {
                      Promise.resolve(raw.inventory.waitForRevision(rev)).then(finish).catch(finish);
                    } catch {
                      finish();
                    }
                  } else {
                    finish();
                  }
                }
              );
            };
            tryIdx(0);
          };

          const needOutfitGive = !ownedOutfitRow && typeof raw.inventory?.give === 'function';
          const needBackGive = Boolean(resolvedBackId) && !ownedBackRow && typeof raw.inventory?.give === 'function';

          if (!needOutfitGive && !needBackGive) {
            tryCall(`player.gear.apply(owned:${effectiveOutfitId}+${effectiveBackId ?? 'none'})`, () =>
              equipUniformGear(effectiveOutfitId, effectiveBackId, ownedOutfitRow?.variation)
            );
          } else {
            const now = Date.now();
            const lastGranted = outfitGrantedAtMs.get(playerId) ?? 0;
            if (!outfitGrantInFlight.has(playerId) && now - lastGranted >= 1000) {
              outfitGrantInFlight.add(playerId);
              outfitGrantedAtMs.set(playerId, now);

              const afterAllSlots = (finalOutfit: string, finalBack: string | null, variation?: string) => {
                outfitGrantInFlight.delete(playerId);
                activePrisonOutfitById.set(playerId, finalOutfit);
                activePrisonBackById.set(playerId, finalBack);
                equipUniformGear(finalOutfit, finalBack, variation);
                if (typeof raw.setCosmetic === 'function') {
                  try {
                    raw.setCosmetic('AzkabanUniform', {
                      gear: finalOutfit,
                      hides: stripOuter ? ['Head', 'Face', 'Neck', 'Hand'] : [],
                    });
                    if (finalBack) raw.setCosmetic('AzkabanCoat', { gear: finalBack });
                  } catch {}
                }
              };

              if (needOutfitGive) {
                const outfitTryList = expandGearVariants(effectiveOutfitId);
                tryCall(`player.inventory.give(${outfitTryList[0]})`, () => {
                  giveSlotWithFallback(outfitTryList, (grantedOutfit, variation) => {
                    if (needBackGive && effectiveBackId) {
                      const backTryList = expandBackCoatVariants(effectiveBackId);
                      giveSlotWithFallback(backTryList, (grantedBack) => {
                        afterAllSlots(grantedOutfit, grantedBack, variation);
                      });
                    } else {
                      afterAllSlots(grantedOutfit, effectiveBackId, variation);
                    }
                  });
                });
              } else if (needBackGive && effectiveBackId) {
                const backTryList = expandBackCoatVariants(effectiveBackId);
                tryCall(`player.inventory.give(${backTryList[0]})`, () => {
                  giveSlotWithFallback(backTryList, (grantedBack) => {
                    afterAllSlots(effectiveOutfitId, grantedBack, ownedOutfitRow?.variation);
                  });
                });
              }
            } else {
              tryCall(`player.gear.apply(cooldown:${effectiveOutfitId})`, () =>
                equipUniformGear(effectiveOutfitId, effectiveBackId, ownedOutfitRow?.variation)
              );
            }
          }
          } // end legacy !cosmeticOverlayApplied fallback
        }

        // 3. Foundations hmp-characters module methods (fallback / mock support)
        if (typeof hmpCharacters?.applyOutfitOverride === 'function') {
          tryCall('hmp-characters.applyOutfitOverride', () =>
            hmpCharacters?.applyOutfitOverride?.(playerId, opts)
          );
        }
        if (appliedVia.length === 0 && typeof hmpCharacters?.setOutfit === 'function') {
          tryCall('hmp-characters.setOutfit', () =>
            hmpCharacters?.setOutfit?.(raw ?? playerId, resolvedOutfitId)
          );
        }

        if (appliedVia.length > 0) {
          console.log(
            `[hmp-azkaban-br] Applied Azkaban uniform Outfit='${resolvedOutfitId}' Back='${resolvedBackId ?? 'none'}' to player ${playerId} via [${appliedVia.join(', ')}]`
          );
        }
      },
      restoreAppearance(playerId, snapshot) {
        const raw = rawPlayersById.get(playerId);
        activePrisonOutfitById.delete(playerId);
        activePrisonBackById.delete(playerId);
        try {
          raw?.setCosmetic?.('AzkabanUniform', null);
          raw?.setCosmetic?.('AzkabanCoat', null);
        } catch {
          // ignore
        }
        try {
          if (raw) {
            hmpCharacters?.appearance?.setCosmetic?.(raw, 'AzkabanUniform', null);
            hmpCharacters?.appearance?.setCosmetic?.(raw, 'AzkabanCoat', null);
          }
        } catch {
          // ignore
        }
        try {
          hmpCharacters?.restoreAppearance?.(playerId, snapshot);
        } catch {
          // ignore
        }
      },
    },
    inventory: {
      grantTemporaryMatchItem(playerId, sessionId, opts) {
        try {
          hmpInventory?.grantTemporaryMatchItem?.(playerId, sessionId, opts);
        } catch {
          // ignore
        }
        const raw = rawPlayersById.get(playerId);
        if (!raw) return;
        const qty = Math.max(1, Number(opts.amount) || 1);
        const isPotion = /wiggenweld|edurus|maxima|invisibility|felix|potion/i.test(opts.itemId);

        const trackTempItem = (catalogId: string) => {
          let set = playerTemporaryItems.get(playerId);
          if (!set) {
            set = new Set();
            playerTemporaryItems.set(playerId, set);
          }
          set.add(catalogId);
        };

        if (isPotion) {
          const info = resolveCatalogPotionInfo(opts.itemId);
          let pMap = grantedTempPotionCatalogIdByPlayer.get(playerId);
          if (!pMap) {
            pMap = new Map();
            grantedTempPotionCatalogIdByPlayer.set(playerId, pMap);
          }
          pMap.set(info.key, info.catalogId);

          if (typeof raw.potions?.give === 'function') {
            try { raw.potions.give(info.catalogId, qty); } catch {}
          } else if (typeof raw.potions?.add === 'function') {
            try { raw.potions.add(info.catalogId, qty); } catch {}
          }

          if (typeof raw.inventory?.give === 'function') {
            const tryPotionIdx = (idx: number) => {
              const cand = info.candidates[idx];
              if (!cand) return;
              try {
                raw.inventory?.give?.(
                  cand,
                  qty,
                  { identified: true },
                  (err) => {
                    if (err) {
                      if (idx + 1 < info.candidates.length) {
                        tryPotionIdx(idx + 1);
                      } else {
                        console.warn(
                          `[hmp-azkaban-br] Failed to grant potion '${opts.itemId}' (tried: ${info.candidates.join(', ')}) to ${playerId}:`,
                          err
                        );
                      }
                      return;
                    }
                    pMap!.set(info.key, cand);
                    trackTempItem(cand);
                  }
                );
              } catch (err) {
                if (idx + 1 < info.candidates.length) tryPotionIdx(idx + 1);
              }
            };
            tryPotionIdx(0);
          }
          return;
        }

        if (typeof raw.inventory?.give === 'function') {
          let catalogId = opts.itemId;
          if (/broom/i.test(catalogId)) {
            catalogId = resolveCatalogBroomId(catalogId);
          }
          const catalogExists =
            typeof g.InventoryCatalog?.has !== 'function' || Boolean(g.InventoryCatalog.has(catalogId));
          if (!catalogExists || isUndergarmentOutfit(catalogId)) {
            return;
          }
          try {
            raw.inventory.give(
              catalogId,
              qty,
              { identified: true, equipped: Boolean(opts.autoEquip) },
              () => {}
            );
            trackTempItem(catalogId);
          } catch {
            // ignore
          }
        }
      },
      revokeTemporaryItem(playerId, sessionId, itemId) {
        try {
          hmpInventory?.revokeTemporaryItem?.(playerId, sessionId, itemId);
        } catch {
          // ignore
        }
        const raw = rawPlayersById.get(playerId);
        if (raw && typeof raw.inventory?.remove === 'function') {
          let catalogId = /broom/i.test(itemId) ? resolveCatalogBroomId(itemId) : itemId;
          if (/wiggenweld|edurus|maxima|invisibility|felix|potion/i.test(itemId)) {
            const pKey = extractPotionKey(itemId);
            const remembered = pKey ? grantedTempPotionCatalogIdByPlayer.get(playerId)?.get(pKey) : undefined;
            catalogId = remembered ?? resolveCatalogPotionInfo(itemId).catalogId;
          }
          try {
            raw.inventory.remove(catalogId, 1, {}, () => {});
          } catch {
            try {
              raw.inventory.remove(catalogId, 1, () => {});
            } catch {
              // ignore
            }
          }
        }
      },
      clearTemporaryMatchItems(playerId, sessionId) {
        try {
          hmpInventory?.clearTemporaryMatchItems?.(playerId, sessionId);
        } catch {
          // ignore
        }
        const raw = rawPlayersById.get(playerId);
        const tempSet = playerTemporaryItems.get(playerId);
        if (raw && tempSet && typeof raw.inventory?.remove === 'function') {
          for (const itemId of tempSet) {
            try {
              raw.inventory.remove(itemId, 99, {}, () => {});
            } catch {
              try {
                raw.inventory.remove(itemId, 99, () => {});
              } catch {
                // ignore
              }
            }
          }
          tempSet.clear();
        }
        grantedTempPotionCatalogIdByPlayer.delete(playerId);
      },
    },
    mounts: {
      forceMountBroom(playerId, opts) {
        try {
          hmpMounts?.forceMountBroom?.(playerId, opts);
        } catch {
          // ignore
        }
        const raw = rawPlayersById.get(playerId);
        const broomCatalogId = resolveCatalogBroomId(opts.broomItemId);
        const currentArea = raw?.location?.()?.areaId ?? '';
        // If player is still inside or transitioning out of Azkaban_Dungeon to Overland,
        // defer broom grant & mount until playerMapTravelComplete fires for Overland!
        if (
          raw &&
          typeof raw.travelToMap === 'function' &&
          (/azkaban/i.test(currentArea) || playersInAzkaban.has(playerId) || pendingOverlandDrop.has(playerId))
        ) {
          const existing = pendingOverlandDrop.get(playerId);
          pendingOverlandDrop.set(playerId, {
            broomItemId: broomCatalogId,
            altitudeZ: opts.altitudeZ,
            allowDismountEarly: opts.allowDismountEarly,
            autoMount: Boolean(opts.autoMount ?? false),
            alwaysAllowed: opts.alwaysAllowed !== false,
            ...(typeof existing?.yaw === 'number' ? { yaw: existing.yaw } : {}),
            ...(existing?.dropEngPos ? { dropEngPos: existing.dropEngPos } : {}),
          });
          return;
        }

        const emitMount = () => {
          try {
            raw?.setBroomUpgradeTier?.(3);
          } catch {
            // ignore
          }
          playerCache.get(playerId)?.emit(NetEvents.BROOM_MOUNT, {
            broomItemId: broomCatalogId,
            altitudeZ: opts.altitudeZ,
            allowDismountEarly: opts.allowDismountEarly,
            autoMount: Boolean(opts.autoMount ?? false),
            alwaysAllowed: opts.alwaysAllowed !== false,
          });
        };

        // Bump gearCapacity so giving the Stolen Guard Broom never fails due to full backpack
        try {
          if (raw?.inventory && (typeof raw.inventory.gearCapacity !== 'number' || raw.inventory.gearCapacity < 60)) {
            raw.inventory.gearCapacity = 60;
          }
        } catch {
          // ignore
        }

        // Per brooms-and-mounts.md: player MUST own the broom in inventory and settle the
        // inventory revision before client Broom.equip() / Broom.mount() will succeed!
        if (
          raw &&
          typeof raw.inventory?.give === 'function' &&
          (!g.InventoryCatalog?.has || g.InventoryCatalog.has(broomCatalogId))
        ) {
          try {
            const existingRows = typeof raw.inventory?.list === 'function' ? raw.inventory.list() ?? [] : [];
            const alreadyOwns = existingRows.some(
              (r) => r && typeof r.itemId === 'string' && r.itemId === broomCatalogId
            );
            if (alreadyOwns) {
              emitMount();
              return;
            }
            let emitted = false;
            const safeEmit = () => {
              if (emitted) return;
              emitted = true;
              emitMount();
            };
            raw.inventory.give(
              broomCatalogId,
              1,
              { identified: true, equipped: true },
              (_err, result) => {
                const rev = result?.revision;
                if (typeof rev === 'number' && typeof raw.inventory?.waitForRevision === 'function') {
                  try {
                    const maybeP = raw.inventory.waitForRevision(rev);
                    if (maybeP && typeof (maybeP as Promise<unknown>).then === 'function') {
                      (maybeP as Promise<unknown>).then(safeEmit).catch(safeEmit);
                      return;
                    }
                  } catch {
                    // fall through to immediate emit
                  }
                }
                safeEmit();
              }
            );
            // Safety fallback in case mock inventory.give does not invoke callback
            setTimeout(safeEmit, 600);
            return;
          } catch {
            // fall through
          }
        }
        emitMount();
      },
      dismountPlayer(playerId) {
        try {
          hmpMounts?.dismountPlayer?.(playerId);
        } catch {
          // ignore
        }
        playerCache.get(playerId)?.emit(NetEvents.BROOM_DISMOUNT, {
          instant: true,
        });
      },
    },
    activities: {
      registerActivity(opts) {
        if (!queuedByActivity.has(opts.id)) {
          queuedByActivity.set(opts.id, new Map());
        }
        try {
          hmpActivities?.registerActivity?.(opts);
        } catch {
          // ignore
        }
      },
      enqueuePlayer(activityId, player) {
        let map = queuedByActivity.get(activityId);
        if (!map) {
          map = new Map();
          queuedByActivity.set(activityId, map);
        }
        map.set(player.id, player);
        try {
          const raw = rawPlayersById.get(player.id);
          hmpActivities?.enqueuePlayer?.(activityId, raw ?? player);
        } catch {
          // ignore
        }
      },
      dequeuePlayer(activityId, playerId) {
        queuedByActivity.get(activityId)?.delete(playerId);
        try {
          hmpActivities?.dequeuePlayer?.(activityId, playerId);
        } catch {
          // ignore
        }
      },
      getQueuedPlayers(activityId) {
        const local = Array.from(queuedByActivity.get(activityId)?.values() ?? []);
        if (local.length > 0) return local;
        try {
          const fromMod = hmpActivities?.getQueuedPlayers?.(activityId);
          if (Array.isArray(fromMod)) {
            return fromMod
              .map((entry: unknown) => extractRawPlayer(entry))
              .filter((r): r is RawArcanePlayer => r !== null)
              .map((r) => wrapPlayer(r));
          }
        } catch {
          // ignore
        }
        return [];
      },
      setQueueLocked(activityId, locked) {
        try {
          hmpActivities?.setQueueLocked?.(activityId, locked);
        } catch {
          // ignore
        }
      },
      startSession(activityId, players) {
        try {
          const sid = hmpActivities?.startSession?.(
            activityId,
            players.map((p) => rawPlayersById.get(p.id) ?? p)
          );
          if (typeof sid === 'string' && sid.length > 0) return sid;
        } catch {
          // ignore
        }
        return `${activityId}-session-${fallbackSessionCounter++}`;
      },
      endSession(sessionId, winnerId) {
        try {
          hmpActivities?.endSession?.(sessionId, winnerId);
        } catch {
          // ignore
        }
      },
    },
    pvp: {
      setFailClosedMode(enabled) {
        try {
          hmpPvp?.setFailClosedMode?.(enabled);
          hmpPvp?.mode?.setEnabled?.(true);
          hmpPvp?.mode?.setLethal?.(!enabled);
        } catch {
          // ignore
        }
        try {
          g.Pvp?.configure?.({
            who: enabled ? 'none' : 'everyone',
          });
        } catch {
          // ignore
        }
      },
      setPlayerSafeMode(playerId, safe) {
        try {
          hmpPvp?.setPlayerSafeMode?.(playerId, safe);
        } catch {
          // ignore
        }
        try {
          const targetRaw = rawPlayersById.get(playerId);
          if (targetRaw && typeof g.Pvp?.setRelation === 'function') {
            const rel = safe ? 'friendly' : 'hostile';
            for (const [otherId, otherRaw] of rawPlayersById.entries()) {
              if (otherId === playerId || !otherRaw) continue;
              g.Pvp.setRelation(targetRaw, otherRaw, rel);
              g.Pvp.setRelation(otherRaw, targetRaw, rel);
            }
          }
        } catch {
          // ignore
        }
      },
      setSessionPolicy(sessionId, mode) {
        const isLethal = mode === 'lethal_match_only';
        try {
          hmpPvp?.setSessionPolicy?.(sessionId, mode);
          hmpPvp?.mode?.setEnabled?.(true);
          hmpPvp?.mode?.setLethal?.(isLethal);
        } catch {
          // ignore
        }
        try {
          g.Pvp?.configure?.({
            who: isLethal ? 'everyone' : 'none',
            defeat: isLethal ? 'death' : 'kneel',
          });
        } catch {
          // ignore
        }
      },
      registerPracticeZone(opts) {
        try {
          hmpPvp?.registerPracticeZone?.(opts);
        } catch {
          // ignore
        }
      },
    },
    spells: {
      wipePlayerSpells(playerId) {
        try {
          hmpSpells?.wipePlayerSpells?.(playerId);
        } catch {
          // ignore
        }
        playerUnlockedSpells.set(playerId, new Set());
        syncPlayerSpellPolicy(playerId);
      },
      grantSpells(playerId, spellIds) {
        try {
          hmpSpells?.grantSpells?.(playerId, spellIds);
        } catch {
          // ignore
        }
        let set = playerUnlockedSpells.get(playerId);
        if (!set) {
          set = new Set();
          playerUnlockedSpells.set(playerId, set);
        }
        for (const id of spellIds) {
          set.add(toHogwartsSpellLockId(id));
        }
        syncPlayerSpellPolicy(playerId);
      },
      unlockSpell(playerId, spellId) {
        try {
          hmpSpells?.unlockSpell?.(playerId, spellId);
        } catch {
          // ignore
        }
        let set = playerUnlockedSpells.get(playerId);
        if (!set) {
          set = new Set();
          playerUnlockedSpells.set(playerId, set);
        }
        set.add(toHogwartsSpellLockId(spellId));
        syncPlayerSpellPolicy(playerId);
      },
      grantTemporaryChargeSpell(playerId, spellId, charges) {
        try {
          hmpSpells?.grantTemporaryChargeSpell?.(playerId, spellId, charges);
        } catch {
          // ignore
        }
        let set = playerUnlockedSpells.get(playerId);
        if (!set) {
          set = new Set();
          playerUnlockedSpells.set(playerId, set);
        }
        set.add(toHogwartsSpellLockId(spellId));
        syncPlayerSpellPolicy(playerId);
      },
      revokeSpell(playerId, spellId) {
        try {
          hmpSpells?.revokeSpell?.(playerId, spellId);
        } catch {
          // ignore
        }
        const set = playerUnlockedSpells.get(playerId);
        if (set) {
          set.delete(toHogwartsSpellLockId(spellId));
          syncPlayerSpellPolicy(playerId);
        }
      },
    },
    loot: {
      spawnTemporaryChest(opts) {
        try {
          hmpLoot?.spawnTemporaryChest?.(opts);
        } catch {
          // ignore
        }
        if (typeof g.Lootables?.place === 'function') {
          try {
            const eng = toEngineCoords(opts.position);
            const rawHandle = g.Lootables.place('chest', eng.x, eng.y, eng.z, 0, {
              items: [{ itemId: 'Wiggenweld', count: 1 }],
              mode: 'shared',
            });
            const handle =
              typeof rawHandle === 'number'
                ? rawHandle
                : Number((rawHandle as any)?.handle ?? (rawHandle as any)?.id ?? 0);
            if (Number.isFinite(handle) && handle > 0) {
              const list = sessionLootHandles.get(opts.sessionId) ?? [];
              list.push(handle);
              sessionLootHandles.set(opts.sessionId, list);
              lootHandleCallbacks.set(handle, opts.onOpened);
            }
          } catch {
            // ignore
          }
        }
      },
      spawnEvidenceTrunk(opts) {
        try {
          hmpLoot?.spawnEvidenceTrunk?.(opts);
        } catch {
          // ignore
        }
        if (typeof g.Lootables?.place === 'function') {
          try {
            const eng = toEngineCoords(opts.position);
            const rawHandle = g.Lootables.place('chest', eng.x, eng.y, eng.z, 0, {
              items: [{ itemId: 'Wiggenweld', count: 2 }],
              mode: 'shared',
            });
            const handle =
              typeof rawHandle === 'number'
                ? rawHandle
                : Number((rawHandle as any)?.handle ?? (rawHandle as any)?.id ?? 0);
            if (Number.isFinite(handle) && handle > 0) {
              const list = sessionLootHandles.get(opts.sessionId) ?? [];
              list.push(handle);
              sessionLootHandles.set(opts.sessionId, list);
              lootHandleCallbacks.set(handle, opts.onClaimed);
            }
          } catch {
            // ignore
          }
        }
      },
      clearSessionChests(sessionId) {
        try {
          hmpLoot?.clearSessionChests?.(sessionId);
        } catch {
          // ignore
        }
        const handles = sessionLootHandles.get(sessionId);
        if (handles && handles.length > 0) {
          for (const h of handles) {
            lootHandleCallbacks.delete(h);
            try {
              g.Lootables?.destroy?.(h);
            } catch {
              // ignore
            }
          }
          sessionLootHandles.delete(sessionId);
        }
      },
    },
    blips: {
      upsertSearchArea(opts) {
        try {
          const eng = toEngineCoords(opts.center);
          const radiusMeters = useOverlandCentimetres
            ? Math.max(8, Math.round((opts.radius * OVERLAND_SCALE_CM) / 100))
            : Math.max(8, Math.round(opts.radius));
          hmpBlips?.markers?.upsert?.({
            resource: RESOURCE_NAME,
            id: `${opts.ownerId}:${opts.markerId}`,
            kind: 'circle',
            position: eng,
            radius: radiusMeters,
            showOnHud: opts.showOnMinimap,
            showDistance: false,
            ttl: 0,
            audience: 'all',
          });
        } catch {
          // ignore
        }
      },
      upsertCompassMarker(opts) {
        try {
          const eng = toEngineCoords(opts.position);
          hmpBlips?.markers?.upsert?.({
            resource: RESOURCE_NAME,
            id: `${opts.ownerId}:${opts.markerId}`,
            kind: 'marker',
            position: eng,
            label: opts.label.slice(0, 120),
            showOnHud: opts.showOnCompass,
            showDistance: true,
            ttl: 0,
            audience: 'all',
          });
        } catch {
          // ignore
        }
      },
      removeMarker(ownerId, markerId) {
        try {
          hmpBlips?.markers?.remove?.(`${ownerId}:${markerId}`, RESOURCE_NAME);
        } catch {
          // ignore
        }
      },
      clearOwnerMarkers(_ownerId) {
        try {
          hmpBlips?.markers?.clear?.(RESOURCE_NAME);
        } catch {
          // ignore
        }
      },
    },
    ui: {
      broadcastHud(playerIds, payload) {
        for (const pid of playerIds) {
          playerCache.get(pid)?.emit(NetEvents.HUD_SYNC, payload);
        }
      },
      notify(playerIds, message, tone = 'info') {
        const targets = playerIds.length > 0 ? playerIds : Array.from(playerCache.keys());
        const lower = String(message || '').toLowerCase();
        const category =
          lower.includes('storm') || lower.includes('fog') || lower.includes('phase')
            ? 'DEMENTOR STORM'
            : lower.includes('evidence') || lower.includes('sky-beam') || lower.includes('ministry')
              ? 'MINISTRY ALERT'
              : lower.includes('wanted') || lower.includes('bounty')
                ? 'MOST WANTED'
                : lower.includes('azkaban') || lower.includes('staged') || lower.includes('uniform') || lower.includes('robe')
                  ? 'AZKABAN STAGING'
                  : lower.includes('potion') || lower.includes('wiggenweld') || lower.includes('heal')
                    ? 'APOTHECARY'
                    : tone === 'danger'
                      ? 'COMBAT ALERT'
                      : tone === 'warn'
                        ? 'BREAKOUT DISPATCH'
                        : 'AZKABAN BREAKOUT';
        for (const pid of targets) {
          const p = playerCache.get(pid);
          if (!p) continue;
          // 100% routed to our standalone AAA WebView notification system (zero Foundations popups, zero chat spam!)
          p.emit(NetEvents.CLIENT_NOTIFY, {
            message,
            tone,
            category,
            title: config.displayName,
            at: Date.now(),
          });
        }
      },
    },
    worldFx: {
      syncStormDementorVfx(opts) {
        syncDementorVfxEntities(opts);
      },
      clearStormDementorVfx() {
        clearDementorVfxEntities();
      },
    },
    events: {
      broadcast(playerIds, eventName, payload) {
        const targets = playerIds.length > 0 ? playerIds : Array.from(playerCache.keys());
        for (const pid of targets) {
          playerCache.get(pid)?.emit(eventName, payload);
        }
      },
      onClient<T>(eventName: string, handler: (player: FoundationsPlayer, payload: T) => void) {
        const clientInvoker = (raw: RawArcanePlayer, rawPayload: unknown) => {
          const extracted = extractRawPlayer(raw);
          if (!extracted) return;
          let parsed = rawPayload as T;
          if (typeof rawPayload === 'string' && rawPayload.trim().length > 0) {
            try {
              parsed = JSON.parse(rawPayload) as T;
            } catch {
              parsed = rawPayload as unknown as T;
            }
          }
          handler(wrapPlayer(extracted), parsed);
        };
        try {
          if (typeof g.Events?.onClient === 'function') {
            g.Events.onClient(eventName, clientInvoker);
          } else {
            g.Events?.on?.(eventName, clientInvoker);
          }
        } catch {
          // ignore
        }
      },
    },
  };

  const resolveRawPlayerArg = (arg: unknown): RawArcanePlayer | null => {
    const direct = extractRawPlayer(arg);
    if (direct) return direct;
    if (typeof arg === 'number' || typeof arg === 'string') {
      const key = String(arg);
      const cachedRaw = rawPlayersById.get(key);
      if (cachedRaw) return cachedRaw;
      const numericId = Number(arg);
      if (Number.isFinite(numericId)) {
        const byNum = g.PlayerManager?.getById?.(numericId) ?? g.Players?.getById?.(numericId);
        if (byNum) return byNum;
      }
      const byId =
        g.PlayerManager?.getById?.(arg) ??
        g.Players?.getById?.(arg) ??
        g.Players?.get?.(arg);
      if (byId) return byId;
      const all = g.PlayerManager?.getAll?.() ?? g.Players?.getAll?.() ?? [];
      for (const p of all) {
        const pid = String(p.id ?? p.guid ?? p.networkId ?? p.accountId ?? '');
        if (pid === key) return p;
      }
    }
    return null;
  };

  const getObjectSurface = (obj: unknown): string[] => {
    if (!obj || typeof obj !== 'object') return [];
    const own = Object.keys(obj as Record<string, unknown>);
    const proto = Object.getPrototypeOf(obj);
    const protoKeys =
      proto && proto !== Object.prototype ? Object.getOwnPropertyNames(proto) : [];
    return Array.from(new Set([...own, ...protoKeys])).filter((k) => k !== 'constructor');
  };

  const inspectRuntimeSummary = (raw?: RawArcanePlayer | null): string => {
    const modSummary = moduleNames
      .filter((n) => mods[n])
      .map((n) => `${n}(${Object.keys(mods[n] ?? {}).slice(0, 8).join(',')})`);
    const globalNames = [
      'Events',
      'Imports',
      'Exports',
      'PlayerManager',
      'Players',
      'InventoryCatalog',
      'Lootables',
      'Pvp',
      'Chat',
      'Commands',
      'World',
    ].filter((k) => typeof (g as Record<string, unknown>)[k] !== 'undefined');
    const playerSurface = raw ? getObjectSurface(raw).slice(0, 25).join(',') : 'none';
    const gearSurface = raw?.gear ? getObjectSurface(raw.gear).slice(0, 12).join(',') : 'none';
    return `Globals=[${globalNames.join(',')}] | OverlandCM=${useOverlandCentimetres} | Mods=[${modSummary.join('; ') || 'none'}] | Player=[${playerSurface}] | Gear=[${gearSurface}]`;
  };

  const attemptAzkabanTravel = (pid: string): void => {
    const req = pendingAzkabanReturn.get(pid);
    if (!req) return;
    const raw = rawPlayersById.get(pid);
    if (!raw || raw.connected === false || typeof raw.travelToMap !== 'function') {
      clearAzkabanReturnState(pid);
      return;
    }

    const currentArea = String(raw.location?.()?.areaId ?? '');
    if (/azkaban/i.test(currentArea)) {
      clearAzkabanReturnState(pid);
      deadPlayers.delete(pid);
      playersInAzkaban.add(pid);
      try {
        raw.setAutoRespawn?.(null);
        raw.setHealth?.('max');
      } catch {
        // ignore
      }
      return;
    }
    if (currentArea) {
      playersInAzkaban.delete(pid);
    }

    if (req.retryTimer) {
      clearTimeout(req.retryTimer);
      req.retryTimer = null;
    }
    if (req.watchdogTimer) {
      clearTimeout(req.watchdogTimer);
      req.watchdogTimer = null;
    }

    if (isPlayerDeadNow(raw, pid)) {
      try {
        raw.setAutoRespawn?.(false);
      } catch {
        // ignore
      }
      if (req.reviveAttempts < 2) {
        req.reviveAttempts += 1;
        let revived = false;
        try {
          revived = Boolean(raw.revive?.({ health: 'max' }));
        } catch {
          // ignore
        }
        if (!revived && req.reviveAttempts >= 2 && typeof raw.respawn === 'function') {
          try {
            const curPos = raw.getPosition?.() ?? raw.position;
            raw.respawn(
              curPos && typeof curPos.x === 'number'
                ? { position: { x: curPos.x, y: curPos.y, z: curPos.z }, yaw: 0 }
                : undefined
            );
          } catch {
            // ignore
          }
        }
        console.log(
          `[hmp-azkaban-br] Holding death & reviving player ${pid} before Azkaban return (revived=${revived}, reviveAttempt=${req.reviveAttempts}/2)`
        );
        req.retryTimer = setTimeout(() => {
          const curReq = pendingAzkabanReturn.get(pid);
          if (!curReq) return;
          curReq.retryTimer = null;
          let stillDead = false;
          try {
            stillDead = Boolean(raw.isDead?.());
          } catch {
            stillDead = false;
          }
          if (stillDead && curReq.reviveAttempts < 2) {
            attemptAzkabanTravel(pid);
            return;
          }
          deadPlayers.delete(pid);
          inFlightAzkabanTravelAtById.delete(pid);
          attemptAzkabanTravel(pid);
        }, 1700);
        return;
      }
      // After revive/respawn safeguard attempts, clear local dead flag and proceed to travelToMap.
      deadPlayers.delete(pid);
    }

    const now = Date.now();
    const inFlightAt = inFlightAzkabanTravelAtById.get(pid) ?? 0;
    if (now - inFlightAt < 3500) {
      return;
    }
    if (req.attempts >= 5) {
      console.warn(`[hmp-azkaban-br] Exhausted Azkaban return travel attempts for player ${pid}.`);
      clearAzkabanReturnState(pid);
      return;
    }

    req.attempts += 1;
    inFlightAzkabanTravelAtById.set(pid, now);
    azkabanTravelAtById.set(pid, now);
    playersInAzkaban.delete(pid);

    try {
      console.log(
        `[hmp-azkaban-br] Traveling player ${pid} to real Azkaban Prison (${AZKABAN_MAP_PATH}, attempt ${req.attempts}/5)`
      );
      raw.travelToMap(AZKABAN_MAP_PATH);
    } catch (err) {
      inFlightAzkabanTravelAtById.delete(pid);
      playersInAzkaban.delete(pid);
      console.warn(`[hmp-azkaban-br] travelToMap(${AZKABAN_MAP_PATH}) threw for ${pid}:`, err);
      req.retryTimer = setTimeout(() => {
        attemptAzkabanTravel(pid);
      }, 1200);
      return;
    }

    req.watchdogTimer = setTimeout(() => {
      const curReq = pendingAzkabanReturn.get(pid);
      if (!curReq) return;
      curReq.watchdogTimer = null;
      const areaNow = String(raw.location?.()?.areaId ?? '');
      if (/azkaban/i.test(areaNow) || playersInAzkaban.has(pid)) {
        clearAzkabanReturnState(pid);
        return;
      }
      inFlightAzkabanTravelAtById.delete(pid);
      attemptAzkabanTravel(pid);
    }, 8000);
  };

  let statusHttpServer: { close: (cb?: () => void) => void } | null = null;

  const startDiscordStatusServer = (controller: AzkabanBreakoutController) => {
    const botCfg = config.discordBot;
    if (botCfg && botCfg.enabled === false) return;
    if (statusHttpServer) return;

    const httpMod = (() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        return require('node:http');
      } catch {
        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          return require('http');
        } catch {
          return null;
        }
      }
    })();

    if (!httpMod || typeof httpMod.createServer !== 'function') {
      return;
    }

    const bindHost = (botCfg?.bindHost || '127.0.0.1').trim() || '127.0.0.1';
    const port = Math.max(1024, Math.min(65535, Number(botCfg?.statusPort) || 3777));
    const rawPath = (botCfg?.statusEndpointPath || '/status').trim() || '/status';
    const statusPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const authEnvVar = (botCfg?.statusAuthEnvVar || 'AZKABAN_STATUS_SECRET').trim() || 'AZKABAN_STATUS_SECRET';
    const authSecret = String(process.env[authEnvVar] || '').trim();

    try {
      const server = httpMod.createServer((req: any, resHttp: any) => {
        const reqPath = String(req?.url || '/').split('?')[0];
        if (req?.method !== 'GET' && req?.method !== 'HEAD') {
          resHttp.writeHead(405, { 'Content-Type': 'application/json' });
          resHttp.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }

        if (authSecret) {
          const authHeader = String(req?.headers?.authorization || '');
          if (authHeader !== `Bearer ${authSecret}`) {
            resHttp.writeHead(401, { 'Content-Type': 'application/json' });
            resHttp.end(JSON.stringify({ error: 'Unauthorized' }));
            return;
          }
        }

        if (reqPath === '/health') {
          resHttp.writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          });
          resHttp.end(JSON.stringify({ ok: true, stage: controller.getState() }));
          return;
        }

        if (reqPath !== statusPath && reqPath !== '/') {
          resHttp.writeHead(404, { 'Content-Type': 'application/json' });
          resHttp.end(JSON.stringify({ error: 'Not Found' }));
          return;
        }

        const nativeCount = Number(g.PlayerManager?.getCount?.());
        const liveConnected = Number.isFinite(nativeCount)
          ? Math.max(playerCache.size, nativeCount)
          : playerCache.size;
        const snapshot = controller.getStatusSnapshot(liveConnected);

        resHttp.writeHead(200, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        });
        if (req?.method === 'HEAD') {
          resHttp.end();
          return;
        }
        resHttp.end(JSON.stringify(snapshot));
      });

      server.on('error', (err: any) => {
        console.warn(
          `[hmp-azkaban-br] Discord status HTTP feed error on ${bindHost}:${port}: ${err?.message || err}`
        );
      });

      server.listen(port, bindHost, () => {
        console.log(
          `[hmp-azkaban-br] Live Discord status feed listening on http://${bindHost}:${port}${statusPath}`
        );
      });

      statusHttpServer = server;
    } catch (err: any) {
      console.warn(`[hmp-azkaban-br] Failed to start Discord status HTTP feed:`, err?.message || err);
    }
  };

  const bindLifecycleHooks = (controller: AzkabanBreakoutController) => {
    const cmdPrefix = (config.admin?.commandPrefix ?? '/br').trim().toLowerCase() || '/br';
    const cmdName = cmdPrefix.replace(/^\/+/, '') || 'br';
    const connectedAtById = new Map<string, number>();
    const hmpSpawnDrivenAtById = new Map<string, number>();
    let loggedFirstPlayerSurface = false;
    let lastCommandKey = '';
    let lastCommandAtMs = 0;

    startDiscordStatusServer(controller);

    // When Foundations hmp-spawn is installed, drive its official hmpSpawn.spawn(raw, 'azkaban')
    // flow on initial join instead of interrupting it with a direct player.teleport.
    const driveHmpSpawnToAzkaban = (raw: RawArcanePlayer) => {
      if (typeof hmpSpawn?.spawn !== 'function') return false;
      const pid = String(raw.id ?? raw.guid ?? raw.networkId ?? '');
      if (!pid) return false;
      // CRITICAL: Never drive an active/spectating/returning/already-staged player via hmpSpawn!
      if (
        pendingOverlandDrop.has(pid) ||
        pendingAzkabanReturn.has(pid) ||
        playersInAzkaban.has(pid) ||
        controller.isManagedInMatchOrEnding(pid) ||
        controller.getStagedPrisoners().some((s) => s.player.id === pid)
      ) {
        return false;
      }
      const now = Date.now();
      if (now - (hmpSpawnDrivenAtById.get(pid) ?? 0) < 2500) return true;
      hmpSpawnDrivenAtById.set(pid, now);

      for (const delayMs of [200, 900]) {
        setTimeout(() => {
          if (
            queuedByActivity.get(RESOURCE_NAME)?.has(pid) ||
            pendingOverlandDrop.has(pid) ||
            pendingAzkabanReturn.has(pid) ||
            playersInAzkaban.has(pid) ||
            controller.isManagedInMatchOrEnding(pid)
          ) {
            return;
          }
          try {
            Promise.resolve(hmpSpawn.spawn(raw, 'azkaban')).catch(() => {
              Promise.resolve(hmpSpawn.spawn(raw, 'hogwarts')).catch(() => {});
            });
          } catch {
            // ignore
          }
        }, delayMs);
      }
      return true;
    };

    const handleSpawnLikeEvent = (sourceEvent: string, firstArg: unknown) => {
      const raw = resolveRawPlayerArg(firstArg);
      if (!raw) return;
      const player = wrapPlayer(raw);

      // CRITICAL: Never re-stage or pull active, spectating, victory-podium, or already-returning players!
      if (
        pendingOverlandDrop.has(player.id) ||
        pendingAzkabanReturn.has(player.id) ||
        controller.isManagedInMatchOrEnding(player.id)
      ) {
        return;
      }

      // If Foundations hmp-spawn is active and this is a pre-spawn event (before hmp:spawn:complete),
      // let hmp-spawn complete its teleport & unlock client controls via driveHmpSpawnToAzkaban(raw).
      const isPreHmpSpawnEvent =
        sourceEvent === 'hmp:character:selected' ||
        sourceEvent === 'hmp:character:loaded' ||
        sourceEvent === 'hmp:character:created' ||
        sourceEvent === 'hmp:session:ready' ||
        sourceEvent === 'loadingFinished' ||
        sourceEvent === 'worldReady' ||
        sourceEvent === 'hmp:spawn:started';

      if (isPreHmpSpawnEvent && typeof hmpSpawn?.spawn === 'function') {
        if (sourceEvent !== 'hmp:spawn:started') {
          driveHmpSpawnToAzkaban(raw);
        }
        return;
      }

      console.log(
        `[hmp-azkaban-br] Spawn hook '${sourceEvent}' fired for ${player.name} (id=${player.id}, char=${player.characterId}, discord=${player.discordId ?? 'none'})`
      );
      controller.stagePlayerInAzkaban(player);
    };

    // Hook all real Foundations colon-delimited events ({ session: { player }, character })
    // plus native ArcaneMP post-character-creation events.
    // CRITICAL: Never include 'playerTeleportComplete' here — player.teleport triggers
    // playerTeleportComplete, which would cause an infinite teleport recursion loop!
    const spawnEventNames = [
      'hmp:character:selected',
      'hmp:character:loaded',
      'hmp:character:created',
      'hmp:spawn:started',
      'hmp:spawn:complete',
      'hmp:session:ready',
      'loadingFinished',
      'worldReady',
      'hmp-core:characterLoaded',
      'hmp-core:characterSelected',
      'hmp-core:playerLoaded',
      'hmp-characters:characterLoaded',
      'hmp-characters:characterSelected',
      'hmp-characters:characterCreated',
      'hmp-characters:spawned',
      'hmp-characters:loaded',
      'hmp-characters:applied',
      'hmp-spawn:playerSpawned',
      'hmp-spawn:spawned',
      'hmp-spawn:complete',
      'hmp-spawn:selected',
      'characterLoaded',
      'characterSelected',
      'characterCreated',
      'playerSpawn',
      'playerSpawned',
      'playerReady',
      'playerLoaded',
      'playerJoined',
      'playerMapLoaded',
      'playerFinishedLoading',
    ];
    for (const ev of spawnEventNames) {
      try {
        g.Events?.on?.(ev, (arg: unknown) => handleSpawnLikeEvent(ev, arg));
      } catch {
        // ignore
      }
      try {
        hmpCore?.on?.(ev, (arg: unknown) => handleSpawnLikeEvent(ev, arg));
      } catch {
        // ignore
      }
      try {
        hmpCharacters?.on?.(ev, (arg: unknown) => handleSpawnLikeEvent(ev, arg));
      } catch {
        // ignore
      }
      try {
        hmpSpawn?.on?.(ev, (arg: unknown) => handleSpawnLikeEvent(ev, arg));
      } catch {
        // ignore
      }
    }

    // Re-apply prison uniform right after hmp-inventory asynchronously restores saved DB inventory
    // (player.inventory.replace wipes any early outfit granted before DB restore finished!)
    const onInventoryRestored = (arg: unknown) => {
      if (!config.staging.enforcePrisonClothing) return;
      const raw = resolveRawPlayerArg(arg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      const st = controller.getState();
      if (st === MatchState.LOBBY || st === MatchState.COUNTDOWN || config.staging.lockClothingDuringMatch) {
        controller.applyPrisonClothing(player);
        setTimeout(() => {
          controller.applyPrisonClothing(player);
        }, 1400);
      }
    };
    for (const invEv of ['hmp:inventory:loaded', 'hmp:inventory:ready', 'hmp:inventory:restored', 'hmp:inventory:synced']) {
      try { g.Events?.on?.(invEv, onInventoryRestored); } catch {}
      try { hmpInventory?.on?.(invEv, onInventoryRestored); } catch {}
      try { hmpCore?.on?.(invEv, onInventoryRestored); } catch {}
    }

    // Enforce locked prisoner clothing whenever a player tries to unequip or swap gear
    // while waiting in Azkaban (or during match if lockClothingDuringMatch is enabled).
    // Uses ONLY raw.gear.apply() (never inventory.give) with a 350ms debounce — zero inventory spam!
    g.Events?.on?.('playerGearChanged', (rawArg: unknown) => {
      if (!config.staging.enforcePrisonClothing) return;
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const pid = String(raw.id ?? raw.guid ?? raw.networkId ?? '');
      if (!pid) return;
      const st = controller.getState();
      const shouldLock =
        st === MatchState.LOBBY ||
        st === MatchState.COUNTDOWN ||
        Boolean(config.staging.lockClothingDuringMatch);
      if (!shouldLock) return;
      const forcedOutfit = activePrisonOutfitById.get(pid) ?? resolveCatalogOutfitId(config.staging.uniformGearId);
      const forcedBack =
        activePrisonBackById.has(pid)
          ? activePrisonBackById.get(pid) ?? null
          : resolveCatalogBackId(config.staging.uniformGearId);
      if (!forcedOutfit || isUndergarmentOutfit(forcedOutfit)) return;
      const now = Date.now();
      if (now - (gearEnforceAtById.get(pid) ?? 0) < 350) return;
      try {
        // ArcaneMP v1.16.0+: When cosmetic overlays are available, simply re-assert the cosmetic
        // uniform instead of stripping or mutating the player's real underlying gear slots.
        if (typeof raw.setCosmetic === 'function') {
          gearEnforceAtById.set(pid, now);
          raw.setCosmetic('AzkabanUniform', {
            gear: forcedOutfit,
            hides: forcedBack ? ['Head', 'Face', 'Neck', 'Hand'] : ['Head', 'Face', 'Neck', 'Hand', 'Back'],
          });
          if (forcedBack) {
            raw.setCosmetic('AzkabanCoat', { gear: forcedBack });
          } else {
            raw.setCosmetic('AzkabanCoat', null);
          }
          return;
        }
        const equipped = typeof raw.gear?.equipped === 'function' ? raw.gear.equipped() : null;
        const outerSlots = forcedBack
          ? ['Head', 'Face', 'Neck', 'Hand']
          : ['Back', 'Head', 'Face', 'Neck', 'Hand'];
        const hasOuter =
          Boolean(equipped) &&
          outerSlots.some((slot) => Boolean(equipped?.[slot]?.itemId));
        const wrongOutfit = Boolean(equipped) && !matchesGearVariant(equipped?.Outfit?.itemId, forcedOutfit);
        const wrongBack = Boolean(forcedBack) && Boolean(equipped) && !matchesGearVariant(equipped?.Back?.itemId, forcedBack);
        if (!equipped || wrongOutfit || wrongBack || hasOuter) {
          gearEnforceAtById.set(pid, now);
          if (typeof raw.gear?.apply === 'function') {
            raw.gear.apply(
              {
                Outfit: forcedOutfit,
                Back: forcedBack ?? null,
                Head: null,
                Face: null,
                Neck: null,
                Hand: null,
              },
              () => {}
            );
          }
        }
      } catch {
        // ignore gear lock check errors
      }
    });

    // NOTE: Do NOT listen to 'playerInventoryUpdated' to re-apply outfits — giving/equipping
    // an outfit emits 'playerInventoryUpdated', which would create an infinite inventory spam loop!

    // Track recent PvP attackers per victim (12s window) so playerDied always credits the true killer
    const lastPvpAttackerByVictim = new Map<
      string,
      { attackerId: string; spellId: string; atMs: number }
    >();

    const hasExplicitTargetFields = (val: unknown): val is Record<string, any> =>
      Boolean(
        val &&
          typeof val === 'object' &&
          ('target' in val ||
            'victim' in val ||
            'targetId' in val ||
            'victimId' in val)
      );

    // Native ArcaneMP PvP hit & defeat events (guides/Combat/hits-and-defeat.md)
    // Official positional signatures:
    //   pvpHit(casterId, victimId, meta?)
    //   pvpDefeat(victim, winner, defeatType)
    // Also supports object-payload bridges ({ target/victim, attacker/killer/winner, ... }).
    g.Events?.on?.('pvpHit', (firstArg: any, secondArg?: any, thirdArg?: any) => {
      let targetRaw: RawArcanePlayer | null = null;
      let attackerRaw: RawArcanePlayer | null = null;
      let damage = 20;
      let spellId = 'Spell Hit';

      if (hasExplicitTargetFields(firstArg)) {
        targetRaw = resolveRawPlayerArg(
          firstArg.target ?? firstArg.victim ?? firstArg.targetId ?? firstArg.victimId
        );
        attackerRaw = resolveRawPlayerArg(
          firstArg.attacker ??
            firstArg.killer ??
            firstArg.caster ??
            firstArg.attackerId ??
            firstArg.killerId ??
            firstArg.casterId
        );
        damage = Number(firstArg.damage) || 20;
        if (typeof firstArg.spellId === 'string' && firstArg.spellId.trim()) {
          spellId = firstArg.spellId.trim();
        }
      } else {
        // Official ArcaneMP positional signature: pvpHit(casterId, victimId, meta?)
        attackerRaw = resolveRawPlayerArg(firstArg);
        targetRaw = resolveRawPlayerArg(secondArg);
        if (thirdArg && typeof thirdArg === 'object') {
          damage = Number(thirdArg.damage) || 20;
          if (typeof thirdArg.spellId === 'string' && thirdArg.spellId.trim()) {
            spellId = thirdArg.spellId.trim();
          }
        } else if (typeof thirdArg === 'number' && Number.isFinite(thirdArg)) {
          damage = thirdArg;
        }
      }

      if (!targetRaw) return;
      const victim = wrapPlayer(targetRaw);
      const attacker = attackerRaw ? wrapPlayer(attackerRaw) : null;

      // Ignore combat hits involving already-eliminated players
      if (
        controller.isEliminatedParticipant(victim.id) ||
        (attacker && controller.isEliminatedParticipant(attacker.id))
      ) {
        return;
      }

      if (attacker && attacker.id !== victim.id) {
        lastPvpAttackerByVictim.set(victim.id, {
          attackerId: attacker.id,
          spellId,
          atMs: Date.now(),
        });
      }

      emitLocal(FoundationsEvents.PVP_PLAYER_DAMAGED, victim, attacker, damage);
    });

    g.Events?.on?.('pvpDefeat', (firstArg: any, secondArg?: any, thirdArg?: any) => {
      let targetRaw: RawArcanePlayer | null = null;
      let attackerRaw: RawArcanePlayer | null = null;
      let defeatKind = '';
      let spellId = 'Spell Duel';

      if (hasExplicitTargetFields(firstArg)) {
        targetRaw = resolveRawPlayerArg(
          firstArg.target ?? firstArg.victim ?? firstArg.targetId ?? firstArg.victimId
        );
        attackerRaw = resolveRawPlayerArg(
          firstArg.attacker ??
            firstArg.killer ??
            firstArg.winner ??
            firstArg.attackerId ??
            firstArg.killerId ??
            firstArg.winnerId
        );
        defeatKind = String(firstArg.kind ?? firstArg.defeatType ?? firstArg.type ?? thirdArg ?? '').trim();
        if (typeof firstArg.spellId === 'string' && firstArg.spellId.trim()) {
          spellId = firstArg.spellId.trim();
        }
      } else {
        // CRITICAL: Official ArcaneMP signature is pvpDefeat(victim, winner, defeatType)!
        // firstArg is the DEFEATED victim, secondArg is the STILL-ALIVE winner/killer!
        targetRaw = resolveRawPlayerArg(firstArg);
        attackerRaw =
          secondArg !== undefined && secondArg !== null
            ? resolveRawPlayerArg(secondArg)
            : null;
        if (typeof thirdArg === 'string') {
          defeatKind = thirdArg.trim();
        } else if (thirdArg && typeof thirdArg === 'object') {
          defeatKind = String(thirdArg.kind ?? thirdArg.defeatType ?? thirdArg.type ?? '').trim();
          if (typeof thirdArg.spellId === 'string' && thirdArg.spellId.trim()) {
            spellId = thirdArg.spellId.trim();
          }
        }
      }

      if (!targetRaw) return;
      const victim = wrapPlayer(targetRaw);
      let attacker = attackerRaw ? wrapPlayer(attackerRaw) : null;
      if (attacker && attacker.id === victim.id) {
        attacker = null;
      }

      if (attacker) {
        lastPvpAttackerByVictim.set(victim.id, {
          attackerId: attacker.id,
          spellId,
          atMs: Date.now(),
        });
      }

      let nativeIsDead = false;
      let nativeHp = NaN;
      try {
        nativeIsDead = Boolean(targetRaw.isDead?.());
      } catch {
        nativeIsDead = false;
      }
      try {
        if (typeof targetRaw.getHealth === 'function') {
          nativeHp = Number(targetRaw.getHealth());
        } else if (typeof targetRaw.health === 'number') {
          nativeHp = Number(targetRaw.health);
        }
      } catch {
        nativeHp = NaN;
      }

      const normalizedKind = defeatKind.toLowerCase();
      console.log(
        `[hmp-azkaban-br] pvpDefeat: victim=${victim.name}(${victim.id}), winner=${attacker?.name ?? 'none'}, kind=${defeatKind || 'unspecified'}, isDead=${nativeIsDead}, hp=${Number.isFinite(nativeHp) ? Math.round(nativeHp) : 'n/a'}`
      );

      // Guard against non-lethal kneel / false defeats while victim is still alive in the world!
      if (normalizedKind === 'kneel' && !nativeIsDead && (!Number.isFinite(nativeHp) || nativeHp > 0)) {
        console.warn(
          `[hmp-azkaban-br] Ignoring non-lethal pvpDefeat(kneel) for still-alive ${victim.name}; re-asserting lethal death mode.`
        );
        if (controller.getState() === MatchState.ACTIVE) {
          try {
            g.Pvp?.configure?.({ who: 'everyone', defeat: 'death' });
          } catch {
            // ignore
          }
        }
        return;
      }

      if (normalizedKind !== 'death' && !nativeIsDead && Number.isFinite(nativeHp) && nativeHp > 1) {
        console.warn(
          `[hmp-azkaban-br] Ignoring ambiguous pvpDefeat for alive player ${victim.name} (hp=${Math.round(nativeHp)}, kind=${defeatKind || 'none'}).`
        );
        return;
      }

      if (controller.isActiveMatchParticipant(victim.id)) {
        try {
          targetRaw.setAutoRespawn?.(false);
        } catch {
          // ignore
        }
        deadPlayers.add(victim.id);
      }
      emitLocal(FoundationsEvents.PVP_PLAYER_ELIMINATED, victim, attacker, spellId);
    });

    g.Events?.on?.('playerDied', (rawArg: unknown) => {
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const victim = wrapPlayer(raw);
      deadPlayers.add(victim.id);
      // CRITICAL: Hold native Overland auto-respawn immediately on death so ArcaneMP never
      // reloads Overland during spectating, victory summary, or Azkaban dungeon return!
      if (controller.isManagedInMatchOrEnding(victim.id) || pendingAzkabanReturn.has(victim.id)) {
        try {
          raw.setAutoRespawn?.(false);
        } catch {
          // ignore
        }
      }

      // Attribute recent PvP attacker (within 12s) if playerDied arrives before/without pvpDefeat
      let attributedKiller: FoundationsPlayer | null = null;
      let attributedCause = 'Fatal Damage';
      const recentHit = lastPvpAttackerByVictim.get(victim.id);
      if (recentHit && Date.now() - recentHit.atMs <= 12000 && recentHit.attackerId !== victim.id) {
        const killerRaw = rawPlayersById.get(recentHit.attackerId);
        if (killerRaw) {
          attributedKiller = wrapPlayer(killerRaw);
          attributedCause = recentHit.spellId || 'Spell Duel';
        }
      }
      lastPvpAttackerByVictim.delete(victim.id);

      console.log(
        `[hmp-azkaban-br] playerDied: victim=${victim.name}(${victim.id}), attributedKiller=${attributedKiller?.name ?? 'none'}, cause=${attributedCause}`
      );
      emitLocal(FoundationsEvents.PVP_PLAYER_ELIMINATED, victim, attributedKiller, attributedCause);
      // If handleElimination / teardown already queued Azkaban return before playerDied arrived,
      // revive inside playerDied immediately before any native respawn order runs.
      if (pendingAzkabanReturn.has(victim.id)) {
        try {
          raw.setAutoRespawn?.(false);
          raw.revive?.({ health: 'max' });
        } catch {
          // ignore
        }
      }
    });

    const onPlayerDownedEnded = (rawArg: unknown) => {
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      deadPlayers.delete(player.id);
      const pending = pendingAzkabanReturn.get(player.id);
      if (pending) {
        if (pending.retryTimer) {
          clearTimeout(pending.retryTimer);
          pending.retryTimer = null;
        }
        inFlightAzkabanTravelAtById.delete(player.id);
        try {
          raw.setAutoRespawn?.(false);
          raw.setHealth?.('max');
        } catch {
          // ignore
        }
        setTimeout(() => {
          attemptAzkabanTravel(player.id);
        }, 150);
        return;
      }
      // If an eliminated participant somehow exits downed/death while the match is STILL active,
      // immediately remand them to Azkaban so they can never interfere with active fighters!
      if (controller.isEliminatedParticipant(player.id)) {
        controller.returnEliminatedEarlyToAzkaban(player.id);
        return;
      }
      try {
        raw.setAutoRespawn?.(null);
        raw.setHealth?.('max');
      } catch {
        // ignore
      }
    };
    g.Events?.on?.('playerDownedEnded', onPlayerDownedEnded);
    g.Events?.on?.('playerDownedEnd', onPlayerDownedEnded);

    // Native ArcaneMP Lootables chest opening event (guides/World/loot.md)
    g.Events?.on?.('lootableTaken', (firstArg: any, secondArg?: any) => {
      const handle = Number(
        typeof secondArg === 'number'
          ? secondArg
          : firstArg?.handle ?? firstArg?.id ?? secondArg?.handle ?? firstArg
      );
      const cb = lootHandleCallbacks.get(handle);
      if (!cb) return;
      const raw = resolveRawPlayerArg(firstArg?.player ?? firstArg ?? secondArg);
      if (!raw) return;
      lootHandleCallbacks.delete(handle);
      cb(wrapPlayer(raw));
    });

    // Track connecting players, log BasePlayer API surface once, & send chat greeting
    g.Events?.on?.('playerConnect', (rawArg: unknown) => {
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      connectedAtById.set(player.id, Date.now());
      console.log(
        `[hmp-azkaban-br] Player connected: ${player.name} (id=${player.id}, discord=${player.discordId ?? 'none'})`
      );
      if (!loggedFirstPlayerSurface) {
        loggedFirstPlayerSurface = true;
        console.log(`[hmp-azkaban-br] Runtime introspection: ${inspectRuntimeSummary(raw)}`);
      }
      player.emit(NetEvents.CLIENT_NOTIFY, {
        message: `${config.displayName} active — finish character setup to enter ${config.staging.zoneName}.`,
        tone: 'info',
        category: 'AZKABAN BREAKOUT',
        title: config.displayName,
        at: Date.now(),
      });
    });

    // Clean up on native ArcaneMP disconnect or Foundations character unloading
    const onDisconnectOrUnload = (rawArg: unknown) => {
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      connectedAtById.delete(player.id);
      outfitGrantInFlight.delete(player.id);
      outfitGrantedAtMs.delete(player.id);
      cleanedUndergarments.delete(player.id);
      playersInAzkaban.delete(player.id);
      pendingOverlandDrop.delete(player.id);
      deadPlayers.delete(player.id);
      clearAzkabanReturnState(player.id);
      activePrisonOutfitById.delete(player.id);
      gearEnforceAtById.delete(player.id);
      emitLocal(FoundationsEvents.CORE_CHARACTER_UNLOADED, player);
    };

    g.Events?.on?.('playerDisconnect', (rawArg: unknown) => {
      const raw = resolveRawPlayerArg(rawArg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      onDisconnectOrUnload(raw);
      playerCache.delete(player.id);
      rawPlayersById.delete(player.id);
    });
    g.Events?.on?.('hmp:character:unloading', onDisconnectOrUnload);
    g.Events?.on?.('hmp:session:ended', onDisconnectOrUnload);

    // Official ArcaneMP slash command handler (guides/Players/chat-and-commands.md):
    //   Events.on("chatCommand", (player, message, command, args) => ...)
    // CRITICAL: NEVER register a 'chatMessage' listener — ArcaneMP immediately disables its
    // built-in chat relay as soon as any resource listens to 'chatMessage'!
    const shortcutMap: Record<string, string[]> = {
      brstatus: ['status'],
      brstart: ['forcestart'],
      brend: ['forceend'],
      broutfit: ['outfit'],
      broutfits: ['outfits'],
      brstage: ['stage'],
    };

    const handleBrCommand = (source: string, rawOrId: unknown, headRaw: string, rawArgs: string[]) => {
      const headNormalized = headRaw.replace(/^\/+/, '').toLowerCase();
      let args: string[] = [];

      if (headNormalized === cmdName || headNormalized === 'azkaban' || headNormalized === 'azkabanbr') {
        args = rawArgs.filter((a) => typeof a === 'string' && a.trim().length > 0).map((a) => a.trim());
      } else if (shortcutMap[headNormalized]) {
        args = [
          ...shortcutMap[headNormalized],
          ...rawArgs.filter((a) => typeof a === 'string' && a.trim().length > 0).map((a) => a.trim()),
        ];
      } else {
        return;
      }

      const raw = resolveRawPlayerArg(rawOrId);
      if (!raw) {
        console.warn(`[hmp-azkaban-br] Received ${source} for /${headNormalized} but could not resolve player arg:`, rawOrId);
        return;
      }

      const player = wrapPlayer(raw);
      const dedupeKey = `${player.id}:${headNormalized}:${args.join(' ')}`;
      const now = Date.now();
      if (dedupeKey === lastCommandKey && now - lastCommandAtMs < 150) {
        return;
      }
      lastCommandKey = dedupeKey;
      lastCommandAtMs = now;

      console.log(
        `[hmp-azkaban-br] Executing /${headNormalized} ${args.join(' ')} from ${player.name} (id=${player.id}, discord=${player.discordId ?? 'none'}) via ${source}`
      );

      const subCmd = (args[0] ?? 'status').toLowerCase();

      const sendCmdNotice = (msg: string, tone: 'info' | 'warn' | 'danger' = 'info') => {
        player.emit(NetEvents.CLIENT_NOTIFY, {
          message: msg,
          tone,
          category: 'WARDEN COMMAND',
          title: config.displayName,
          at: Date.now(),
        });
      };

      if (subCmd === 'inspect') {
        const info = inspectRuntimeSummary(raw);
        console.log(`[hmp-azkaban-br] INSPECT: ${info}`);
        sendCmdNotice(info.slice(0, 220), 'info');
        return;
      }

      if (subCmd === 'outfits' || subCmd === 'listoutfits') {
        const currentOutfit = resolveCatalogOutfitId(config.staging.uniformGearId);
        const currentBack = resolveCatalogBackId(config.staging.uniformGearId);
        const catalogOutfits = listCatalogOutfits();
        const catalogBack = listCatalogBackPieces();
        const wigInfo = resolveCatalogPotionInfo('wiggenweld');
        const previewOut = catalogOutfits.slice(0, 8).join(', ');
        const previewBack = catalogBack.slice(0, 6).join(', ');
        console.log(
          `[hmp-azkaban-br] Active uniform: Outfit=${currentOutfit} Back=${currentBack ?? 'none'} | Outfits(${catalogOutfits.length}): ${catalogOutfits.join(', ')} | Back(${catalogBack.length}): ${catalogBack.join(', ')} | Wiggenweld=${wigInfo.catalogId}(${wigInfo.matchedCatalog ? 'catalog' : 'fallback'})`
        );
        sendCmdNotice(
          `Outfit: ${currentOutfit} | Coat: ${currentBack ?? 'none'} | Wiggenweld: ${wigInfo.catalogId} | Outfits(${catalogOutfits.length}): ${previewOut} | Backs(${catalogBack.length}): ${previewBack}`,
          'info'
        );
        return;
      }

      if (subCmd === 'setoutfit') {
        const role = controller.getPlayerAdminRole(player);
        if (!role) {
          sendCmdNotice('Access denied: Admin privileges required to change the prison uniform.', 'danger');
          return;
        }
        const requested = (args[1] ?? '').trim();
        const requestedBack = (args[2] ?? '').trim();
        if (!requested) {
          sendCmdNotice(`Usage: /${cmdName} setoutfit <OutfitGearID> [BackCoatID|none]`, 'warn');
          return;
        }
        if (isUndergarmentOutfit(requested)) {
          sendCmdNotice(`Refused: ${requested} is undergarments. Pick a real Outfit_* GearID.`, 'danger');
          return;
        }
        runtimeOutfitOverrideId = requested;
        if (requestedBack) {
          runtimeBackOverrideId = /^(none|null|off)$/i.test(requestedBack) ? null : requestedBack;
        }
        outfitGrantedAtMs.clear();
        for (const p of playerCache.values()) {
          controller.applyPrisonClothing(p);
        }
        sendCmdNotice(
          `Prison uniform set to Outfit='${resolveCatalogOutfitId(requested)}' Coat='${resolveCatalogBackId(requested) ?? 'none'}' and applied to all prisoners.`,
          'info'
        );
        return;
      }

      const result = controller.handleAdminChatCommand(player, args);
      if (result.message) {
        const alreadySentViaNotify =
          subCmd === 'status' ||
          subCmd === 'debug' ||
          subCmd === 'help' ||
          subCmd === 'outfit' ||
          subCmd === 'uniform' ||
          subCmd === 'loot' ||
          subCmd === 'chest' ||
          subCmd === 'claim' ||
          subCmd === 'potion' ||
          subCmd === 'healme' ||
          subCmd === 'wiggenweld';
        if (!alreadySentViaNotify) {
          sendCmdNotice(result.message, result.ok ? 'info' : 'danger');
        }
      }
    };

    g.Events?.on?.(
      'chatCommand',
      (playerArg: unknown, messageArg?: unknown, commandArg?: unknown, argsArg?: unknown) => {
        const msgStr = typeof messageArg === 'string' ? messageArg.trim() : '';
        const msgTokens = msgStr ? msgStr.split(/\s+/) : [];
        const cmdStr =
          typeof commandArg === 'string' && commandArg.trim().length > 0
            ? commandArg.trim()
            : (msgTokens[0] ?? '');
        let parsedArgs: string[] = [];
        if (Array.isArray(argsArg) && argsArg.length > 0) {
          parsedArgs = argsArg.map((x) => String(x));
        } else if (msgTokens.length > 1) {
          parsedArgs = msgTokens.slice(1);
        } else if (Array.isArray(commandArg)) {
          parsedArgs = commandArg.map((x) => String(x));
        }
        if (!cmdStr) return;
        handleBrCommand('chatCommand', playerArg, cmdStr, parsedArgs);
      }
    );

    // Fallback registration for direct command test harnesses
    const registerDirectCmd = (name: string) => {
      const adapter = (first: unknown, ...rest: unknown[]) => {
        const flat: string[] = [];
        for (const item of rest) {
          if (typeof item === 'string') flat.push(...item.trim().split(/\s+/).filter(Boolean));
          else if (Array.isArray(item)) flat.push(...item.map((x) => String(x)));
        }
        handleBrCommand('directCommand', first, name, flat);
      };
      try {
        g.Chat?.registerCommand?.(name, adapter);
      } catch {
        // ignore
      }
    };
    registerDirectCmd(cmdName);
    registerDirectCmd('azkaban');
    for (const shortcut of Object.keys(shortcutMap)) {
      registerDirectCmd(shortcut);
    }

    // Live Prison Uniform override from Warden Admin Console WebView
    bridge.events.onClient?.<{ gearId?: string }>(NetEvents.CLIENT_SET_OUTFIT, (player, payload) => {
      const requested = typeof payload?.gearId === 'string' ? payload.gearId.trim() : '';
      if (!requested) return;
      handleBrCommand('adminWebView', rawPlayersById.get(player.id) ?? player.id, cmdName, [
        'setoutfit',
        requested,
      ]);
    });

    // Safe Ground Guard rescue from client World.lineTrace within first 15s of Overland deployment
    bridge.events.onClient?.<{ x?: number; y?: number; z?: number; reason?: string }>(
      NetEvents.CLIENT_GROUND_SAFE_ADJUST,
      (player, payload) => {
        if (!controller.isActiveMatchParticipant(player.id)) return;
        if (controller.getMatchElapsedSec() > 15) return;
        const rx = Number(payload?.x);
        const ry = Number(payload?.y);
        const rz = Number(payload?.z);
        if (!Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rz)) return;
        if (rz < OVERLAND_ANCHOR.z - 45000 || rz > OVERLAND_ANCHOR.z + 65000) return;
        const raw = rawPlayersById.get(player.id);
        if (!raw || typeof raw.teleport !== 'function') return;
        try {
          player.setFallDamageImmune(true);
          raw.teleport(Math.round(rx), Math.round(ry), Math.round(rz), {
            snapToGround: false,
          });
          console.log(
            `[hmp-azkaban-br] Safe Ground Guard adjusted ${player.name} (${payload?.reason ?? 'ground_fix'} -> ${Math.round(rx)}, ${Math.round(ry)}, ${Math.round(rz)})`
          );
          setTimeout(() => {
            if (controller.isActiveMatchParticipant(player.id) && controller.getMatchElapsedSec() > 6) {
              player.setFallDamageImmune(false);
            }
          }, 2200);
        } catch {
          // ignore
        }
      }
    );

    // Log resolved uniform (Outfit + Back coat), potions & available catalog items at startup
    const startupUniform = resolveCatalogOutfitId(config.staging.uniformGearId);
    const startupBack = resolveCatalogBackId(config.staging.uniformGearId);
    const startupOutfits = listCatalogOutfits();
    const startupBacks = listCatalogBackPieces();
    const potionSummary = ['wiggenweld', 'edurus', 'maxima', 'invisibility', 'felix']
      .map((k) => {
        const info = resolveCatalogPotionInfo(k);
        return `${k}=${info.catalogId}(${info.matchedCatalog ? 'ok' : 'fallback'})`;
      })
      .join(', ');
    console.log(
      `[hmp-azkaban-br] Resolved Azkaban attire: Outfit='${startupUniform}' Back='${startupBack ?? 'none'}' (outfits=${startupOutfits.length}, backs=${startupBacks.length})`
    );
    console.log(`[hmp-azkaban-br] Resolved Potions: ${potionSummary}`);

    // Safety net: polls PlayerManager.getAll() every 1.5s to catch any player who finished
    // character selection even if a custom spawn resource is used.
    // IMPORTANT: Never call .unref() on this timer — ArcaneMP runs each resource in its own
    // libuv event loop and skips unref'd timers!
    activeCharacterPollTimer = setInterval(() => {
      if (controller.getState() !== MatchState.LOBBY && controller.getState() !== MatchState.COUNTDOWN) {
        return;
      }
      const livePlayers =
        g.PlayerManager?.getAll?.() ??
        g.Players?.getAll?.() ??
        Array.from(rawPlayersById.values());
      const now = Date.now();
      for (const raw of livePlayers) {
        const extracted = resolveRawPlayerArg(raw);
        if (!extracted) continue;
        const pid = String(
          extracted.id ?? extracted.guid ?? extracted.networkId ?? extracted.accountId ?? ''
        );
        if (!pid) continue;
        if (!connectedAtById.has(pid)) connectedAtById.set(pid, now);

        const alreadyQueued = queuedByActivity.get(RESOURCE_NAME)?.has(pid) ?? false;
        const alreadyStaged = controller.getStagedPrisoners().some((s) => s.player.id === pid);
        if (
          alreadyQueued ||
          alreadyStaged ||
          pendingOverlandDrop.has(pid) ||
          pendingAzkabanReturn.has(pid) ||
          controller.isManagedInMatchOrEnding(pid)
        ) {
          continue;
        }

        const resolvedChar = resolveRawCharacterId(extracted, pid);
        const stateChar =
          extracted.state?.get?.('characterId') ??
          extracted.state?.get?.('character') ??
          extracted.state?.get?.('spawned');
        const hasRealChar = resolvedChar !== `char:${pid}` || Boolean(stateChar);

        // When hmp-core is installed, never stage a player before they have selected an active character!
        if (typeof hmpCore?.characters?.active === 'function') {
          if (hasRealChar) {
            if (typeof hmpSpawn?.spawn === 'function') {
              driveHmpSpawnToAzkaban(extracted);
            } else {
              handleSpawnLikeEvent('activeCharacterDetected', extracted);
            }
          }
          continue;
        }

        const livePos = extracted.getPosition?.() ?? extracted.position;
        const spawnedInWorld =
          Boolean(livePos) &&
          (Math.abs(livePos?.x ?? 0) > 5 || Math.abs(livePos?.y ?? 0) > 5) &&
          now - (connectedAtById.get(pid) ?? now) >= 1500;

        if (hasRealChar || spawnedInWorld) {
          handleSpawnLikeEvent(
            hasRealChar ? 'activeCharacterDetected' : 'worldSpawnPositionDetected',
            extracted
          );
        }
      }
    }, 1500);

    // Official ArcaneMP playerMapTravelCompleted (+ deprecated playerMapTravelComplete) hook:
    // Confirms arrival inside real Azkaban_Dungeon (re-applies uniform & HUD), retries transient
    // post-death travel failures (status 2/4), and handles Overland match deployment drops!
    const handleMapTravelCompleted = (
      playerArg: unknown,
      requestIdArg?: unknown,
      status?: unknown,
      completion?: any
    ) => {
      const raw = resolveRawPlayerArg(playerArg);
      if (!raw) return;
      const player = wrapPlayer(raw);
      const reqId = Number(requestIdArg ?? completion?.requestId ?? 0);
      const numericStatus = Number(status ?? completion?.status ?? 0);
      const areaId = String(completion?.areaId ?? raw.location?.()?.areaId ?? '');
      const requestedMap = String(completion?.map ?? '');

      if (Number.isFinite(reqId) && reqId > 0) {
        const dedupeKey = `${player.id}:${reqId}:${numericStatus}`;
        if (handledTravelKeys.has(dedupeKey)) return;
        handledTravelKeys.add(dedupeKey);
        if (handledTravelKeys.size > 400) {
          handledTravelKeys.clear();
        }
      }

      inFlightAzkabanTravelAtById.delete(player.id);

      if (numericStatus !== 0) {
        playersInAzkaban.delete(player.id);
        console.warn(`[hmp-azkaban-br] Map travel failed for ${player.name} (status=${numericStatus}, area=${areaId}, map=${requestedMap})`);
        const pendingReturn = pendingAzkabanReturn.get(player.id);
        if (pendingReturn && numericStatus !== 3 && !/overland/i.test(requestedMap)) {
          if (pendingReturn.retryTimer) clearTimeout(pendingReturn.retryTimer);
          if (pendingReturn.attempts < 5) {
            const backoffMs = numericStatus === 1 ? 450 : 1500;
            pendingReturn.retryTimer = setTimeout(() => {
              attemptAzkabanTravel(player.id);
            }, backoffMs);
          } else {
            clearAzkabanReturnState(player.id);
          }
        }
        return;
      }

      if (/azkaban/i.test(areaId) || (/azkaban/i.test(requestedMap) && !areaId)) {
        clearAzkabanReturnState(player.id);
        deadPlayers.delete(player.id);
        playersInAzkaban.add(player.id);
        try {
          raw.setAutoRespawn?.(null);
          raw.setHealth?.('max');
          raw.setArmor?.(0);
        } catch {
          // ignore
        }
        console.log(`[hmp-azkaban-br] ${player.name} arrived in Azkaban Prison (${areaId || requestedMap})`);
        controller.applyPrisonClothing(player);
        syncPlayerSpellPolicy(player.id);
        controller.broadcastLobbyProfiles();
        controller.broadcastStagingHud();
        // Re-assert uniform & zero-spell lockout 1200ms after arrival to beat any hmp-characters/hmp-spells sync
        setTimeout(() => {
          if (!playersInAzkaban.has(player.id) || pendingOverlandDrop.has(player.id)) return;
          controller.applyPrisonClothing(player);
          syncPlayerSpellPolicy(player.id);
          controller.broadcastStagingHud();
        }, 1200);
        return;
      }

      if (/overland/i.test(areaId) || pendingOverlandDrop.has(player.id)) {
        playersInAzkaban.delete(player.id);

        // If the player was supposed to return to Azkaban (e.g. a native Overland respawn finished late),
        // immediately pull them right back to Azkaban_Dungeon instead of stranding them in Overland!
        if (pendingAzkabanReturn.has(player.id)) {
          pendingOverlandDrop.delete(player.id);
          setTimeout(() => {
            attemptAzkabanTravel(player.id);
          }, 250);
          return;
        }

        const drop = pendingOverlandDrop.get(player.id);
        if (drop) {
          pendingOverlandDrop.delete(player.id);
          if (!controller.isActiveMatchParticipant(player.id)) {
            return;
          }
          console.log(
            `[hmp-azkaban-br] ${player.name} arrived in Overland (${areaId || 'Overland'}) — snapping to random ground spawn, unlocking ${drop.broomItemId} & verifying starting potions!`
          );
          // Snap cleanly from sky down onto solid Overland terrain (never starting underground!)
          if (drop.dropEngPos && typeof raw.teleport === 'function') {
            const snapX = drop.dropEngPos.x;
            const snapY = drop.dropEngPos.y;
            const snapZ = Math.max(drop.dropEngPos.z, SAFE_SKY_SNAP_Z);
            const snapYaw = typeof drop.yaw === 'number' ? drop.yaw : 0;
            const runSkySnap = () => {
              if (!controller.isActiveMatchParticipant(player.id)) return;
              try {
                raw.teleport?.(snapX, snapY, snapZ, {
                  yaw: snapYaw,
                  snapToGround: true,
                  groundSnapDistance: 68000,
                });
              } catch {
                // ignore
              }
            };
            runSkySnap();
            // Re-snap briefly after collision streaming if player landed below safe terrain elevation
            setTimeout(() => {
              try {
                const curPos = raw.getPosition?.() ?? raw.position;
                if (!curPos || Number(curPos.z) < OVERLAND_ANCHOR.z - 16000) {
                  runSkySnap();
                }
              } catch {
                // ignore
              }
            }, 350);
          }
          const verifyArrivalLoadout = () => {
            if (!controller.isActiveMatchParticipant(player.id)) return;
            if (config.staging.enforcePrisonClothing && config.staging.lockClothingDuringMatch) {
              controller.applyPrisonClothing(player);
            }
            syncPlayerSpellPolicy(player.id);
            const targetWig = Math.max(0, Number(config.startingWiggenweldCount) || 0);
            if (targetWig > 0 && typeof raw.inventory?.list === 'function') {
              const wigInfo = resolveCatalogPotionInfo('wiggenweld');
              const rows = raw.inventory.list() ?? [];
              const held = rows
                .filter((r) => r && typeof r.itemId === 'string' && wigInfo.candidates.some((c) => c.toLowerCase() === r.itemId!.toLowerCase()))
                .reduce((sum, r) => sum + Math.max(1, Number(r.count) || 1), 0);
              if (held < targetWig) {
                bridge.inventory.grantTemporaryMatchItem(player.id, `arrival-${Date.now()}`, {
                  itemId: 'potion_wiggenweld',
                  displayName: 'Wiggenweld Potion',
                  amount: targetWig - held,
                });
              }
            }
          };
          verifyArrivalLoadout();
          setTimeout(verifyArrivalLoadout, 1200);
          if (controller.isActiveMatchParticipant(player.id)) {
            bridge.mounts.forceMountBroom(player.id, {
              broomItemId: drop.broomItemId,
              altitudeZ: drop.altitudeZ,
              allowDismountEarly: drop.allowDismountEarly,
              autoMount: false,
              alwaysAllowed: true,
            });
          }
        }
      }
    };
    g.Events?.on?.('playerMapTravelCompleted', handleMapTravelCompleted);
    g.Events?.on?.('playerMapTravelComplete', handleMapTravelCompleted);

    // Log explicit resourceStart confirmation in ArcaneMP console
    g.Events?.on?.('resourceStart', (startedName?: string) => {
      if (!startedName || startedName === RESOURCE_NAME) {
        console.log(`[hmp-azkaban-br] === READY === Commands active: /${cmdName} status | /${cmdName} outfits | /${cmdName} forcestart | /${cmdName} admin`);
      }
    });

    // Clean up intervals when ArcaneMP stops the resource
    g.Events?.on?.('resourceStop', (stoppedName?: string) => {
      if (!stoppedName || stoppedName === RESOURCE_NAME) {
        destroyBridge();
        controller.destroy();
      }
    });
  };

  const destroyBridge = () => {
    clearDementorVfxEntities();
    if (activeCharacterPollTimer) {
      clearInterval(activeCharacterPollTimer);
      activeCharacterPollTimer = null;
    }
    if (statusHttpServer) {
      try {
        statusHttpServer.close();
      } catch {
        // ignore close error
      }
      statusHttpServer = null;
    }
  };

  return { bridge, detectedModules, bindLifecycleHooks, destroyBridge, inspectRuntimeSummary };
}

let activeControllerInstance: AzkabanBreakoutController | null = null;

export function bootstrapAzkabanBreakout(
  foundations?: FoundationsBridge,
  config: AzkabanBrConfig = loadConfig()
): AzkabanBreakoutController {
  if (foundations) {
    const controller = new AzkabanBreakoutController(foundations, config);
    controller.register();
    return controller;
  }

  if (typeof getFoundations === 'function') {
    const controller = new AzkabanBreakoutController(getFoundations(), config);
    controller.register();
    return controller;
  }

  if (activeControllerInstance) {
    return activeControllerInstance;
  }

  const runtime = createArcaneMpRuntimeBridge(config);
  const controller = new AzkabanBreakoutController(runtime.bridge, config);
  controller.register();
  runtime.bindLifecycleHooks(controller);
  activeControllerInstance = controller;

  const configuredRootId = controller.getRootAdminId();
  console.log(
    `[hmp-azkaban-br] Bootstrapped ${config.displayName}! Detected Foundations imports: [${
      runtime.detectedModules.join(', ') || 'native ArcaneMP fallback'
    }] | Min/Max: ${config.minPlayers}/${config.maxPlayers} | Root Admin: ${
      configuredRootId ?? 'Unset'
    }`
  );
  if (!configuredRootId) {
    console.warn(
      `[hmp-azkaban-br] No Server Owner (Root Admin) ID configured yet. Set admin.rootAdminDiscordId in data/hmp-azkaban-br.json or the AZKABAN_ROOT_ADMIN_ID environment variable to grant Root Admin access.`
    );
  }
  console.log(`[hmp-azkaban-br] Startup surface: ${runtime.inspectRuntimeSummary()}`);
  return controller;
}

const RAW_EVENTS_GLOBAL = (globalThis as Record<string, unknown>).Events;
const HAS_ARCANEMP_RUNTIME =
  typeof RAW_EVENTS_GLOBAL === 'object'
    ? RAW_EVENTS_GLOBAL !== null
    : typeof RAW_EVENTS_GLOBAL === 'function';

if (typeof getFoundations === 'function' || HAS_ARCANEMP_RUNTIME) {
  try {
    bootstrapAzkabanBreakout();
  } catch (err) {
    console.error(`[hmp-azkaban-br] Failed to bootstrap Azkaban Breakout:`, err);
  }
}
