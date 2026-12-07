// Loads the Blender-built GLB models (buildings and characters) for the 3D
// village, with an automatic fallback to the procedural models when a GLB
// file is not present yet. The GLB files are binary, so they are copied into
// public/models/ by hand; the game must never break when they are missing.
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

const gltfCache = new Map<string, Promise<GLTF>>();

function loadGltf(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = new GLTFLoader().loadAsync(url);
    gltfCache.set(url, pending);
  }
  return pending;
}

function useGltf(url: string): THREE.Group | null {
  const [scene, setScene] = useState<THREE.Group | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadGltf(url)
      .then((gltf) => {
        if (cancelled) return;
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        setScene(gltf.scene);
      })
      .catch(() => {
        // GLB not in public/models/ yet: the caller renders its fallback.
        if (!cancelled) setScene(null);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);
  return scene;
}

interface GltfOrFallbackProps {
  url: string;
  scale: number;
  fallback: ReactNode;
}

/** Renders the GLB once loaded, otherwise the procedural fallback. */
export function GltfOrFallback({ url, scale, fallback }: GltfOrFallbackProps) {
  const scene = useGltf(url);
  const instance = useMemo(() => (scene ? scene.clone() : null), [scene]);
  if (!instance) return <>{fallback}</>;
  return <primitive object={instance} scale={scale} rotation={[0, Math.PI, 0]} />;
}

// Base scale for each Blender building, matched to the procedural footprint
// of its plot (Blender models are bigger than the procedural ones).
export const BUILDING_GLB: Record<string, { url: string; scale: number }> = {
  cottage: { url: '/models/cottage.glb', scale: 0.8 },
  bakery: { url: '/models/bakery.glb', scale: 0.85 },
  market: { url: '/models/market.glb', scale: 0.8 },
  tower: { url: '/models/tower.glb', scale: 0.85 },
  castle: { url: '/models/castle.glb', scale: 0.6 },
};

export const CHARACTER_GLB: Record<string, { url: string; scale: number }> = {
  santa: { url: '/models/characters/santa.glb', scale: 0.5 },
  pip: { url: '/models/characters/pip.glb', scale: 0.5 },
  villager: { url: '/models/characters/villager.glb', scale: 0.5 },
  guard: { url: '/models/characters/guard.glb', scale: 0.5 },
  monarch: { url: '/models/characters/monarch.glb', scale: 0.5 },
};

export function tierScale(count: number): number {
  return 1 + Math.min(count - 1, 3) * 0.08;
}
