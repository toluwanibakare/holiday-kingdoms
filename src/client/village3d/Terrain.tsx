// High-fidelity snowy 3D village terrain with PBR textures, GLSL animated water, raised Castle plateau, bridges, and landmarks.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createIceWaterMaterial, getVillageTextures } from './textures';
import { Villagers } from './Villagers';

function PineTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.24, 0.95, 8]} />
        <meshStandardMaterial color="#58361e" roughness={0.9} />
      </mesh>
      {[
        { y: 1.25, r: 0.98, h: 1.32, snowY: 1.4, snowR: 0.82, snowH: 0.72, col: '#185436' },
        { y: 1.98, r: 0.75, h: 1.12, snowY: 2.12, snowR: 0.6, snowH: 0.62, col: '#1d633f' },
        { y: 2.6, r: 0.48, h: 0.88, snowY: 2.74, snowR: 0.35, snowH: 0.48, col: '#227248' },
      ].map((tier, idx) => (
        <group key={idx}>
          <mesh position={[0, tier.y, 0]} castShadow>
            <coneGeometry args={[tier.r, tier.h, 8]} />
            <meshStandardMaterial color={tier.col} roughness={0.85} />
          </mesh>
          <mesh position={[0, tier.snowY, 0]}>
            <coneGeometry args={[tier.snowR, tier.snowH, 8]} />
            <meshStandardMaterial color="#f2f8ff" roughness={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Lamppost({ position, darkness }: { position: [number, number, number]; darkness: number }) {
  const glow = 0.35 + darkness * 2.4;
  return (
    <group position={position}>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 1.3, 8]} />
        <meshStandardMaterial color="#2a323b" metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.35, 0]}>
        <boxGeometry args={[0.24, 0.28, 0.24]} />
        <meshStandardMaterial
          color="#ffe099"
          emissive="#ffac33"
          emissiveIntensity={glow}
          roughness={0.18}
        />
      </mesh>
      <mesh position={[0, 1.54, 0]}>
        <coneGeometry args={[0.23, 0.16, 4]} />
        <meshStandardMaterial color="#eef6ff" roughness={0.6} />
      </mesh>
      {darkness > 0.2 && (
        <pointLight position={[0, 1.35, 0]} color="#ffb347" intensity={darkness * 2.6} distance={6.5} decay={2} />
      )}
    </group>
  );
}

function StoneWallSegment({ position, rotationY = 0, length = 2.6 }: {
  position: [number, number, number]; rotationY?: number; length?: number;
}) {
  const tex = useMemo(() => getVillageTextures(), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.6, 0.44]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.85} />
      </mesh>
      {/* Pillars at ends */}
      {[-length / 2, length / 2].map((x) => (
        <mesh key={x} position={[x, 0.42, 0]} castShadow>
          <boxGeometry args={[0.42, 0.84, 0.52]} />
          <meshStandardMaterial map={tex.stoneWall} roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.64, 0]}>
        <boxGeometry args={[length + 0.08, 0.1, 0.48]} />
        <meshStandardMaterial map={tex.snow} roughness={0.6} />
      </mesh>
    </group>
  );
}

function WoodBridge({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const tex = useMemo(() => getVillageTextures(), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.14, 1.25]} />
        <meshStandardMaterial map={tex.timber} roughness={0.82} />
      </mesh>
      {[-0.54, 0.54].map((z) => (
        <group key={z}>
          <mesh position={[-0.7, 0.36, z]} castShadow>
            <boxGeometry args={[0.11, 0.46, 0.11]} />
            <meshStandardMaterial color="#5e391b" />
          </mesh>
          <mesh position={[0.7, 0.36, z]} castShadow>
            <boxGeometry args={[0.11, 0.46, 0.11]} />
            <meshStandardMaterial color="#5e391b" />
          </mesh>
          <mesh position={[0, 0.52, z]}>
            <boxGeometry args={[1.55, 0.08, 0.09]} />
            <meshStandardMaterial map={tex.timber} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Fountain({ darkness }: { darkness: number }) {
  const tex = useMemo(() => getVillageTextures(), []);
  const jetRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (jetRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.08;
      jetRef.current.scale.set(s, 1, s);
    }
  });
  return (
    <group position={[0, 0.02, 0.35]}>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[1.95, 2.05, 0.1, 24]} />
        <meshStandardMaterial map={tex.cobble} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.08, 1.18, 0.42, 16]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.95, 0.95, 0.08, 16]} />
        <meshStandardMaterial
          color="#5ec8ec"
          emissive="#1d658a"
          emissiveIntensity={0.25 + darkness * 0.35}
          roughness={0.1}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.82, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 0.78, 10]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.75} />
      </mesh>
      <mesh ref={jetRef} position={[0, 1.24, 0]}>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshStandardMaterial color="#d8f4ff" emissive="#6ecbf5" emissiveIntensity={0.35} roughness={0.15} />
      </mesh>
    </group>
  );
}

