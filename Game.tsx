// tslint:disable
/* eslint-disable */
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import type {MutableRefObject} from 'react';
import React, {Component, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {
  BOT_NAMES,
  getConfig,
  getEfInfo,
  MAP_BY_ID,
  SKIN_BY_ID,
  SKINS,
  STORM_VEHICLE_NAMES,
  type MapId,
  type SkinId,
} from './constants';
import {type InputSnapshot, useInput} from './input';
import {isStageRotated, mapStageDelta} from './utils/stageRotation';
import {approach, shapeStick, type TouchState} from './TouchControls';
import {buildMapArena, type SwallowableProp} from './cityBuilder';
import {
  createTornadoRig,
  updateTornadoRig,
  type TornadoRig,
} from './tornadoFactory';
import {
  createStormChaserVehicle,
  updateStormChaserRig,
  STORM_CHASER_VARIANT_COUNT,
  type StormChaserRig,
} from './stormChaserVehicles';
import type {
  EndMatchSummary,
  FloatingPopup,
  HudSnapshot,
  KillFeedItem,
  LeaderboardEntry,
} from './types';
import {gameAudio, type GameState, usePageVisibility} from './utils';
import {getSavedLang, STRINGS, VEHICLE_NAME_EN, type Lang} from './utils/i18n';

// ============================================================================
// PRE-ALLOCATED SCRATCH OBJECTS (zero allocations in useFrame)
// ============================================================================
const tmpVec = new THREE.Vector3();
const tmpVec2 = new THREE.Vector3();
const tmpMat = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();
const tmpScale = new THREE.Vector3();
const tmpColor = new THREE.Color();
const tmpSkyTop = new THREE.Color('#2563eb');
const tmpSkyBot = new THREE.Color('#bae6fd');
const tmpRainTop = new THREE.Color('#1e293b');
const tmpRainBot = new THREE.Color('#64748b');

const TRAIL_POOL_SIZE = 120;
const RAIN_COUNT = 300;
const AMBIENCE_COUNT = 180;
const BURST_PARTICLE_COUNT = 80;
const SHOCKWAVE_POOL = 6;

interface TornadoEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  skinId: SkinId;
  skinLevel: number;
  rig: TornadoRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  mass: number;
  score: number;
  ef: number;
  displayHeight: number;
  displayRadius: number;
  velHeight: number;
  velRadius: number;
  alive: boolean;
  respawnTimer: number;
  invulnTimer: number;
  collapseAnim: number;
  objectsSwallowed: number;
  botsEaten: number;
  vehiclesSwallowed: number;
  highestEf: number;
  aiTargetX: number;
  aiTargetZ: number;
  aiDecisionTimer: number;
  trailTimer: number;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

interface TrailDot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  scale: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Shockwave {
  active: boolean;
  x: number;
  z: number;
  scale: number;
  maxScale: number;
  life: number;
  maxLife: number;
  color: string;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

export type GameViewMode = 'HOME' | 'SHOP' | 'MAPS' | 'PLAY' | 'END';

export interface GameProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  mapId: MapId;
  equippedSkin: SkinId;
  equippedSkinLevel: number;
  previewSkin: SkinId;
  previewSkinLevel: number;
  viewMode: GameViewMode;
  isPausedOverlay: boolean;
  assistOn: boolean;
  lang: Lang;
  endSummary: EndMatchSummary | null;
  onHudUpdate: (hud: HudSnapshot) => void;
  onPopup: (popup: FloatingPopup) => void;
  onScreenEffect: (effect: 'flash' | 'desaturate' | 'levelup', color?: string, label?: string) => void;
  onVoiceClip?: (key: 'welcome' | 'vehicle' | 'levelup' | 'chased' | 'swallowed' | 'prey' | 'last30' | 'finish') => void;
  onMatchEnd: (summary: EndMatchSummary) => void;
  onSceneReady?: () => void;
}

// ============================================================================
// SKY GRADIENT DOME (map-colored, centered on camera, strictly behind scene)
// ============================================================================
function SkyGradientDome({
  isRainingRef,
  skyTopHex,
  skyBottomHex,
}: {
  isRainingRef: MutableRefObject<boolean>;
  skyTopHex: string;
  skyBottomHex: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const rainMix = useRef(0);
  const {camera} = useThree();

  const uniforms = useMemo(
    () => ({
      uTopColor: {value: new THREE.Color(skyTopHex)},
      uBottomColor: {value: new THREE.Color(skyBottomHex)},
    }),
    [],
  );

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.position.copy(camera.position);
    }
    const mat = matRef.current;
    if (!mat) return;
    tmpSkyTop.set(skyTopHex);
    tmpSkyBot.set(skyBottomHex);
    const target = isRainingRef.current ? 1 : 0;
    rainMix.current += (target - rainMix.current) * Math.min(1, delta * 2.0);
    mat.uniforms.uTopColor.value.copy(tmpSkyTop).lerp(tmpRainTop, rainMix.current);
    mat.uniforms.uBottomColor.value.copy(tmpSkyBot).lerp(tmpRainBot, rainMix.current);
  });

  return (
    <mesh ref={meshRef} scale={[560, 560, 560]} renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[1, 20, 12]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vLocalPos;
          void main() {
            vLocalPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          varying vec3 vLocalPos;
          void main() {
            vec3 dir = normalize(vLocalPos);
            float h = clamp(dir.y * 1.35 + 0.16, 0.0, 1.0);
            vec3 mid = mix(uBottomColor, uTopColor, 0.45);
            vec3 col = h < 0.5
              ? mix(uBottomColor, mid, smoothstep(0.0, 0.5, h))
              : mix(mid, uTopColor, smoothstep(0.5, 1.0, h));
            // Warm sun glow toward the directional light direction
            vec3 sunDir = normalize(vec3(0.42, 0.62, 0.46));
            float sunAmt = pow(max(dot(dir, sunDir), 0.0), 18.0);
            col += vec3(1.0, 0.86, 0.55) * sunAmt * 0.5;
            float halo = pow(max(dot(dir, sunDir), 0.0), 3.0);
            col += vec3(1.0, 0.92, 0.7) * halo * 0.1;
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
}

// ============================================================================
// PODIUM SHOWCASE (Home, Shop live Lv1-Lv5 preview, Map select, End Top-3)
// ============================================================================
function PodiumShowcase({
  mode,
  mapId,
  skinId,
  skinLevel,
  top3,
  onSceneReady,
}: {
  mode: 'HOME' | 'SHOP' | 'MAPS' | 'END';
  mapId: MapId;
  skinId: SkinId;
  skinLevel: number;
  top3?: LeaderboardEntry[];
  onSceneReady?: () => void;
}) {
  const {camera, size} = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const mainRigRef = useRef<TornadoRig | null>(null);
  const podiumRigsRef = useRef<TornadoRig[]>([]);
  const notifiedReadyRef = useRef(false);
  const mapCfg = MAP_BY_ID[mapId];

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    podiumRigsRef.current = [];
    mainRigRef.current = null;

    const addPodiumBlock = (x: number, h: number, z: number, color: string, radius = 4.2) => {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 1.1, h, 24),
        new THREE.MeshStandardMaterial({color, roughness: 0.45, metalness: 0.15}),
      );
      base.position.set(x, h / 2 - 0.5, z);
      base.receiveShadow = true;
      group.add(base);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.16, 8, 32),
        new THREE.MeshBasicMaterial({color: '#fef08a'}),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(x, h - 0.5, z);
      group.add(rim);
    };

    if (mode === 'END' && top3 && top3.length > 0) {
      const slots: [number, number, number, string][] = [
        [0, 3.2, 0, '#f59e0b'],
        [-6.6, 2.2, 1.4, '#cbd5e1'],
        [6.6, 1.5, 1.4, '#d97706'],
      ];
      top3.slice(0, 3).forEach((entry, idx) => {
        const [sx, sh, sz, col] = slots[idx];
        addPodiumBlock(sx, sh, sz, col, idx === 0 ? 3.4 : 2.9);
        const lvl = entry.isPlayer ? skinLevel : 1 + (idx % 4);
        const rig = createTornadoRig(entry.skinId, entry.isPlayer, lvl);
        rig.root.position.set(sx, sh - 0.5, sz);
        group.add(rig.root);
        podiumRigsRef.current.push(rig);
      });
    } else {
      addPodiumBlock(0, 1.8, 0, '#334155', 5.4);
      const rig = createTornadoRig(skinId, true, skinLevel);
      rig.root.position.set(0, 1.3, 0);
      group.add(rig.root);
      mainRigRef.current = rig;
    }
  }, [mode, top3]);

  useEffect(() => {
    if (mainRigRef.current) {
      mainRigRef.current.setSkin(skinId, skinLevel);
    }
  }, [skinId, skinLevel]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const aspect = size.width / Math.max(1, size.height);
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = aspect < 1 ? Math.min(72, 54 / Math.pow(Math.max(aspect, 0.5), 0.35)) : 52;
      if (Math.abs(camera.fov - targetFov) > 0.5 || camera.near < 1.0 || camera.far > 950) {
        camera.fov = targetFov;
        camera.near = 1.5;
        camera.far = 900;
        camera.updateProjectionMatrix();
      }
    }

    if (mode === 'END') {
      camera.position.set(Math.sin(t * 0.25) * 3.5, 11, aspect < 1 ? 26 : 21);
      camera.lookAt(0, 5.2, 0);
      podiumRigsRef.current.forEach((rig, idx) => {
        const h = idx === 0 ? 10.5 : idx === 1 ? 8.6 : 7.2;
        const r = idx === 0 ? 3.8 : 3.2;
        updateTornadoRig(rig, t + idx, dt, h, r, r * 1.15, 0, 0, idx === 0, false);
      });
    } else if (mainRigRef.current) {
      const isShopOrMaps = mode === 'SHOP' || mode === 'MAPS';
      const camZ = isShopOrMaps ? (aspect < 1 ? 24 : 20) : aspect < 1 ? 21 : 17.5;
      const offsetY = isShopOrMaps ? 7.6 : 6.4;
      const lookY = isShopOrMaps ? 2.4 : 5.4;
      camera.position.set(Math.sin(t * 0.35) * 2.2, offsetY, camZ);
      camera.lookAt(0, lookY, 0);
      updateTornadoRig(mainRigRef.current, t, dt, 10.0, 3.6, 4.7, 4, 2, true, false);
    }

    if (!notifiedReadyRef.current) {
      notifiedReadyRef.current = true;
      onSceneReady?.();
    }
  });

  const dummyRainRef = useRef(false);
  return (
    <group>
      <SkyGradientDome
        isRainingRef={dummyRainRef}
        skyTopHex={mapCfg.skyTop}
        skyBottomHex={mapCfg.skyBottom}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.0, 0]} renderOrder={-10}>
        <planeGeometry args={[360, 360]} />
        <meshStandardMaterial color={mapCfg.waterColor} roughness={0.3} metalness={0.1} />
      </mesh>
      <mesh position={[0, -1.0, 0]} receiveShadow>
        <cylinderGeometry args={[18, 22, 1.2, 32]} />
        <meshStandardMaterial color={mapCfg.groundBase} roughness={0.9} />
      </mesh>
      <group ref={groupRef} />
    </group>
  );
}

