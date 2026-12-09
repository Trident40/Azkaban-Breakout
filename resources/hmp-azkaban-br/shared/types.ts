/**
 * Shared types and event contracts for hmp-azkaban-br (Azkaban Breakout).
 * Built for ArcaneMP Foundations (Node.js 22 / strict TypeScript).
 */

export const RESOURCE_NAME = 'hmp-azkaban-br' as const;

export type AdminRole = 'root_admin' | 'admin' | 'moderator';

export enum MatchState {
  LOBBY = 'LOBBY',
  COUNTDOWN = 'COUNTDOWN',
  DROPPING = 'DROPPING',
  ACTIVE = 'ACTIVE',
  FINISHED = 'FINISHED',
}

export type DropSpawnMode = 'broom_descent' | 'apparition_scatter' | 'cellblock_spawn';

export type DropPattern = 'flight_path' | 'drop_ring';

export type HogwartsHouse = 'Gryffindor' | 'Slytherin' | 'Ravenclaw' | 'Hufflepuff';

export type LootTier = 'common' | 'rare' | 'epic';

export type CombatPotionId = 'wiggenweld' | 'maxima' | 'edurus' | 'invisibility';

export type UnforgivableSpellName = 'Crucio' | 'Avada Kedavra';

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface StormPhaseConfig {
  phase: number;
  label: string;
  radius: number;
  waitSeconds: number;
  shrinkSeconds: number;
  damagePerSecond: number;
}

export interface SpellPoolItem {
  id: string;
  name: string;
  category: 'Control' | 'Force' | 'Damage' | 'Transfiguration';
  weight: number;
  cooldownSec: number;
}

export interface CombatPotionPoolItem {
  id: CombatPotionId;
  name: string;
  effect: string;
  weight: number;
}

export interface ArmorTierConfig {
  tier: LootTier;
  robeName: string;
  itemId: string;
  armorMin: number;
  armorMax: number;
}

export interface TierLootWeights {
  armoredRobe: number;
  combatPotion: number;
  spellScroll: number;
}

export interface EvidenceDropConfig {
  enabled: boolean;
  beamLabel: string;
  beamColorHex: string;
  announceGlobally: boolean;
  startOnStormPhase: number;
  spawnIntervalSec: number;
  maxActiveDrops: number;
  unlockChannelSec: number;
  felixFelicisChancePct: number;
  felixFelicisDurationSec: number;
  unforgivableSpells: UnforgivableSpellName[];
  unforgivableCharges: number;
  revokeAfterSingleCast: boolean;
}

export interface ActiveEvidenceBeam {
  dropId: string;
  label: string;
  position: Vector3;
  beamColorHex: string;
  status: 'active' | 'claimed';
}

export interface SpawnPointConfig extends Vector3 {
  id: string;
  label: string;
}

export interface LootChestConfig extends Vector3 {
  id: string;
  label: string;
  tier: LootTier;
}

export interface FinalCircleConfig extends Vector3 {
  id: string;
  zoneName: string;
  weight: number;
}

export interface LobbyProfileConfig {
  enabled: boolean;
  panelTitle: string;
  showOnJoinLobby: boolean;
  toggleKeybind: string;
  showHouseAndWand: boolean;
  showWantedRank: boolean;
  showCareerStats: boolean;
  showLobbyLeaderboard: boolean;
  allowReadyToggle: boolean;
}

export interface DuelingPitConfig {
  enabled: boolean;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  allowedSpells: string[];
  nonLethalAutoHeal: boolean;
  trackWarmupWins: boolean;
}

export interface BountyConfig {
  enabled: boolean;
  minEliminationsToTrigger: number;
  rewardGalleons: number;
  pingIntervalSec: number;
  pingRadiusMeters: number;
  announceGlobally: boolean;
}

export interface MatchFlightPath {
  start: Vector3;
  end: Vector3;
  headingDeg: number;
}

export interface MostWantedBountyState {
  playerId: string;
  name: string;
  eliminations: number;
  rewardGalleons: number;
  lastPingCenter: Vector3;
  searchRadiusMeters: number;
}