function HarborDockAndBoat() {
  const tex = useMemo(() => getVillageTextures(), []);
  const boatRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!boatRef.current) return;
    const t = clock.getElapsedTime();
    boatRef.current.position.y = -0.02 + Math.sin(t * 1.7) * 0.045;
    boatRef.current.rotation.z = Math.sin(t * 1.3) * 0.045;
  });

  return (
    <group position={[8.6, 0.02, 4.4]} rotation={[0, -0.55, 0]}>
      <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.6, 0.14, 1.2]} />
        <meshStandardMaterial map={tex.timber} roughness={0.8} />
      </mesh>
      {[-0.95, 0.1, 1.05].map((x) => (
        <mesh key={x} position={[x, -0.1, 0.48]} castShadow>
          <cylinderGeometry args={[0.08, 0.09, 0.6, 8]} />
          <meshStandardMaterial color="#523015" />
        </mesh>
      ))}
      <group ref={boatRef} position={[1.45, -0.02, 1.15]} rotation={[0, 0.4, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.4, 0.28, 0.66]} />
          <meshStandardMaterial map={tex.timber} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <boxGeometry args={[0.95, 0.06, 0.48]} />
          <meshStandardMaterial color="#4f2d14" />
        </mesh>
      </group>
    </group>
  );
}

function WoodenFenceRun({ position, rotationY = 0, posts = 4 }: {
  position: [number, number, number];
  rotationY?: number;
  posts?: number;
}) {
  const span = (posts - 1) * 0.72;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {Array.from({ length: posts }).map((_, i) => (
        <mesh key={i} position={[-span / 2 + i * 0.72, 0.24, 0]} castShadow>
          <boxGeometry args={[0.1, 0.48, 0.1]} />
          <meshStandardMaterial color="#734824" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.34, 0]} castShadow>
        <boxGeometry args={[span + 0.14, 0.06, 0.06]} />
        <meshStandardMaterial color="#8f5c31" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.18, 0]} castShadow>
        <boxGeometry args={[span + 0.14, 0.06, 0.06]} />
        <meshStandardMaterial color="#8f5c31" roughness={0.82} />
      </mesh>
    </group>
  );
}

// Snowy Harbor Lighthouse — only appears once the player buys a Watch Tower.
function ShoreLighthouse({ darkness }: { darkness: number }) {
  return (
    <group position={[7.7, 0.02, 1.35]} rotation={[0, -0.55, 0]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.85, 0.7, 10]} />
        <meshStandardMaterial color="#8592a1" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.62, 1.0, 10]} />
        <meshStandardMaterial color="#f5f8fc" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.48, 0.65, 10]} />
        <meshStandardMaterial color="#c0392b" roughness={0.55} />
      </mesh>
      {/* Glowing lantern room */}
      <mesh position={[0, 2.52, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.42, 10]} />
        <meshStandardMaterial
          color="#ffe699"
          emissive="#ffae2b"
          emissiveIntensity={0.8 + darkness * 2.0}
          roughness={0.15}
        />
      </mesh>
      <mesh position={[0, 2.9, 0]} castShadow>
        <coneGeometry args={[0.46, 0.42, 10]} />
        <meshStandardMaterial color="#b92b27" roughness={0.5} />
      </mesh>
      {darkness > 0.2 && (
        <pointLight position={[0, 2.55, 0]} color="#ffd27d" intensity={darkness * 3.5} distance={14} decay={1.6} />
      )}
    </group>
  );
}

