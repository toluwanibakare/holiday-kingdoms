// Interactive snowy 3D village canvas with device-orientation framing, ACES lighting, and Runefall-style HUD.
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars as ThreeStars } from '@react-three/drei';
import * as THREE from 'three';
import type { PlayerPublic } from '../../shared/types';
import { BUILDINGS, guardCountForLevel } from '../../shared/types';
import { playSfx, setVillageAmbience } from '../audio';
import type { AmbienceZone } from '../audio';
import { Terrain } from './Terrain';
import { BuildingPlot } from './Buildings3D';
import { EmblemStatue } from './EmblemStatue';
import { PlayerAvatar } from './Villagers';
import { CoinCounter } from '../effects';
import { PLOT_ORDER, getBuildingDef, lerpNumber, mixHex } from './layout';
import { useDeviceView } from './orientation';
import type { CameraPreset } from './orientation';
import { NeighborKingdoms, SHOWCASE_NEIGHBORS } from './NeighborKingdoms';

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

// Updates Three.js camera projection when switching between portrait and landscape orientation.
function ResponsiveCameraRig({ preset }: { preset: CameraPreset }) {
  const { camera } = useThree();
  const prevMode = useRef(preset.mode);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = preset.fov;
    cam.updateProjectionMatrix();
    if (prevMode.current !== preset.mode) {
      cam.position.set(...preset.position);
      prevMode.current = preset.mode;
    }
  }, [camera, preset]);

  return null;
}

// Reads the camera a few times a second and steers the village ambience:
// the look point picks the zone (bakery, market, plaza, icy water, or the
// quiet edge) and the camera distance sets how close, and how clear, it
// sounds. The closer you zoom, the clearer the place sounds.
const AMB_ZONES: { zone: AmbienceZone; x: number; z: number }[] = [
  { zone: 'bakery', x: -5.2, z: -3.1 },
  { zone: 'market', x: 3.9, z: 3.6 },
  { zone: 'plaza', x: 0, z: 0.35 },
  { zone: 'water', x: 9.4, z: 5.5 },
];

function VillageAmbience() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3 } | null;
  const last = useRef(0);
  useFrame((_, delta) => {
    last.current += delta;
    if (last.current < 0.2) return;
    last.current = 0;
    const target = controls?.target ?? new THREE.Vector3(0, 0, 0);
    const dist = camera.position.distanceTo(target);
    const closeness = Math.max(0, Math.min(1, 1.15 - dist / 16));
    let zone: AmbienceZone = 'edge';
    if (Math.hypot(target.x, target.z) <= 9) {
      let best = Infinity;
      for (const z of AMB_ZONES) {
        const d = Math.hypot(target.x - z.x, target.z - z.z);
        if (d < best) {
          best = d;
          zone = z.zone;
        }
      }
    }
    setVillageAmbience(zone, closeness);
  });
  return null;
}

export interface VillageSceneProps {
  player: PlayerPublic;
  darkness: number;
  moonPhase?: 'full' | 'half';
  mode?: 'landing' | 'play';
  canBuild?: boolean;
  onBuy?: (buildingId: string) => void;
  onChopTree?: (treeIndex: number) => void;
  onSwapPlots?: (a: string, b: string) => void;
  neighbors?: PlayerPublic[];
  onSelectNeighbor?: (player: PlayerPublic, isAlly: boolean) => void;
  subtitle?: string;
  heightClass?: string;
}