export interface SpectatorStatePayload {
  targetPlayerId: string;
  targetName: string;
  targetEliminations: number;
  targetHealth: number;
  allowToggleAndEarlyReturn: boolean;
}

export interface LobbyLeaderboardEntry {
  playerId: string;
  name: string;
  prisonerId: string;
  house: HogwartsHouse;
  wins: number;
  totalEliminations: number;
  warmupDuelWins: number;
  readyForMatch: boolean;
}

export interface PlayerProfilePayload {
  panelTitle: string;
  toggleKeybind: string;
  showOnJoinLobby: boolean;
  playerId: string;
  name: string;
  prisonerId: string;
  house: HogwartsHouse;
  wandDesc: string;
  wantedRank: string;
  readyForMatch: boolean;
  stats: CareerStatsMetadata;
  queuedCount: number;
  minPlayers: number;
  maxPlayers: number;
  countdownSec: number;
  duelingPitLabel: string | null;
  leaderboard: LobbyLeaderboardEntry[];
}

export interface StagingConfig {
  placeAllPlayersInAzkabanOnJoin: boolean;
  zoneName: string;
  enforcePrisonClothing: boolean;
  uniformGearId: string;
  uniformLabel: string;
  stripOuterCosmetics: boolean;
  lockClothingDuringMatch: boolean;
  pvpSafeInStaging: boolean;
  autoEnlistInQueue: boolean;
  enableLobbyMusic?: boolean;
  enableLobbySubtitles?: boolean;
  arrivalBannerText: string;
  stagingSpawns: SpawnPointConfig[];
  profileUi: LobbyProfileConfig;
  duelingPit: DuelingPitConfig;
}

export interface DeploymentConfig {
  deployInAirOnBroom: boolean;
  dropPattern: DropPattern;
  flightPathRandomAngleEachMatch: boolean;
  flightPathSpanRatio: number;
  broomItemId: string;
  broomDisplayName: string;
  dropAltitude: number;
  dropRingRadius: number;
  dropDurationSec: number;
  dismountBroomOnLanding: boolean;
  fallDamageImmuneDuringDrop: boolean;
  wandItemId: string;
  wandDisplayName: string;
  startingSpells: string[];
  wipeExistingSpells: boolean;
  disableCombatWhileAirborne: boolean;
  deploymentBannerText: string;
}

export type EliminatedHandlingMode = 'spectate_until_end' | 'immediate_azkaban_return';

export interface MatchEndConfig {
  victorySummarySec: number;
  victoryBannerTitle: string;
  showMatchLeaderboard: boolean;
  announceWinnerGlobally: boolean;
  eliminatedMode: EliminatedHandlingMode;
  allowEliminatedSpectatorToggle: boolean;
  persistMatchStats: boolean;
  grantWinnerGalleonBonus: boolean;
  winnerGalleonReward: number;
  cleanupLootAndBeams: boolean;
  wipeMatchGearAndSpells: boolean;
  returnAllToAzkaban: boolean;
  reapplyPrisonClothing: boolean;
  autoRequeueSurvivors: boolean;
  postMatchIntermissionSec: number;
}

export interface MatchPlacementEntry {
  rank: number;
  playerId: string;
  name: string;
  prisonerId: string;
  eliminations: number;
  cause: string;
}

export interface MatchVictoryPayload {
  sessionId: string;
  bannerTitle: string;
  winnerId: string | null;
  winnerName: string;
  winnerPrisonerId: string | null;
  winnerEliminations: number;
  galleonBonus: number;
  podium: MatchPlacementEntry[];
  returnCountdownSec: number;
  returnToZoneName: string;
  autoRequeue: boolean;
}

export interface CareerStatsMetadata {
  wins: number;
  matchesPlayed: number;
  totalEliminations: number;
  bestPlacement: number;
  winStreak: number;
  galleons: number;
  warmupDuelWins: number;
  bountiesClaimed: number;
  lastMatchId: string;
}

export type StormPullMode = 'weighted_anchors_with_drift' | 'full_procedural_random';

