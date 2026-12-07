// High-detail Clash-style 3D kingdom buildings with PBR textures, chimney smoke, fluttering banners, and glowing night windows.
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getPlotConfig } from './layout';
import { getVillageTextures } from './textures';
import { BUILDING_GLB, GltfOrFallback, tierScale } from './GltfModels';

interface BuildingMeshProps {
  buildingId: string;
  count: number;
  selected: boolean;
  darkness: number;
  kingdomColor: string;
  kingdomLevel?: number;
  plotLayout?: Record<string, number>;
  justBuilt?: boolean;
  justBuiltKey?: number;
  onSelect: (id: string) => void;
}

// Scale bounce when a building lands: grows from small with an overshoot,
// then settles at full size. Cheap: one scale per frame for under a second.
function BuildPop({ active, activeKey, children }: { active: boolean; activeKey: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const start = useRef(0);
  useEffect(() => {
    if (active) start.current = performance.now();
  }, [active, activeKey]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    if (!active) {
      if (g.scale.x !== 1) g.scale.setScalar(1);
      return;
    }
    const t = Math.min(1, (performance.now() - start.current) / 550);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    g.scale.setScalar(Math.max(0.01, eased));
  });
  return <group ref={ref}>{children}</group>;
}

const SPARKLE_DIRS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as const;
});

// Eight gold sparks flying out from the plot when a building lands.
function BuildSparkles({ active, activeKey }: { active: boolean; activeKey: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const start = useRef(0);
  useEffect(() => {
    if (active) {
      start.current = performance.now();
      if (groupRef.current) groupRef.current.visible = true;
    }
  }, [active, activeKey]);
  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    if (!active) {
      g.visible = false;
      return;
    }
    const t = (performance.now() - start.current) / 800;
    if (t >= 1) {
      g.visible = false;
      return;
    }
    g.children.forEach((child, i) => {
      const [dx, dz] = SPARKLE_DIRS[i % SPARKLE_DIRS.length];
      const r = 0.4 + t * 1.6;
      child.position.set(dx * r, 0.6 + t * 1.4, dz * r);
      child.scale.setScalar(Math.max(0.01, 1 - t));
      child.rotation.y = t * 6;
    });
  });
  return (
    <group ref={groupRef} visible={false}>
      {SPARKLE_DIRS.map((_, i) => (
        <mesh key={i} position={[0, 0.6, 0]}>
          <octahedronGeometry args={[0.09]} />
          <meshBasicMaterial color="#ffd147" transparent opacity={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function SelectionRing({ radius, selected }: { radius: number; selected: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (selected) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 4.2) * 0.05;
      ref.current.scale.set(pulse, pulse, 1);
    }
  });
  return (
    <mesh ref={ref} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius - 0.14, radius, 32]} />
      <meshBasicMaterial
        color={selected ? '#ffd147' : '#ffffff'}
        transparent
        opacity={selected ? 0.94 : 0.25}
      />
    </mesh>
  );
}

function FlutteringBanner({ position, color }: { position: [number, number, number]; color: string }) {
  const flagRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (flagRef.current) {
      flagRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 3.5 + position[0]) * 0.22;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.72, 6]} />
        <meshStandardMaterial color="#d4a017" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh ref={flagRef} position={[0.18, 0.56, 0]}>
        <boxGeometry args={[0.36, 0.22, 0.03]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
}

function ChimneySmoke({ position }: { position: [number, number, number] }) {
  const p1 = useRef<THREE.Mesh>(null);
  const p2 = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    [p1.current, p2.current].forEach((m, idx) => {
      if (!m) return;
      const phase = (t * 0.55 + idx * 0.5) % 1;
      m.position.y = phase * 0.9;
      m.position.x = Math.sin(t * 1.5 + idx) * 0.08;
      m.scale.setScalar(0.6 + phase * 0.8);
      (m.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.55;
    });
  });
  return (
    <group position={position}>
      <mesh ref={p1}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshStandardMaterial color="#f2f6fa" transparent opacity={0.5} roughness={1} />
      </mesh>
      <mesh ref={p2}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color="#e8eef5" transparent opacity={0.4} roughness={1} />
      </mesh>
    </group>
  );
}