// ============================================================================
// MAIN ARENA SCENE (5 Maps, 5 Storm Vehicles, Lv1-5 Skin Upgrades, Rain/Dust/Snow)
// ============================================================================
function ArenaScene({
  gameState,
  gameStateRef,
  inputRef,
  touchRef,
  mapId,
  equippedSkin,
  equippedSkinLevel,
  isPausedOverlay,
  assistOn,
  lang,
  onHudUpdate,
  onPopup,
  onScreenEffect,
  onVoiceClip,
  onMatchEnd,
  onSceneReady,
}: {
  gameState: GameState;
  gameStateRef: MutableRefObject<GameState>;
  inputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  mapId: MapId;
  equippedSkin: SkinId;
  equippedSkinLevel: number;
  isPausedOverlay: boolean;
  assistOn: boolean;
  lang: Lang;
  onHudUpdate: (hud: HudSnapshot) => void;
  onPopup: (popup: FloatingPopup) => void;
  onScreenEffect: (effect: 'flash' | 'desaturate' | 'levelup', color?: string, label?: string) => void;
  onVoiceClip?: (key: 'welcome' | 'vehicle' | 'levelup' | 'chased' | 'swallowed' | 'prey' | 'last30' | 'finish') => void;
  onMatchEnd: (summary: EndMatchSummary) => void;
  onSceneReady?: () => void;
}) {
  const mapCfg = MAP_BY_ID[mapId];
  const t = STRINGS[lang];
  const vehicleName = (i: number) =>
    lang === 'en' ? (VEHICLE_NAME_EN[i] ?? t.stormChaser) : (STORM_VEHICLE_NAMES[i] ?? 'Xe săn bão');
  const {camera, size, gl, scene} = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const rainRef = useRef<THREE.LineSegments>(null);
  const ambienceRef = useRef<THREE.Points>(null);
  const trailInstRef = useRef<THREE.InstancedMesh>(null);
  const burstInstRef = useRef<THREE.InstancedMesh>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const isRainingRef = useRef(false);

  const [botLabels, setBotLabels] = useState<Array<{id: string; name: string; ef: number; skinId: SkinId}>>([]);

  const simRef = useRef<{
    city: ReturnType<typeof buildMapArena> | null;
    tornadoes: TornadoEntity[];
    stormVehicles: StormChaserRig[];
    activeStormIdx: number;
    stormEventCount: number;
    stormLastVariant: number;
    stormChaserActive: boolean;
    stormChaserTimer: number;
    stormChaserX: number;
    stormChaserZ: number;
    stormChaserRotY: number;
    stormChaserAge: number;
    stormChaserLifeLeft: number;
    stormChaserLeaving: boolean;
    stormChaserPassDir: number;
    stormChaserPassOffset: number;
    stormMarker: THREE.Group | null;
    stormMarkerRingMat: THREE.MeshBasicMaterial | null;
    stormMarkerPillarMat: THREE.MeshBasicMaterial | null;
    last30VoiceFired: boolean;
    chasedActive: boolean;
    chaserName: string;
    lastChasedVoiceAt: number;
    preyNear: boolean;
    preyName: string;
    lastPreyVoiceAt: number;
    playerHeading: number;
    boostStamina: number;
    boosting: boolean;
    prevThreatDist: number;
    isRaining: boolean;
    rainTimer: number;
    rainDurationLeft: number;
    thunderCooldown: number;
    lightningFlash: number;
    timeRemaining: number;
    matchEnded: boolean;
    slowMoTimer: number;
    shakeTime: number;
    shakeIntensity: number;
    comboTimes: number[];
    comboCount: number;
    bestCombo: number;
    killFeed: KillFeedItem[];
    nextKillId: number;
    nextPopupId: number;
    prevRank: number;
    rankChangedAt: number;
    hudThrottle: number;
    trailPool: TrailDot[];
    trailIdx: number;
    burstPool: BurstParticle[];
    burstIdx: number;
    shockwaves: Shockwave[];
    dragOrigin: {x: number; y: number} | null;
    mouseDragVec: {x: number; y: number};
    fpsSmooth: number;
    reducedFx: boolean;
    lastRainGeoPos: Float32Array | null;
    lastAmbiencePos: Float32Array | null;
    prevKeyX: number;
    prevKeyZ: number;
    notifiedReady: boolean;
  }>({
    city: null,
    tornadoes: [],
    stormVehicles: [],
    activeStormIdx: 0,
    stormEventCount: 0,
    stormLastVariant: -1,
    stormChaserActive: false,
    stormChaserTimer: 14, // first vehicle ~14s in, then every ~30-42s
    stormChaserX: 0,
    stormChaserZ: 0,
    stormChaserRotY: 0,
    stormChaserAge: 0,
    stormChaserLifeLeft: 0,
    stormChaserLeaving: false,
    stormChaserPassDir: 1,
    stormChaserPassOffset: 0,
    stormMarker: null,
    stormMarkerRingMat: null,
    stormMarkerPillarMat: null,
    last30VoiceFired: false,
    chasedActive: false,
    chaserName: '',
    lastChasedVoiceAt: -99999,
    preyNear: false,
    preyName: '',
    lastPreyVoiceAt: -99999,
    playerHeading: Math.PI,
    boostStamina: 1,
    boosting: false,
    prevThreatDist: Infinity,
    isRaining: false,
    rainTimer: 32,
    rainDurationLeft: 0,
    thunderCooldown: 2,
    lightningFlash: 0,
    timeRemaining: getConfig('matchDurationSec'),
    matchEnded: false,
    slowMoTimer: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    comboTimes: [],
    comboCount: 0,
    bestCombo: 0,
    killFeed: [],
    nextKillId: 1,
    nextPopupId: 1,
    prevRank: 1,
    rankChangedAt: 0,
    hudThrottle: 0,
    trailPool: Array.from({length: TRAIL_POOL_SIZE}, () => ({
      active: false, x: 0, y: 0, z: 0, scale: 1, life: 0, maxLife: 1, color: '#94a3b8',
    })),
    trailIdx: 0,
    burstPool: Array.from({length: BURST_PARTICLE_COUNT}, () => ({
      active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.7, color: '#ffffff', scale: 1,
    })),
    burstIdx: 0,
    shockwaves: [],
    dragOrigin: null,
    mouseDragVec: {x: 0, y: 0},
    fpsSmooth: 60,
    reducedFx: false,
    lastRainGeoPos: null,
    lastAmbiencePos: null,
    prevKeyX: 0,
    prevKeyZ: 0,
    notifiedReady: false,
  });

  // QC hooks (only with ?qc=1): force chased / swallowed scenarios headlessly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!new URLSearchParams(window.location.search).has('qc')) return;
    const sim = simRef.current;
    (window as any).__qc = {
      forceChase: () => {
        const player = sim.tornadoes.find((t) => t.isPlayer);
        const bot = sim.tornadoes.find((t) => !t.isPlayer && t.alive);
        if (!player || !bot) return 'no-entities';
        bot.mass = player.mass * 1.8;
        bot.x = player.x + 18;
        bot.z = player.z;
        bot.invulnTimer = 0;
        player.invulnTimer = 0;
        sim.lastChasedVoiceAt = -99999;
        sim.prevThreatDist = 40;
        return 'chase-forced';
      },
      forceSwallow: () => {
        const player = sim.tornadoes.find((t) => t.isPlayer);
        const bot = sim.tornadoes.find((t) => !t.isPlayer && t.alive);
        if (!player || !bot) return 'no-entities';
        bot.mass = player.mass * 3;
        bot.x = player.x + 1;
        bot.z = player.z;
        bot.invulnTimer = 0;
        player.invulnTimer = 0;
        player.alive = true;
        return 'swallow-forced';
      },
      forcePrey: () => {
        const player = sim.tornadoes.find((t) => t.isPlayer);
        const bot = sim.tornadoes.find((t) => !t.isPlayer && t.alive);
        if (!player || !bot) return 'no-entities';
        player.mass = Math.max(player.mass, 120);
        bot.mass = player.mass * 0.4;
        bot.x = player.x + 16;
        bot.z = player.z;
        bot.invulnTimer = 0;
        player.invulnTimer = 0;
        sim.lastPreyVoiceAt = -99999;
        sim.preyNear = false;
        return 'prey-forced';
      },
      state: () => {
        const player = sim.tornadoes.find((t) => t.isPlayer);
        return {
          chasedActive: sim.chasedActive,
          chaserName: sim.chaserName,
          preyNear: sim.preyNear,
          preyName: sim.preyName,
          boostStamina: sim.boostStamina,
          boosting: sim.boosting,
          playerSpeed: player ? Math.hypot(player.vx, player.vz) : 0,
          playerHeading: player ? Math.atan2(player.vx, player.vz) : 0,
          playerVx: player?.vx ?? 0,
          playerVz: player?.vz ?? 0,
          stageRotated: isStageRotated(),
          playerAlive: player?.alive ?? null,
          tornadoCount: sim.tornadoes.length,
        };
      },
    };
  }, []);

  // Desktop mouse drag steering
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      simRef.current.dragOrigin = {x: e.clientX, y: e.clientY};
      simRef.current.mouseDragVec = {x: 0, y: 0};
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !simRef.current.dragOrigin) return;
      // Remap into stage space so drag steering stays correct when the
      // stage is CSS-rotated for landscape play.
      const mapped = mapStageDelta(
        e.clientX - simRef.current.dragOrigin.x,
        e.clientY - simRef.current.dragOrigin.y,
      );
      const dx = mapped.dx;
      const dy = mapped.dy;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        const k = Math.min(1, len / 65) / len;
        simRef.current.mouseDragVec = {x: dx * k, y: dy * k};
      } else {
        simRef.current.mouseDragVec = {x: 0, y: 0};
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      simRef.current.dragOrigin = null;
      simRef.current.mouseDragVec = {x: 0, y: 0};
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl]);

  const rainGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 120;
      const ry = Math.random() * 58;
      const rz = (Math.random() - 0.5) * 120;
      positions[i * 6 + 0] = rx;
      positions[i * 6 + 1] = ry;
      positions[i * 6 + 2] = rz;
      positions[i * 6 + 3] = rx - 0.5;
      positions[i * 6 + 4] = ry - 3.6;
      positions[i * 6 + 5] = rz + 0.3;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    simRef.current.lastRainGeoPos = positions;
    return geo;
  }, []);

  const ambienceGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(AMBIENCE_COUNT * 3);
    for (let i = 0; i < AMBIENCE_COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 150;
      positions[i * 3 + 1] = 1 + Math.random() * 44;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 150;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    simRef.current.lastAmbiencePos = positions;
    return geo;
  }, []);

  // Build selected map arena, 5 storm-chaser vehicle models, player + 8 bots
  useEffect(() => {
    const group = rootGroupRef.current;
    if (!group) return;
    const sim = simRef.current;

    const city = buildMapArena(mapId, 2026);
    sim.city = city;
    group.add(city.root);

    // Build all 5 sculpted storm-chaser vehicles (v1 detailed models, hidden until event)
    const vehicles: StormChaserRig[] = [];
    for (let v = 0; v < STORM_CHASER_VARIANT_COUNT; v++) {
      const rig = createStormChaserVehicle(v);
      rig.root.visible = false;
      group.add(rig.root);
      vehicles.push(rig);
    }
    sim.stormVehicles = vehicles;
    sim.activeStormIdx = 0;
    sim.stormEventCount = 0;
    sim.stormLastVariant = -1;
    sim.stormChaserActive = false;
    sim.stormChaserTimer = 14;
    sim.last30VoiceFired = false;

    // Visibility marker: pulsing ground ring + light pillar (v1 fix)
    const marker = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(6.2, 7.6, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.3;
    ringMesh.renderOrder = 6;
    marker.add(ringMesh);
    const pillarGeo = new THREE.CylinderGeometry(2.6, 4.2, 46, 12, 1, true);
    pillarGeo.translate(0, 23, 0);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    pillarMesh.renderOrder = 6;
    marker.add(pillarMesh);
    marker.visible = false;
    group.add(marker);
    sim.stormMarker = marker;
    sim.stormMarkerRingMat = ringMat;
    sim.stormMarkerPillarMat = pillarMat;

    // Shockwave pool
    const swGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    swGeo.rotateX(-Math.PI / 2);
    const swPool: Shockwave[] = [];
    for (let i = 0; i < SHOCKWAVE_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      });
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.38;
      mesh.renderOrder = 5;
      group.add(mesh);
      swPool.push({
        active: false, x: 0, z: 0, scale: 1, maxScale: 18, life: 0, maxLife: 0.55, color: '#fef08a', mesh, mat,
      });
    }
    sim.shockwaves = swPool;

    // Safe spawn offset (avoid central volcano on Island map!)
    const startX = 0;
    const startZ = mapId === 'island' ? 46 : 0;

    const tornadoes: TornadoEntity[] = [];
    const playerRig = createTornadoRig(equippedSkin, true, equippedSkinLevel);
    playerRig.root.position.set(startX, 0, startZ);
    group.add(playerRig.root);
    tornadoes.push({
      id: 'player',
      name: 'Bạn',
      isPlayer: true,
      skinId: equippedSkin,
      skinLevel: equippedSkinLevel,
      rig: playerRig,
      x: startX,
      z: startZ,
      vx: 0,
      vz: 0,
      mass: 6,
      score: 0,
      ef: 0,
      displayHeight: 6.5,
      displayRadius: 2.8,
      velHeight: 0,
      velRadius: 0,
      alive: true,
      respawnTimer: 0,
      invulnTimer: 2.0,
      collapseAnim: 0,
      objectsSwallowed: 0,
      botsEaten: 0,
      vehiclesSwallowed: 0,
      highestEf: 0,
      aiTargetX: startX,
      aiTargetZ: startZ,
      aiDecisionTimer: 0,
      trailTimer: 0,
    });

    const botCount = getConfig('botCount');
    const roadRingSpawns: [number, number][] = [
      [-133, -50], [-50, -133], [50, -133], [133, -50],
      [133, 50], [50, 133], [-50, 133], [-133, 50],
    ];
    for (let i = 0; i < botCount; i++) {
      const [bx, bz] = roadRingSpawns[i % roadRingSpawns.length];
      const botSkin = SKINS[Math.floor(Math.random() * SKINS.length)].id;
      const botLvl = 1 + (i % 5);
      const rig = createTornadoRig(botSkin, false, botLvl);
      rig.root.position.set(bx, 0, bz);
      group.add(rig.root);
      tornadoes.push({
        id: `bot_${i}`,
        name: BOT_NAMES[i % BOT_NAMES.length],
        isPlayer: false,
        skinId: botSkin,
        skinLevel: botLvl,
        rig,
        x: bx,
        z: bz,
        vx: 0,
        vz: 0,
        mass: 4 + Math.random() * 14,
        score: Math.floor(Math.random() * 18),
        ef: 0,
        displayHeight: 6.5,
        displayRadius: 2.8,
        velHeight: 0,
        velRadius: 0,
        alive: true,
        respawnTimer: 0,
        invulnTimer: 0,
        collapseAnim: 0,
        objectsSwallowed: 0,
        botsEaten: 0,
        vehiclesSwallowed: 0,
        highestEf: 0,
        aiTargetX: (Math.random() - 0.5) * 180,
        aiTargetZ: (Math.random() - 0.5) * 180,
        aiDecisionTimer: Math.random() * 1.2,
        trailTimer: 0,
      });
    }
    sim.tornadoes = tornadoes;
    setBotLabels(
      tornadoes.filter((t) => !t.isPlayer).map((t) => ({id: t.id, name: t.name, ef: t.ef, skinId: t.skinId})),
    );

    scene.fog = new THREE.Fog(mapCfg.fogColor, getConfig('fogNear'), getConfig('fogFar'));
    onVoiceClip?.('welcome');

    return () => {
      gameAudio.stopWindLoop();
      city.dispose();
      swGeo.dispose();
      rainGeo.dispose();
      ambienceGeo.dispose();
      scene.fog = null;
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    };
  }, [mapId, scene, rainGeo, ambienceGeo]);

  useEffect(() => {
    const p = simRef.current.tornadoes.find((t) => t.isPlayer);
    if (p) {
      p.skinId = equippedSkin;
      p.skinLevel = equippedSkinLevel;
      p.rig.setSkin(equippedSkin, equippedSkinLevel);
    }
  }, [equippedSkin, equippedSkinLevel]);

  const spawnShockwave = (x: number, z: number, maxScale: number, color: string) => {
    const sim = simRef.current;
    const sw = sim.shockwaves.find((s) => !s.active) ?? sim.shockwaves[0];
    if (!sw) return;
    sw.active = true;
    sw.x = x;
    sw.z = z;
    sw.scale = 1.2;
    sw.maxScale = maxScale;
    sw.life = 0;
    sw.maxLife = 0.58;
    sw.color = color;
    sw.mat.color.set(color);
    sw.mat.opacity = 0.9;
    sw.mesh.position.set(x, 0.35, z);
    sw.mesh.visible = true;
  };

  const spawnBurst = (x: number, y: number, z: number, color: string, count: number, power = 14) => {
    const sim = simRef.current;
    for (let i = 0; i < count; i++) {
      const p = sim.burstPool[sim.burstIdx];
      sim.burstIdx = (sim.burstIdx + 1) % BURST_PARTICLE_COUNT;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 1.6;
      p.y = y + Math.random() * 1.4;
      p.z = z + (Math.random() - 0.5) * 1.6;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * power;
      p.vx = Math.cos(a) * spd;
      p.vy = 4 + Math.random() * power * 0.85;
      p.vz = Math.sin(a) * spd;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.45;
      p.color = color;
      p.scale = 0.55 + Math.random() * 0.7;
    }
  };

  const pushKillFeed = (killerName: string, victimName: string, killerColor: string, isEvent = false) => {
    const sim = simRef.current;
    sim.killFeed.unshift({
      id: sim.nextKillId++,
      killerName,
      victimName,
      killerColor,
      createdAt: performance.now(),
      isEvent,
    });
    if (sim.killFeed.length > 4) sim.killFeed.length = 4;
  };

  const emitWorldPopup = (wx: number, wy: number, wz: number, text: string, color: string, scale = 1) => {
    tmpVec.set(wx, wy, wz).project(camera);
    if (tmpVec.z > 1) return;
    const xPct = Math.max(10, Math.min(90, (tmpVec.x * 0.5 + 0.5) * 100));
    const yPct = Math.max(12, Math.min(82, (-tmpVec.y * 0.5 + 0.5) * 100));
    onPopup({
      id: simRef.current.nextPopupId++,
      text,
      xPct,
      yPct,
      color,
      scale,
      createdAt: performance.now(),
    });
  };

  const hidePropVisual = (prop: SwallowableProp) => {
    if (prop.isInstanced && prop.instancedIndex !== undefined) {
      const im = prop.mesh as THREE.InstancedMesh;
      tmpScale.set(0, 0, 0);
      tmpMat.compose(tmpVec.set(0, -50, 0), tmpQuat.identity(), tmpScale);
      im.setMatrixAt(prop.instancedIndex, tmpMat);
      im.instanceMatrix.needsUpdate = true;
    } else {
      prop.mesh.visible = false;
    }
  };

  const showPropVisual = (prop: SwallowableProp, px: number, py: number, pz: number, sc: number, rotX = 0, rotY = 0, rotZ = 0) => {
    if (prop.isInstanced && prop.instancedIndex !== undefined) {
      const im = prop.mesh as THREE.InstancedMesh;
      tmpEuler.set(rotX, rotY, rotZ);
      tmpQuat.setFromEuler(tmpEuler);
      tmpScale.setScalar(sc * prop.scale);
      tmpMat.compose(tmpVec.set(px, py, pz), tmpQuat, tmpScale);
      im.setMatrixAt(prop.instancedIndex, tmpMat);
      im.instanceMatrix.needsUpdate = true;
    } else {
      prop.mesh.visible = true;
      prop.mesh.position.set(px, py, pz);
      prop.mesh.rotation.set(rotX, rotY, rotZ);
      prop.mesh.scale.setScalar(sc * prop.scale);
    }
  };

  const respawnTornadoAtEdge = (t: TornadoEntity) => {
    const edgeR = getConfig('arenaRadius') - 26;
    const ang = Math.random() * Math.PI * 2;
    t.x = Math.cos(ang) * edgeR;
    t.z = Math.sin(ang) * edgeR;
    t.vx = 0;
    t.vz = 0;
    t.mass = 6;
    t.ef = 0;
    t.displayHeight = 6.5;
    t.displayRadius = 2.8;
    t.alive = true;
    t.collapseAnim = 0;
    t.invulnTimer = getConfig('respawnInvulnSec');
    t.rig.root.visible = true;
    t.score = Math.floor(t.score * (t.isPlayer ? getConfig('respawnKeepScoreRatio') : 0.5));
  };

  // ============================================================================
  // MAIN GAME LOOP
  // ============================================================================
  useFrame((state, rawDelta) => {
    const sim = simRef.current;
    const city = sim.city;
    if (city && !sim.notifiedReady) {
      sim.notifiedReady = true;
      onSceneReady?.();
    }
    if (!city || gameStateRef.current.status !== 'PLAYING' || isPausedOverlay || sim.matchEnded) {
      gameAudio.updateWindLoop(false, 0, 0, false);
      return;
    }

    const dtClamped = Math.min(rawDelta, 0.05);
    if (dtClamped > 0.001) {
      sim.fpsSmooth = approach(sim.fpsSmooth, 1 / dtClamped, 3, dtClamped);
      if (sim.fpsSmooth < 30) sim.reducedFx = true;
      else if (sim.fpsSmooth > 44) sim.reducedFx = false;
    }

    let timeScale = 1;
    if (sim.slowMoTimer > 0) {
      sim.slowMoTimer = Math.max(0, sim.slowMoTimer - dtClamped);
      timeScale = 0.34;
    }
    const dt = dtClamped * timeScale;
    const nowTime = state.clock.elapsedTime;
    const arenaRadius = getConfig('arenaRadius');
    const stormPts = mapCfg.stormRoutePts;

    // Match timer
    sim.timeRemaining = Math.max(0, sim.timeRemaining - dtClamped);
    if (!sim.last30VoiceFired && sim.timeRemaining <= 30 && sim.timeRemaining > 0) {
      sim.last30VoiceFired = true;
      onVoiceClip?.('last30');
    }
    if (sim.timeRemaining <= 0 && !sim.matchEnded) {
      sim.matchEnded = true;
      gameAudio.stopWindLoop();
      const sorted = [...sim.tornadoes].sort((a, b) => b.score - a.score || b.mass - a.mass);
      const player = sim.tornadoes.find((t) => t.isPlayer)!;
      const rank = sorted.findIndex((t) => t.isPlayer) + 1;
      if (rank <= 3) gameAudio.playVictoryFanfare();
      else gameAudio.playDefeatMotif();
      onVoiceClip?.('finish');
      onMatchEnd({
        mapId,
        skinId: equippedSkin,
        rank,
        totalPlayers: sorted.length,
        mass: Math.round(player.mass),
        score: Math.round(player.score),
        objectsSwallowed: player.objectsSwallowed,
        botsEaten: player.botsEaten,
        vehiclesSwallowed: player.vehiclesSwallowed,
        highestEf: player.highestEf,
        bestCombo: sim.bestCombo,
        top3: sorted.slice(0, 3).map((e, i) => ({
          id: e.id,
          name: e.name,
          mass: Math.round(e.mass),
          score: Math.round(e.score),
          ef: e.ef,
          skinId: e.skinId,
          isPlayer: e.isPlayer,
          rank: i + 1,
        })),
      });
      return;
    }

    // --- 1. Ambient Map Motion (Clouds, Windmills, Lighthouse Beacons, Boats, Cars/Tractors) ---
    city.cloudsGroup.rotation.y += dt * 0.015;
    city.stormCloudGroup.rotation.y -= dt * 0.085;
    city.boundaryRingMat.opacity = 0.16 + Math.sin(nowTime * 2.5) * 0.06;
    // Two water layers scrolling opposite ways + pulsing shore foam
    city.waterTexA.offset.x = (nowTime * 0.014) % 1;
    city.waterTexA.offset.y = (nowTime * 0.009) % 1;
    city.waterTexB.offset.x = (-nowTime * 0.011) % 1;
    city.waterTexB.offset.y = (nowTime * 0.017) % 1;
    city.foamMat.opacity = 0.42 + Math.sin(nowTime * 1.8) * 0.14;

    for (let i = 0; i < city.animatedRotors.length; i++) {
      const r = city.animatedRotors[i];
      if (mapId === 'farm') r.rotation.z += dt * 1.6;
      else r.rotation.y += dt * 1.4;
    }
    for (let i = 0; i < city.bobbingProps.length; i++) {
      const bp = city.bobbingProps[i];
      bp.mesh.position.y = bp.baseY + Math.sin(nowTime * 2.2 + bp.phase) * 0.35;
    }

    for (let i = 0; i < city.drivingCars.length; i++) {
      const car = city.drivingCars[i];
      if (!car.propRef || !car.propRef.alive || car.propRef.swallowing) continue;
      car.pos += car.dir * car.speed * dt;
      if (car.pos > 165) car.pos = -165;
      if (car.pos < -165) car.pos = 165;
      if (car.axis === 'x') {
        car.propRef.x = car.pos;
        car.propRef.z = car.lanePos;
      } else {
        car.propRef.x = car.lanePos;
        car.propRef.z = car.pos;
      }
      car.mesh.position.set(car.propRef.x, 0, car.propRef.z);
    }

    // Map ambient dust (desert) or snow particles (snow)
    if (ambienceRef.current && sim.lastAmbiencePos && mapCfg.ambience !== 'none') {
      const playerT = sim.tornadoes[0];
      ambienceRef.current.position.set(playerT ? playerT.x : 0, 0, playerT ? playerT.z : 0);
      const pos = sim.lastAmbiencePos;
      const isSnow = mapCfg.ambience === 'snow';
      for (let i = 0; i < AMBIENCE_COUNT; i++) {
        const idx = i * 3;
        if (isSnow) {
          pos[idx + 0] += Math.sin(nowTime * 1.4 + i) * dtClamped * 3.0;
          pos[idx + 1] -= dtClamped * 9.5;
          pos[idx + 2] += dtClamped * 2.2;
          if (pos[idx + 1] < 0) pos[idx + 1] = 44;
        } else {
          // blowing desert dust
          pos[idx + 0] += dtClamped * 18;
          pos[idx + 1] += Math.sin(nowTime * 2 + i) * dtClamped * 1.6;
          if (pos[idx + 0] > 75) pos[idx + 0] = -75;
        }
      }
      (ambienceGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // --- 2. Rain Event (~45s cycle, 10s duration) ---
    if (!sim.isRaining) {
      sim.rainTimer -= dt;
      if (sim.rainTimer <= 0) {
        sim.isRaining = true;
        sim.rainDurationLeft = getConfig('rainDurationSec');
        sim.thunderCooldown = 0.8;
        isRainingRef.current = true;
        pushKillFeed(t.heavyRain, t.rainSuction, '#38bdf8', true);
        
      }
    } else {
      sim.rainDurationLeft -= dt;
      sim.thunderCooldown -= dt;
      if (sim.thunderCooldown <= 0) {
        sim.thunderCooldown = 2.8 + Math.random() * 2.6;
        sim.lightningFlash = 1.0;
        gameAudio.playThunder();
      }
      if (sim.rainDurationLeft <= 0) {
        sim.isRaining = false;
        isRainingRef.current = false;
        sim.rainTimer = getConfig('rainIntervalSec');
      }
    }
    if (sim.lightningFlash > 0) {
      sim.lightningFlash = Math.max(0, sim.lightningFlash - dtClamped * 3.8);
    }
    if (scene.fog instanceof THREE.Fog) {
      tmpColor.set(sim.isRaining ? mapCfg.rainFogColor : mapCfg.fogColor);
      scene.fog.color.lerp(tmpColor, Math.min(1, dtClamped * 2.2));
      const targetNear = sim.isRaining ? 70 : getConfig('fogNear');
      scene.fog.near = approach(scene.fog.near, targetNear, 2, dtClamped);
    }
    if (sunRef.current) {
      const targetSun = sim.isRaining ? 1.45 : mapCfg.sunIntensity;
      sunRef.current.intensity = approach(sunRef.current.intensity, targetSun + sim.lightningFlash * 1.4, 4, dtClamped);
    }
    if (hemiRef.current) {
      const targetHemi = sim.isRaining ? 1.05 : mapCfg.hemiIntensity;
      hemiRef.current.intensity = approach(hemiRef.current.intensity, targetHemi + sim.lightningFlash * 1.2, 6, dtClamped);
    }
    city.roadMat.roughness = approach(city.roadMat.roughness, sim.isRaining ? 0.25 : mapId === 'snow' ? 0.62 : 0.88, 3, dtClamped);

    // Island map has constant light rain visuals (matches rain ambience audio)
    const rainVisual = sim.isRaining || mapId === 'island';
    if (rainRef.current && sim.lastRainGeoPos) {
      rainRef.current.visible = rainVisual;
      if (rainVisual) {
        const pos = sim.lastRainGeoPos;
        const playerT = sim.tornadoes[0];
        rainRef.current.position.set(playerT ? playerT.x : 0, 0, playerT ? playerT.z : 0);
        const activeCount = sim.reducedFx ? Math.floor(RAIN_COUNT * 0.5) : RAIN_COUNT;
        for (let i = 0; i < activeCount; i++) {
          const idx = i * 6;
          pos[idx + 1] -= dtClamped * 68;
          pos[idx + 4] -= dtClamped * 68;
          if (pos[idx + 1] < 0) {
            const rx = (Math.random() - 0.5) * 120;
            const ry = 46 + Math.random() * 18;
            const rz = (Math.random() - 0.5) * 120;
            pos[idx + 0] = rx;
            pos[idx + 1] = ry;
            pos[idx + 2] = rz;
            pos[idx + 3] = rx - 0.6;
            pos[idx + 4] = ry - 4.0;
            pos[idx + 5] = rz + 0.4;
          }
        }
        (rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }

    // --- 3. Storm-Chaser Event (v1 drive-by passes in front of the player) ---
    const activeVehicle = sim.stormVehicles[sim.activeStormIdx];
    const nextStormInterval = () => getConfig('stormChaserIntervalSec') + Math.random() * 8 - 4; // ~30-42s
    const playerEnt0 = sim.tornadoes.find((t) => t.isPlayer);
    if (!sim.stormChaserActive) {
      sim.stormChaserTimer -= dt;
      if (sim.stormChaserTimer <= 0 && sim.stormVehicles.length > 0 && playerEnt0) {
        let variant = Math.floor(Math.random() * sim.stormVehicles.length);
        if (variant === sim.stormLastVariant) variant = (variant + 1) % sim.stormVehicles.length;
        sim.stormLastVariant = variant;
        sim.activeStormIdx = variant;
        sim.stormEventCount += 1;
        const rig = sim.stormVehicles[variant];
        // Spawn north of the player (camera-facing side), 52-64 units away
        const spawnAngle = (Math.random() * 2 - 1) * 0.55;
        const spawnDist = 52 + Math.random() * 12;
        let sx = playerEnt0.x + Math.sin(spawnAngle) * spawnDist;
        let sz = playerEnt0.z - Math.cos(spawnAngle) * spawnDist;
        const spawnCenterDist = Math.hypot(sx, sz);
        const spawnMaxR = arenaRadius - 18;
        if (spawnCenterDist > spawnMaxR) {
          sx *= spawnMaxR / spawnCenterDist;
          sz *= spawnMaxR / spawnCenterDist;
        }
        sim.stormChaserX = sx;
        sim.stormChaserZ = sz;
        sim.stormChaserRotY = Math.atan2(-(playerEnt0.x - sx), -(playerEnt0.z - sz));
        sim.stormChaserPassDir = 1;
        sim.stormChaserPassOffset = (Math.random() * 2 - 1) * 9;
        sim.stormChaserAge = 0;
        sim.stormChaserLifeLeft = 20;
        sim.stormChaserLeaving = false;
        sim.stormChaserActive = true;
        rig.root.position.set(sx, 0, sz);
        rig.root.rotation.y = sim.stormChaserRotY;
        rig.root.visible = true;
        if (sim.stormMarker) {
          sim.stormMarker.position.set(sx, 0, sz);
          sim.stormMarker.visible = true;
        }
        pushKillFeed(vehicleName(sim.activeStormIdx), t.vehicleAppearedFeed, '#f59e0b', true);
        onVoiceClip?.('vehicle');
      }
    } else if (activeVehicle) {
      sim.stormChaserAge += dt;
      sim.stormChaserLifeLeft -= dt;
      if (!sim.stormChaserLeaving && sim.stormChaserLifeLeft <= 0) sim.stormChaserLeaving = true;
      let tx = sim.stormChaserX;
      let tz = sim.stormChaserZ;
      if (playerEnt0 && !sim.stormChaserLeaving) {
        tx = playerEnt0.x + sim.stormChaserPassOffset;
        tz = playerEnt0.z + sim.stormChaserPassDir * 55;
        const targetCenterDist = Math.hypot(tx, tz);
        const targetMaxR = arenaRadius - 12;
        if (targetCenterDist > targetMaxR) {
          tx *= targetMaxR / targetCenterDist;
          tz *= targetMaxR / targetCenterDist;
        }
        if ((sim.stormChaserZ - playerEnt0.z) * sim.stormChaserPassDir > 42) {
          sim.stormChaserPassDir *= -1;
          sim.stormChaserPassOffset = (Math.random() * 2 - 1) * 10;
        }
      } else {
        const outLen = Math.hypot(sim.stormChaserX, sim.stormChaserZ) || 1;
        tx = sim.stormChaserX + (sim.stormChaserX / outLen) * 220;
        tz = sim.stormChaserZ + (sim.stormChaserZ / outLen) * 220;
      }
      const toTx = tx - sim.stormChaserX;
      const toTz = tz - sim.stormChaserZ;
      const distToTarget = Math.hypot(toTx, toTz);
      const desiredRot = Math.atan2(-toTx, -toTz);
      let turn = desiredRot - sim.stormChaserRotY;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const maxTurn = 1.7 * dt;
      sim.stormChaserRotY += Math.max(-maxTurn, Math.min(maxTurn, turn));
      const baseSpeed = getConfig('stormChaserSpeed');
      const speed = sim.stormChaserLeaving ? baseSpeed * 1.25 : distToTarget > 38 ? baseSpeed * 1.15 : baseSpeed * 0.95;
      sim.stormChaserX += -Math.sin(sim.stormChaserRotY) * speed * dt;
      sim.stormChaserZ += -Math.cos(sim.stormChaserRotY) * speed * dt;
      if (!sim.stormChaserLeaving) {
        const centerDist = Math.hypot(sim.stormChaserX, sim.stormChaserZ);
        const maxR = arenaRadius - 10;
        if (centerDist > maxR) {
          sim.stormChaserX *= maxR / centerDist;
          sim.stormChaserZ *= maxR / centerDist;
        }
      }
      activeVehicle.root.position.set(sim.stormChaserX, 0, sim.stormChaserZ);
      activeVehicle.root.rotation.y = sim.stormChaserRotY;
      updateStormChaserRig(activeVehicle, dt, nowTime, speed);
      if (sim.stormMarker) {
        sim.stormMarker.position.set(sim.stormChaserX, 0, sim.stormChaserZ);
        sim.stormMarker.rotation.y += dt * 1.4;
        const pulse = 1 + Math.sin(nowTime * 6) * 0.1;
        sim.stormMarker.scale.set(pulse, 1, pulse);
      }
      if (sim.stormMarkerRingMat) sim.stormMarkerRingMat.opacity = 0.7 + Math.sin(nowTime * 6) * 0.25;
      if (sim.stormMarkerPillarMat) sim.stormMarkerPillarMat.opacity = 0.13 + Math.sin(nowTime * 5) * 0.05;
      const distToPlayer = playerEnt0
        ? Math.hypot(sim.stormChaserX - playerEnt0.x, sim.stormChaserZ - playerEnt0.z)
        : 0;
      if (sim.stormChaserLeaving && (distToPlayer > 105 || sim.stormChaserAge > 29)) {
        sim.stormChaserActive = false;
        activeVehicle.root.visible = false;
        if (sim.stormMarker) sim.stormMarker.visible = false;
        sim.stormChaserTimer = nextStormInterval();
      }
    }

    const rainSuctionBonus = sim.isRaining ? 1 + getConfig('rainSuctionBonusPct') : 1;
    const assistSuctionBonus = assistOn ? 1.22 : 1.0;

    // --- 4. Player & Bots Movement + Solid Building Collision ---
    const actions = inputRef.current?.actions;
    const tState = touchRef.current;

    for (let i = 0; i < sim.tornadoes.length; i++) {
      const ent = sim.tornadoes[i];
      if (!ent.alive) {
        ent.respawnTimer -= dtClamped;
        if (ent.collapseAnim > 0) {
          ent.collapseAnim = Math.max(0, ent.collapseAnim - dtClamped * 2.5);
          ent.rig.root.scale.set(1 + (1 - ent.collapseAnim) * 0.4, ent.collapseAnim, 1 + (1 - ent.collapseAnim) * 0.4);
          if (ent.collapseAnim === 0) ent.rig.root.visible = false;
        }
        if (ent.respawnTimer <= 0) {
          respawnTornadoAtEdge(ent);
        }
        continue;
      }

      if (ent.invulnTimer > 0) {
        ent.invulnTimer = Math.max(0, ent.invulnTimer - dtClamped);
        ent.rig.root.visible = Math.floor(nowTime * 14) % 2 === 0 || ent.invulnTimer <= 0;
      } else {
        ent.rig.root.visible = true;
      }
      ent.rig.root.scale.set(1, 1, 1);

      const efInfo = getEfInfo(ent.mass);
      let maxSpeed =
        getConfig('playerBaseSpeed') *
        efInfo.spec.speedMult *
        (ent.isPlayer ? 1.0 : assistOn ? 0.86 : 0.96);

      let dirX = 0;
      let dirZ = 0;

      if (ent.isPlayer) {
        let keyX = 0;
        let keyZ = 0;
        if (actions) {
          if (actions.left) keyX -= 1;
          if (actions.right) keyX += 1;
          if (actions.up) keyZ -= 1;
          if (actions.down) keyZ += 1;
        }
        const keyLen = Math.hypot(keyX, keyZ);
        if (keyLen > 0) {
          keyX /= keyLen;
          keyZ /= keyLen;
          const prevDot = keyX * sim.prevKeyX + keyZ * sim.prevKeyZ;
          if (prevDot < 0.25) {
            const tapSpeed = maxSpeed * getConfig('keyboardTapBoost');
            const curAlong = ent.vx * keyX + ent.vz * keyZ;
            if (curAlong < tapSpeed) {
              ent.vx += keyX * (tapSpeed - curAlong);
              ent.vz += keyZ * (tapSpeed - curAlong);
            }
          }
        }
        sim.prevKeyX = keyX;
        sim.prevKeyZ = keyZ;
        dirX += keyX;
        dirZ += keyZ;

        if (tState.stickActive) {
          const shaped = shapeStick(tState.stickX, tState.stickY, getConfig('touchDeadZone'), getConfig('touchSteerExpo'));
          dirX += shaped.x;
          dirZ += shaped.y;
        }
        if (sim.dragOrigin && Math.hypot(sim.mouseDragVec.x, sim.mouseDragVec.y) > 0.05) {
          dirX += sim.mouseDragVec.x;
          dirZ += sim.mouseDragVec.y;
        }
        const len = Math.hypot(dirX, dirZ);
        if (len > 1) {
          dirX /= len;
          dirZ /= len;
        }

        // Heading follows the input direction (joystick / keys / drag).
        // Joystick tilt magnitude already scales speed via dir length (<1).
        if (Math.hypot(dirX, dirZ) > 0.05) {
          sim.playerHeading = Math.atan2(dirX, dirZ);
        }

        // --- BOOST button: 1.6× speed while stamina lasts ---
        const wantBoost = Boolean(inputRef.current?.boost);
        sim.boosting = wantBoost && sim.boostStamina > 0.02;
        if (sim.boosting) {
          sim.boostStamina = Math.max(0, sim.boostStamina - dtClamped * 0.34);
          maxSpeed *= 1.6;
          if (Math.hypot(dirX, dirZ) <= 0.05) {
            dirX = Math.sin(sim.playerHeading);
            dirZ = Math.cos(sim.playerHeading);
          }
        } else {
          sim.boostStamina = Math.min(1, sim.boostStamina + dtClamped * 0.2);
        }
      } else {
        ent.aiDecisionTimer -= dt;
        if (ent.aiDecisionTimer <= 0) {
          ent.aiDecisionTimer = 0.5 + Math.random() * 0.5;
          let danger: TornadoEntity | null = null;
          let dangerDist = 42;
          let prey: TornadoEntity | null = null;
          let preyDist = 48;
          const ratio = getConfig('tornadoEatRatio');
          for (let j = 0; j < sim.tornadoes.length; j++) {
            const other = sim.tornadoes[j];
            if (other.id === ent.id || !other.alive || other.invulnTimer > 0) continue;
            const d = Math.hypot(other.x - ent.x, other.z - ent.z);
            if (other.mass >= ent.mass * ratio && d < dangerDist) {
              danger = other;
              dangerDist = d;
            } else if (ent.mass >= other.mass * ratio && d < preyDist) {
              prey = other;
              preyDist = d;
            }
          }
          if (danger) {
            const fx = ent.x - danger.x;
            const fz = ent.z - danger.z;
            const fl = Math.hypot(fx, fz) || 1;
            ent.aiTargetX = Math.max(-arenaRadius + 24, Math.min(arenaRadius - 24, ent.x + (fx / fl) * 55));
            ent.aiTargetZ = Math.max(-arenaRadius + 24, Math.min(arenaRadius - 24, ent.z + (fz / fl) * 55));
          } else if (prey) {
            ent.aiTargetX = prey.x;
            ent.aiTargetZ = prey.z;
          } else {
            let bestProp: SwallowableProp | null = null;
            let bestD = 90;
            for (let pIdx = 0; pIdx < city.props.length; pIdx += 2) {
              const p = city.props[pIdx];
              if (!p.alive || p.swallowing || p.minEf > ent.ef) continue;
              const d = Math.hypot(p.x - ent.x, p.z - ent.z);
              if (d < bestD) {
                bestD = d;
                bestProp = p;
              }
            }
            if (bestProp) {
              ent.aiTargetX = bestProp.x;
              ent.aiTargetZ = bestProp.z;
            } else if (Math.hypot(ent.aiTargetX - ent.x, ent.aiTargetZ - ent.z) < 16) {
              const a = Math.random() * Math.PI * 2;
              const rr = 40 + Math.random() * (arenaRadius - 60);
              ent.aiTargetX = Math.cos(a) * rr;
              ent.aiTargetZ = Math.sin(a) * rr;
            }
          }
        }
        const dx = ent.aiTargetX - ent.x;
        const dz = ent.aiTargetZ - ent.z;
        const dl = Math.hypot(dx, dz);
        if (dl > 1) {
          dirX = dx / dl;
          dirZ = dz / dl;
        }
      }

      const targetVx = dirX * maxSpeed;
      const targetVz = dirZ * maxSpeed;
      const rate = Math.hypot(dirX, dirZ) > 0.05 ? getConfig('accelerationRate') : getConfig('decelerationRate');
      ent.vx = approach(ent.vx, targetVx, rate, dt);
      ent.vz = approach(ent.vz, targetVz, rate, dt);
      ent.x += ent.vx * dt;
      ent.z += ent.vz * dt;

      // Solid sliding collision against structures too big to swallow
      const colRadius = Math.max(2.1, ent.displayRadius * 0.48);
      for (let bIdx = 0; bIdx < city.solidBuildings.length; bIdx++) {
        const b = city.solidBuildings[bIdx];
        if (!b.alive || b.swallowing || ent.ef >= b.minEf) continue;
        const dx = ent.x - b.x;
        const dz = ent.z - b.z;
        const clampedX = Math.max(-b.halfW, Math.min(b.halfW, dx));
        const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, dz));
        const diffX = dx - clampedX;
        const diffZ = dz - clampedZ;
        const distSq = diffX * diffX + diffZ * diffZ;
        if (distSq < colRadius * colRadius) {
          let nx = 0;
          let nz = 0;
          let pen = 0;
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            nx = diffX / dist;
            nz = diffZ / dist;
            pen = colRadius - dist;
          } else {
            const overlapX = b.halfW - Math.abs(dx);
            const overlapZ = b.halfD - Math.abs(dz);
            if (overlapX < overlapZ) {
              nx = dx >= 0 ? 1 : -1;
              pen = overlapX + colRadius;
            } else {
              nz = dz >= 0 ? 1 : -1;
              pen = overlapZ + colRadius;
            }
          }
          ent.x += nx * (pen + 0.02);
          ent.z += nz * (pen + 0.02);
          const vn = ent.vx * nx + ent.vz * nz;
          if (vn < 0) {
            ent.vx -= vn * nx;
            ent.vz -= vn * nz;
          }
          if (!ent.isPlayer && ent.aiDecisionTimer < 0.35) {
            ent.aiTargetX = ent.x - nz * 34 + nx * 12;
            ent.aiTargetZ = ent.z + nx * 34 + nz * 12;
            ent.aiDecisionTimer = 0.45;
          }
        }
      }

      const distCenter = Math.hypot(ent.x, ent.z);
      const maxR = arenaRadius - Math.max(4, ent.displayRadius * 0.45);
      if (distCenter > maxR) {
        const k = maxR / distCenter;
        ent.x *= k;
        ent.z *= k;
        ent.vx *= 0.4;
        ent.vz *= 0.4;
      }

      const newEf = efInfo.spec.level;
      if (newEf > ent.ef) {
        ent.ef = newEf;
        if (ent.ef > ent.highestEf) ent.highestEf = ent.ef;
        spawnShockwave(ent.x, ent.z, efInfo.interpolatedRadius * 2.6, ent.rig.skin.popupColor);
        if (ent.isPlayer) {
          sim.shakeTime = 0.45;
          sim.shakeIntensity = 0.9 + ent.ef * 0.25;
          gameAudio.playLevelUpStinger();
          onScreenEffect('levelup', ent.rig.skin.popupColor, t.levelUpBanner(efInfo.spec.label));
          onVoiceClip?.('levelup');
          emitWorldPopup(ent.x, ent.displayHeight * 0.85, ent.z, t.levelUpPopup(efInfo.spec.label), ent.rig.skin.popupColor, 1.5);
        }
      }

      const stiffness = 62;
      const damping = 9.5;
      ent.velHeight += ((efInfo.interpolatedHeight - ent.displayHeight) * stiffness - ent.velHeight * damping) * dt;
      ent.displayHeight += ent.velHeight * dt;
      ent.velRadius += ((efInfo.interpolatedRadius - ent.displayRadius) * stiffness - ent.velRadius * damping) * dt;
      ent.displayRadius += ent.velRadius * dt;

      const suctionRadius =
        Math.max(getConfig('suctionRadiusBase'), ent.displayRadius * 1.18) *
        rainSuctionBonus *
        (ent.isPlayer ? assistSuctionBonus : 1.0);

      ent.rig.root.position.set(ent.x, 0, ent.z);
      updateTornadoRig(
        ent.rig,
        nowTime,
        dt,
        ent.displayHeight,
        ent.displayRadius,
        suctionRadius,
        ent.vx,
        ent.vz,
        ent.isPlayer,
        sim.reducedFx,
      );

      // Ground Trail Dots — Lv2+ vibrant color; Lv5 rainbow trail, denser + longer
      ent.trailTimer -= dt;
      if (ent.trailTimer <= 0 && Math.hypot(ent.vx, ent.vz) > 4) {
        ent.trailTimer = sim.reducedFx ? 0.14 : ent.skinLevel >= 5 ? 0.045 : 0.08;
        const dot = sim.trailPool[sim.trailIdx];
        sim.trailIdx = (sim.trailIdx + 1) % TRAIL_POOL_SIZE;
        dot.active = true;
        dot.x = ent.x + (Math.random() - 0.5) * ent.displayRadius * 0.35;
        dot.y = 0.14;
        dot.z = ent.z + (Math.random() - 0.5) * ent.displayRadius * 0.35;
        dot.scale = Math.max(0.75, ent.displayRadius * (ent.skinLevel >= 5 ? 0.6 : ent.skinLevel >= 2 ? 0.5 : 0.38));
        dot.life = 0;
        dot.maxLife = ent.skinLevel >= 5 ? 2.8 : ent.skinLevel >= 2 ? 2.1 : 1.35;
        dot.color =
          ent.skinLevel >= 5 || (ent.skinLevel >= 2 && ent.rig.skin.isRainbow)
            ? tmpColor.setHSL((nowTime * 0.55 + ent.displayRadius * 0.02) % 1, 0.92, 0.62).getStyle()
            : ent.skinLevel >= 2
              ? ent.rig.skin.trailLv2Color
              : '#94a3b8';
      }

      // Storm-Chaser Vehicle Swallow
      if (sim.stormChaserActive && activeVehicle) {
        const scDist = Math.hypot(sim.stormChaserX - ent.x, sim.stormChaserZ - ent.z);
        if (scDist < suctionRadius + 3.2 && (ent.isPlayer || sim.stormChaserAge >= 5)) {
          const bonusPct = getConfig('stormChaserMassBonusPct');
          const bonusMass = Math.max(22, Math.round(ent.mass * bonusPct));
          ent.mass += bonusMass;
          ent.score += Math.round(bonusMass * 2.5);
          ent.vehiclesSwallowed += 1;
          sim.stormChaserActive = false;
          sim.stormChaserTimer = getConfig('stormChaserIntervalSec') + Math.random() * 8 - 4;
          activeVehicle.root.visible = false;
          if (sim.stormMarker) sim.stormMarker.visible = false;
          spawnBurst(sim.stormChaserX, 2.5, sim.stormChaserZ, '#f59e0b', 16, 18);
          spawnShockwave(sim.stormChaserX, sim.stormChaserZ, ent.displayRadius * 3.0, '#fde047');
          pushKillFeed(ent.name, `${STORM_VEHICLE_NAMES[sim.activeStormIdx]} (+15%)`, ent.rig.skin.popupColor, true);
          if (ent.isPlayer) {
            gameAudio.playPowerupChime();
            onScreenEffect('flash', '#fef08a');
            
            emitWorldPopup(ent.x, ent.displayHeight * 0.75, ent.z, t.stormBonusPopup, '#fde047', 1.45);
          }
        }
      }
    }

    // --- 5. Props Suction, Spiral Up & Respawn ---
    const props = city.props;
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      if (!prop.alive) {
        prop.respawnTimer -= dt;
        if (prop.respawnTimer <= 0) {
          prop.alive = true;
          prop.swallowing = false;
          prop.x = prop.homeX;
          prop.z = prop.homeZ;
          showPropVisual(prop, prop.x, 0, prop.z, 1, 0, prop.rotY, 0);
        }
        continue;
      }
      if (prop.swallowing) {
        prop.swallowTime += dt;
        const owner = sim.tornadoes.find((t) => t.id === prop.swallowOwnerId);
        const dur = prop.isSolidBuilding ? 0.68 : 0.85;
        const p = Math.min(1, prop.swallowTime / dur);
        if (!owner || !owner.alive || p >= 1) {
          prop.alive = false;
          prop.swallowing = false;
          prop.respawnTimer = prop.minEf >= 3 ? 22 : prop.minEf >= 2 ? 15 : 10;
          hidePropVisual(prop);
          continue;
        }
        const ang = prop.swallowAngle + p * Math.PI * 4.5;
        const rad = (1 - p * 0.6) * (owner.displayRadius * 0.88);
        const y = p * owner.displayHeight * 0.82;
        const px = owner.x + Math.cos(ang) * rad;
        const pz = owner.z + Math.sin(ang) * rad;
        const sc = Math.max(0.06, 1 - p * 0.92);
        if (prop.isSolidBuilding) showPropVisual(prop, px, y, pz, sc, 0, ang, 0);
        else showPropVisual(prop, px, y, pz, sc, p * 5, ang, p * 4);
        continue;
      }

      for (let j = 0; j < sim.tornadoes.length; j++) {
        const ent = sim.tornadoes[j];
        if (!ent.alive) continue;
        const suctionR =
          Math.max(getConfig('suctionRadiusBase'), ent.displayRadius * 1.18) *
          rainSuctionBonus *
          (ent.isPlayer ? assistSuctionBonus : 1.0);
        const d = Math.hypot(prop.x - ent.x, prop.z - ent.z);
        if (d < suctionR + prop.baseRadius * 0.55) {
          if (ent.ef >= prop.minEf) {
            prop.swallowing = true;
            prop.swallowTime = 0;
            prop.swallowOwnerId = ent.id;
            prop.swallowStartX = prop.x;
            prop.swallowStartY = 0;
            prop.swallowStartZ = prop.z;
            prop.swallowAngle = Math.atan2(prop.z - ent.z, prop.x - ent.x);
            ent.mass += prop.massValue;
            ent.score += prop.scoreValue;
            ent.objectsSwallowed += 1;
            spawnBurst(prop.x, Math.min(3, prop.baseHeight * 0.4), prop.z, prop.colorHex, sim.reducedFx ? 2 : 4, 10);

            if (ent.isPlayer) {
              gameAudio.playSwallowPop(prop.minEf);
              emitWorldPopup(prop.x, prop.baseHeight + 1.5, prop.z, `+${prop.scoreValue}`, ent.rig.skin.popupColor, prop.minEf >= 2 ? 1.2 : 1.0);
              const nowMs = performance.now();
              sim.comboTimes.push(nowMs);
              const winMs = getConfig('comboWindowSec') * 1000;
              sim.comboTimes = sim.comboTimes.filter((ts) => nowMs - ts <= winMs);
              sim.comboCount = sim.comboTimes.length;
              if (sim.comboCount > sim.bestCombo) sim.bestCombo = sim.comboCount;
              if (sim.comboCount > 0 && sim.comboCount % getConfig('comboTarget') === 0) {
                const bonus = getConfig('comboBonusMass');
                ent.mass += bonus;
                ent.score += bonus * 2;
                gameAudio.playPowerupChime();
                emitWorldPopup(ent.x, ent.displayHeight * 0.72, ent.z, `Combo x${sim.comboCount}! +${bonus * 2}`, '#fb923c', 1.38);
              }
            }
            break;
          } else if (Math.random() < dt * 7) {
            spawnBurst(prop.x, prop.baseHeight * 0.45, prop.z, prop.colorHex, 1, 9);
          }
        }
      }
    }

    // --- 6. Tornado vs Tornado ---
    const eatRatio = getConfig('tornadoEatRatio');
    for (let i = 0; i < sim.tornadoes.length; i++) {
      const a = sim.tornadoes[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < sim.tornadoes.length; j++) {
        const b = sim.tornadoes[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const touchDist = (a.displayRadius + b.displayRadius) * 0.56;
        if (dist >= touchDist) continue;
        const invuln = a.invulnTimer > 0 || b.invulnTimer > 0;
        if (!invuln && a.mass >= b.mass * eatRatio) {
          a.mass += b.mass * 0.42;
          a.score += Math.max(30, Math.round(b.score * 0.45));
          a.botsEaten += 1;
          b.alive = false;
          b.respawnTimer = 2.6;
          b.collapseAnim = 1.0;
          spawnBurst(b.x, b.displayHeight * 0.4, b.z, b.rig.skin.particleColor, 18, 20);
          spawnShockwave(a.x, a.z, a.displayRadius * 3.0, a.rig.skin.popupColor);
          pushKillFeed(a.name, b.name, a.rig.skin.popupColor);
          if (a.isPlayer || b.isPlayer) {
            sim.slowMoTimer = getConfig('slowMoDurationSec');
            sim.shakeTime = 0.5;
            sim.shakeIntensity = 1.4;
          }
          if (a.isPlayer) {
            gameAudio.playMergeWhoosh();
            emitWorldPopup(a.x, a.displayHeight * 0.78, a.z, t.atePopup(b.name), '#fde047', 1.45);
          } else if (b.isPlayer) {
            gameAudio.playDeathCollapse();
            onScreenEffect('desaturate');
            onVoiceClip?.('swallowed');
          }
        } else if (!invuln && b.mass >= a.mass * eatRatio) {
          b.mass += a.mass * 0.42;
          b.score += Math.max(30, Math.round(a.score * 0.45));
          b.botsEaten += 1;
          a.alive = false;
          a.respawnTimer = 2.6;
          a.collapseAnim = 1.0;
          spawnBurst(a.x, a.displayHeight * 0.4, a.z, a.rig.skin.particleColor, 18, 20);
          spawnShockwave(b.x, b.z, b.displayRadius * 3.0, b.rig.skin.popupColor);
          pushKillFeed(b.name, a.name, b.rig.skin.popupColor);
          if (a.isPlayer || b.isPlayer) {
            sim.slowMoTimer = getConfig('slowMoDurationSec');
            sim.shakeTime = 0.5;
            sim.shakeIntensity = 1.4;
          }
          if (b.isPlayer) {
            gameAudio.playMergeWhoosh();
            emitWorldPopup(b.x, b.displayHeight * 0.78, b.z, t.atePopup(a.name), '#fde047', 1.45);
          } else if (a.isPlayer) {
            gameAudio.playDeathCollapse();
            onScreenEffect('desaturate');
            onVoiceClip?.('swallowed');
          }
        } else {
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          const push = (touchDist - dist) * 0.65 + 1.5;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
          a.vx -= nx * 20;
          a.vz -= nz * 20;
          b.vx += nx * 20;
          b.vz += nz * 20;
          spawnShockwave((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, Math.max(a.displayRadius, b.displayRadius) * 1.9, '#ffffff');
          if (a.isPlayer || b.isPlayer) {
            gameAudio.playShieldBlock();
            sim.shakeTime = 0.16;
            sim.shakeIntensity = 0.5;
          }
        }
      }
    }

    // --- 7. Trail, Burst & Shockwaves ---
    if (trailInstRef.current) {
      const im = trailInstRef.current;
      for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
        const d = sim.trailPool[i];
        if (!d.active) {
          tmpMat.makeScale(0, 0, 0);
          im.setMatrixAt(i, tmpMat);
          continue;
        }
        d.life += dtClamped;
        if (d.life >= d.maxLife) {
          d.active = false;
          tmpMat.makeScale(0, 0, 0);
          im.setMatrixAt(i, tmpMat);
          continue;
        }
        const f = 1 - d.life / d.maxLife;
        tmpScale.set(d.scale * f, 0.04, d.scale * f);
        tmpMat.compose(tmpVec.set(d.x, d.y, d.z), tmpQuat.identity(), tmpScale);
        im.setMatrixAt(i, tmpMat);
        im.setColorAt(i, tmpColor.set(d.color));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }

    if (burstInstRef.current) {
      const im = burstInstRef.current;
      for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
        const p = sim.burstPool[i];
        if (!p.active) {
          tmpMat.makeScale(0, 0, 0);
          im.setMatrixAt(i, tmpMat);
          continue;
        }
        p.life += dtClamped;
        if (p.life >= p.maxLife) {
          p.active = false;
          tmpMat.makeScale(0, 0, 0);
          im.setMatrixAt(i, tmpMat);
          continue;
        }
        p.vy -= 26 * dtClamped;
        p.x += p.vx * dtClamped;
        p.y = Math.max(0.1, p.y + p.vy * dtClamped);
        p.z += p.vz * dtClamped;
        const f = 1 - p.life / p.maxLife;
        tmpScale.setScalar(p.scale * f);
        tmpEuler.set(p.life * 7, p.life * 9, 0);
        tmpQuat.setFromEuler(tmpEuler);
        tmpMat.compose(tmpVec.set(p.x, p.y, p.z), tmpQuat, tmpScale);
        im.setMatrixAt(i, tmpMat);
        im.setColorAt(i, tmpColor.set(p.color));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < sim.shockwaves.length; i++) {
      const sw = sim.shockwaves[i];
      if (!sw.active) continue;
      sw.life += dtClamped;
      const p = sw.life / sw.maxLife;
      if (p >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const s = 1.2 + (sw.maxScale - 1.2) * (1 - Math.pow(1 - p, 2));
      sw.mesh.scale.set(s, 1, s);
      sw.mat.opacity = (1 - p) * 0.85;
    }

    // --- 8. Camera Follow + Shake + Shadow ---
    const player = sim.tornadoes[0];
    const pEf = getEfInfo(player.mass);
    const aspect = size.width / Math.max(1, size.height);
    const portraitPullback = aspect < 1 ? Math.min(1.65, 1 / Math.sqrt(Math.max(aspect, 0.45))) : 1;
    if (camera instanceof THREE.PerspectiveCamera) {
      const baseFov = getConfig('fov');
      const targetFov = aspect < 1 ? Math.min(82, baseFov / Math.pow(Math.max(aspect, 0.45), 0.42)) : baseFov;
      if (Math.abs(camera.fov - targetFov) > 0.4 || camera.near < 1.0 || camera.far > 950) {
        camera.fov = approach(camera.fov, targetFov, 6, dtClamped);
        camera.near = 1.5;
        camera.far = 900;
        camera.updateProjectionMatrix();
      }
    }

    const camDist = pEf.interpolatedCamDist * portraitPullback;
    const camHeight = pEf.interpolatedCamHeight * (aspect < 1 ? 1.18 : 1);
    tmpVec.set(player.x, camHeight, player.z + camDist);
    camera.position.lerp(tmpVec, Math.min(1, dtClamped * 5.2));
    if (sim.shakeTime > 0) {
      sim.shakeTime = Math.max(0, sim.shakeTime - dtClamped);
      const amt = sim.shakeIntensity * (sim.shakeTime / 0.45);
      camera.position.x += (Math.random() - 0.5) * amt * 1.4;
      camera.position.y += (Math.random() - 0.5) * amt * 1.4;
    }
    tmpVec2.set(player.x, Math.max(2, player.displayHeight * 0.34), player.z);
    camera.lookAt(tmpVec2);

    if (sunRef.current) {
      sunRef.current.position.set(player.x + 42, 74, player.z + 46);
      sunRef.current.target.position.set(player.x, 0, player.z);
      sunRef.current.target.updateMatrixWorld();
    }

    const playerSpeedNorm = Math.min(1, Math.hypot(player.vx, player.vz) / getConfig('playerBaseSpeed'));
    gameAudio.updateWindLoop(true, player.ef, playerSpeedNorm, sim.isRaining);

    // --- 9. Throttled HUD Snapshot (~10Hz) ---
    sim.hudThrottle -= dtClamped;
    if (sim.hudThrottle <= 0) {
      sim.hudThrottle = 0.1;
      const nowMs = performance.now();
      const winMs = getConfig('comboWindowSec') * 1000;
      sim.comboTimes = sim.comboTimes.filter((ts) => nowMs - ts <= winMs);
      sim.comboCount = sim.comboTimes.length;
      const comboTimeLeft =
        sim.comboTimes.length > 0 ? Math.max(0, (winMs - (nowMs - sim.comboTimes[0])) / 1000) : 0;

      const sorted = [...sim.tornadoes].sort((a, b) => b.score - a.score || b.mass - a.mass);
      const playerRank = sorted.findIndex((t) => t.isPlayer) + 1;
      if (playerRank < sim.prevRank) sim.rankChangedAt = nowMs;
      sim.prevRank = playerRank;
      sim.killFeed = sim.killFeed.filter((k) => nowMs - k.createdAt < 5500);

      // --- Chased warning: a bigger tornado close + closing in ---
      {
        let threat: TornadoEntity | null = null;
        let threatDist = Infinity;
        if (player.alive && player.invulnTimer <= 0) {
          for (const t of sim.tornadoes) {
            if (t.isPlayer || !t.alive) continue;
            const bigger = t.mass > player.mass * 1.3 || t.ef > player.ef;
            if (!bigger) continue;
            const d = Math.hypot(t.x - player.x, t.z - player.z);
            if (d < threatDist) {
              threatDist = d;
              threat = t;
            }
          }
        }
        const closing = threat !== null && threatDist < sim.prevThreatDist + 1.5;
        const wasChased = sim.chasedActive;
        sim.chasedActive = threat !== null && threatDist <= 38 && (closing || threatDist <= 26);
        sim.chaserName = sim.chasedActive && threat ? threat.name : '';
        sim.prevThreatDist = threat ? threatDist : Infinity;
        if (sim.chasedActive && !wasChased && nowMs - sim.lastChasedVoiceAt >= 8000) {
          sim.lastChasedVoiceAt = nowMs;
          onVoiceClip?.('chased');
        }
      }

      // --- Prey hint: a weaker tornado nearby that the player can eat ---
      {
        let prey: TornadoEntity | null = null;
        let preyDist = Infinity;
        if (player.alive && player.invulnTimer <= 0) {
          for (const t of sim.tornadoes) {
            if (t.isPlayer || !t.alive || t.invulnTimer > 0) continue;
            const weaker = t.ef < player.ef || t.mass < player.mass * 0.75;
            if (!weaker) continue;
            const d = Math.hypot(t.x - player.x, t.z - player.z);
            if (d < preyDist) {
              preyDist = d;
              prey = t;
            }
          }
        }
        sim.preyNear = prey !== null && preyDist <= 30;
        sim.preyName = sim.preyNear && prey ? prey.name : '';
        // Voice fires whenever prey is near and no chase warning is active;
        // the 10s cooldown prevents repeats (a chase at the exact moment
        // prey appears must not swallow the hint forever).
        if (
          sim.preyNear &&
          !sim.chasedActive &&
          nowMs - sim.lastPreyVoiceAt >= 10000
        ) {
          sim.lastPreyVoiceAt = nowMs;
          onVoiceClip?.('prey');
        }
      }

      let arrow = {visible: false, xPct: 50, yPct: 50, angleDeg: 0, distance: 0};
      let markerHud = {visible: false, xPct: 50, yPct: 50, distance: 0};
      if (sim.stormChaserActive) {
        tmpVec.set(sim.stormChaserX, 3.5, sim.stormChaserZ).project(camera);
        const onScreen = tmpVec.z < 1 && Math.abs(tmpVec.x) <= 0.92 && Math.abs(tmpVec.y) <= 0.88;
        if (onScreen) {
          markerHud = {
            visible: true,
            xPct: 50 + tmpVec.x * 50,
            yPct: 50 - tmpVec.y * 50,
            distance: Math.round(Math.hypot(sim.stormChaserX - player.x, sim.stormChaserZ - player.z)),
          };
        }
        if (!onScreen) {
          const sx = tmpVec.z > 1 ? -tmpVec.x : tmpVec.x;
          const sy = tmpVec.z > 1 ? -tmpVec.y : tmpVec.y;
          const ang = Math.atan2(sy, sx);
          arrow = {
            visible: true,
            xPct: 50 + Math.cos(ang) * 40,
            yPct: 50 - Math.sin(ang) * 34,
            angleDeg: (-ang * 180) / Math.PI,
            distance: Math.round(Math.hypot(sim.stormChaserX - player.x, sim.stormChaserZ - player.z)),
          };
        }
      }

      onHudUpdate({
        timeRemaining: sim.timeRemaining,
        playerMass: Math.round(player.mass),
        playerScore: Math.round(player.score),
        playerEf: player.ef,
        playerEfColor: pEf.spec.color,
        nextEfMass: pEf.nextSpec ? pEf.nextSpec.minMass : null,
        efProgress: pEf.progress,
        playerRank,
        prevRank: sim.prevRank,
        rankChangedAt: sim.rankChangedAt,
        leaderboard: sorted.slice(0, 5).map((e, idx) => ({
          id: e.id,
          name: e.name,
          mass: Math.round(e.mass),
          score: Math.round(e.score),
          ef: e.ef,
          skinId: e.skinId,
          isPlayer: e.isPlayer,
          rank: idx + 1,
        })),
        killFeed: [...sim.killFeed],
        comboCount: sim.comboCount,
        comboTimeLeft,
        isRaining: sim.isRaining,
        rainCountdown: Math.ceil(sim.isRaining ? sim.rainDurationLeft : sim.rainTimer),
        stormChaserActive: sim.stormChaserActive,
        stormChaserName: vehicleName(sim.activeStormIdx),
        stormChaserArrow: arrow,
        stormBanner: sim.stormChaserActive && sim.stormChaserAge < 4.5,
        stormMarkerHud: markerHud,
        respawning: !player.alive,
        invulnRemaining: player.invulnTimer,
        highSpeedNorm: playerSpeedNorm,
        boostStamina: sim.boostStamina,
        boosting: sim.boosting,
        preyNear: sim.preyNear,
        preyName: sim.preyName,
        minimap: {
          arenaRadius: getConfig('arenaRadius'),
          dots: sim.tornadoes.map((t) => ({
            x: t.x,
            z: t.z,
            massRatio: player.mass > 0 ? t.mass / player.mass : 1,
            alive: t.alive,
            isPlayer: t.isPlayer,
            name: t.name,
          })),
          vehicle: {
            active: sim.stormChaserActive,
            x: sim.stormChaserX,
            z: sim.stormChaserZ,
          },
          chased: sim.chasedActive,
          chaserName: sim.chaserName,
        },
      });

      setBotLabels(
        sim.tornadoes
          .filter((t) => !t.isPlayer && t.alive)
          .map((t) => ({id: t.id, name: t.name, ef: t.ef, skinId: t.skinId})),
      );
    }
  });

  const showLabels = gameState.status === 'PLAYING' && !isPausedOverlay;

  return (
    <group>
      <SkyGradientDome
        isRainingRef={isRainingRef}
        skyTopHex={mapCfg.skyTop}
        skyBottomHex={mapCfg.skyBottom}
      />

      <ambientLight color={mapCfg.ambientColor} intensity={mapCfg.ambientIntensity} />
      <hemisphereLight
        ref={hemiRef}
        color={mapCfg.hemiSkyColor}
        groundColor={mapCfg.hemiGroundColor}
        intensity={mapCfg.hemiIntensity}
      />
      <directionalLight
        ref={sunRef}
        color={mapCfg.sunColor}
        intensity={mapCfg.sunIntensity}
        position={[42, 74, 46]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={10}
        shadow-camera-far={220}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />

      <group ref={rootGroupRef} />

      <instancedMesh ref={trailInstRef} args={[undefined, undefined, TRAIL_POOL_SIZE]} renderOrder={1}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshBasicMaterial transparent opacity={0.5} depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </instancedMesh>

      <instancedMesh ref={burstInstRef} args={[undefined, undefined, BURST_PARTICLE_COUNT]}>
        <boxGeometry args={[0.85, 0.5, 0.85]} />
        <meshStandardMaterial roughness={0.75} flatShading />
      </instancedMesh>

      <lineSegments ref={rainRef} geometry={rainGeo} visible={false}>
        <lineBasicMaterial color="#e0f2fe" transparent opacity={0.62} />
      </lineSegments>

      {mapCfg.ambience !== 'none' && (
        <points ref={ambienceRef} geometry={ambienceGeo}>
          <pointsMaterial
            color={mapCfg.ambience === 'snow' ? '#ffffff' : '#fde68a'}
            size={mapCfg.ambience === 'snow' ? 1.15 : 0.95}
            transparent
            opacity={mapCfg.ambience === 'snow' ? 0.85 : 0.45}
            depthWrite={false}
          />
        </points>
      )}

      {showLabels &&
        botLabels.map((bl) => {
          const ent = simRef.current.tornadoes.find((t) => t.id === bl.id);
          if (!ent || !ent.alive) return null;
          const skin = SKIN_BY_ID[bl.skinId];
          return (
            <Html
              key={bl.id}
              position={[ent.x, ent.displayHeight + 2.8, ent.z]}
              center
              distanceFactor={65}
              zIndexRange={[10, 0]}
              style={{pointerEvents: 'none'}}>
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/75 border border-white/25 whitespace-nowrap shadow">
                <span className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: skin.popupColor}} />
                <span className="text-[10px] font-bold text-white leading-none">{bl.name}</span>
                <span className="text-[9px] font-black px-1 rounded bg-white/15 text-amber-300 leading-tight">
                  EF{bl.ef}
                </span>
              </div>
            </Html>
          );
        })}
    </group>
  );
}

// ============================================================================
// WEBGL CONTEXT CHECK & ERROR BOUNDARY
// ============================================================================
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component {
  declare readonly props: {readonly children: React.ReactNode};
  state: {error: Error | null} = {error: null};
  static getDerivedStateFromError(error: Error) {
    return {error};
  }
  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div role="alert" className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-200 p-6 text-center text-sm">
          {STRINGS[getSavedLang()].webglUnsupported}
        </div>
      );
    }
    return this.props.children;
  }
}