export interface StormDynamicsConfig {
  mode: StormPullMode;
  avoidRepeatingLastCircle: boolean;
  perPhaseDriftPulls: boolean;
  phasePullEccentricity: number;
  finalCenterJitterMeters: number;
  proceduralBoundsRatio: number;
  timingVariancePct: number;
  enableMovingFinalZone: boolean;
  finalZoneShiftMeters: number;
}

export interface LootRotationConfig {
  randomizeEachMatch: boolean;
  activeChestSpawnPct: number;
  shuffleChestTiersPerMatch: boolean;
  tierDistribution: {
    common: number;
    rare: number;
    epic: number;
  };
  chestPositionJitterMeters: number;
  wildBonusChestCount: number;
  rotateHotLootZone: boolean;
  hotZoneRadiusMeters: number;
  randomizeEvidenceOrder: boolean;
}

export interface MatchHotZoneInfo {
  id: string;
  label: string;
  position: Vector3;
  radius: number;
}

export interface AdminStaffEntry {
  discordId: string;
  label: string;
  role: 'admin' | 'moderator';
}

export interface AdminBanRecord {
  discordId: string;
  playerName: string;
  reason: string;
  bannedByDiscordId: string;
  bannedByName: string;
  bannedAtMs: number;
  expiresAtMs: number | null;
}

export interface AdminAuditEntry {
  id: string;
  timestampMs: number;
  actorDiscordId: string;
  actorName: string;
  actorRole: AdminRole;
  action: string;
  target: string;
  detail: string;
}

export interface AdminConfig {
  enabled: boolean;
  rootAdminDiscordId: string;
  commandPrefix: string;
  enableInGamePanel: boolean;
  adminPanelKeybind: string;
  staffMembers: AdminStaffEntry[];
  allowModeratorsForceStart: boolean;
  allowModeratorsBan: boolean;
  announceAdminActionsToStaff: boolean;
  logAuditTrail: boolean;
  protectRootAdmin: boolean;
}

export type AdminActionName =
  | 'forcestart'
  | 'skipdrop'
  | 'forceend'
  | 'nextstorm'
  | 'spawndrop'
  | 'setmin'
  | 'announce'
  | 'kick'
  | 'ban'
  | 'unban'
  | 'freeze'
  | 'mute'
  | 'heal'
  | 'slay'
  | 'revive'
  | 'tp'
  | 'bring'
  | 'givegalleons'
  | 'givespell'
  | 'resetprofile'
  | 'addstaff'
  | 'removestaff'
  | 'sync';

export interface AdminActionRequest {
  action: AdminActionName;
  target?: string;
  amount?: number;
  durationMin?: number;
  role?: 'admin' | 'moderator';
  reason?: string;
  message?: string;
  spellId?: string;
}

export interface AdminRosterPlayer {
  playerId: string;
  name: string;
  discordId: string;
  prisonerId: string;
  alive: boolean;
  health: number;
  armor: number;
  eliminations: number;
  frozen: boolean;
  muted: boolean;
  role: AdminRole | null;
}

export interface AdminStateSyncPayload {
  callerRole: AdminRole;
  callerDiscordId: string;
  rootAdminDiscordId: string;
  commandPrefix: string;
  keybind: string;
  matchState: MatchState;
  minPlayers: number;
  maxPlayers: number;
  players: AdminRosterPlayer[];
  staff: AdminStaffEntry[];
  bans: AdminBanRecord[];
  auditLog: AdminAuditEntry[];
}

export interface DiscordBotRuntimeConfig {
  enabled: boolean;
  serverDisplayName: string;
  bindHost: string;
  statusPort: number;
  statusEndpointPath: string;
  pollIntervalSec: number;
  guildId: string;
  statusChannelId: string;
  updatePresence: boolean;
  showMatchDetails: boolean;
  accentColorHex: string;
  botTokenEnvVar: string;
  statusAuthEnvVar: string;
}