function EmptyPlot({ radius }: { radius: number }) {
  const tex = useMemo(() => getVillageTextures(), []);
  return (
    <group>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[radius * 0.82, radius * 0.86, 0.1, 14]} />
        <meshStandardMaterial map={tex.cobble} roughness={0.85} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const angle = (i * Math.PI) / 2 + Math.PI / 4;
        const r = radius * 0.65;
        return (
          <mesh key={i} position={[Math.cos(angle) * r, 0.28, Math.sin(angle) * r]} castShadow>
            <boxGeometry args={[0.14, 0.45, 0.14]} />
            <meshStandardMaterial map={tex.timber} />
          </mesh>
        );
      })}
    </group>
  );
}

function GlowingWindow({ position, size, darkness }: {
  position: [number, number, number];
  size: [number, number, number];
  darkness: number;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={darkness > 0.2 ? '#ffe494' : '#7ba0c2'}
        emissive="#ffaa2b"
        emissiveIntensity={darkness > 0.18 ? 0.55 + darkness * 1.6 : 0.12}
        roughness={0.2}
      />
    </mesh>
  );
}

function CottageModel({ count, darkness, kingdomColor }: { count: number; darkness: number; kingdomColor: string }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const tierScale = 1 + Math.min(count - 1, 3) * 0.08;
  return (
    <group scale={tierScale}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[1.9, 0.18, 1.6]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.88, 1.38]} />
        <meshStandardMaterial color="#f2e4d0" roughness={0.78} />
      </mesh>
      {/* Timber corner posts */}
      {[[-0.82, -0.67], [0.82, -0.67], [-0.82, 0.67], [0.82, 0.67]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.58, z]} castShadow>
          <boxGeometry args={[0.12, 0.9, 0.12]} />
          <meshStandardMaterial map={tex.timber} />
        </mesh>
      ))}
      <mesh position={[0, 1.36, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.42, 0.96, 4]} />
        <meshStandardMaterial map={tex.shingles} color="#b84435" roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.46, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.24, 0.62, 4]} />
        <meshStandardMaterial map={tex.snow} roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.38, 0.7]}>
        <boxGeometry args={[0.38, 0.62, 0.06]} />
        <meshStandardMaterial map={tex.timber} />
      </mesh>
      <GlowingWindow position={[-0.48, 0.6, 0.7]} size={[0.26, 0.26, 0.06]} darkness={darkness} />
      <GlowingWindow position={[0.48, 0.6, 0.7]} size={[0.26, 0.26, 0.06]} darkness={darkness} />
      <mesh position={[0.48, 1.48, -0.25]} castShadow>
        <boxGeometry args={[0.28, 0.68, 0.28]} />
        <meshStandardMaterial map={tex.stoneWall} />
      </mesh>
      <ChimneySmoke position={[0.48, 1.9, -0.25]} />
      {count >= 2 && (
        <group position={[1.12, 0, -0.15]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.88, 0.74, 0.92]} />
            <meshStandardMaterial color="#e8d6be" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.74, 0.62, 4]} />
            <meshStandardMaterial map={tex.shingles} color={kingdomColor} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function BakeryModel({ count, darkness }: { count: number; darkness: number }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const tierScale = 1 + Math.min(count - 1, 3) * 0.08;
  return (
    <group scale={tierScale}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[2.05, 0.18, 1.7]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.78, 0.92, 1.46]} />
        <meshStandardMaterial color="#f5d5aa" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.48, 0.96, 4]} />
        <meshStandardMaterial map={tex.shingles} color="#c97228" roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.5, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.28, 0.6, 4]} />
        <meshStandardMaterial map={tex.snow} roughness={0.6} />
      </mesh>
      <mesh position={[-1.08, 0.44, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.46, 0.76, 10]} />
        <meshStandardMaterial map={tex.stoneWall} color="#c96b4b" />
      </mesh>
      <mesh position={[-1.08, 1.04, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.21, 0.68, 8]} />
        <meshStandardMaterial color="#8f402b" />
      </mesh>
      <ChimneySmoke position={[-1.08, 1.45, 0]} />
      <mesh position={[0, 0.76, 0.9]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[1.2, 0.09, 0.45]} />
        <meshStandardMaterial color="#c0392b" roughness={0.65} />
      </mesh>
      <GlowingWindow position={[0, 0.48, 0.75]} size={[0.76, 0.42, 0.06]} darkness={Math.max(darkness, 0.45)} />
    </group>
  );
}

