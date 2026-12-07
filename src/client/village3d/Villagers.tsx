// Animated 3D villagers, patrolling guards, varied village workers, Santa Claus, and his 4-reindeer chariot.
// The Blender GLB characters (Santa, Pip, Villager, Guard, Monarch) replace the
// procedural figures when their files are present in public/models/characters/;
// the procedural figures stay as the fallback so the village never breaks.
//
// Walkers follow looped routes but never clip through solid objects or each
// other: every step is resolved against the collision circles in
// collision.ts, and static figures register their spots too. Villagers and
// guards also chat when they meet: short speech bubbles, warm and in the
// game's voice.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { CharacterId } from '../../shared/types';
import { playReindeerSound } from '../audio';
import { CHARACTER_GLB, GltfOrFallback } from './GltfModels';
import {
  CHARACTER_RADIUS,
  registerCharacter,
  resolveCharacterStep,
  unregisterCharacter,
  getCharacterPositions,
} from './collision';

interface VillagerRoute {
  points: [number, number][];
  speed: number;
  offset: number;
  coatColor: string;
  hatColor: string;
  isGuard?: boolean;
  gltfName?: 'villager' | 'guard';
}

const ROUTES: VillagerRoute[] = [
  {
    points: [[-2.4, 1.5], [1.6, 1.8], [2.4, -1.2], [-1.8, -1.8]],
    speed: 0.22,
    offset: 0.0,
    coatColor: '#c0392b',
    hatColor: '#f5faff',
    gltfName: 'villager',
  },
  {
    points: [[-4.0, -1.6], [-1.2, 0.6], [2.9, 2.8], [-1.2, 1.9]],
    speed: 0.19,
    offset: 0.35,
    coatColor: '#2e6fb0',
    hatColor: '#d4a017',
    gltfName: 'villager',
  },
  {
    points: [[4.5, 2.8], [7.2, 3.9], [4.2, 3.3], [1.6, 1.5]],
    speed: 0.17,
    offset: 0.65,
    coatColor: '#1e7d46',
    hatColor: '#c0392b',
  },
  // Market & fountain shopper meandering between stalls and plaza
  {
    points: [[2.5, 3.8], [1.2, 1.3], [-1.5, 1.6], [-3.2, 2.4], [0.8, 3.2]],
    speed: 0.15,
    offset: 0.5,
    coatColor: '#8e44ad',
    hatColor: '#f5faff',
  },
  // Patrolling Castle & Tower Military Guards
  {
    points: [[-2.5, -3.5], [2.5, -3.5], [4.4, -2.2], [0.0, -2.5]],
    speed: 0.24,
    offset: 0.2,
    coatColor: '#4a5568',
    hatColor: '#cbd5e1',
    isGuard: true,
    gltfName: 'guard',
  },
  {
    points: [[3.4, -1.2], [5.4, 0.8], [6.8, -0.8], [7.6, -3.4], [6.2, -5.2], [4.4, -4.6], [3.0, -4.2]],
    speed: 0.21,
    offset: 0.72,
    coatColor: '#4a5568',
    hatColor: '#d4a017',
    isGuard: true,
    gltfName: 'guard',
  },
  // Southern bridge & wall sentry
  {
    points: [[-5.2, 3.8], [-2.5, 2.6], [-0.4, 3.1], [-3.8, 5.0]],
    speed: 0.18,
    offset: 0.88,
    coatColor: '#3b4a5e',
    hatColor: '#cbd5e1',
    isGuard: true,
    gltfName: 'guard',
  },
  // Guards on the village edge patrol: a wide loop around the whole island,
  // past the farm, the treehouse, the harbor and the pines.
  {
    points: [[-7.2, 5.2], [-7.6, -4.2], [-2.0, -7.6], [4.6, -7.4], [8.2, -3.0], [8.0, 4.6], [2.0, 7.8], [-3.0, 7.6]],
    speed: 0.16,
    offset: 0.1,
    coatColor: '#4a5568',
    hatColor: '#cbd5e1',
    isGuard: true,
    gltfName: 'guard',
  },
  // Guards on the castle and tower patrol: a loop around the keep plateau
  // and the tower that stays clear of both plots, the well and the fountain,
  // so the patrol walks around the buildings instead of through them.
  {
    points: [[-2.6, -2.2], [0, -2.0], [2.6, -2.8], [3.4, -4.4], [5.0, -4.8], [6.6, -5.0], [7.4, -3.6], [7.8, -1.0], [5.6, 0.6], [3.6, 0.6], [0.2, -1.6], [-2.2, -1.4]],
    speed: 0.2,
    offset: 0.55,
    coatColor: '#4a5568',
    hatColor: '#d4a017',
    isGuard: true,
    gltfName: 'guard',
  },
];

