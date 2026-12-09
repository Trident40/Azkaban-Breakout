/**
 * Sandboxed V8 client script for hmp-azkaban-br (Azkaban Breakout).
 * Self-contained classic script (zero import/export statements) so compiled
 * dist/client/index.js executes cleanly inside ArcaneMP's V8 client runtime.
 */

interface ClientVec3 {
  x: number;
  y: number;
  z: number;
}

interface WorldTransform {
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  originX: number;
  originY: number;
  originZ: number;
  scaleCm: number;
  zScaleCm: number;
}

interface ActiveEvidenceBeam {
  dropId: string;
  label: string;
  position: ClientVec3;
  beamColorHex: string;
  status: 'active' | 'claimed';
}

interface StormRuntimeState {
  phaseNumber: number;
  phaseLabel: string;
  center: ClientVec3;
  nextCenter: ClientVec3;
  currentRadius: number;
  targetRadius: number;
  isShrinking: boolean;
  secondsRemaining: number;
  damagePerSecond: number;
}

interface MostWantedBountyState {
  playerId: string;
  name: string;
  eliminations: number;
  rewardGalleons: number;
  lastPingCenter: ClientVec3;
  searchRadiusMeters: number;
}

interface NearbyInteractable {
  id: string;
  kind: 'chest' | 'evidence';
  tier?: 'common' | 'rare' | 'epic' | 'evidence';
  distM?: number;
  label: string;
  position: ClientVec3;
}

interface ActiveLootChest {
  chestId: string;
  tier: 'common' | 'rare' | 'epic';
  label: string;
  position: ClientVec3;
}

interface DuelingPitState {
  enabled: boolean;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
}

interface BrHudSnapshot {
  state: string;
  arenaName: string;
  prisonerId: string;
  uniformEquipped: boolean;
  uniformLabel: string;
  wandLabel: string;
  armor: number;
  maxArmor: number;
  robeLabel: string;
  felixFelicisRemainingSec: number;
  combatPotions: Record<string, number>;
  singleChargeSpells: Array<{ name: string; charges: number }>;
  activeEvidenceBeams: ActiveEvidenceBeam[];
  mostWanted: MostWantedBountyState | null;
  spectating: {
    targetPlayerId: string;
    targetName: string;
    targetEliminations: number;
    targetHealth: number;
    allowToggleAndEarlyReturn: boolean;
  } | null;
  onStolenBroom: boolean;
  altitudeMeters: number;
  queuedCount: number;
  minPlayers: number;
  maxPlayers: number;
  aliveCount: number;
  totalCount: number;
  countdownSec: number;
  requeueCountdownSec: number;
  isFastStart: boolean;
  storm: StormRuntimeState;
  unlockedSpells: string[];
  eliminations: number;
  outsideStorm: boolean;
  isAdmin?: boolean;
  enableLobbyMusic?: boolean;
  enableLobbySubtitles?: boolean;
  duelingPit?: DuelingPitState | null;
  nearbyInteractable?: NearbyInteractable | null;
  activeLootChests?: ActiveLootChest[];
  worldTransform?: WorldTransform;
}

interface FeedEntry {
  text: string;
  tone: string;
  at: number;
}