function MarketModel({ count, darkness, kingdomColor }: { count: number; darkness: number; kingdomColor: string }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const tierScale = 1 + Math.min(count - 1, 3) * 0.08;
  return (
    <group scale={tierScale}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[2.45, 0.18, 1.85]} />
        <meshStandardMaterial map={tex.timber} roughness={0.82} />
      </mesh>
      {[-0.62, 0.62].map((x, idx) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.94, 0.58, 0.94]} />
            <meshStandardMaterial map={tex.timber} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.08, 0]} rotation={[0.12, 0, 0]} castShadow>
            <boxGeometry args={[1.1, 0.15, 1.2]} />
            <meshStandardMaterial map={tex.shingles} color={idx === 0 ? '#c0392b' : kingdomColor} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <boxGeometry args={[1.0, 0.07, 1.08]} />
            <meshStandardMaterial map={tex.snow} />
          </mesh>
          <GlowingWindow position={[0, 0.82, 0.44]} size={[0.18, 0.2, 0.18]} darkness={Math.max(darkness, 0.55)} />
        </group>
      ))}
      <FlutteringBanner position={[0, 1.15, -0.5]} color={kingdomColor} />
    </group>
  );
}

function TowerModel({ count, darkness, kingdomColor }: { count: number; darkness: number; kingdomColor: string }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const extraHeight = Math.min(count - 1, 3) * 0.35;
  return (
    <group>
      <mesh position={[0, 0.26, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.98, 1.12, 0.52, 10]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.22 + extraHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[0.7, 0.85, 1.68 + extraHeight, 10]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.82} />
      </mesh>
      <mesh position={[0, 2.18 + extraHeight, 0]} castShadow>
        <cylinderGeometry args={[0.92, 0.78, 0.38, 10]} />
        <meshStandardMaterial map={tex.timber} roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.78 + extraHeight, 0]} castShadow>
        <coneGeometry args={[0.84, 0.98, 10]} />
        <meshStandardMaterial map={tex.shingles} color={kingdomColor} roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.9 + extraHeight, 0]}>
        <coneGeometry args={[0.68, 0.55, 10]} />
        <meshStandardMaterial map={tex.snow} roughness={0.6} />
      </mesh>
      <FlutteringBanner position={[0, 3.22 + extraHeight, 0]} color={kingdomColor} />
      <GlowingWindow position={[0, 1.48 + extraHeight, 0.72]} size={[0.25, 0.4, 0.08]} darkness={darkness} />
    </group>
  );
}

