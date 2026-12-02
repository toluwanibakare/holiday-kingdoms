// Plot layout and visual palette helpers for the snowy 3D village.
import type { BuildingDef } from '../../shared/types';
import { BUILDINGS } from '../../shared/types';

export interface PlotConfig {
  id: string;
  position: [number, number, number];
  rotationY: number;
  radius: number;
}

// Five main building plots arranged around the central snowy fountain plaza.
export const VILLAGE_PLOTS: Record<string, PlotConfig> = {
  cottage: { id: 'cottage', position: [-4.6, 0.04, 2.2], rotationY: 0.45, radius: 1.9 },
  bakery: { id: 'bakery', position: [-5.2, 0.04, -3.1], rotationY: 0.75, radius: 1.95 },
  market: { id: 'market', position: [3.9, 0.04, 3.6], rotationY: -0.55, radius: 2.05 },
  tower: { id: 'tower', position: [5.4, 0.04, -2.5], rotationY: -0.9, radius: 1.7 },
  castle: { id: 'castle', position: [0.0, 0.38, -5.6], rotationY: 0.0, radius: 2.6 },
};

export const PLOT_ORDER = ['cottage', 'bakery', 'market', 'tower', 'castle'] as const;

export function getBuildingDef(id: string): BuildingDef | undefined {
  return BUILDINGS.find((b) => b.id === id);
}

// Smoothly interpolates sky, ambient, and sun colors from snowy daylight to starry night.
export function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * clamped);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * clamped);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * clamped);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}