export function Game({
  gameState,
  gameStateRef,
  externalInputRef,
  touchRef,
  mapId,
  equippedSkin,
  equippedSkinLevel,
  previewSkin,
  previewSkinLevel,
  viewMode,
  isPausedOverlay,
  assistOn,
  lang,
  endSummary,
  onHudUpdate,
  onPopup,
  onScreenEffect,
  onVoiceClip,
  onMatchEnd,
  onSceneReady,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);
  const isPageVisible = usePageVisibility();

  const createGlRenderer = useCallback((defaultProps: any) => {
    try {
      const context =
        !defaultProps.context && defaultProps.canvas instanceof HTMLCanvasElement
          ? (defaultProps.canvas.getContext('webgl2', {
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }) ?? undefined)
          : undefined;
      const renderer = new THREE.WebGLRenderer({
        ...defaultProps,
        ...(context ? {context} : {}),
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.localClippingEnabled = false;
      return renderer;
    } catch (err) {
      console.error(err);
      setWebGlAvailable(false);
      return new Promise<never>(() => {});
    }
  }, []);

  const handleCanvasCreated = useCallback(
    ({camera, gl}: {camera: THREE.Camera; gl: THREE.WebGLRenderer}) => {
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.near = 1.5;
        camera.far = 900;
        camera.updateProjectionMatrix();
      }
      gl.setClearColor('#87cefa', 1);
    },
    [],
  );

  const mapCfg = MAP_BY_ID[mapId];
  const sceneBg = useMemo(() => new THREE.Color(mapCfg.fogColor), [mapCfg.fogColor]);

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="w-full h-full outline-none canvas-wrapper bg-gradient-to-b from-sky-500 to-sky-200">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            frameloop={!isPageVisible ? 'never' : 'always'}
            shadows
            resize={{offsetSize: true}}
            dpr={[1, 1.35]}
            gl={createGlRenderer as any}
            onCreated={handleCanvasCreated}
            scene={{background: sceneBg}}
            style={{width: '100%', height: '100%', display: 'block', background: mapCfg.fogColor}}>
            <Suspense fallback={null}>
              {viewMode === 'PLAY' ? (
                <ArenaScene
                  gameState={gameState}
                  gameStateRef={gameStateRef}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  mapId={mapId}
                  equippedSkin={equippedSkin}
                  equippedSkinLevel={equippedSkinLevel}
                  isPausedOverlay={isPausedOverlay}
                  assistOn={assistOn}
                  lang={lang}
                  onHudUpdate={onHudUpdate}
                  onPopup={onPopup}
                  onScreenEffect={onScreenEffect}
                  onVoiceClip={onVoiceClip}
                  onMatchEnd={onMatchEnd}
                  onSceneReady={onSceneReady}
                />
              ) : (
                <>
                  <ambientLight color={mapCfg.ambientColor} intensity={1.6} />
                  <hemisphereLight color={mapCfg.hemiSkyColor} groundColor={mapCfg.hemiGroundColor} intensity={1.35} />
                  <directionalLight color={mapCfg.sunColor} intensity={3.2} position={[18, 28, 22]} castShadow />
                  <PodiumShowcase
                    mode={viewMode}
                    mapId={mapId}
                    skinId={viewMode === 'SHOP' ? previewSkin : equippedSkin}
                    skinLevel={viewMode === 'SHOP' ? previewSkinLevel : equippedSkinLevel}
                    top3={endSummary?.top3}
                    onSceneReady={onSceneReady}
                  />
                </>
              )}
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <div role="alert" className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-200 p-6 text-center text-sm">
          {STRINGS[lang].webglUnsupported}
        </div>
      )}
    </div>
  );
}
