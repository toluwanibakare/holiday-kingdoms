// Central 3D Kingdom Emblem Statue reflecting the player's chosen emblem and kingdom color.
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getVillageTextures } from './textures';
import { playSfx } from '../audio';

function MonumentFigure({ emblem, kingdomColor, darkness }: {
  emblem: string;
  kingdomColor: string;
  darkness: number;
}) {
  const goldMat = { color: '#e3b233', metalness: 0.55, roughness: 0.28 };
  const marbleMat = { color: '#eef4fa', roughness: 0.45, metalness: 0.08 };

  switch (emblem) {
    case '🎄':
      return (
        <group>
          <mesh position={[0, 0.3, 0]} castShadow>
            <coneGeometry args={[0.42, 0.55, 8]} />
            <meshStandardMaterial color="#1e7d46" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.65, 0]} castShadow>
            <coneGeometry args={[0.32, 0.48, 8]} />
            <meshStandardMaterial color="#238e50" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.96, 0]} castShadow>
            <coneGeometry args={[0.2, 0.36, 8]} />
            <meshStandardMaterial color="#2ba15c" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <octahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={0.45 + darkness * 0.8} metalness={0.6} roughness={0.2} />
          </mesh>
        </group>
      );

    case '🎅':
      return (
        <group>
          <mesh position={[0, 0.32, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.32, 0.55, 10]} />
            <meshStandardMaterial color="#c0392b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.68, 0]} castShadow>
            <sphereGeometry args={[0.21, 12, 12]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
          <mesh position={[0, 0.56, 0.14]}>
            <sphereGeometry args={[0.15, 10, 10]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          <mesh position={[0, 0.94, 0]} castShadow>
            <coneGeometry args={[0.22, 0.36, 10]} />
            <meshStandardMaterial color="#c0392b" />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
        </group>
      );

    case '⛄':
      return (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow>
            <sphereGeometry args={[0.3, 12, 12]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          <mesh position={[0, 0.6, 0]} castShadow>
            <sphereGeometry args={[0.22, 12, 12]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          <mesh position={[0, 0.88, 0]} castShadow>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          <mesh position={[0, 1.03, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.04, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0, 1.14, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.12, 0.2, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      );

    case '🦌':
      return (
        <group>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.28, 0.52, 10]} />
            <meshStandardMaterial color="#8d5524" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.7, 0.06]} castShadow>
            <sphereGeometry args={[0.2, 10, 10]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
          {/* Antlers */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.16, 0.94, 0]} rotation={[0, 0, side * -0.45]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.03, 0.04, 0.42, 6]} />
                <meshStandardMaterial {...goldMat} />
              </mesh>
              <mesh position={[side * 0.1, 0.08, 0]} rotation={[0, 0, side * -0.7]}>
                <cylinderGeometry args={[0.02, 0.03, 0.2, 6]} />
                <meshStandardMaterial {...goldMat} />
              </mesh>
            </group>
          ))}
        </group>
      );

    case '⭐':
      return (
        <group position={[0, 0.62, 0]}>
          <mesh castShadow>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#ffd54f" emissive="#ffae00" emissiveIntensity={0.4 + darkness * 0.7} metalness={0.65} roughness={0.2} />
          </mesh>
          <mesh rotation={[0, Math.PI / 4, Math.PI / 4]} castShadow>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
        </group>
      );

    case '🔔':
      return (
        <group>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.38, 0.62, 14]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <meshStandardMaterial color="#8c5e14" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <torusGeometry args={[0.09, 0.03, 8, 12]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
        </group>
      );

    case '🎁':
      return (
        <group>
          <mesh position={[0, 0.44, 0]} castShadow>
            <boxGeometry args={[0.56, 0.54, 0.56]} />
            <meshStandardMaterial color={kingdomColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.6, 0.58, 0.12]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <boxGeometry args={[0.12, 0.58, 0.6]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <torusKnotGeometry args={[0.14, 0.04, 24, 6]} />
            <meshStandardMaterial {...goldMat} />
          </mesh>
        </group>
      );

    case '🕯️':
    default:
      return (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.18, 0.72, 12]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          <mesh position={[0, 0.94, 0]}>
            <coneGeometry args={[0.1, 0.28, 8]} />
            <meshStandardMaterial color="#ffdf73" emissive="#ff8c00" emissiveIntensity={0.8 + darkness * 1.4} />
          </mesh>
        </group>
      );
  }
}

export function EmblemStatue({
  emblem,
  kingdomColor,
  kingdomName,
  darkness,
}: {
  emblem: string;
  kingdomColor: string;
  kingdomName: string;
  darkness: number;
}) {
  const tex = useMemo(() => getVillageTextures(), []);
  const crestRef = useRef<THREE.Group>(null);
  const [showLabel, setShowLabel] = useState(false);

  useFrame(({ clock }) => {
    if (crestRef.current) {
      crestRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.6) * 0.25;
    }
  });

  return (
    <group
      position={[-1.75, 0.02, -0.35]}
      onClick={(e) => {
        e.stopPropagation();
        playSfx('click');
        setShowLabel((v) => !v);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Stone octagon plinth */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.78, 0.92, 0.24, 8]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.42, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.56, 0.68, 0.42, 8]} />
        <meshStandardMaterial map={tex.stoneWall} roughness={0.78} />
      </mesh>
      {/* Kingdom-colored heraldic collar */}
      <mesh position={[0, 0.64, 0]}>
        <cylinderGeometry args={[0.58, 0.58, 0.08, 8]} />
        <meshStandardMaterial color={kingdomColor} roughness={0.45} />
      </mesh>
      {/* Gold trim */}
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.52, 0.55, 0.06, 8]} />
        <meshStandardMaterial color="#e0ab24" metalness={0.55} roughness={0.3} />
      </mesh>

      {/* Emblem statue */}
      <group ref={crestRef} position={[0, 0.72, 0]}>
        <MonumentFigure emblem={emblem} kingdomColor={kingdomColor} darkness={darkness} />
      </group>

      {showLabel && (
        <Html position={[0, 2.25, 0]} center distanceFactor={18} zIndexRange={[5, 0]}>
          <div className="whitespace-nowrap rounded-xl border border-amber-300/70 bg-[#121a2a]/90 px-2.5 py-1 text-xs font-black text-amber-200 shadow-xl backdrop-blur-sm">
            {emblem} {kingdomName} Monument
          </div>
        </Html>
      )}
    </group>
  );
}