// Short warm chatter lines, in the game's voice. No em dashes.
const VILLAGER_LINES = [
  'Fresh bread at the bakery today.',
  'The castle looks grand in the snow.',
  'Santa is coming soon, I can feel it.',
  'My cottage roof held up all night.',
  'Race you to the market?',
  'The tower lights look lovely tonight.',
  'Hot cocoa at the market, best in the north.',
  'Did you see the new tower? So tall.',
];
const GUARD_LINES = [
  'All quiet on the north wall.',
  'The tower light is burning bright.',
  'No trouble tonight, friend.',
  'Patrol again at dawn.',
  'The keep is safe. Keep walking.',
];
const REPLIES = ['Ha, true.', 'You said it.', 'Tell me more.', 'Ha!', 'I know, right?', 'Mmm, yes.'];

interface ActiveChat {
  a: string;
  b: string;
  lineA: string;
  lineB: string;
  until: number;
}

// One chat at a time across the village, so bubbles stay readable.
let activeChat: ActiveChat | null = null;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function ProceduralFigure({ route }: { route: VillagerRoute }) {
  return (
    <group>
      <mesh position={[0, 0.26, 0]} castShadow>
        <coneGeometry args={[0.17, 0.44, 8]} />
        <meshStandardMaterial color={route.coatColor} roughness={route.isGuard ? 0.35 : 0.65} metalness={route.isGuard ? 0.4 : 0} />
      </mesh>
      <mesh position={[0, 0.54, 0]} castShadow>
        <sphereGeometry args={[0.12, 10, 10]} />
        <meshStandardMaterial color="#f8d2b8" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow>
        <coneGeometry args={[0.13, 0.2, 8]} />
        <meshStandardMaterial color={route.hatColor} roughness={route.isGuard ? 0.25 : 0.7} metalness={route.isGuard ? 0.6 : 0} />
      </mesh>
      {route.isGuard ? (
        <group>
          <mesh position={[0.18, 0.3, 0.08]}>
            <boxGeometry args={[0.05, 0.28, 0.22]} />
            <meshStandardMaterial color="#d4a017" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[-0.17, 0.46, 0.05]}>
            <cylinderGeometry args={[0.02, 0.02, 0.85, 6]} />
            <meshStandardMaterial color="#8d5524" />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, 0.77, 0]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      )}
    </group>
  );
}

function ChatBubble({ line }: { line: string }) {
  return (
    <Html position={[0, 1.3, 0]} center distanceFactor={14} zIndexRange={[40, 0]} style={{ pointerEvents: 'none' }}>
      <div className="relative w-max max-w-[150px] rounded-2xl bg-white px-2.5 py-1.5 text-center text-[11px] font-bold leading-snug text-slate-800 shadow-lg">
        {line}
        <span className="absolute -bottom-[5px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-white" />
      </div>
    </Html>
  );
}