export function VillageScene({
  player,
  darkness,
  moonPhase = 'full',
  mode = 'play',
  canBuild = false,
  onBuy,
  onChopTree,
  onSwapPlots,
  neighbors,
  onSelectNeighbor,
  subtitle,
  heightClass = 'h-[430px] sm:h-[520px]',
}: VillageSceneProps) {
  const preset = useDeviceView();
  const [selectedId, setSelectedId] = useState<string>(mode === 'landing' ? '' : 'castle');
  const [rearrangeMode, setRearrangeMode] = useState(false);
  const [swapFirst, setSwapFirst] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(mode === 'landing');
  const effectiveNeighbors = neighbors ?? (mode === 'landing' ? SHOWCASE_NEIGHBORS : []);

  const towerCount = player.buildings.tower || 0;
  // Watch Towers reduce darkness around your kingdom at night.
  const effectiveDarkness = Math.max(0, darkness - towerCount * 0.14);

  // Ease the 3D sky and lights toward the target darkness instead of jumping
  // a full round at a time, so the day to night shift reads as a transition.
  const smoothRef = useRef(effectiveDarkness);
  const [smoothDark, setSmoothDark] = useState(effectiveDarkness);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const cur = smoothRef.current;
      const next = cur + (effectiveDarkness - cur) * 0.1;
      if (Math.abs(effectiveDarkness - next) < 0.004) {
        smoothRef.current = effectiveDarkness;
        setSmoothDark(effectiveDarkness);
        return;
      }
      smoothRef.current = next;
      setSmoothDark(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [effectiveDarkness]);
  const dark = smoothDark;

  // Track which building just grew, so its 3D plot pops with a sparkle burst.
  // The first render only records the counts, so buildings the player
  // already owns do not pop when the scene first loads.
  const prevCounts = useRef<Record<string, number>>({});
  const countsSeen = useRef(false);
  const [justBuilt, setJustBuilt] = useState<{ id: string; key: number } | null>(null);
  useEffect(() => {
    const counts = player.buildings;
    if (!countsSeen.current) {
      countsSeen.current = true;
      prevCounts.current = { ...counts };
      return;
    }
    let grown: string | null = null;
    for (const id of Object.keys(counts)) {
      if ((counts[id] || 0) > (prevCounts.current[id] || 0)) grown = id;
    }
    prevCounts.current = { ...counts };
    if (grown) {
      setJustBuilt({ id: grown, key: Date.now() });
      const t = setTimeout(() => setJustBuilt(null), 1000);
      return () => clearTimeout(t);
    }
  }, [player.buildings]);

  const moonLightScale = moonPhase === 'full' ? 1.0 : 0.72;
  const skyHex = useMemo(() => mixHex('#72b7df', moonPhase === 'full' ? '#0d1b3d' : '#060c1d', dark), [dark, moonPhase]);
  const ambientIntensity = lerpNumber(0.95, 0.44 * moonLightScale, dark);
  const sunIntensity = lerpNumber(1.65, 0.68 * moonLightScale, dark);
  const sunColor = useMemo(() => mixHex('#fff5e0', '#8fb6ff', dark), [dark]);

  const trees = player.trees ?? [0, 1, 2, 3, 4, 5, 6, 7];
  const protectionPct = Math.min(80, trees.length * 3 + (towerCount > 0 ? 50 : 0));
  const level = player.level ?? 1;
  const xp = player.xp ?? 0;
  const xpToNext = player.xpToNext ?? 0;
  const xpProgress = xpToNext > 0 ? Math.min(100, (xp / (xp + xpToNext)) * 100) : 100;
  const selectedDef = getBuildingDef(selectedId);
  const selectedOwned = player.buildings[selectedId] || 0;
  const canAfford = selectedDef
    ? player.coins >= selectedDef.coins && (player.bricks + (player.wood || 0)) >= selectedDef.bricks
    : false;

  const fallbackView = (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-3xl bg-slate-900/85 p-6 text-center text-white">
      <p className="text-lg font-black">Snowy 3D Village</p>
      <p className="mt-1 text-sm text-white/75">WebGL is unavailable on this browser.</p>
    </div>
  );

  const isLanding = mode === 'landing';

  return (
    <div
      data-village-scene
      className={`relative w-full overflow-hidden bg-[#09142e] ${
        isLanding ? 'h-full' : `rounded-3xl border-2 border-amber-300/40 shadow-2xl ${heightClass}`
      }`}
    >
      {/* Top ornate RPG HUD bar (hidden during clean landing showcase, shown in play mode) */}
      {!isLanding && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/45 to-transparent px-3 pb-5 pt-2.5 text-white">
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-amber-300/40 bg-[#1a2232]/85 px-2.5 py-1.5 backdrop-blur-sm">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl text-lg shadow"
              style={{ background: player.color }}
            >
              {player.emblem}
            </span>
            <div className="leading-tight">
              <div className="text-xs font-black tracking-wide text-amber-200">{player.name}</div>
              <div className="text-[11px] font-bold text-white/80">
                {subtitle ?? `${player.kingdomPoints} pts`} · {preset.mode}
              </div>
              {/* Level badge and XP bar: the level shows the kingdom's strength. */}
              <div className="mt-1 flex items-center gap-1.5">
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-[#3a2b00]">
                  ⭐ Lv {level}
                </span>
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-black/50 sm:w-20">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${xpProgress}%` }} />
                </span>
                <span className="text-[10px] font-bold text-white/70">
                  {xpToNext > 0 ? `${xpToNext} XP to Lv ${level + 1}` : 'Max'}
                </span>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <span className="rounded-xl border border-amber-300/40 bg-[#1a2232]/85 px-2 py-1 text-xs font-black text-amber-300 backdrop-blur-sm">
              <CoinCounter value={player.coins} size={14} />
            </span>
            <span className="rounded-xl border border-stone-300/30 bg-[#1a2232]/85 px-2 py-1 text-xs font-black text-stone-200 backdrop-blur-sm">
              🧱 {player.bricks}
            </span>
            <span className="rounded-xl border border-amber-700/50 bg-[#1a2232]/85 px-2 py-1 text-xs font-black text-amber-200 backdrop-blur-sm">
              🪵 {player.wood || 0}
            </span>
            <span
              title={`${trees.length} trees (+${trees.length * 3}%) ${towerCount > 0 ? '+ Tower (+50%)' : ''}`}
              className="hidden rounded-xl border border-sky-300/35 bg-[#1a2232]/85 px-2 py-1 text-xs font-black text-sky-200 backdrop-blur-sm sm:inline"
            >
              🛡️ {protectionPct}%
            </span>
            <span className="hidden rounded-xl border border-white/20 bg-[#1a2232]/85 px-2 py-1 text-xs font-bold text-white/90 backdrop-blur-sm md:inline">
              {dark < 0.45 ? '☀️ Day' : moonPhase === 'full' ? '🌕 Full Moon' : '🌗 Half Moon'}
            </span>
          </div>
        </div>
      )}

      {/* 3D Canvas with ACESFilmic tone mapping */}
      <WebGLErrorBoundary fallback={fallbackView}>
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          camera={{ position: preset.position, fov: preset.fov, near: 0.5, far: 95 }}
          onPointerMissed={() => setSelectedId('')}
        >
          <ResponsiveCameraRig preset={preset} />
          <color attach="background" args={[skyHex]} />
          <fog attach="fog" args={[skyHex, 26, 56]} />

          <ambientLight intensity={ambientIntensity} color="#d9ebff" />
          <hemisphereLight args={['#dff2ff', '#3a4a5e', lerpNumber(0.65, 0.3, dark)]} />
          <directionalLight
            position={[13, 19, 11]}
            intensity={sunIntensity}
            color={sunColor}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-near={2}
            shadow-camera-far={48}
            shadow-camera-left={-15}
            shadow-camera-right={15}
            shadow-camera-top={15}
            shadow-camera-bottom={-15}
          />

          {dark > 0.2 && (
            <ThreeStars radius={40} depth={12} count={520} factor={2.6} saturation={0.25} fade />
          )}

          <Terrain
            darkness={dark}
            moonPhase={moonPhase}
            trees={trees}
            guardCount={guardCountForLevel(level)}
            onChopTree={canBuild ? onChopTree : undefined}
          />

          <EmblemStatue
            emblem={player.emblem}
            kingdomColor={player.color}
            kingdomName={player.name}
            darkness={dark}
          />

          <VillageAmbience />

          {effectiveNeighbors.length > 0 && (
            <NeighborKingdoms
              neighbors={effectiveNeighbors}
              allyId={player.allyId}
              darkness={dark}
              onSelectNeighbor={onSelectNeighbor}
            />
          )}

          {PLOT_ORDER.map((id) => (
            <BuildingPlot
              key={id}
              buildingId={id}
              count={player.buildings[id] || 0}
              selected={selectedId === id || swapFirst === id}
              darkness={dark}
              kingdomColor={player.color}
              kingdomLevel={level}
              plotLayout={player.plotLayout}
              justBuilt={justBuilt?.id === id}
              justBuiltKey={justBuilt?.key ?? 0}
              onSelect={(picked) => {
                playSfx('click');
                setAutoRotate(false);
                if (rearrangeMode && onSwapPlots) {
                  if (!swapFirst) {
                    setSwapFirst(picked);
                  } else {
                    if (swapFirst !== picked) onSwapPlots(swapFirst, picked);
                    setSwapFirst(null);
                    setRearrangeMode(false);
                  }
                  return;
                }
                setSelectedId(picked);
              }}
            />
          ))}

          <PlayerAvatar character={player.character} />

          <OrbitControls
            makeDefault
            target={preset.target}
            autoRotate={autoRotate}
            autoRotateSpeed={0.55}
            enableDamping
            dampingFactor={0.08}
            minPolarAngle={0.42}
            maxPolarAngle={1.22}
            minDistance={preset.minDistance}
            maxDistance={preset.maxDistance}
            enablePan
            panSpeed={0.75}
            rotateSpeed={0.75}
            onStart={() => setAutoRotate(false)}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Floating Building Inspector card — anchored on the LEFT so right-side panels never cover it.
          Offset clears the taller HUD header (player chip now has a level/XP row, and the
          resource chips wrap to a second row on narrow screens): 160px on phone, 128px desktop. */}
      {selectedDef && !rearrangeMode && (
        <div className="absolute left-3 top-40 z-10 w-60 rounded-2xl border-2 border-amber-300/65 bg-[#141a26]/92 p-3 text-white shadow-2xl backdrop-blur-md sm:top-32">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-2xl">
                {selectedDef.icon}
              </span>
              <div>
                <div className="text-sm font-black leading-tight text-amber-200">{selectedDef.name}</div>
                <div className="text-[11px] font-bold text-white/75">
                  {selectedOwned > 0 ? `Built x${selectedOwned}` : 'Empty snowy plot'}
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedId('')}
              aria-label="Close inspector"
              className="rounded-lg bg-white/10 px-1.5 py-0.5 text-xs font-bold text-white/75 hover:bg-white/20"
            >
              ✕
            </button>
          </div>

          <p className="mt-1.5 text-xs leading-snug text-white/85">{selectedDef.desc}</p>

          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-black/35 p-2 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-amber-300/80">Cost</div>
              <div className="font-bold">🪙 {selectedDef.coins} · 🧱 {selectedDef.bricks}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-emerald-300/80">Bonus</div>
              <div className="font-bold text-emerald-300">+{selectedDef.points} pts</div>
            </div>
          </div>

          {/* The castle is the kingdom itself. Selecting it shows the
              kingdom's strength instead of a buy button. */}
          {selectedDef.id === 'castle' ? (
            <div className="mt-2.5 rounded-xl bg-amber-400/15 p-2.5 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wide text-amber-300/80">Your kingdom</div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-bold">
                <span>⭐ Level {level}</span>
                <span>⚔️ Attack {player.attack ?? 0}</span>
                <span>🛡️ Defense {player.defense ?? 0}</span>
                <span>💪 Strength {player.strength ?? 0}</span>
              </div>
              <p className="mt-1 leading-snug text-white/75">
                Your level shows your kingdom strength. Win rounds, build and duel to level up.
              </p>
            </div>
          ) : (
            canBuild && onBuy && (
              <button
                disabled={!canAfford}
                onClick={() => {
                  playSfx('buy');
                  onBuy(selectedDef.id);
                }}
                className="mt-2.5 w-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 py-2 text-xs font-black uppercase tracking-wide text-[#3a2500] shadow disabled:opacity-40 active:scale-95"
              >
                {selectedOwned > 0 ? 'Upgrade (+1)' : 'Build Here'}
              </button>
            )
          )}
        </div>
      )}

      {/* Bottom Upgrades Dock (shown in play mode) */}
      {!isLanding && (
        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-2.5 pb-2.5 pt-6">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {canBuild && onSwapPlots && (
              <button
                onClick={() => {
                  playSfx('click');
                  setRearrangeMode((v) => !v);
                  setSwapFirst(null);
                }}
                className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider active:scale-95 ${
                  rearrangeMode
                    ? 'border-amber-300 bg-amber-400 text-[#3a2500]'
                    : 'border-white/20 bg-[#161d2b]/90 text-amber-300'
                }`}
              >
                {rearrangeMode ? (swapFirst ? 'Tap 2nd Plot' : 'Tap 1st Plot') : '🔀 Move'}
              </button>
            )}
            <span className="shrink-0 rounded-xl bg-amber-500/20 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
              Upgrades
            </span>
            {BUILDINGS.map((b) => {
              const owned = player.buildings[b.id] || 0;
              const active = selectedId === b.id;
              const afford = player.coins >= b.coins && (player.bricks + (player.wood || 0)) >= b.bricks;
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    playSfx('click');
                    setSelectedId(b.id);
                  }}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition active:scale-95 ${
                    active
                      ? 'border-amber-300 bg-amber-400/25 text-white'
                      : 'border-white/15 bg-[#161d2b]/85 text-white/90'
                  }`}
                >
                  <span className="text-lg">{b.icon}</span>
                  <div className="leading-tight">
                    <div className="text-[11px] font-black">
                      {b.name} {owned > 0 && <span className="text-amber-300">x{owned}</span>}
                    </div>
                    <div className={`text-[10px] font-bold ${afford ? 'text-emerald-300' : 'text-white/60'}`}>
                      🪙{b.coins} 🧱{b.bricks}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
