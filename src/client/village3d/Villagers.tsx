// Animated 3D villagers, patrolling Castle Guards, and Santa Claus with his snowy gift sleigh.
// The Blender GLB characters (Santa, Pip, Villager, Guard, Monarch) replace the
// procedural figures when their files are present in public/models/characters/;
// the procedural figures stay as the fallback so the village never breaks.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CharacterId } from '../../shared/types';
import { CHARACTER_GLB, GltfOrFallback } from './GltfModels';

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
  },
  {
    points: [[4.5, 2.8], [7.2, 3.9], [4.2, 3.3], [1.6, 1.5]],
    speed: 0.17,
    offset: 0.65,
    coatColor: '#1e7d46',
    hatColor: '#c0392b',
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
    points: [[3.6, -1.4], [5.8, -1.2], [5.2, -3.8], [3.2, -3.2]],
    speed: 0.21,
    offset: 0.72,
    coatColor: '#4a5568',
    hatColor: '#d4a017',
    isGuard: true,
    gltfName: 'guard',
  },
];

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
          {/* Guard shield & spear */}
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

function VillagerActor({ route }: { route: VillagerRoute }) {
  const ref = useRef<THREE.Group>(null);
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(route.points.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), true),
    [route.points]
  );

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = (clock.getElapsedTime() * route.speed * 0.18 + route.offset) % 1;
    const pos = curve.getPointAt(t);
    const next = curve.getPointAt((t + 0.01) % 1);
    const bob = Math.abs(Math.sin(clock.getElapsedTime() * 8 + route.offset * 10)) * 0.07;
    g.position.set(pos.x, pos.y + bob, pos.z);
    g.lookAt(next.x, pos.y + bob, next.z);
  });

  return (
    <group ref={ref}>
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
      {/* White beard + face */}
      <mesh position={[0, 0.74, 0]} castShadow>
        <sphereGeometry args={[0.17, 10, 10]} />
        <meshStandardMaterial color="#fbd7bd" />
      </mesh>
      <mesh position={[0, 0.65, 0.12]}>
        <sphereGeometry args={[0.13, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Santa hat */}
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

// Central Santa Claus figure & gift sleigh stationed near the snowy plaza.
function SantaAndSleigh() {
  const santaRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!santaRef.current) return;
    const t = clock.getElapsedTime();
    santaRef.current.position.y = 0.05 + Math.abs(Math.sin(t * 2.2)) * 0.05;
    santaRef.current.rotation.y = Math.sin(t * 0.9) * 0.35 + 0.4;
  });

  return (
    <group position={[-2.2, 0.02, 4.6]} rotation={[0, 0.45, 0]}>
      {/* Festive Sleigh */}
      <group position={[-0.85, 0, -0.3]}>
        {/* Runners */}
        {[-0.32, 0.32].map((z) => (
          <mesh key={z} position={[0, 0.08, z]} castShadow>
            <boxGeometry args={[1.45, 0.07, 0.07]} />
            <meshStandardMaterial color="#e0ab24" metalness={0.5} roughness={0.3} />
          </mesh>
        ))}
        {/* Sleigh hull */}
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[1.25, 0.36, 0.74]} />
          <meshStandardMaterial color="#b92b27" roughness={0.45} />
        </mesh>
        {/* Gift sacks */}
        <mesh position={[-0.22, 0.6, 0]} castShadow>
          <sphereGeometry args={[0.26, 10, 10]} />
          <meshStandardMaterial color="#1e7d46" roughness={0.7} />
        </mesh>
        <mesh position={[0.25, 0.56, 0.14]} castShadow>
          <boxGeometry args={[0.26, 0.24, 0.26]} />
          <meshStandardMaterial color="#d4a017" roughness={0.45} />
        </mesh>
      </group>

      {/* Santa Claus waving at the plaza */}
      <group ref={santaRef} position={[0.35, 0.05, 0.2]}>
        <GltfOrFallback
          url={CHARACTER_GLB.santa.url}
          scale={CHARACTER_GLB.santa.scale}
          fallback={<ProceduralSanta />}
        />
      </group>
    </group>
  );
}

// Pip the Builder by the bakery, and the Holiday Monarch before the castle.
function StaticCharacters() {
  return (
    <group>
      <group position={[-3.8, 0.04, -1.6]} rotation={[0, 1.17, 0]}>
        <GltfOrFallback
          url={CHARACTER_GLB.pip.url}
          scale={CHARACTER_GLB.pip.scale}
          fallback={
            <ProceduralFigure
              route={{
                points: [[0, 0]],
                speed: 0,
                offset: 0,
                coatColor: '#b8a88a',
                hatColor: '#5d4037',
              }}
            />
          }
        />
      </group>
      <group position={[0, 0.04, -3.4]} rotation={[0, 0, 0]}>
        <GltfOrFallback
          url={CHARACTER_GLB.monarch.url}
          scale={CHARACTER_GLB.monarch.scale}
          fallback={
            <ProceduralFigure
              route={{
                points: [[0, 0]],
                speed: 0,
                offset: 0,
                coatColor: '#1e2a5e',
                hatColor: '#d4a017',
              }}
            />
          }
        />
      </group>
    </group>
  );
}

export function Villagers() {
  return (
    <group>
      {ROUTES.map((r, i) => (
        <VillagerActor key={i} route={r} />
      ))}
      <SantaAndSleigh />
      <StaticCharacters />
    </group>
  );
}

// The player's chosen character, standing in their own village near the plaza.
// Uses the matching Blender GLB when it is present, with the procedural figure
// as fallback, so the avatar never breaks when a GLB is missing.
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