function VillagerActor({ route, index, isNight }: { route: VillagerRoute; index: number; isNight: boolean }) {
  const id = `walker-${index}`;
  const ref = useRef<THREE.Group>(null);
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(route.points.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), true),
    [route.points]
  );
  const lastChatCheck = useRef(0);
  const cooldownUntil = useRef(0);
  const [chatLine, setChatLine] = useState<string | null>(null);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    // At night the village chills out: civilians slow to a quiet stroll while guards patrol normally.
    const speedFactor = isNight && !route.isGuard ? 0.25 : 1;
    const t = (clock.getElapsedTime() * route.speed * 0.18 * speedFactor + route.offset) % 1;
    const pos = curve.getPointAt(t);
    const next = curve.getPointAt((t + 0.01) % 1);
    const bob = Math.abs(Math.sin(clock.getElapsedTime() * 8 * speedFactor + route.offset * 10)) * (isNight && !route.isGuard ? 0.02 : 0.07);
    // Stay out of buildings, trees and solid objects, and out of the other
    // characters, then record the settled spot for everyone else.
    const [x, z] = resolveCharacterStep(id, pos.x, pos.z, CHARACTER_RADIUS);
    g.position.set(x, pos.y + bob, z);
    g.lookAt(next.x, pos.y + bob, next.z);

    // Chatter: when two walkers meet, one starts a short chat and the other
    // answers. Checked a few times a second, with a cooldown after each chat.
    const now = clock.getElapsedTime();
    if (now - lastChatCheck.current > 0.4) {
      lastChatCheck.current = now;
      if (activeChat && now > activeChat.until) activeChat = null;
      const mine = activeChat && (activeChat.a === id || activeChat.b === id) && now <= activeChat.until
        ? (activeChat.a === id ? activeChat.lineA : activeChat.lineB)
        : null;
      if (mine !== chatLine) setChatLine(mine);
      if (!activeChat && now > cooldownUntil.current) {
        let best: string | null = null;
        let bestD = 2.4;
        for (const [otherId, o] of getCharacterPositions()) {
          if (otherId === id || !otherId.startsWith('walker-')) continue;
          const d = Math.hypot(o.x - x, o.z - z);
          if (d < bestD) {
            bestD = d;
            best = otherId;
          }
        }
        if (best) {
          const lines = route.isGuard ? GUARD_LINES : VILLAGER_LINES;
          activeChat = { a: id, b: best, lineA: pick(lines), lineB: pick(REPLIES), until: now + 3.6 };
          cooldownUntil.current = now + 7 + Math.random() * 6;
          setChatLine(activeChat.lineA);
        }
      }
    }
  });

  return (
    <group ref={ref}>
      {chatLine && <ChatBubble line={chatLine} />}
      {route.gltfName ? (
        <GltfOrFallback
          url={CHARACTER_GLB[route.gltfName].url}
          scale={CHARACTER_GLB[route.gltfName].scale}
          fallback={<ProceduralFigure route={route} />}
        />
      ) : (
        <ProceduralFigure route={route} />
      )}
    </group>
  );
}