export interface AzkabanBrConfig {
  resourceName: string;
  displayName: string;
  arenaName: string;
  arenaWorldExtent: number;
  staging: StagingConfig;
  deployment: DeploymentConfig;
  minPlayers: number;
  maxPlayers: number;
  lobbyCountdownSec: number;
  fullLobbyFastStartSec: number;
  cancelCountdownBelowMin: boolean;
  keepOverflowStagedForNextMatch: boolean;
  dropDurationSec: number;
  dropMode: DropSpawnMode;
  dropAltitude: number;
  lethalPvpOnlyInActive: boolean;
  failClosedPvpProtection: boolean;
  wipeSpellsOnStart: boolean;
  stormTickIntervalMs: number;
  startingWiggenweldCount: number;
  baseSpells: string[];
  stormPhases: StormPhaseConfig[];
  stormDynamics: StormDynamicsConfig;
  armorTiers: ArmorTierConfig[];
  potionTiers: Record<LootTier, CombatPotionPoolItem[]>;
  spellTiers: Record<LootTier, SpellPoolItem[]>;
  lootWeights: Record<LootTier, TierLootWeights>;
  lootRotation: LootRotationConfig;
  evidenceDrops: EvidenceDropConfig;
  bounty: BountyConfig;
  matchEnd: MatchEndConfig;
  admin: AdminConfig;
  discordBot?: DiscordBotRuntimeConfig;
  spawnPoints: SpawnPointConfig[];
  lootChests: LootChestConfig[];
  evidenceDropZones: SpawnPointConfig[];
  finalCircles: FinalCircleConfig[];
}

export interface StormRuntimeState {
  phaseIndex: number;
  phaseNumber: number;
  phaseLabel: string;
  center: Vector3;
  nextCenter: Vector3;
  currentRadius: number;
  targetRadius: number;
  damagePerSecond: number;
  isShrinking: boolean;
  secondsRemaining: number;
}

export interface PlayerStagedPayload {
  playerId: string;
  prisonerId: string;
  zoneName: string;
  cellLabel: string;
  uniformGearId: string;
  uniformLabel: string;
  uniformLocked: boolean;
  bannerText: string;
  queuedCount: number;
  minPlayers: number;
  maxPlayers: number;
  enableLobbyMusic?: boolean;
  enableLobbySubtitles?: boolean;
}

export interface PlayerDeployedPayload {
  playerId: string;
  dropPattern: DropPattern;
  flightPath: MatchFlightPath;
  broomDisplayName: string;
  wandDisplayName: string;
  startingSpells: string[];
  dropAltitude: number;
  dropDurationSec: number;
  bannerText: string;
}

export interface SingleChargeSpellState {
  name: UnforgivableSpellName;
  charges: number;
}

export interface BrHudSnapshot {
  matchId: string | null;
  state: MatchState;
  arenaName: string;
  aliveCount: number;
  totalCount: number;
  queuedCount: number;
  minPlayers: number;
  maxPlayers: number;
  countdownSec: number;
  isFastStart: boolean;
  prisonerId: string;
  uniformLabel: string;
  uniformEquipped: boolean;
  onStolenBroom: boolean;
  altitudeMeters: number;
  wandLabel: string;
  armor: number;
  maxArmor: number;
  robeLabel: string;
  felixFelicisRemainingSec: number;
  combatPotions: Record<CombatPotionId, number>;
  singleChargeSpells: SingleChargeSpellState[];
  activeEvidenceBeams: ActiveEvidenceBeam[];
  mostWanted: MostWantedBountyState | null;
  spectating: SpectatorStatePayload | null;
  storm: StormRuntimeState;
  unlockedSpells: string[];
  eliminations: number;
  outsideStorm: boolean;
  requeueCountdownSec: number;
  isAdmin?: boolean;
  enableLobbyMusic?: boolean;
  enableLobbySubtitles?: boolean;
  duelingPit?: {
    enabled: boolean;
    x: number;
    y: number;
    z: number;
    radius: number;
    label: string;
  } | null;
  nearbyInteractable?: {
    id: string;
    kind: 'chest' | 'evidence';
    label: string;
    position: Vector3;
  } | null;
  activeLootChests?: Array<{
    chestId: string;
    tier: LootTier;
    label: string;
    position: Vector3;
  }>;
  worldTransform?: {
    anchorX: number;
    anchorY: number;
    anchorZ: number;
    originX: number;
    originY: number;
    originZ: number;
    scaleCm: number;
    zScaleCm: number;
  };
}