(() => {
  const RESOURCE = 'hmp-azkaban-br';
  const UI_URL = `fw://resources/${RESOURCE}/ui/index.html`;
  const PROFILE_KEY: string = 'p';
  const ADMIN_KEY: string = 'f9';
  const BLIP_PREFIX = `${RESOURCE}:`;

  const NET = {
    PLAYER_STAGED: `${RESOURCE}:player:staged`,
    PROFILE_SYNC: `${RESOURCE}:profile:sync`,
    PROFILE_READY_TOGGLE: `${RESOURCE}:profile:readyToggle`,
    PLAYER_DEPLOYED: `${RESOURCE}:player:deployed`,
    HUD_SYNC: `${RESOURCE}:hud:sync`,
    EVIDENCE_BEAM_CLAIMED: `${RESOURCE}:evidence:claimed`,
    LOOT_CLAIMED: `${RESOURCE}:loot:claimed`,
    KILL_FEED: `${RESOURCE}:feed:kill`,
    SPECTATOR_CYCLE: `${RESOURCE}:spectator:cycle`,
    RETURN_TO_AZKABAN_EARLY: `${RESOURCE}:spectator:returnEarly`,
    MATCH_VICTORY: `${RESOURCE}:match:victory`,
    MATCH_REQUEUE: `${RESOURCE}:match:requeue`,
    ADMIN_ACTION: `${RESOURCE}:admin:action`,
    ADMIN_STATE_SYNC: `${RESOURCE}:admin:stateSync`,
    ADMIN_NOTIFY: `${RESOURCE}:admin:notify`,
    CLIENT_NOTIFY: `${RESOURCE}:client:notify`,
    BROOM_MOUNT: `${RESOURCE}:broom:mount`,
    BROOM_DISMOUNT: `${RESOURCE}:broom:dismount`,
    BROOM_LANDED: `${RESOURCE}:broom:landed`,
    SPELLS_POLICY: `${RESOURCE}:spells:policy`,
    CLIENT_SPELL_CAST: `${RESOURCE}:spells:cast`,
    CLIENT_REQUEST_PROFILE: `${RESOURCE}:client:requestProfile`,
    CLIENT_REQUEST_ADMIN: `${RESOURCE}:client:requestAdmin`,
    CLIENT_INTERACT_LOOT: `${RESOURCE}:client:interactLoot`,
    CLIENT_CONSUME_POTION: `${RESOURCE}:client:consumePotion`,
    CLIENT_REQUEST_STAGE: `${RESOURCE}:client:requestStage`,
    CLIENT_REQUEST_OUTFIT: `${RESOURCE}:client:requestOutfit`,
    CLIENT_SET_OUTFIT: `${RESOURCE}:client:setOutfit`,
    CLIENT_GROUND_SAFE_ADJUST: `${RESOURCE}:client:groundSafeAdjust`,
  } as const;

  const g = globalThis as Record<string, any>;

  const DEFAULT_TRANSFORM: WorldTransform = {
    anchorX: 366784,
    anchorY: -461527,
    anchorZ: -82610,
    originX: -1865,
    originY: -1855,
    originZ: 66,
    scaleCm: 26,
    zScaleCm: 80,
  };

  let worldTransform: WorldTransform = { ...DEFAULT_TRANSFORM };
  let webViewId: number | null = null;
  let webViewReady = false;
  let openModal: 'profile' | 'admin' | null = null;

  let latestHud: BrHudSnapshot | null = null;
  let latestProfile: Record<string, unknown> | null = null;
  let latestAdmin: Record<string, unknown> | null = null;
  let latestAdminNotice: { ok: boolean; message: string } | null = null;
  let latestVictory: Record<string, unknown> | null = null;
  let bannerText = '';
  let lastShrinkingPhase = 0;
  let trackingAllPlayers = true;
  let activePromptKey: string | null = null;
  let clientNearbyInteractable: NearbyInteractable | null = null;
  let inActiveMatch = false;
  let inAzkabanStaging = false;
  let lobbyMusicEnabled = true;
  let lobbySubtitlesEnabled = true;
  let latestSpellPolicy: {
    unlocked: string[];
    slottable: string[];
    revoked: string[];
    bonusLoadouts: number;
    castingLocked: boolean;
  } | null = null;
  let spellPolicyReapplyTimer: ReturnType<typeof setTimeout> | null = null;

  const BASELINE_NON_DIAMOND_SPELLS = new Set<string>([
    'Spell_Protego',
    'Spell_Stupefy',
    'Spell_AimMode',
  ]);

  const feedBuffer: FeedEntry[] = [];
  const pendingWebEvents: Array<{ event: string; payload: Record<string, unknown> }> = [];
  const activeBlipKeys = new Set<string>();
  const activeShapeKeys = new Set<string>();
  let broomMountRetryTimer: ReturnType<typeof setInterval> | null = null;
  let broomLandingWatchTimer: ReturnType<typeof setInterval> | null = null;
  let groundSafeGuardTimer: ReturnType<typeof setInterval> | null = null;
  let lootProximityTimer: ReturnType<typeof setInterval> | null = null;
  let compassTelemetryTimer: ReturnType<typeof setInterval> | null = null;
  let stormWeatherActive = false;
  let stormChillTier = 0;
  let activeBroomItemId = 'BroomDarkWizard1';
  let lastLootToastAt = 0;
  let prevElimCount = 0;
  let prevUnlockedSpellCount = 0;
  let prevArmorValue = 0;
  let prevRobeLabel = '';
  const announcedBeamIds = new Set<string>();

  function setStormWeatherOverride(outside: boolean): void {
    if (stormWeatherActive === outside) return;
    stormWeatherActive = outside;
    try {
      if (outside) {
        try {
          g.World?.setLocalOverride?.({
            weather: 'StormyLarge_01',
            fogDensity: 0.042,
            fogColor: { r: 0.07, g: 0.1, b: 0.22 },
          });
        } catch {
          g.World?.setLocalOverride?.({ weather: 'StormyLarge_01' });
        }
      } else {
        g.World?.clearLocalOverride?.();
      }
    } catch {
      // ignore optional World local override API
    }
  }

  function setStormChillPostProcess(tier: 0 | 1 | 2): void {
    if (stormChillTier === tier) return;
    stormChillTier = tier;
    try {
      if (tier === 0) {
        g.Camera?.removePostProcess?.('azkaban-dementor-chill', 0.8);
      } else if (typeof g.Camera?.setPostProcess === 'function') {
        g.Camera.setPostProcess('azkaban-dementor-chill', {
          settings: {
            ColorSaturation: tier === 2 ? 0.38 : 0.7,
            SceneColorTint: tier === 2 ? { r: 0.64, g: 0.72, b: 1.0 } : { r: 0.84, g: 0.88, b: 1.0 },
            VignetteIntensity: tier === 2 ? 0.88 : 0.52,
          },
          weight: tier === 2 ? 0.72 : 0.32,
          fade: 0.9,
        });
      }
    } catch {
      // ignore optional Camera post-process API
    }
  }

  function resolveTerrainZ(x: number, y: number, fallbackZ: number): number {
    if (typeof g.World?.lineTrace !== 'function') return fallbackZ;
    try {
      const hit = g.World.lineTrace(
        { x, y, z: fallbackZ + 35000 },
        { x, y, z: fallbackZ - 35000 },
        { objectTypes: ['worldStatic', 'shallowWater', 'deepWater'] }
      );
      if (hit && !hit.startPenetrating && typeof hit.location?.z === 'number') {
        return Math.round(hit.location.z);
      }
    } catch {
      // ignore trace error when chunk is not yet loaded
    }
    return fallbackZ;
  }

  function parsePayload<T>(raw: unknown): T {
    if (typeof raw === 'string' && raw.trim().length > 0) {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return raw as unknown as T;
      }
    }
    return raw as T;
  }

  function emitServer(eventName: string, payload?: unknown): void {
    try {
      const serialized =
        payload !== undefined && typeof payload !== 'string'
          ? JSON.stringify(payload)
          : payload;
      g.Events?.emitServer?.(eventName, serialized);
    } catch {
      // ignore
    }
  }

  function toWorldCm(pos: ClientVec3): ClientVec3 {
    const t = worldTransform;
    return {
      x: Math.round(t.anchorX + (pos.x - t.originX) * t.scaleCm),
      y: Math.round(t.anchorY - (pos.y - t.originY) * t.scaleCm),
      z: pos.z > t.originZ ? Math.round(t.anchorZ + (pos.z - t.originZ) * t.zScaleCm) : t.anchorZ,
    };
  }

  function toBlipRadiusMeters(logicalRadius: number): number {
    return Math.max(8, Math.round((logicalRadius * worldTransform.scaleCm) / 100));
  }

  function toShapeRadiusCm(logicalRadius: number): number {
    return Math.max(600, Math.round(logicalRadius * worldTransform.scaleCm));
  }

  function pushFeed(text: string, tone: string): void {
    feedBuffer.unshift({ text, tone, at: Date.now() });
    if (feedBuffer.length > 6) feedBuffer.pop();
    syncWebView();
  }

  function emitWebEvent(eventName: string, payload: Record<string, unknown>): void {
    if (webViewId === null || !webViewReady) {
      if (eventName === 'azkaban:notify' || eventName === 'azkaban:stinger' || eventName === 'azkaban:toast') {
        pendingWebEvents.push({ event: eventName, payload });
        if (pendingWebEvents.length > 6) pendingWebEvents.shift();
      }
      return;
    }
    try {
      g.Web?.emit?.(webViewId, eventName, payload);
    } catch {
      // ignore
    }
  }

  function normalizeHeading(deg: number): number {
    return ((deg % 360) + 360) % 360;
  }

  function computeHeadingDeg(fromX: number, fromY: number, toX: number, toY: number): number {
    const yawDeg = (Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI;
    return normalizeHeading(yawDeg + 90);
  }

  function emitCompassTelemetry(): void {
    if (webViewId === null || !webViewReady || !latestHud) return;
    let camYaw = 0;
    try {
      const cap = g.Camera?.capture?.();
      if (cap && typeof cap.rotation?.yaw === 'number') {
        camYaw = cap.rotation.yaw;
      } else {
        const rot = g.LocalPlayer?.getRotation?.();
        if (rot && typeof rot.yaw === 'number') {
          camYaw = rot.yaw;
        }
      }
    } catch {
      // ignore
    }
    const heading = normalizeHeading(camYaw + 90);

    let lp: ClientVec3 | null = null;
    try {
      const rawPos = g.LocalPlayer?.getPosition?.();
      if (rawPos && typeof rawPos.x === 'number' && typeof rawPos.y === 'number') {
        lp = { x: rawPos.x, y: rawPos.y, z: typeof rawPos.z === 'number' ? rawPos.z : worldTransform.anchorZ };
      }
    } catch {
      // ignore
    }

    let broomMounted = Boolean(latestHud.onStolenBroom);
    try {
      if (typeof g.Broom?.mounted === 'function') {
        broomMounted = Boolean(g.Broom.mounted());
      }
    } catch {
      // ignore
    }

    const inMatch = latestHud.state === 'ACTIVE' || latestHud.state === 'DROPPING';
    let safeZone: { heading: number; distM: number; toEdgeM: number; inside: boolean } | null = null;
    const markers: Array<{ id: string; kind: string; heading: number; distM: number; label: string }> = [];

    if (inMatch && lp) {
      const st = latestHud.storm;
      const targetCenter = latestHud.outsideStorm ? st.center : st.nextCenter;
      const targetCm = toWorldCm(targetCenter);
      const centerCm = toWorldCm(st.center);
      const distToSafeCm = Math.hypot(targetCm.x - lp.x, targetCm.y - lp.y);
      const distToCurrCm = Math.hypot(centerCm.x - lp.x, centerCm.y - lp.y);
      const currRadiusCm = toShapeRadiusCm(st.currentRadius);
      const distInsideEdgeM = Math.max(0, Math.round((currRadiusCm - distToCurrCm) / 100));
      const edgeProximity = latestHud.outsideStorm
        ? 1
        : distInsideEdgeM <= 65
          ? Math.round((1 - distInsideEdgeM / 65) * 100) / 100
          : 0;
      safeZone = {
        heading: Math.round(computeHeadingDeg(lp.x, lp.y, targetCm.x, targetCm.y)),
        distM: Math.round(distToSafeCm / 100),
        toEdgeM: Math.max(0, Math.round((distToCurrCm - currRadiusCm) / 100)),
        inside: !latestHud.outsideStorm,
      };
      // Attach stormEdgeProximity on safeZone for HUD Dementor fog blending
      (safeZone as Record<string, unknown>).edgeProximity = edgeProximity;
      setStormChillPostProcess(latestHud.outsideStorm ? 2 : edgeProximity >= 0.45 ? 1 : 0);

      // Active Gold Evidence Beams (always shown on compass!)
      for (const beam of latestHud.activeEvidenceBeams || []) {
        if (beam.status !== 'active') continue;
        const bCm = toWorldCm(beam.position);
        markers.push({
          id: beam.dropId,
          kind: 'evidence',
          heading: Math.round(computeHeadingDeg(lp.x, lp.y, bCm.x, bCm.y)),
          distM: Math.round(Math.hypot(bCm.x - lp.x, bCm.y - lp.y) / 100),
          label: beam.label,
        });
      }

      // Most Wanted Bounty direction
      if (latestHud.mostWanted) {
        const mwCm = toWorldCm(latestHud.mostWanted.lastPingCenter);
        markers.push({
          id: 'bounty',
          kind: 'bounty',
          heading: Math.round(computeHeadingDeg(lp.x, lp.y, mwCm.x, mwCm.y)),
          distM: Math.round(Math.hypot(mwCm.x - lp.x, mwCm.y - lp.y) / 100),
          label: latestHud.mostWanted.name,
        });
      }

      // Nearest 6 unopened Loot Chests within 180m
      const chestCandidates = (latestHud.activeLootChests || [])
        .map((ch) => {
          const cm = toWorldCm(ch.position);
          const distCm = Math.hypot(cm.x - lp!.x, cm.y - lp!.y);
          return { ch, cm, distCm };
        })
        .filter((x) => x.distCm <= 18000)
        .sort((a, b) => a.distCm - b.distCm)
        .slice(0, 6);

      for (const item of chestCandidates) {
        markers.push({
          id: item.ch.chestId,
          kind: item.ch.tier,
          heading: Math.round(computeHeadingDeg(lp.x, lp.y, item.cm.x, item.cm.y)),
          distM: Math.round(item.distCm / 100),
          label: item.ch.label,
        });
      }
    }

    emitWebEvent('azkaban:compass', {
      heading: Math.round(heading * 10) / 10,
      broomMounted,
      broomAllowed: inMatch,
      safeZone,
      markers,
    });
  }

  function syncWebView(): void {
    if (webViewId === null || !webViewReady) return;
    try {
      const effectiveHud = latestHud
        ? {
            ...latestHud,
            nearbyInteractable: clientNearbyInteractable ?? latestHud.nearbyInteractable ?? null,
          }
        : null;
      g.Web?.emit?.(webViewId, 'azkaban:state', {
        hud: effectiveHud,
        profile: latestProfile,
        admin: latestAdmin,
        adminNotice: latestAdminNotice,
        victory: latestVictory,
        bannerText,
        feed: feedBuffer.slice(0, 5),
        openModal,
        inAzkabanStaging,
      });
    } catch {
      // ignore
    }
  }

  function setModal(next: 'profile' | 'admin' | null): void {
    openModal = next;
    if (webViewId !== null) {
      try {
        g.Web?.focusView?.(webViewId, next !== null);
      } catch {
        // ignore
      }
    }
    syncWebView();
  }

  function ensureWebView(): void {
    if (webViewId !== null) return;
    if (typeof g.Web?.createView !== 'function') return;
    try {
      const vid = g.Web.createView(UI_URL, {
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        zIndex: 10,
        visible: true,
        focus: false,
      });
      webViewId = vid;
      g.Web.on(vid, 'azkaban:ready', () => {
        webViewReady = true;
        syncWebView();
        emitWebEvent('azkaban:stagingAudio', {
          active: inAzkabanStaging && lobbyMusicEnabled,
          musicEnabled: lobbyMusicEnabled,
          subtitlesEnabled: lobbySubtitlesEnabled,
        });
        while (pendingWebEvents.length > 0) {
          const item = pendingWebEvents.shift();
          if (item) emitWebEvent(item.event, item.payload);
        }
      });
      g.Web.on(vid, 'azkaban:blur', () => {
        setModal(null);
      });
      g.Web.on(vid, 'azkaban:action', (rawAction: unknown) => {
        const act = parsePayload<Record<string, any>>(rawAction);
        if (!act || typeof act.type !== 'string') return;
        switch (act.type) {
          case 'toggleReady':
            emitServer(NET.PROFILE_READY_TOGGLE, {});
            break;
          case 'requestStage':
            emitServer(NET.CLIENT_REQUEST_STAGE, {});
            break;
          case 'requestOutfit':
            emitServer(NET.CLIENT_REQUEST_OUTFIT, {});
            break;
          case 'setOutfit':
            if (typeof act.gearId === 'string' && act.gearId.trim()) {
              emitServer(NET.CLIENT_SET_OUTFIT, { gearId: act.gearId.trim() });
            }
            break;
          case 'consumePotion':
            emitServer(NET.CLIENT_CONSUME_POTION, { potionId: act.potionId || 'wiggenweld' });
            break;
          case 'specCycle':
            emitServer(NET.SPECTATOR_CYCLE, { direction: act.direction === -1 ? -1 : 1 });
            break;
          case 'specReturn':
            emitServer(NET.RETURN_TO_AZKABAN_EARLY, {});
            break;
          case 'adminAction':
            if (act.req && typeof act.req === 'object') {
              emitServer(NET.ADMIN_ACTION, act.req);
            }
            break;
        }
      });
    } catch {
      webViewId = null;
    }
  }

  function setBlipCircle(key: string, pos: ClientVec3, radiusLogical: number, pulse: boolean): void {
    if (typeof g.Blips?.setCircle !== 'function') return;
    try {
      const fullKey = BLIP_PREFIX + key;
      const cm = toWorldCm(pos);
      g.Blips.setCircle(fullKey, cm.x, cm.y, cm.z, toBlipRadiusMeters(radiusLogical));
      g.Blips.pulseCircle?.(fullKey, pulse);
      activeBlipKeys.add(fullKey);
    } catch {
      // ignore
    }
  }

  function setBlipMarker(key: string, pos: ClientVec3, label: string): void {
    if (typeof g.Blips?.setMarker !== 'function') return;
    try {
      const fullKey = BLIP_PREFIX + key;
      const cm = toWorldCm(pos);
      g.Blips.setMarker(fullKey, cm.x, cm.y, cm.z, undefined, label.slice(0, 120));
      activeBlipKeys.add(fullKey);
    } catch {
      // ignore
    }
  }

  function clearOwnedBlips(prefix?: string): void {
    const matchPrefix = prefix ? BLIP_PREFIX + prefix : BLIP_PREFIX;
    for (const key of Array.from(activeBlipKeys)) {
      if (!key.startsWith(matchPrefix)) continue;
      try {
        g.Blips?.remove?.(key);
      } catch {
        // ignore
      }
      activeBlipKeys.delete(key);
    }
  }

  function setPlayerBlipTracking(showAll: boolean): void {
    if (trackingAllPlayers === showAll) return;
    trackingAllPlayers = showAll;
    try {
      g.Blips?.trackAllPlayers?.(showAll);
    } catch {
      // ignore
    }
  }

  function upsertShape(key: string, spec: Record<string, unknown>): void {
    if (typeof g.Shapes?.create !== 'function') return;
    try {
      g.Shapes.create(key, spec);
      activeShapeKeys.add(key);
    } catch {
      // ignore
    }
  }

  function clearOwnedShapes(prefix?: string): void {
    if (!prefix && typeof g.Shapes?.destroyAll === 'function') {
      try {
        g.Shapes.destroyAll();
      } catch {
        // ignore
      }
      activeShapeKeys.clear();
      return;
    }
    for (const key of Array.from(activeShapeKeys)) {
      if (prefix && !key.startsWith(prefix)) continue;
      try {
        g.Shapes?.destroy?.(key);
      } catch {
        // ignore
      }
      activeShapeKeys.delete(key);
    }
  }

  function sync3dWorldVisuals(hud: BrHudSnapshot): void {
    if (hud.worldTransform) {
      worldTransform = hud.worldTransform;
    }

    const inMatch = hud.state === 'ACTIVE' || hud.state === 'DROPPING';
    setPlayerBlipTracking(!inMatch);

    if (inMatch) {
      clearOwnedShapes('duel-pit');
      const st = hud.storm;
      const isNewShrink = st.isShrinking && st.phaseNumber !== lastShrinkingPhase;
      if (isNewShrink) {
        lastShrinkingPhase = st.phaseNumber;
        pushFeed(`Dementor Storm Phase ${st.phaseNumber} is closing!`, 'storm');
        emitWebEvent('azkaban:stinger', {
          kind: 'storm',
          eyebrow: 'DEMENTOR STORM ADVANCING',
          title: `PHASE ${st.phaseNumber} CLOSING`,
          subtitle: `Safe radius contracting to ${Math.round(st.targetRadius)}m · ${st.damagePerSecond} HP/s in fog`,
        });
      }

      // 1. Native Hogwarts Legacy Minimap & World Map safe zone circles
      setBlipCircle('safe-zone', st.center, st.currentRadius, st.isShrinking);
      setBlipCircle('next-zone', st.nextCenter, st.targetRadius, false);

      // 2. Full-Height Fortnite-Style Translucent Dementor Storm Wall (ground-to-sky dual-layer cylinders!)
      //    Extends 280m underground up to 670m high so it slices cleanly across every mountain & valley
      //    instead of floating as a flat ring in the sky. Faces render on BOTH sides!
      const stormCm = toWorldCm(st.center);
      const stormRadiusCm = toShapeRadiusCm(st.currentRadius);
      const stormBaseZ = stormCm.z - 28000;
      const stormWallHeightCm = 95000;

      // Remove legacy flat ring if present
      if (activeShapeKeys.has('storm-ring')) {
        try { g.Shapes?.destroy?.('storm-ring'); } catch {}
        activeShapeKeys.delete('storm-ring');
      }

      upsertShape('storm-wall-inner', {
        type: 'cylinder',
        center: { x: stormCm.x, y: stormCm.y, z: stormBaseZ },
        radius: stormRadiusCm,
        height: stormWallHeightCm,
        segments: 96,
        thickness: 24,
        color: st.isShrinking
          ? { r: 0.78, g: 0.36, b: 2.8, a: 0.96 }
          : { r: 0.48, g: 0.28, b: 1.95, a: 0.86 },
        fill: st.isShrinking
          ? { r: 0.56, g: 0.16, b: 1.95, a: 0.38 }
          : { r: 0.36, g: 0.14, b: 1.48, a: 0.28 },
      });

      upsertShape('storm-wall-outer', {
        type: 'cylinder',
        center: { x: stormCm.x, y: stormCm.y, z: stormBaseZ },
        radius: stormRadiusCm + 650,
        height: stormWallHeightCm,
        segments: 72,
        color: null,
        fill: st.isShrinking
          ? { r: 0.22, g: 0.06, b: 0.95, a: 0.24 }
          : { r: 0.14, g: 0.05, b: 0.72, a: 0.18 },
      });

      // Soft Next Safe Zone preview guide cylinder so players can sight the next circle across the Highlands
      const nextRadiusCm = toShapeRadiusCm(st.targetRadius);
      if (nextRadiusCm < stormRadiusCm - 500) {
        const nextCm = toWorldCm(st.nextCenter);
        upsertShape('storm-next-guide', {
          type: 'cylinder',
          center: { x: nextCm.x, y: nextCm.y, z: stormBaseZ },
          radius: nextRadiusCm,
          height: 65000,
          segments: 72,
          thickness: 10,
          color: { r: 1.4, g: 1.18, b: 0.58, a: 0.36 },
          fill: { r: 1.25, g: 1.02, b: 0.45, a: 0.045 },
        });
      } else {
        clearOwnedShapes('storm-next-guide');
      }

      // Dynamic Thunderstorm Sky when player steps outside the Dementor Storm wall!
      setStormWeatherOverride(Boolean(hud.outsideStorm));
      if (hud.outsideStorm) {
        setStormChillPostProcess(2);
      }

      // 3. Ministry Evidence Drops: Native Compass Markers + 3D HDR Gold Sky-Beams + Sculpted Gold Trunk
      const currentBeamIds = new Set<string>();
      for (const beam of hud.activeEvidenceBeams || []) {
        if (beam.status !== 'active') continue;
        currentBeamIds.add(beam.dropId);
        setBlipMarker(`beam:${beam.dropId}`, beam.position, beam.label);
        const beamCm = toWorldCm(beam.position);
        const beamGroundZ = resolveTerrainZ(beamCm.x, beamCm.y, beamCm.z);
        upsertShape(`beam:${beam.dropId}`, {
          type: 'cylinder',
          center: { x: beamCm.x, y: beamCm.y, z: beamGroundZ - 200 },
          radius: 165,
          height: 45000,
          thickness: 16,
          color: { r: 2.4, g: 1.72, b: 0.42, a: 0.96 },
          fill: { r: 1.9, g: 1.32, b: 0.30, a: 0.28 },
        });
        upsertShape(`beam-box:${beam.dropId}`, {
          type: 'box',
          center: { x: beamCm.x, y: beamCm.y, z: beamGroundZ + 46 },
          size: { x: 150, y: 96, z: 86 },
          thickness: 12,
          color: { r: 2.5, g: 1.85, b: 0.48, a: 0.98 },
          fill: { r: 1.85, g: 1.25, b: 0.22, a: 0.58 },
        });
        upsertShape(`beam-ring:${beam.dropId}`, {
          type: 'ring',
          center: { x: beamCm.x, y: beamCm.y, z: beamGroundZ + 18 },
          radius: 265,
          thickness: 18,
          color: { r: 2.35, g: 1.65, b: 0.38, a: 0.95 },
          fill: { r: 1.8, g: 1.24, b: 0.28, a: 0.24 },
          ground: true,
        });
      }
      for (const shapeKey of Array.from(activeShapeKeys)) {
        if (shapeKey.startsWith('beam:') && !currentBeamIds.has(shapeKey.slice(5))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        } else if (shapeKey.startsWith('beam-box:') && !currentBeamIds.has(shapeKey.slice(9))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        } else if (shapeKey.startsWith('beam-ring:') && !currentBeamIds.has(shapeKey.slice(10))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        }
      }
      for (const blipKey of Array.from(activeBlipKeys)) {
        const prefix = BLIP_PREFIX + 'beam:';
        if (blipKey.startsWith(prefix) && !currentBeamIds.has(blipKey.slice(prefix.length))) {
          try { g.Blips?.remove?.(blipKey); } catch {}
          activeBlipKeys.delete(blipKey);
        }
      }

      // 4. Sculpted 4-Part Ground-Snapped 3D Arcane Loot Caches (Glowing Trunk + Floating Relic Orb + Runic Ring + Tier Beacon)
      const currentLootIds = new Set<string>();
      const currentLootBlipIds = new Set<string>();
      const rawChests = Array.isArray(hud.activeLootChests) ? hud.activeLootChests : [];
      let localPosCm: ClientVec3 | null = null;
      try {
        const lp = g.LocalPlayer?.getPosition?.();
        if (lp && typeof lp.x === 'number' && typeof lp.y === 'number') {
          localPosCm = { x: lp.x, y: lp.y, z: typeof lp.z === 'number' ? lp.z : worldTransform.anchorZ };
        }
      } catch {
        // ignore
      }
      const sortedChests = [...rawChests].sort((a, b) => {
        if (!localPosCm) return 0;
        const ac = toWorldCm(a.position);
        const bc = toWorldCm(b.position);
        return (
          Math.hypot(ac.x - localPosCm.x, ac.y - localPosCm.y) -
          Math.hypot(bc.x - localPosCm.x, bc.y - localPosCm.y)
        );
      });

      sortedChests.slice(0, 22).forEach((chest, idx) => {
        const cm = toWorldCm(chest.position);
        if (localPosCm && Math.hypot(cm.x - localPosCm.x, cm.y - localPosCm.y) > 48000) {
          return;
        }
        currentLootIds.add(chest.chestId);
        const groundZ = resolveTerrainZ(cm.x, cm.y, localPosCm ? localPosCm.z : cm.z);
        const groundedCm = { x: cm.x, y: cm.y, z: groundZ };

        const ringColor =
          chest.tier === 'epic'
            ? { r: 2.35, g: 1.68, b: 0.36, a: 0.98 }
            : chest.tier === 'rare'
              ? { r: 0.36, g: 1.48, b: 2.35, a: 0.96 }
              : { r: 0.34, g: 1.95, b: 1.05, a: 0.94 };
        const fillColor =
          chest.tier === 'epic'
            ? { r: 1.9, g: 1.32, b: 0.24, a: 0.28 }
            : chest.tier === 'rare'
              ? { r: 0.24, g: 1.05, b: 1.9, a: 0.26 }
              : { r: 0.22, g: 1.45, b: 0.78, a: 0.22 };
        const coreFill =
          chest.tier === 'epic'
            ? { r: 1.65, g: 1.12, b: 0.18, a: 0.62 }
            : chest.tier === 'rare'
              ? { r: 0.18, g: 0.85, b: 1.65, a: 0.56 }
              : { r: 0.16, g: 1.18, b: 0.62, a: 0.52 };
        const beaconHeight = chest.tier === 'epic' ? 1850 : chest.tier === 'rare' ? 1250 : 850;

        // 4a. Runic Activation Ground Circle
        upsertShape(`loot-ring:${chest.chestId}`, {
          type: 'ring',
          center: { x: groundedCm.x, y: groundedCm.y, z: groundedCm.z + 16 },
          radius: 175,
          thickness: 14,
          color: ringColor,
          fill: fillColor,
          ground: true,
        });
        // 4b. Sculpted 3D Glowing Arcane Chest Core
        upsertShape(`loot-box:${chest.chestId}`, {
          type: 'box',
          center: { x: groundedCm.x, y: groundedCm.y, z: groundedCm.z + 36 },
          size: { x: 115, y: 74, z: 66 },
          thickness: 10,
          color: ringColor,
          fill: coreFill,
        });
        // 4c. Luminous Floating Relic Orb above the Chest
        upsertShape(`loot-orb:${chest.chestId}`, {
          type: 'sphere',
          center: { x: groundedCm.x, y: groundedCm.y, z: groundedCm.z + 132 },
          radius: 30,
          segments: 16,
          thickness: 6,
          color: ringColor,
          fill: coreFill,
        });
        // 4d. Tier-Scaled Translucent Sky Beacon Pillar
        upsertShape(`loot-pillar:${chest.chestId}`, {
          type: 'cylinder',
          center: { x: groundedCm.x, y: groundedCm.y, z: groundedCm.z - 60 },
          radius: 24,
          height: beaconHeight,
          thickness: 6,
          color: ringColor,
          fill: fillColor,
          ground: true,
        });
        if (idx < 10) {
          currentLootBlipIds.add(chest.chestId);
          setBlipMarker(`loot:${chest.chestId}`, chest.position, chest.label);
        }
      });

      for (const shapeKey of Array.from(activeShapeKeys)) {
        if (shapeKey.startsWith('loot-ring:') && !currentLootIds.has(shapeKey.slice(10))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        } else if (shapeKey.startsWith('loot-pillar:') && !currentLootIds.has(shapeKey.slice(12))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        } else if (shapeKey.startsWith('loot-box:') && !currentLootIds.has(shapeKey.slice(9))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        } else if (shapeKey.startsWith('loot-orb:') && !currentLootIds.has(shapeKey.slice(9))) {
          try { g.Shapes?.destroy?.(shapeKey); } catch {}
          activeShapeKeys.delete(shapeKey);
        }
      }
      for (const blipKey of Array.from(activeBlipKeys)) {
        const prefix = BLIP_PREFIX + 'loot:';
        if (blipKey.startsWith(prefix) && !currentLootBlipIds.has(blipKey.slice(prefix.length))) {
          try { g.Blips?.remove?.(blipKey); } catch {}
          activeBlipKeys.delete(blipKey);
        }
      }

      // 5. Most Wanted Crimson Search Circle
      if (hud.mostWanted) {
        setBlipCircle('most-wanted', hud.mostWanted.lastPingCenter, hud.mostWanted.searchRadiusMeters, true);
      } else {
        clearOwnedBlips('most-wanted');
      }

      // 6. Hide default ArcaneMP 3D prompt — our bespoke diegetic AAA [F] Loot Card owns interaction display!
      if (activePromptKey !== null) {
        try { g.Hud?.hidePrompt?.(); } catch {}
        activePromptKey = null;
      }
    } else {
      // Staging / Lobby: clear battle shapes/blips & storm weather, render glowing gold Dueling Pit ring
      setStormWeatherOverride(false);
      setStormChillPostProcess(0);
      clearOwnedBlips();
      clearOwnedShapes('storm-');
      clearOwnedShapes('beam:');
      clearOwnedShapes('beam-box:');
      clearOwnedShapes('beam-ring:');
      clearOwnedShapes('loot-ring:');
      clearOwnedShapes('loot-pillar:');
      clearOwnedShapes('loot-box:');
      clearOwnedShapes('loot-orb:');
      clientNearbyInteractable = null;
      if (activePromptKey !== null) {
        try { g.Hud?.hidePrompt?.(); } catch {}
        activePromptKey = null;
      }
      if (hud.duelingPit && hud.duelingPit.enabled) {
        const pitCm = toWorldCm({ x: hud.duelingPit.x, y: hud.duelingPit.y, z: hud.duelingPit.z });
        upsertShape('duel-pit', {
          type: 'ring',
          center: pitCm,
          radius: toShapeRadiusCm(hud.duelingPit.radius),
          thickness: 14,
          color: { r: 1.55, g: 1.12, b: 0.35, a: 0.88 },
          fill: { r: 0.9, g: 0.62, b: 0.16, a: 0.08 },
          ground: true,
        });
      }
    }
  }

  function updateLootProximity(): void {
    const hud = latestHud;
    if (!hud || hud.state !== 'ACTIVE') {
      if (clientNearbyInteractable !== null) {
        clientNearbyInteractable = null;
        if (activePromptKey !== null) {
          try { g.Hud?.hidePrompt?.(); } catch {}
          activePromptKey = null;
        }
        syncWebView();
      }
      return;
    }

    let lp: ClientVec3 | null = null;
    try {
      const rawPos = g.LocalPlayer?.getPosition?.();
      if (rawPos && typeof rawPos.x === 'number' && typeof rawPos.y === 'number') {
        lp = { x: rawPos.x, y: rawPos.y, z: typeof rawPos.z === 'number' ? rawPos.z : worldTransform.anchorZ };
      }
    } catch {
      // ignore
    }
    if (!lp) return;

    let best: NearbyInteractable | null = null;
    let bestDistCm = 520; // 5.2m 2D horizontal activation radius for ground-snapped 3D loot markers

    for (const beam of hud.activeEvidenceBeams || []) {
      if (beam.status !== 'active') continue;
      const cm = toWorldCm(beam.position);
      const d = Math.hypot(lp.x - cm.x, lp.y - cm.y);
      if (d <= 680 && d < bestDistCm + 180) {
        bestDistCm = d;
        best = {
          id: beam.dropId,
          kind: 'evidence',
          tier: 'evidence',
          distM: Math.max(1, Math.round(d / 100)),
          label: `Claim ${beam.label}`,
          position: beam.position,
        };
      }
    }

    if (!best) {
      for (const chest of hud.activeLootChests || []) {
        const cm = toWorldCm(chest.position);
        const d = Math.hypot(lp.x - cm.x, lp.y - cm.y);
        if (d < bestDistCm) {
          bestDistCm = d;
          best = {
            id: chest.chestId,
            kind: 'chest',
            tier: chest.tier,
            distM: Math.max(1, Math.round(d / 100)),
            label: `Loot ${chest.label}`,
            position: chest.position,
          };
        }
      }
    }

    const prevId = clientNearbyInteractable?.id ?? null;
    const nextId = best?.id ?? null;
    clientNearbyInteractable = best;

    if (prevId !== nextId) {
      syncWebView();
    }
  }

  function clearBroomTimers(): void {
    if (broomMountRetryTimer) {
      clearInterval(broomMountRetryTimer);
      broomMountRetryTimer = null;
    }
    if (broomLandingWatchTimer) {
      clearInterval(broomLandingWatchTimer);
      broomLandingWatchTimer = null;
    }
    if (groundSafeGuardTimer) {
      clearInterval(groundSafeGuardTimer);
      groundSafeGuardTimer = null;
    }
  }

  function startSafeGroundGuard(): void {
    if (groundSafeGuardTimer) {
      clearInterval(groundSafeGuardTimer);
      groundSafeGuardTimer = null;
    }
    if (typeof g.World?.lineTrace !== 'function') return;
    let ticks = 0;
    let rescuedCount = 0;

    const traceDryGroundAt = (x: number, y: number, refZ: number): { z: number; x: number; y: number } | null => {
      try {
        const topZ = Math.max(refZ + 28000, worldTransform.anchorZ + 42000);
        const botZ = worldTransform.anchorZ - 55000;
        const hit = g.World.lineTrace(
          { x, y, z: topZ },
          { x, y, z: botZ },
          { objectTypes: ['worldStatic', 'shallowWater', 'deepWater'] }
        );
        if (!hit || hit.startPenetrating || typeof hit.location?.z !== 'number') return null;
        const objType = String(hit.objectType ?? '').toLowerCase();
        if (objType.includes('water')) return null;
        return { x, y, z: Math.round(hit.location.z) };
      } catch {
        return null;
      }
    };

    const runCheck = () => {
      ticks += 1;
      if (!inActiveMatch || ticks > 18 || rescuedCount >= 3) {
        if (groundSafeGuardTimer) {
          clearInterval(groundSafeGuardTimer);
          groundSafeGuardTimer = null;
        }
        return;
      }
      try {
        if (g.Broom?.mounted?.()) return;
        const lp = g.LocalPlayer?.getPosition?.();
        if (!lp || typeof lp.x !== 'number' || typeof lp.y !== 'number' || typeof lp.z !== 'number') return;

        // Probe directly below feet (+240cm down to -650cm) to verify solid floor vs buried/void
        const floorHit = g.World.lineTrace(
          { x: lp.x, y: lp.y, z: lp.z + 240 },
          { x: lp.x, y: lp.y, z: lp.z - 650 },
          { objectTypes: ['worldStatic', 'shallowWater', 'deepWater'] }
        );
        const floorType = String(floorHit?.objectType ?? '').toLowerCase();
        const overWater = floorType.includes('water');
        const noFloor = !floorHit || typeof floorHit.location?.z !== 'number';
        const penetratingFloor = Boolean(floorHit?.startPenetrating);
        const fellInVoid = lp.z < worldTransform.anchorZ - 26000;

        // Also check sky-down surface at current XY
        const skyDry = traceDryGroundAt(lp.x, lp.y, lp.z);
        const buriedUnderTerrain =
          Boolean(skyDry) && skyDry!.z > lp.z + 120 && (noFloor || penetratingFloor || fellInVoid);

        if (!overWater && !noFloor && !penetratingFloor && !fellInVoid && !buriedUnderTerrain) {
          // Player is standing cleanly on solid dry terrain!
          return;
        }

        // Unsafe spawn detected! Prefer dry terrain right above/below current XY, or spiral outward to dry ground
        let targetSpot: { x: number; y: number; z: number } | null =
          !overWater && skyDry ? skyDry : null;

        if (!targetSpot) {
          for (const radiusCm of [2500, 5500, 9500, 14500]) {
            for (let a = 0; a < 8; a++) {
              const rad = (a * Math.PI) / 4;
              const cand = traceDryGroundAt(
                Math.round(lp.x + Math.cos(rad) * radiusCm),
                Math.round(lp.y + Math.sin(rad) * radiusCm),
                lp.z
              );
              if (cand) {
                targetSpot = cand;
                break;
              }
            }
            if (targetSpot) break;
          }
        }

        if (targetSpot) {
          rescuedCount += 1;
          const safeZ = targetSpot.z + 155;
          const reason = overWater
            ? 'water_rescue'
            : penetratingFloor
              ? 'terrain_clip_rescue'
              : 'underground_rescue';
          try {
            g.LocalPlayer?.setPosition?.(targetSpot.x, targetSpot.y, safeZ);
            g.LocalPlayer?.teleport?.(targetSpot.x, targetSpot.y, safeZ);
          } catch {}
          emitServer(NET.CLIENT_GROUND_SAFE_ADJUST, {
            x: targetSpot.x,
            y: targetSpot.y,
            z: safeZ,
            reason,
          });
        }
      } catch {
        // ignore trace errors while world chunks settle
      }
    };

    groundSafeGuardTimer = setInterval(runCheck, 380);
  }

  function cinematicFadeIn(durationSec = 0.85): void {
    try {
      g.Camera?.fade?.({
        from: 1,
        to: 0,
        duration: durationSec,
        hold: false,
        fadeAudio: false,
      });
    } catch {
      // ignore
    }
  }

  function initClient(): void {
    ensureWebView();

    // 1. Keybinds (guides/User interface/keys-and-menus.md)
    //    NEVER bind 'tab' so Hogwarts Legacy's native TAB Tool Wheel & Broom summoning always work!
    try {
      const safeProfileKey = PROFILE_KEY === 'tab' ? 'p' : PROFILE_KEY;
      g.Key?.bind?.(safeProfileKey, 'down', () => {
        if (openModal === 'profile') {
          setModal(null);
        } else {
          emitServer(NET.CLIENT_REQUEST_PROFILE, {});
          setModal('profile');
        }
      });
      g.Key?.bind?.(ADMIN_KEY, 'down', () => {
        if (openModal === 'admin') {
          setModal(null);
        } else {
          emitServer(NET.CLIENT_REQUEST_ADMIN, {});
        }
      });
      g.Key?.bind?.('f', 'down', () => {
        if (openModal !== null) return;
        const target = clientNearbyInteractable ?? latestHud?.nearbyInteractable;
        if (target && latestHud?.state === 'ACTIVE') {
          emitServer(NET.CLIENT_INTERACT_LOOT, {
            id: target.id,
            kind: target.kind,
          });
        }
      });
      // Quick-toggle Broom hotkey [B] during Active Match (in addition to native TAB Tool Wheel!)
      g.Key?.bind?.('b', 'down', () => {
        if (openModal !== null || !inActiveMatch) return;
        try {
          const broomApi = g.Broom;
          if (!broomApi) return;
          if (broomApi.mounted?.()) {
            broomApi.dismount?.(false);
          } else {
            broomApi.setAllowed?.(true);
            broomApi.setForceLand?.(false);
            if (typeof broomApi.isEquipped === 'function' && !broomApi.isEquipped()) {
              broomApi.equip?.(activeBroomItemId);
            }
            broomApi.mount?.();
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore optional Key global
    }

    // 2. Automatically satisfy Foundations hmp-spawn ("WHERE WOULD YOU LIKE TO SPAWN")
    //    CRITICAL: Never auto-select Azkaban if player is launching into, spectating, or finishing Overland!
    g.Events?.on?.('hmp-spawn:open', (rawPayload: unknown) => {
      if (inActiveMatch || latestVictory || latestHud?.spectating) return;
      try {
        const data = parsePayload<{
          locations?: Array<{ key?: string }>;
          defaultLocation?: string;
        }>(rawPayload);
        const locs = Array.isArray(data?.locations) ? data.locations : [];
        const chosenKey = locs.some((l) => l?.key === 'azkaban')
          ? 'azkaban'
          : data?.defaultLocation || locs[0]?.key || 'hogwarts';
        emitServer('hmp-spawn:select', { key: chosenKey });
      } catch {
        emitServer('hmp-spawn:select', { key: 'azkaban' });
      }
    });

    // 3. Official 3-arg Spells.setPolicy(unlockIds, bonusLoadouts, relockIds) + 16-slot Loadout Wipe
    //    + ArcaneMP v1.16.0 Casting/Aim Holds & Spells.fizzle lockout in Azkaban lobby & when eliminated!
    //    Protego (Q), Stupefy (hold Q), and AimMode/Basic Cast (LMB) stay unlocked during match
    //    WITHOUT filling the 4-slot spell diamond — only looted Spell Scrolls enter the diamond!
    let activeCastHoldHandle: any = null;
    let activeAimHoldHandle: any = null;

    const syncNativeCastAimHolds = (locked: boolean) => {
      try {
        if (locked) {
          if (!activeCastHoldHandle) {
            if (typeof g.Spells?.holdCasting === 'function') {
              activeCastHoldHandle = g.Spells.holdCasting('azkaban-br-lock') ?? true;
            } else if (typeof g.LocalPlayer?.holdCasting === 'function') {
              activeCastHoldHandle = g.LocalPlayer.holdCasting('azkaban-br-lock') ?? true;
            }
          }
          if (!activeAimHoldHandle) {
            if (typeof g.Spells?.holdAim === 'function') {
              activeAimHoldHandle = g.Spells.holdAim('azkaban-br-lock') ?? true;
            } else if (typeof g.LocalPlayer?.holdAim === 'function') {
              activeAimHoldHandle = g.LocalPlayer.holdAim('azkaban-br-lock') ?? true;
            }
          }
          g.Spells?.setCastingHold?.('azkaban-br-lock', true);
          g.Spells?.setAimHold?.('azkaban-br-lock', true);
        } else {
          if (activeCastHoldHandle) {
            if (typeof activeCastHoldHandle === 'function') {
              activeCastHoldHandle();
            } else if (typeof activeCastHoldHandle?.release === 'function') {
              activeCastHoldHandle.release();
            } else {
              g.Spells?.releaseCastingHold?.(activeCastHoldHandle);
              g.LocalPlayer?.releaseCastingHold?.(activeCastHoldHandle);
            }
            activeCastHoldHandle = null;
          }
          if (activeAimHoldHandle) {
            if (typeof activeAimHoldHandle === 'function') {
              activeAimHoldHandle();
            } else if (typeof activeAimHoldHandle?.release === 'function') {
              activeAimHoldHandle.release();
            } else {
              g.Spells?.releaseAimHold?.(activeAimHoldHandle);
              g.LocalPlayer?.releaseAimHold?.(activeAimHoldHandle);
            }
            activeAimHoldHandle = null;
          }
          g.Spells?.setCastingHold?.('azkaban-br-lock', false);
          g.Spells?.setAimHold?.('azkaban-br-lock', false);
        }
      } catch {
        // ignore optional v1.16.0 hold API variations
      }
    };

    const applySpellPolicy = (policy: {
      unlocked: string[];
      slottable: string[];
      revoked: string[];
      bonusLoadouts: number;
      castingLocked: boolean;
    }) => {
      try {
        if (typeof g.Spells?.setPolicy === 'function') {
          g.Spells.setPolicy(policy.unlocked, policy.bonusLoadouts, policy.revoked);
        }
        if (typeof g.Spells?.setLoadoutSlot === 'function') {
          const diamondSpells = policy.slottable.filter((id) => !BASELINE_NON_DIAMOND_SPELLS.has(id));
          for (let loadout = 0; loadout < 4; loadout++) {
            for (let slot = 0; slot < 4; slot++) {
              const lockId = diamondSpells[loadout * 4 + slot];
              const spellName = lockId ? lockId.replace(/^Spell_/, '') : null;
              g.Spells.setLoadoutSlot(slot, spellName, loadout, false);
            }
          }
        }
        syncNativeCastAimHolds(policy.castingLocked);
        g.LocalPlayer?.setCastingEnabled?.(!policy.castingLocked);
        g.LocalPlayer?.setAimEnabled?.(!policy.castingLocked);
      } catch {
        // ignore optional Spells/LocalPlayer global
      }
    };

    const scheduleSpellPolicyReapply = (delayMs: number) => {
      if (spellPolicyReapplyTimer) {
        clearTimeout(spellPolicyReapplyTimer);
        spellPolicyReapplyTimer = null;
      }
      spellPolicyReapplyTimer = setTimeout(() => {
        spellPolicyReapplyTimer = null;
        if (latestSpellPolicy) {
          applySpellPolicy(latestSpellPolicy);
        }
      }, delayMs);
    };

    g.Events?.on?.(NET.SPELLS_POLICY, (raw: unknown) => {
      const policy = parsePayload<{
        unlocked?: string[];
        slottable?: string[];
        revoked?: string[];
        bonusLoadouts?: number;
        castingLocked?: boolean;
      }>(raw);
      if (!policy || !Array.isArray(policy.unlocked)) return;
      const slottable = Array.isArray(policy.slottable)
        ? policy.slottable
        : policy.unlocked.filter((id) => !BASELINE_NON_DIAMOND_SPELLS.has(id));
      latestSpellPolicy = {
        unlocked: policy.unlocked,
        slottable,
        revoked: Array.isArray(policy.revoked) ? policy.revoked : [],
        bonusLoadouts: typeof policy.bonusLoadouts === 'number' ? policy.bonusLoadouts : 0,
        castingLocked:
          typeof policy.castingLocked === 'boolean'
            ? policy.castingLocked
            : policy.unlocked.length === 0,
      };
      applySpellPolicy(latestSpellPolicy);
      // Re-apply after 1500ms so hmp-spells or map-load restoration can never overwrite our policy
      scheduleSpellPolicyReapply(1500);
    });

    // Defend against hmp-spells / map-load re-unlocking spells asynchronously
    for (const ev of ['loadingFinished', 'worldReady', 'hmp-spells:sync', 'hmp-spells:policy']) {
      g.Events?.on?.(ev, () => {
        if (latestSpellPolicy) {
          scheduleSpellPolicyReapply(250);
        }
      });
    }

    // Forward spellCast to server for single-charge Unforgivables revocation
    // AND immediately fizzle any stray cast attempted while castingLocked (lobby/eliminated) via v1.16.0 Spells.fizzle!
    g.Events?.on?.('spellCast', (ev: unknown) => {
      if (latestSpellPolicy?.castingLocked) {
        try {
          g.Spells?.fizzle?.();
        } catch {
          // ignore optional v1.16.0 Spells.fizzle
        }
        applySpellPolicy(latestSpellPolicy);
        return;
      }
      const spellId =
        typeof ev === 'string'
          ? ev
          : (ev as Record<string, any>)?.spellId ?? (ev as Record<string, any>)?.spellName;
      if (typeof spellId === 'string' && spellId.length > 0) {
        emitServer(NET.CLIENT_SPELL_CAST, { spellId });
      }
    });

    // 4. Always-On Match Broom Access (random ground spawn — mount/dismount anytime!)
    g.Events?.on?.(NET.BROOM_MOUNT, (raw: unknown) => {
      const payload = parsePayload<{
        broomItemId?: string;
        autoMount?: boolean;
        alwaysAllowed?: boolean;
      }>(raw);
      clearBroomTimers();
      const broomId = payload?.broomItemId || 'BroomDarkWizard1';
      activeBroomItemId = broomId;
      const autoMount = Boolean(payload?.autoMount ?? false);
      const broomApi = g.Broom;
      if (!broomApi) return;

      const ensureBroomEquipped = (): boolean => {
        try {
          broomApi.setAllowed?.(true);
          broomApi.setForceLand?.(false);
          const alreadyEquipped =
            typeof broomApi.isEquipped === 'function' ? Boolean(broomApi.isEquipped()) : false;
          if (!alreadyEquipped) {
            broomApi.equip?.(broomId);
          }
          if (autoMount && !broomApi.mounted?.()) {
            broomApi.mount?.();
          }
          return typeof broomApi.isEquipped === 'function' ? Boolean(broomApi.isEquipped()) : true;
        } catch {
          return false;
        }
      };

      const readyNow = ensureBroomEquipped();
      if (!readyNow || autoMount) {
        let attempts = 0;
        broomMountRetryTimer = setInterval(() => {
          attempts += 1;
          const ok = ensureBroomEquipped();
          if ((ok && !autoMount) || (autoMount && broomApi.mounted?.()) || attempts >= 12) {
            if (broomMountRetryTimer) {
              clearInterval(broomMountRetryTimer);
              broomMountRetryTimer = null;
            }
          }
        }, 350);
      }
    });

    g.Events?.on?.(NET.BROOM_DISMOUNT, (raw: unknown) => {
      const payload = parsePayload<{ instant?: boolean; lockBroom?: boolean }>(raw);
      clearBroomTimers();
      try {
        g.Broom?.dismount?.(Boolean(payload?.instant ?? true));
        if (payload?.lockBroom) {
          g.Broom?.setAllowed?.(false);
        }
      } catch {
        // ignore
      }
    });

    // 5. Core Gamemode State Events -> WebView + 3D World
    g.Events?.on?.(NET.PLAYER_STAGED, (raw: unknown) => {
      const payload = parsePayload<Record<string, any>>(raw);
      if (!payload) return;
      inActiveMatch = false;
      inAzkabanStaging = true;
      ensureWebView();
      latestVictory = null;
      lastShrinkingPhase = 0;
      clientNearbyInteractable = null;
      if (activePromptKey !== null) {
        try { g.Hud?.hidePrompt?.(); } catch {}
        activePromptKey = null;
      }
      setStormWeatherOverride(false);
      setStormChillPostProcess(0);
      clearBroomTimers();
      clearOwnedBlips();
      clearOwnedShapes('storm-');
      clearOwnedShapes('beam:');
      clearOwnedShapes('beam-box:');
      clearOwnedShapes('beam-ring:');
      clearOwnedShapes('loot-ring:');
      clearOwnedShapes('loot-pillar:');
      clearOwnedShapes('loot-box:');
      clearOwnedShapes('loot-orb:');
      setPlayerBlipTracking(true);
      bannerText = String(payload.bannerText || '');
      if (typeof payload.enableLobbyMusic === 'boolean') {
        lobbyMusicEnabled = payload.enableLobbyMusic;
      }
      if (typeof payload.enableLobbySubtitles === 'boolean') {
        lobbySubtitlesEnabled = payload.enableLobbySubtitles;
      }
      syncWebView();
      emitWebEvent('azkaban:stagingAudio', {
        active: lobbyMusicEnabled,
        musicEnabled: lobbyMusicEnabled,
        subtitlesEnabled: lobbySubtitlesEnabled,
      });
      try {
        g.Broom?.dismount?.(true);
        g.Broom?.setAllowed?.(false);
      } catch {}
      cinematicFadeIn(0.75);
      prevElimCount = 0;
      prevUnlockedSpellCount = 0;
      prevArmorValue = 0;
      prevRobeLabel = '';
      announcedBeamIds.clear();
      pushFeed(`Staged in ${payload.zoneName} (${payload.cellLabel} · ${payload.prisonerId})`, 'system');
      emitWebEvent('azkaban:stinger', {
        kind: 'staged',
        eyebrow: 'AZKABAN FORTRESS · STAGING',
        title: 'REMANDED TO AZKABAN',
        subtitle: `${payload.cellLabel || 'Cell Block'} · Prisoner ${payload.prisonerId || 'AZK-0001'}`,
      });
    });

    g.Events?.on?.(NET.PLAYER_DEPLOYED, (raw: unknown) => {
      const payload = parsePayload<Record<string, any>>(raw);
      if (!payload) return;
      inActiveMatch = true;
      inAzkabanStaging = false;
      ensureWebView();
      latestVictory = null;
      syncWebView();
      emitWebEvent('azkaban:stagingAudio', {
        active: false,
        musicEnabled: lobbyMusicEnabled,
        subtitlesEnabled: lobbySubtitlesEnabled,
      });
      prevElimCount = 0;
      prevUnlockedSpellCount = 0;
      prevArmorValue = 0;
      prevRobeLabel = '';
      announcedBeamIds.clear();
      bannerText = String(payload.bannerText || '');
      if (openModal === 'profile') setModal(null);
      cinematicFadeIn(0.95);
      pushFeed(String(payload.bannerText || 'Breakout initiated!'), 'evidence');
      emitWebEvent('azkaban:stinger', {
        kind: 'deploy',
        eyebrow: 'AZKABAN BREAKOUT · SOLO SURVIVAL',
        title: 'BREAKOUT INITIATED',
        subtitle: 'Broom unlocked · Protego [Q] & Basic Cast active · Loot 3D markers [F]',
      });
      startSafeGroundGuard();
    });

    g.Events?.on?.(NET.HUD_SYNC, (raw: unknown) => {
      const snapshot = parsePayload<BrHudSnapshot>(raw);
      if (!snapshot || typeof snapshot !== 'object') return;
      const nowActive = snapshot.state === 'DROPPING' || snapshot.state === 'ACTIVE';
      inActiveMatch = nowActive;
      let audioPrefChanged = false;
      if (typeof snapshot.enableLobbyMusic === 'boolean' && snapshot.enableLobbyMusic !== lobbyMusicEnabled) {
        lobbyMusicEnabled = snapshot.enableLobbyMusic;
        audioPrefChanged = true;
      }
      if (
        typeof snapshot.enableLobbySubtitles === 'boolean' &&
        snapshot.enableLobbySubtitles !== lobbySubtitlesEnabled
      ) {
        lobbySubtitlesEnabled = snapshot.enableLobbySubtitles;
        audioPrefChanged = true;
      }
      const nextStaging =
        (snapshot.state === 'LOBBY' || snapshot.state === 'COUNTDOWN') &&
        !snapshot.spectating &&
        !latestVictory;
      if (nextStaging !== inAzkabanStaging || audioPrefChanged) {
        inAzkabanStaging = nextStaging;
        emitWebEvent('azkaban:stagingAudio', {
          active: inAzkabanStaging && lobbyMusicEnabled,
          musicEnabled: lobbyMusicEnabled,
          subtitlesEnabled: lobbySubtitlesEnabled,
        });
      }
      ensureWebView();

      if (nowActive && latestHud && (latestHud.state === 'ACTIVE' || latestHud.state === 'DROPPING')) {
        // Detect new elimination
        if (snapshot.eliminations > prevElimCount) {
          emitWebEvent('azkaban:stinger', {
            kind: 'elim',
            eyebrow: 'DUEL VICTORY',
            title: 'WIZARD ELIMINATED',
            subtitle: `Match Eliminations: ${snapshot.eliminations}`,
          });
        }
        // Fallback detectors when HUD_SYNC updates without prior LOOT_CLAIMED packet
        const recentStructuredToast = Date.now() - lastLootToastAt < 1500;
        const currSpells = Array.isArray(snapshot.unlockedSpells) ? snapshot.unlockedSpells : [];
        if (!recentStructuredToast && currSpells.length > prevUnlockedSpellCount) {
          const newest = currSpells[currSpells.length - 1] || 'Spell Scroll';
          const isUnforgivable = /avada|crucio|imperio/i.test(newest);
          emitWebEvent('azkaban:toast', {
            itemKind: 'spell',
            rarity: isUnforgivable ? 'unforgivable' : 'epic',
            tierLabel: isUnforgivable ? 'UNFORGIVABLE' : 'SPELL SCROLL',
            category: isUnforgivable ? 'UNFORGIVABLE CURSE' : 'SPELL SCROLL UNLOCKED',
            title: newest,
            detail: 'Bound to your Spell Diamond',
          });
        }
        if (!recentStructuredToast && snapshot.armor > prevArmorValue && snapshot.robeLabel && snapshot.robeLabel !== prevRobeLabel) {
          emitWebEvent('azkaban:toast', {
            itemKind: 'armor',
            rarity: snapshot.maxArmor >= 100 ? 'epic' : 'rare',
            tierLabel: snapshot.maxArmor >= 100 ? 'EPIC' : 'RARE',
            category: 'ARMORED ROBE EQUIPPED',
            title: snapshot.robeLabel,
            detail: `${Math.round(snapshot.armor)} / ${Math.round(snapshot.maxArmor)} Shield Capacity`,
          });
        }
        // Detect newly dropped Gold Evidence Sky-Beam
        for (const beam of snapshot.activeEvidenceBeams || []) {
          if (beam.status === 'active' && !announcedBeamIds.has(beam.dropId)) {
            announcedBeamIds.add(beam.dropId);
            emitWebEvent('azkaban:stinger', {
              kind: 'evidence',
              eyebrow: 'MINISTRY EVIDENCE DROP',
              title: beam.label.toUpperCase(),
              subtitle: 'Follow the Gold Sky-Beam & Top Compass Marker',
            });
          }
        }
      }

      prevElimCount = snapshot.eliminations || 0;
      prevUnlockedSpellCount = Array.isArray(snapshot.unlockedSpells) ? snapshot.unlockedSpells.length : 0;
      prevArmorValue = snapshot.armor || 0;
      prevRobeLabel = snapshot.robeLabel || '';

      latestHud = snapshot;
      if (snapshot.state === 'ACTIVE' && openModal === 'profile') {
        setModal(null);
      }
      sync3dWorldVisuals(snapshot);
      syncWebView();
    });

    g.Events?.on?.(NET.LOOT_CLAIMED, (raw: unknown) => {
      const loot = parsePayload<{
        kind?: string;
        tier?: string;
        tierLabel?: string;
        category?: string;
        itemName?: string;
        statLine?: string;
      }>(raw);
      if (!loot || !loot.itemName) return;
      lastLootToastAt = Date.now();
      emitWebEvent('azkaban:toast', {
        itemKind: loot.kind || 'spell',
        rarity: loot.tier || 'common',
        tierLabel: loot.tierLabel || String(loot.tier || 'COMMON').toUpperCase(),
        category: loot.category || 'LOOT ACQUIRED',
        title: loot.itemName,
        detail: loot.statLine || 'Added to combat loadout',
      });
      pushFeed(`Looted ${loot.itemName} (${loot.tierLabel || 'LOOT'})`, loot.kind === 'evidence' ? 'evidence' : 'loot');
    });

    g.Events?.on?.(NET.EVIDENCE_BEAM_CLAIMED, (raw: unknown) => {
      const ev = parsePayload<{ claimedBy?: string; rewards?: string[] }>(raw);
      if (!ev || !ev.claimedBy) return;
      pushFeed(`${ev.claimedBy} secured a Ministry Evidence Trunk!`, 'evidence');
    });

    g.Events?.on?.(NET.PROFILE_SYNC, (raw: unknown) => {
      const profile = parsePayload<Record<string, unknown>>(raw);
      if (!profile || typeof profile !== 'object') return;
      ensureWebView();
      latestProfile = profile;
      syncWebView();
    });

    g.Events?.on?.(NET.KILL_FEED, (raw: unknown) => {
      const notice = parsePayload<{
        killerName?: string;
        victimName?: string;
        cause?: string;
        isStorm?: boolean;
      }>(raw);
      if (!notice) return;
      const text = notice.killerName
        ? `${notice.killerName} eliminated ${notice.victimName} (${notice.cause || 'Spell'})`
        : `${notice.victimName} fell to ${notice.cause || 'Dementor Storm'}`;
      pushFeed(text, notice.isStorm ? 'storm' : 'elim');
    });

    g.Events?.on?.(NET.CLIENT_NOTIFY, (raw: unknown) => {
      const n = parsePayload<{
        message?: string;
        tone?: string;
        category?: string;
        title?: string;
      }>(raw);
      if (!n || typeof n.message !== 'string') return;
      ensureWebView();
      const tone = n.tone || 'info';
      // Skip generic chest notify duplicate if a structured LOOT_CLAIMED card just fired
      if (Date.now() - lastLootToastAt < 1200 && /^(Equipped|Looted|Unlocked|Evidence Trunk Secured)/i.test(n.message)) {
        return;
      }
      emitWebEvent('azkaban:notify', {
        message: n.message,
        tone,
        category: n.category || (tone === 'danger' ? 'COMBAT ALERT' : tone === 'warn' ? 'BREAKOUT DISPATCH' : 'AZKABAN BREAKOUT'),
        title: n.title || 'Azkaban Breakout',
      });
    });

    g.Events?.on?.(NET.MATCH_VICTORY, (raw: unknown) => {
      const v = parsePayload<Record<string, unknown>>(raw);
      if (!v) return;
      inAzkabanStaging = false;
      ensureWebView();
      latestVictory = v;
      clearBroomTimers();
      clearOwnedBlips();
      clearOwnedShapes();
      setPlayerBlipTracking(true);
      emitWebEvent('azkaban:stagingAudio', {
        active: false,
        musicEnabled: lobbyMusicEnabled,
        subtitlesEnabled: lobbySubtitlesEnabled,
      });
      syncWebView();
    });

    g.Events?.on?.(NET.MATCH_REQUEUE, (raw: unknown) => {
      const r = parsePayload<{ zoneName?: string; requeued?: boolean }>(raw);
      inActiveMatch = false;
      inAzkabanStaging = true;
      latestVictory = null;
      lastShrinkingPhase = 0;
      clientNearbyInteractable = null;
      if (activePromptKey !== null) {
        try { g.Hud?.hidePrompt?.(); } catch {}
        activePromptKey = null;
      }
      setStormWeatherOverride(false);
      setStormChillPostProcess(0);
      clearBroomTimers();
      try {
        g.Broom?.dismount?.(true);
        g.Broom?.setAllowed?.(false);
      } catch {}
      clearOwnedBlips();
      clearOwnedShapes('storm-');
      clearOwnedShapes('beam:');
      clearOwnedShapes('beam-box:');
      clearOwnedShapes('beam-ring:');
      clearOwnedShapes('loot-ring:');
      clearOwnedShapes('loot-pillar:');
      clearOwnedShapes('loot-box:');
      clearOwnedShapes('loot-orb:');
      setPlayerBlipTracking(true);
      cinematicFadeIn(0.8);
      bannerText = r?.requeued
        ? 'Returned to Azkaban — Auto-Requeued for Next Breakout'
        : 'Returned to Azkaban Staging';
      emitWebEvent('azkaban:stagingAudio', {
        active: lobbyMusicEnabled,
        musicEnabled: lobbyMusicEnabled,
        subtitlesEnabled: lobbySubtitlesEnabled,
      });
      syncWebView();
    });

    g.Events?.on?.(NET.ADMIN_STATE_SYNC, (raw: unknown) => {
      const a = parsePayload<Record<string, unknown>>(raw);
      if (!a) return;
      ensureWebView();
      latestAdmin = a;
      if (a.openModal === true) {
        setModal('admin');
      } else {
        syncWebView();
      }
    });

    g.Events?.on?.(NET.ADMIN_NOTIFY, (raw: unknown) => {
      const n = parsePayload<{ ok?: boolean; message?: string }>(raw);
      if (!n || typeof n.message !== 'string') return;
      latestAdminNotice = { ok: Boolean(n.ok), message: n.message };
      emitWebEvent('azkaban:notify', {
        message: n.message,
        tone: n.ok ? 'info' : 'danger',
        category: 'WARDEN COMMAND',
        title: 'Warden Console',
      });
      syncWebView();
    });

    // 200ms 2D proximity watcher for ground-snapped 3D loot chests & evidence trunks
    if (lootProximityTimer) {
      clearInterval(lootProximityTimer);
    }
    lootProximityTimer = setInterval(updateLootProximity, 200);

    // 100ms live 360-degree Battle Compass & broom flight telemetry stream
    if (compassTelemetryTimer) {
      clearInterval(compassTelemetryTimer);
    }
    compassTelemetryTimer = setInterval(emitCompassTelemetry, 100);

    // 6. Clean resource teardown on stop/reload
    g.Events?.on?.('resourceStop', (stoppedName?: string) => {
      if (stoppedName && stoppedName !== RESOURCE) return;
      if (spellPolicyReapplyTimer) {
        clearTimeout(spellPolicyReapplyTimer);
        spellPolicyReapplyTimer = null;
      }
      if (lootProximityTimer) {
        clearInterval(lootProximityTimer);
        lootProximityTimer = null;
      }
      if (compassTelemetryTimer) {
        clearInterval(compassTelemetryTimer);
        compassTelemetryTimer = null;
      }
      inAzkabanStaging = false;
      emitWebEvent('azkaban:stagingAudio', {
        active: false,
        musicEnabled: lobbyMusicEnabled,
        subtitlesEnabled: lobbySubtitlesEnabled,
      });
      setStormWeatherOverride(false);
      setStormChillPostProcess(0);
      clearBroomTimers();
      clearOwnedBlips();
      clearOwnedShapes();
      setPlayerBlipTracking(true);
      try { g.Hud?.hidePrompt?.(); } catch {}
      if (webViewId !== null) {
        try { g.Web?.destroyView?.(webViewId); } catch {}
        webViewId = null;
        webViewReady = false;
      }
    });
  }

  g.__hmpAzkabanBrInitClient = initClient;
  if (typeof g.Events === 'object' && g.Events !== null) {
    initClient();
  }
})();