function Landmarks({ darkness, towerCount = 0 }: { darkness: number; towerCount?: number }) {
  const tex = useMemo(() => getVillageTextures(), []);
  return (
    <group>
      {/* Winter farm patch */}
      <group position={[-7.6, 0.02, 2.9]} rotation={[0, 0.35, 0]}>
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[2.4, 0.09, 1.8]} />
          <meshStandardMaterial color="#67442d" roughness={0.92} />
        </mesh>
        {[
          [-0.65, -0.4], [0, -0.4], [0.65, -0.4],
          [-0.5, 0.35], [0.15, 0.35], [0.7, 0.35],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.22, z]} castShadow>
            <sphereGeometry args={[0.18, 9, 8]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#e67e22' : '#2e8b57'} roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* Runefall-inspired Treehouse */}
      <group position={[-7.9, 0, -5.6]} rotation={[0, 0.6, 0]}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.56, 2.2, 8]} />
          <meshStandardMaterial color="#58371e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.15, 0]} castShadow>
          <boxGeometry args={[1.5, 1.0, 1.4]} />
          <meshStandardMaterial map={tex.timber} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.92, 0]} castShadow>
          <coneGeometry args={[1.2, 0.9, 6]} />
          <meshStandardMaterial map={tex.shingles} color="#2f6fb0" roughness={0.7} />
        </mesh>
        <mesh position={[0, 3.04, 0]}>
          <coneGeometry args={[1.0, 0.46, 6]} />
          <meshStandardMaterial map={tex.snow} roughness={0.6} />
        </mesh>
        <mesh position={[0, 2.15, 0.72]}>
          <boxGeometry args={[0.36, 0.36, 0.05]} />
          <meshStandardMaterial color="#ffd782" emissive="#ffaa2b" emissiveIntensity={0.45 + darkness * 1.6} />
        </mesh>
      </group>

      {/* Starter wooden courtyard fences */}
      <WoodenFenceRun position={[-3.2, 0.02, -3.9]} rotationY={0.35} posts={4} />
      <WoodenFenceRun position={[3.2, 0.02, -3.9]} rotationY={-0.35} posts={4} />
      <WoodenFenceRun position={[-6.4, 0.02, 1.2]} rotationY={1.2} posts={4} />
      <WoodenFenceRun position={[5.8, 0.02, 1.6]} rotationY={-1.1} posts={4} />

      {/* Lighthouse only appears when the player buys a Tower */}
      {towerCount > 0 && <ShoreLighthouse darkness={darkness} />}

      {/* Stone Well */}
      <group position={[2.25, 0.02, -1.6]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.48, 0.56, 10]} />
          <meshStandardMaterial map={tex.stoneWall} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow>
          <coneGeometry args={[0.6, 0.48, 4]} />
          <meshStandardMaterial map={tex.shingles} color="#b85d38" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <coneGeometry args={[0.5, 0.28, 4]} />
          <meshStandardMaterial map={tex.snow} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function createSnowflakeSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(235,248,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function SnowParticles() {
  const count = 220;
  const puffCount = 18;
  const pointsRef = useRef<THREE.Points>(null);
  const puffGroupRef = useRef<THREE.Group>(null);
  const sprite = useMemo(() => createSnowflakeSprite(), []);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 26;
      arr[i * 3 + 1] = Math.random() * 15 + 0.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    return arr;
  }, []);

  // Pool of ground touchdown puff states: [x, z, age] (age < 0 means inactive)
  const puffs = useRef<{ x: number; z: number; age: number }[]>(
    Array.from({ length: puffCount }, () => ({ x: 0, z: 0, age: -1 }))
  );
  const nextPuff = useRef(0);

  useFrame((_, delta) => {
    const pts = pointsRef.current;
    if (pts) {
      const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        let y = attr.getY(i) - delta * (1.25 + (i % 5) * 0.18);
        let x = attr.getX(i) + Math.sin(y * 1.4 + i) * delta * 0.25;
        const z = attr.getZ(i);
        if (y <= 0.12) {
          // Trigger a snow touchdown puff if landing on the island
          if (x * x + z * z < 144) {
            const p = puffs.current[nextPuff.current];
            p.x = x;
            p.z = z;
            p.age = 0;
            nextPuff.current = (nextPuff.current + 1) % puffCount;
          }
          y = 15;
          x = (Math.random() - 0.5) * 26;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    const pg = puffGroupRef.current;
    if (pg) {
      for (let i = 0; i < puffCount; i++) {
        const mesh = pg.children[i] as THREE.Mesh | undefined;
        const p = puffs.current[i];
        if (!mesh) continue;
        if (p.age < 0) {
          mesh.visible = false;
          continue;
        }
        p.age += delta * 2.2;
        if (p.age >= 1) {
          p.age = -1;
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        mesh.position.set(p.x, 0.08 + p.age * 0.08, p.z);
        const s = 0.4 + p.age * 1.4;
        mesh.scale.set(s, s, 1);
        (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p.age) * 0.55;
      }
    }
  });

  return (
    <group>
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial
          map={sprite}
          color="#ffffff"
          size={0.34}
          transparent
          opacity={0.9}
          alphaTest={0.01}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <group ref={puffGroupRef}>
        {Array.from({ length: puffCount }).map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <ringGeometry args={[0.06, 0.14, 12]} />
            <meshBasicMaterial color="#eef7ff" transparent opacity={0.5} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// Sun by day; Full Moon or Half Moon by night.
function SkyBodies({ darkness, moonPhase }: { darkness: number; moonPhase: 'full' | 'half' }) {
  const isNight = darkness >= 0.45;
  return (
    <group>
      {/* Golden Sun */}
      {!isNight && (
        <mesh position={[18, 17 - darkness * 8, -18]}>
          <sphereGeometry args={[1.6, 16, 16]} />
          <meshStandardMaterial color="#ffe57f" emissive="#ffb300" emissiveIntensity={1.6} />
        </mesh>
      )}
      {/* Moon (Full or Half) */}
      {isNight && (
        <group position={[-16, 12 + darkness * 5, -20]}>
          <mesh>
            <sphereGeometry args={[1.45, 18, 18]} />
            <meshStandardMaterial
              color="#eef6ff"
              emissive="#b9d8ff"
              emissiveIntensity={moonPhase === 'full' ? 1.35 : 0.75}
            />
          </mesh>
          {/* Dark shadow crescent mask for Half Moon */}
          {moonPhase === 'half' && (
            <mesh position={[0.65, 0.08, 0.55]}>
              <sphereGeometry args={[1.38, 16, 16]} />
              <meshStandardMaterial color="#0b152c" roughness={1} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}

function TreeStump({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.28, 0.32, 8]} />
        <meshStandardMaterial color="#6e4526" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.03, 8]} />
        <meshStandardMaterial color="#e6c89c" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function Terrain({
  darkness,
  moonPhase = 'full',
  trees = [0, 1, 2, 3, 4, 5, 6, 7],
  guardCount = 3,
  towerCount = 0,
  onChopTree,
}: {
  darkness: number;
  moonPhase?: 'full' | 'half';
  trees?: number[];
  guardCount?: number;
  towerCount?: number;
  onChopTree?: (treeIndex: number) => void;
}) {
  const tex = useMemo(() => getVillageTextures(), []);
  const waterMat = useMemo(() => createIceWaterMaterial(darkness), []);

  useEffect(() => {
    waterMat.uniforms.uDarkness.value = darkness;
  }, [darkness, waterMat]);

  useFrame(({ clock }) => {
    waterMat.uniforms.uTime.value = clock.getElapsedTime();
  });

  const pineSpots: { pos: [number, number, number]; scale: number }[] = [
    { pos: [-9.6, 0, -2.1], scale: 1.15 },
    { pos: [-9.3, 0, 5.8], scale: 0.95 },
    { pos: [-4.8, 0, -8.8], scale: 1.25 },
    { pos: [4.9, 0, -8.5], scale: 1.2 },
    { pos: [9.5, 0, -4.8], scale: 1.05 },
    { pos: [9.1, 0, -0.8], scale: 0.92 },
    { pos: [-1.4, 0, 9.0], scale: 1.05 },
    { pos: [-6.6, 0, 7.8], scale: 0.88 },
  ];

  const pathSegments: { pos: [number, number, number]; rot: number; len: number }[] = [
    { pos: [-2.3, 0.03, 1.3], rot: -0.42, len: 5.0 },
    { pos: [-2.6, 0.03, -1.4], rot: 0.55, len: 5.3 },
    { pos: [2.0, 0.03, 2.0], rot: 0.72, len: 4.8 },
    { pos: [2.7, 0.03, -1.1], rot: -0.46, len: 5.2 },
    { pos: [0.0, 0.03, -2.2], rot: 1.57, len: 4.2 },
    { pos: [5.4, 0.03, 4.0], rot: 0.15, len: 4.6 },
  ];

  return (
    <group>
      {/* Coastal cliff skirt & frosted turf rim */}
      <mesh position={[0, -0.82, 0]} receiveShadow>
        <cylinderGeometry args={[13.2, 11.4, 1.45, 36]} />
        <meshStandardMaterial color="#4c3f37" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <cylinderGeometry args={[12.8, 13.0, 0.24, 36]} />
        <meshStandardMaterial map={tex.turf} roughness={0.9} />
      </mesh>
      {/* Textured snowy terrain blanket */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[12.35, 12.55, 0.1, 36]} />
        <meshStandardMaterial map={tex.snow} roughness={0.72} />
      </mesh>

      {/* Raised Castle Keep Stone Plateau + Steps */}
      <group position={[0, 0.18, -5.6]}>
        <mesh receiveShadow castShadow>
          <cylinderGeometry args={[3.3, 3.65, 0.4, 16]} />
          <meshStandardMaterial map={tex.stoneWall} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.21, 0]} receiveShadow>
          <cylinderGeometry args={[3.15, 3.25, 0.04, 16]} />
          <meshStandardMaterial map={tex.cobble} roughness={0.85} />
        </mesh>
        {/* Grand stairway leading down to the plaza */}
        <mesh position={[0, 0.04, 3.1]} receiveShadow>
          <boxGeometry args={[1.6, 0.22, 0.75]} />
          <meshStandardMaterial map={tex.stoneWall} />
        </mesh>
        <mesh position={[0, -0.06, 3.6]} receiveShadow>
          <boxGeometry args={[1.7, 0.14, 0.6]} />
          <meshStandardMaterial map={tex.stoneWall} />
        </mesh>
      </group>

      {/* Animated GLSL Ice Cove Water */}
      <mesh position={[9.4, -0.07, 5.5]} rotation={[-Math.PI / 2, 0, 0]} material={waterMat}>
        <circleGeometry args={[5.8, 36]} />
      </mesh>

      {/* Textured Cobblestone Roads */}
      {pathSegments.map((seg, i) => (
        <mesh key={i} position={seg.pos} rotation={[0, seg.rot, 0]} receiveShadow>
          <boxGeometry args={[seg.len, 0.05, 1.05]} />
          <meshStandardMaterial map={tex.cobble} roughness={0.88} />
        </mesh>
      ))}

      <WoodBridge position={[-2.9, 0.02, 2.5]} rotationY={-0.35} />
      <WoodBridge position={[5.9, 0.02, 3.8]} rotationY={0.15} />

      <StoneWallSegment position={[-3.8, 0.02, -7.2]} rotationY={0.28} length={3.2} />
      <StoneWallSegment position={[3.8, 0.02, -7.2]} rotationY={-0.28} length={3.2} />
      <StoneWallSegment position={[-7.8, 0.02, -2.5]} rotationY={1.35} length={2.8} />
      <StoneWallSegment position={[7.5, 0.02, -3.2]} rotationY={-1.3} length={2.6} />

      <Fountain darkness={darkness} />
      <HarborDockAndBoat />
      <Landmarks darkness={darkness} towerCount={towerCount} />
      <Villagers isNight={darkness > 0.55} guardCount={guardCount} />
      <SkyBodies darkness={darkness} moonPhase={moonPhase} />

      {pineSpots.map((p, idx) =>
        trees.includes(idx) ? (
          <group
            key={idx}
            onClick={(e) => {
              if (!onChopTree) return;
              e.stopPropagation();
              onChopTree(idx);
            }}
            onPointerOver={(e) => {
              if (!onChopTree) return;
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <PineTree position={p.pos} scale={p.scale} />
          </group>
        ) : (
          <TreeStump key={idx} position={p.pos} scale={p.scale} />
        )
      )}

      <Lamppost position={[-1.75, 0.02, 1.75]} darkness={darkness} />
      <Lamppost position={[1.75, 0.02, 1.75]} darkness={darkness} />
      <Lamppost position={[-1.85, 0.02, -2.1]} darkness={darkness} />
      <Lamppost position={[2.2, 0.02, -2.9]} darkness={darkness} />

      <SnowParticles />
    </group>
  );
}