function CastleModel({ count, darkness, kingdomColor }: { count: number; darkness: number; kingdomColor: string }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const tierScale = 1 + Math.min(count - 1, 3) * 0.07;
  return (
    <group scale={tierScale}>
      <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 1.7, 1.85]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.82} />
      </mesh>
      {[
        [-1.1, -0.88], [1.1, -0.88], [-1.1, 0.88], [1.1, 0.88],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.44, 2.15, 10]} />
            <meshStandardMaterial map={tex.stoneWall} roughness={0.82} />
          </mesh>
          <mesh position={[0, 2.42, 0]} castShadow>
            <coneGeometry args={[0.47, 0.68, 10]} />
            <meshStandardMaterial map={tex.shingles} color={kingdomColor} roughness={0.65} />
          </mesh>
          <mesh position={[0, 2.5, 0]}>
            <coneGeometry args={[0.37, 0.38, 10]} />
            <meshStandardMaterial map={tex.snow} />
          </mesh>
          <FlutteringBanner position={[0, 2.74, 0]} color={kingdomColor} />
        </group>
      ))}
      <mesh position={[0, 2.18, 0]} castShadow>
        <coneGeometry args={[0.88, 1.22, 4]} />
        <meshStandardMaterial color="#e0ab24" metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.46, 0.94]}>
        <boxGeometry args={[0.66, 0.88, 0.08]} />
        <meshStandardMaterial map={tex.timber} />
      </mesh>
      <GlowingWindow position={[-0.58, 1.2, 0.94]} size={[0.26, 0.36, 0.07]} darkness={darkness} />
      <GlowingWindow position={[0.58, 1.2, 0.94]} size={[0.26, 0.36, 0.07]} darkness={darkness} />
    </group>
  );
}

export function BuildingPlot({ buildingId, count, selected, darkness, kingdomColor, kingdomLevel = 1, plotLayout, justBuilt = false, justBuiltKey = 0, onSelect }: BuildingMeshProps) {
  const plot = getPlotConfig(buildingId, plotLayout);
  if (!plot) return null;

  // The procedural model stays as the fallback: it renders until the Blender
  // GLB loads, and forever if the GLB file was never copied into public/.
  const proceduralModel =
    buildingId === 'cottage' ? (
      <CottageModel count={count} darkness={darkness} kingdomColor={kingdomColor} />
    ) : buildingId === 'bakery' ? (
      <BakeryModel count={count} darkness={darkness} />
    ) : buildingId === 'market' ? (
      <MarketModel count={count} darkness={darkness} kingdomColor={kingdomColor} />
    ) : buildingId === 'tower' ? (
      <TowerModel count={count} darkness={darkness} kingdomColor={kingdomColor} />
    ) : (
      <CastleModel count={count} darkness={darkness} kingdomColor={kingdomColor} />
    );
  const glb = BUILDING_GLB[buildingId];

  return (
    <group
      position={plot.position}
      rotation={[0, plot.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(buildingId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <SelectionRing radius={plot.radius} selected={selected} />
      {count === 0 ? (
        <EmptyPlot radius={plot.radius} />
      ) : (
        <BuildPop active={justBuilt} activeKey={justBuiltKey}>
          <GltfOrFallback
            url={glb.url}
            scale={glb.scale * tierScale(count)}
            fallback={proceduralModel}
          />
        </BuildPop>
      )}
      {buildingId === 'tower' && count > 0 && darkness > 0.2 && (
        <pointLight
          position={[0, 3.1, 0]}
          color="#ffd27d"
          intensity={darkness * (2.5 + count * 1.2)}
          distance={12}
          decay={1.6}
        />
      )}
      {/* Level 5 kingdom upgrade: the castle glows gold. Level 6 adds the
          Holiday Monarch aura light above it. */}
      {buildingId === 'castle' && count > 0 && kingdomLevel >= 5 && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.6, 2.95, 40]} />
          <meshStandardMaterial color="#ffd700" emissive="#d4a017" emissiveIntensity={0.9} roughness={0.4} />
        </mesh>
      )}
      {buildingId === 'castle' && count > 0 && kingdomLevel >= 6 && (
        <pointLight position={[0, 3.6, 0]} color="#ffd700" intensity={2.2} distance={11} decay={1.6} />
      )}
      <BuildSparkles active={justBuilt} activeKey={justBuiltKey} />
    </group>
  );
}