function ProceduralSanta() {
  return (
    <group>
      <mesh position={[0, 0.36, 0]} castShadow>
        <coneGeometry args={[0.28, 0.65, 10]} />
        <meshStandardMaterial color="#c0392b" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.23, 0.24, 0.08, 10]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0, 0.74, 0]} castShadow>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color="#fbd7bd" />
      </mesh>
      <mesh position={[0, 0.65, 0.12]}>
        <sphereGeometry args={[0.13, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <coneGeometry args={[0.18, 0.3, 10]} />
        <meshStandardMaterial color="#c0392b" />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

// Single parked reindeer with organic head-bob, antler tilt, and optional glowing red nose.
function ReindeerActor({
  position,
  phase,
  isRudolph = false,
  excited,
  onPet,
}: {
  position: [number, number, number];
  phase: number;
  isRudolph?: boolean;
  excited: boolean;
  onPet: () => void;
}) {
  const headRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phase;
    if (headRef.current) {
      const nod = excited ? Math.sin(t * 10) * 0.22 : Math.sin(t * 1.4) * 0.12;
      headRef.current.rotation.x = 0.15 + nod;
      headRef.current.rotation.y = Math.sin(t * 0.7) * 0.14;
    }
    if (bodyRef.current) {
      bodyRef.current.position.y = excited ? Math.abs(Math.sin(t * 9)) * 0.07 : Math.sin(t * 2.1) * 0.012;
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onPet();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={bodyRef}>
        {/* Four slender legs */}
        {[
          [-0.1, -0.18], [0.1, -0.18], [-0.1, 0.18], [0.1, 0.18],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.18, z]} castShadow>
            <cylinderGeometry args={[0.035, 0.03, 0.36, 6]} />
            <meshStandardMaterial color="#6e4423" roughness={0.8} />
          </mesh>
        ))}

        {/* Torso */}
        <mesh position={[0, 0.38, 0]} castShadow>
          <boxGeometry args={[0.28, 0.24, 0.56]} />
          <meshStandardMaterial color="#85522a" roughness={0.75} />
        </mesh>
        {/* Festive red & gold harness collar */}
        <mesh position={[0, 0.4, 0.22]}>
          <boxGeometry args={[0.3, 0.18, 0.08]} />
          <meshStandardMaterial color="#c0392b" roughness={0.5} />
        </mesh>
        {/* Tail */}
        <mesh position={[0, 0.44, -0.3]} rotation={[-0.4, 0, 0]}>
          <coneGeometry args={[0.05, 0.12, 6]} />
          <meshStandardMaterial color="#f2e6d8" />
        </mesh>

        {/* Animated Neck + Head + Antlers */}
        <group ref={headRef} position={[0, 0.5, 0.22]}>
          <mesh position={[0, 0.14, 0.06]} rotation={[0.25, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.1, 0.28, 7]} />
            <meshStandardMaterial color="#8d582e" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.28, 0.16]} castShadow>
            <boxGeometry args={[0.16, 0.15, 0.24]} />
            <meshStandardMaterial color="#945d32" roughness={0.72} />
          </mesh>
          {/* Nose (Rudolph glows!) */}
          <mesh position={[0, 0.27, 0.29]}>
            <sphereGeometry args={[0.042, 8, 8]} />
            <meshStandardMaterial
              color={isRudolph ? '#ff3b30' : '#261810'}
              emissive={isRudolph ? '#ff2d20' : '#000000'}
              emissiveIntensity={isRudolph ? 1.3 : 0}
            />
          </mesh>
          {/* Branching antlers */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.07, 0.37, 0.12]} rotation={[0, 0, side * -0.38]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.015, 0.022, 0.26, 5]} />
                <meshStandardMaterial color="#d8c3a5" roughness={0.65} />
              </mesh>
              <mesh position={[side * 0.05, 0.06, 0]} rotation={[0, 0, side * -0.7]}>
                <cylinderGeometry args={[0.012, 0.015, 0.13, 5]} />
                <meshStandardMaterial color="#d8c3a5" roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

// Santa Claus, his ornate chariot/sleigh, and 4 parked reindeer making periodic animal sounds.
function SantaAndSleigh() {
  const santaRef = useRef<THREE.Group>(null);
  const [chirpIdx, setChirpIdx] = useState<number | null>(null);

  const triggerAnimalSound = (idx: number) => {
    playReindeerSound();
    setChirpIdx(idx);
    window.setTimeout(() => setChirpIdx((cur) => (cur === idx ? null : cur)), 1400);
  };

  // Gentle periodic reindeer snorts/bells while parked
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = Math.floor(Math.random() * 4);
      triggerAnimalSound(next);
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useFrame(({ clock }) => {
    if (!santaRef.current) return;
    const t = clock.getElapsedTime();
    santaRef.current.position.y = 0.05 + Math.abs(Math.sin(t * 2.2)) * 0.05;
    santaRef.current.rotation.y = Math.sin(t * 0.9) * 0.35 + 0.4;
  });

  const reindeerSlots: [number, number, number][] = [
    [-0.36, 0, 1.1],
    [0.36, 0, 1.1],
    [-0.36, 0, 2.05],
    [0.36, 0, 2.05],
  ];

  return (
    <group position={[-2.2, 0.02, 4.4]} rotation={[0, 0.55, 0]}>
      {/* Ornate Chariot / Sleigh */}
      <group position={[-0.7, 0, -0.25]}>
        {[-0.34, 0.34].map((z) => (
          <mesh key={z} position={[0, 0.08, z]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <boxGeometry args={[1.55, 0.07, 0.07]} />
            <meshStandardMaterial color="#e0ab24" metalness={0.55} roughness={0.28} />
          </mesh>
        ))}
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.78, 0.38, 1.3]} />
          <meshStandardMaterial color="#b92b27" roughness={0.42} />
        </mesh>
        {/* Gold chariot trim */}
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.82, 0.06, 1.34]} />
          <meshStandardMaterial color="#e0ab24" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[-0.12, 0.62, -0.25]} castShadow>
          <sphereGeometry args={[0.26, 10, 10]} />
          <meshStandardMaterial color="#1e7d46" roughness={0.7} />
        </mesh>
        <mesh position={[0.16, 0.58, 0.2]} castShadow>
          <boxGeometry args={[0.26, 0.24, 0.26]} />
          <meshStandardMaterial color="#d4a017" roughness={0.45} />
        </mesh>

        {/* Golden harness poles linking chariot to the 4 reindeer */}
        {[-0.36, 0.36].map((x) => (
          <mesh key={x} position={[x, 0.28, 1.35]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 1.85, 6]} />
            <meshStandardMaterial color="#e0ab24" metalness={0.45} roughness={0.35} />
          </mesh>
        ))}

        {/* 4 Parked Reindeer */}
        {reindeerSlots.map((pos, idx) => (
          <group key={idx}>
            <ReindeerActor
              position={pos}
              phase={idx * 1.7}
              isRudolph={idx === 3}
              excited={chirpIdx === idx}
              onPet={() => triggerAnimalSound(idx)}
            />
            {chirpIdx === idx && (
              <Html position={[pos[0], 1.15, pos[2] + 0.2]} center distanceFactor={20} zIndexRange={[5, 0]}>
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-[#7a4b00] shadow">
                  🦌 *snort!* 🔔
                </span>
              </Html>
            )}
          </group>
        ))}
      </group>

      {/* Santa Claus waving beside the chariot */}
      <group ref={santaRef} position={[0.45, 0.05, -0.15]}>
        <GltfOrFallback
          url={CHARACTER_GLB.santa.url}
          scale={CHARACTER_GLB.santa.scale}
          fallback={<ProceduralSanta />}
        />
      </group>
    </group>
  );
}