export interface KillFeedNotice {
  killerName: string;
  victimName: string;
  cause: string;
  isStorm: boolean;
  timestampMs: number;
}

/**
 * Foundations core event channels reused by hmp-azkaban-br.
 */
export const FoundationsEvents = {
  CORE_CHARACTER_LOADED: 'hmp-core:characterLoaded',
  CORE_CHARACTER_UNLOADED: 'hmp-core:characterUnloaded',
  CHARACTER_APPEARANCE_APPLIED: 'hmp-characters:appearanceApplied',
  ACTIVITIES_QUEUE_UPDATED: 'hmp-activities:queueUpdated',
  ACTIVITIES_PLAYER_LEFT_QUEUE: 'hmp-activities:playerLeftQueue',
  MOUNTS_PLAYER_LANDED: 'hmp-mounts:playerLanded',
  SPELLS_SPELL_CAST: 'hmp-spells:spellCast',
  PVP_PLAYER_DAMAGED: 'hmp-pvp:playerDamaged',
  PVP_PLAYER_ELIMINATED: 'hmp-pvp:playerEliminated',
} as const;

export const NetEvents = {
  PLAYER_STAGED: 'hmp-azkaban-br:player:staged',
  PROFILE_SYNC: 'hmp-azkaban-br:profile:sync',
  PROFILE_READY_TOGGLE: 'hmp-azkaban-br:profile:readyToggle',
  PLAYER_DEPLOYED: 'hmp-azkaban-br:player:deployed',
  HUD_SYNC: 'hmp-azkaban-br:hud:sync',
  EVIDENCE_BEAM_SPAWNED: 'hmp-azkaban-br:evidence:spawned',
  EVIDENCE_BEAM_CLAIMED: 'hmp-azkaban-br:evidence:claimed',
  KILL_FEED: 'hmp-azkaban-br:feed:kill',
  SPELL_UNLOCKED: 'hmp-azkaban-br:spell:unlocked',
  LOOT_CLAIMED: 'hmp-azkaban-br:loot:claimed',
  SPECTATOR_CYCLE: 'hmp-azkaban-br:spectator:cycle',
  RETURN_TO_AZKABAN_EARLY: 'hmp-azkaban-br:spectator:returnEarly',
  MATCH_VICTORY: 'hmp-azkaban-br:match:victory',
  MATCH_REQUEUE: 'hmp-azkaban-br:match:requeue',
  ADMIN_ACTION: 'hmp-azkaban-br:admin:action',
  ADMIN_STATE_SYNC: 'hmp-azkaban-br:admin:stateSync',
  ADMIN_NOTIFY: 'hmp-azkaban-br:admin:notify',
  CLIENT_NOTIFY: 'hmp-azkaban-br:client:notify',
  BROOM_MOUNT: 'hmp-azkaban-br:broom:mount',
  BROOM_DISMOUNT: 'hmp-azkaban-br:broom:dismount',
  BROOM_LANDED: 'hmp-azkaban-br:broom:landed',
  SPELLS_POLICY: 'hmp-azkaban-br:spells:policy',
  CLIENT_SPELL_CAST: 'hmp-azkaban-br:spells:cast',
  CLIENT_REQUEST_PROFILE: 'hmp-azkaban-br:client:requestProfile',
  CLIENT_REQUEST_ADMIN: 'hmp-azkaban-br:client:requestAdmin',
  CLIENT_INTERACT_LOOT: 'hmp-azkaban-br:client:interactLoot',
  CLIENT_CONSUME_POTION: 'hmp-azkaban-br:client:consumePotion',
  CLIENT_REQUEST_STAGE: 'hmp-azkaban-br:client:requestStage',
  CLIENT_REQUEST_OUTFIT: 'hmp-azkaban-br:client:requestOutfit',
  CLIENT_SET_OUTFIT: 'hmp-azkaban-br:client:setOutfit',
  CLIENT_GROUND_SAFE_ADJUST: 'hmp-azkaban-br:client:groundSafeAdjust',
} as const;
