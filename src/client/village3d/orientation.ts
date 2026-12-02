// Device-specific viewport & orientation camera configuration.
// Portrait on mobile frames the village vertically; landscape on tablets/laptops gives a panoramic vista.
import { useEffect, useState } from 'react';

export type ViewMode = 'portrait' | 'landscape';

export interface CameraPreset {
  mode: ViewMode;
  isCompact: boolean;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
}

function computePreset(width: number, height: number): CameraPreset {
  const mode: ViewMode = height > width ? 'portrait' : 'landscape';
  const isCompact = width < 768;

  if (mode === 'portrait') {
    return {
      mode,
      isCompact,
      position: [12.5, 14.8, 15.2],
      target: [0, 0.4, -0.4],
      fov: 45,
      minDistance: 10,
      maxDistance: 30,
    };
  }

  return {
    mode,
    isCompact,
    position: [15.8, 11.8, 16.2],
    target: [0, 0.5, -0.5],
    fov: 35,
    minDistance: 9.5,
    maxDistance: 32,
  };
}

export function useDeviceView(): CameraPreset {
  const [preset, setPreset] = useState<CameraPreset>(() =>
    typeof window !== 'undefined'
      ? computePreset(window.innerWidth, window.innerHeight)
      : computePreset(1280, 800)
  );

  useEffect(() => {
    const onResize = () => setPreset(computePreset(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return preset;
}