// Lively villagers doing distinct activities around the island.
function ActivityCharacters() {
  const fisherRef = useRef<THREE.Group>(null);
  const chopperRef = useRef<THREE.Group>(null);
  const builderRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (fisherRef.current) {
      fisherRef.current.rotation.x = Math.sin(t * 2.1) * 0.08;
    }
    if (chopperRef.current) {
      chopperRef.current.rotation.z = Math.sin(t * 4.5) * 0.14;
    }
    if (builderRef.current) {
      builderRef.current.position.y = 0.04 + Math.abs(Math.sin(t * 3.8)) * 0.05;
    }
  });

  return (
    <group>
      {/* Pip the Builder inspecting near the Bakery */}
      <group position={[-3.8, 0.04, -1.6]} rotation={[0, 1.17, 0]}>
        <group ref={builderRef}>
          <GltfOrFallback
            url={CHARACTER_GLB.pip.url}
            scale={CHARACTER_GLB.pip.scale}
            fallback={
              <ProceduralFigure
                route={{ points: [[0, 0]], speed: 0, offset: 0, coatColor: '#b8a88a', hatColor: '#5d4037' }}
              />
            }
          />
        </group>
      </group>

      {/* Holiday Monarch greeting at the Castle stairway */}
      <group position={[0, 0.04, -3.4]} rotation={[0, 0, 0]}>
        <GltfOrFallback
          url={CHARACTER_GLB.monarch.url}
          scale={CHARACTER_GLB.monarch.scale}
          fallback={
            <ProceduralFigure
              route={{ points: [[0, 0]], speed: 0, offset: 0, coatColor: '#1e2a5e', hatColor: '#d4a017' }}
            />
          }
        />
      </group>

      {/* Harbor Fisher sitting/standing at the end of the dock */}
      <group position={[9.45, 0.16, 4.95]} rotation={[0, 0.9, 0]}>
        <group ref={fisherRef}>
          <ProceduralFigure
            route={{ points: [[0, 0]], speed: 0, offset: 0, coatColor: '#1f6f78', hatColor: '#d4a017' }}
          />
          {/* Fishing rod */}
          <mesh position={[0.16, 0.56, 0.46]} rotation={[0.9, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.022, 1.15, 6]} />
            <meshStandardMaterial color="#8d5524" />
          </mesh>
        </group>
      </group>

      {/* Pine-grove Woodcutter chopping beside a log stack */}
      <group position={[-7.5, 0.04, -1.6]} rotation={[0, 0.6, 0]}>
        <group ref={chopperRef}>
          <ProceduralFigure
            route={{ points: [[0, 0]], speed: 0, offset: 0, coatColor: '#a94438', hatColor: '#5d4037' }}
          />
        </group>
        {/* Stacked logs */}
        <mesh position={[0.45, 0.1, 0.15]} rotation={[0, 0.3, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.55, 7]} />
          <meshStandardMaterial color="#6e4422" />
        </mesh>
        <mesh position={[0.48, 0.24, 0.15]} rotation={[0, 0.3, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.52, 7]} />
          <meshStandardMaterial color="#7d5029" />
        </mesh>
      </group>

      {/* Villager building a mini snowman near the winter farm */}
      <group position={[-6.1, 0.04, 4.2]} rotation={[0, -0.7, 0]}>
        <ProceduralFigure
          route={{ points: [[0, 0]], speed: 0, offset: 0, coatColor: '#2e8b57', hatColor: '#c0392b' }}
        />
        <group position={[-0.45, 0, 0.25]}>
          <mesh position={[0, 0.16, 0]} castShadow>
            <sphereGeometry args={[0.18, 9, 9]} />
            <meshStandardMaterial color="#f4f9ff" />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <sphereGeometry args={[0.12, 9, 9]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function Villagers({ isNight = false, guardCount = 3 }: { isNight?: boolean; guardCount?: number }) {
  // Civilians always stroll. Guards patrol only up to the level's guard
  // count, so a new guard visibly joins the patrol when the kingdom levels up.
  const guardRoutes = ROUTES.filter((r) => r.isGuard);
  const shownRoutes = [
    ...ROUTES.filter((r) => !r.isGuard),
    ...guardRoutes.slice(0, Math.max(0, Math.min(guardRoutes.length, guardCount))),
  ];
  // Static figures never move, but walkers must still steer around them.
  useEffect(() => {
    registerCharacter('santa', -1.85, 4.8);
    registerCharacter('pip', -3.8, -1.6);
    registerCharacter('monarch', 0, -3.4);
    return () => {
      unregisterCharacter('santa');
      unregisterCharacter('pip');
      unregisterCharacter('monarch');
    };
  }, []);
  return (
    <group>
      {shownRoutes.map((r) => (
        <VillagerActor key={ROUTES.indexOf(r)} route={r} index={ROUTES.indexOf(r)} isNight={isNight} />
      ))}
      <SantaAndSleigh />
      {!isNight && <ActivityCharacters />}
    </group>
  );
}

const AVATAR_COLORS: Record<CharacterId, { coat: string; hat: string }> = {
  santa: { coat: '#c0392b', hat: '#f5faff' },
  pip: { coat: '#b8a88a', hat: '#5d4037' },
  villager: { coat: '#2e6fb0', hat: '#d4a017' },
  guard: { coat: '#4a5568', hat: '#cbd5e1' },
  monarch: { coat: '#1e2a5e', hat: '#d4a017' },
};

export function PlayerAvatar({ character }: { character: CharacterId }) {
  const ref = useRef<THREE.Group>(null);
  const colors = AVATAR_COLORS[character] ?? AVATAR_COLORS.villager;
  const glb = CHARACTER_GLB[character] ?? CHARACTER_GLB.villager;
  useEffect(() => {
    registerCharacter('player-avatar', 2.6, 3.6);
    return () => unregisterCharacter('player-avatar');
  }, []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = 0.04 + Math.abs(Math.sin(t * 1.8)) * 0.03;
    ref.current.rotation.y = Math.sin(t * 0.5) * 0.25;
  });
  return (
    <group position={[2.6, 0.04, 3.6]} rotation={[0, -0.6, 0]}>
      <group ref={ref}>
        <GltfOrFallback
          url={glb.url}
          scale={glb.scale}
          fallback={
            <ProceduralFigure
              route={{
                points: [[0, 0]],
                speed: 0,
                offset: 0,
                coatColor: colors.coat,
                hatColor: colors.hat,
              }}
            />
          }
        />
      </group>
    </group>
  );
}
