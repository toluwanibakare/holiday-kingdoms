// Distant neighboring 3D kingdom islands across the icy sea with hovering player username tags.
import { Html } from '@react-three/drei';
import type { PlayerPublic } from '../../shared/types';

// Placed in a scenic ring outside the main 13-unit island radius.
const NEIGHBOR_SLOTS: [number, number, number][] = [
  [-21, -0.3, -15],
  [21, -0.3, -14],
  [-22, -0.3, 12],
  [22, -0.3, 14],
  [0, -0.3, -24],
  [-13, -0.3, 21],
  [14, -0.3, 22],
];

export const SHOWCASE_NEIGHBORS: PlayerPublic[] = [
  {
    id: 'demo-ally',
    name: 'Amaka Keep',
    color: '#1e7d46',
    emblem: '🎄',
    character: 'santa',
    isHost: false,
    connected: true,
    coins: 120,
    bricks: 70,
    wood: 30,
    trees: [0, 1, 2, 3, 4, 5],
    plotLayout: { cottage: 0, bakery: 1, market: 2, tower: 3, castle: 4 },
    buildings: { cottage: 2, bakery: 1, market: 1, castle: 1 },
    buildingPoints: 70,
    kingdomPoints: 195,
    duelWins: 2,
    level: 3, xp: 260, xpToNext: 190, attack: 24, defense: 26, strength: 50, militaryReady: false,
    powers: [],
    allyId: 'preview',
    frozenUntilRound: 0,
    duelCooldownUntil: 0,
    doubleCoinsArmed: false,
    roundScore: 0,
    roundDone: false,
    giftedThisRound: false,
  },
  {
    id: 'demo-rival-1',
    name: 'Frost Peak',
    color: '#2e6fb0',
    emblem: '⛄',
    character: 'guard',
    isHost: false,
    connected: true,
    coins: 95,
    bricks: 50,
    wood: 15,
    trees: [0, 1, 2, 3, 4, 5, 6],
    plotLayout: { cottage: 0, bakery: 1, market: 2, tower: 3, castle: 4 },
    buildings: { cottage: 1, tower: 1, castle: 1 },
    buildingPoints: 65,
    kingdomPoints: 165,
    duelWins: 1,
    level: 2, xp: 120, xpToNext: 130, attack: 17, defense: 37, strength: 54, militaryReady: false,
    powers: [],
    allyId: null,
    frozenUntilRound: 0,
    duelCooldownUntil: 0,
    doubleCoinsArmed: false,
    roundScore: 0,
    roundDone: false,
    giftedThisRound: false,
  },
  {
    id: 'demo-rival-2',
    name: 'Ember Crown',
    color: '#ca6f1e',
    emblem: '🦌',
    character: 'monarch',
    isHost: false,
    connected: true,
    coins: 140,
    bricks: 80,
    wood: 45,
    trees: [0, 1, 2, 3, 4],
    plotLayout: { cottage: 0, bakery: 1, market: 2, tower: 3, castle: 4 },
    buildings: { cottage: 2, market: 1, tower: 1 },
    buildingPoints: 45,
    kingdomPoints: 185,
    duelWins: 3,
    level: 4, xp: 500, xpToNext: 200, attack: 31, defense: 45, strength: 76, militaryReady: false,
    powers: [],
    allyId: null,
    frozenUntilRound: 0,
    duelCooldownUntil: 0,
    doubleCoinsArmed: false,
    roundScore: 0,
    roundDone: false,
    giftedThisRound: false,
  },
];

export function NeighborKingdoms({
  neighbors,
  allyId,
  darkness,
  onSelectNeighbor,
}: {
  neighbors: PlayerPublic[];
  allyId: string | null;
  darkness: number;
  onSelectNeighbor?: (player: PlayerPublic, isAlly: boolean) => void;
}) {
  return (
    <group>
      {neighbors.slice(0, NEIGHBOR_SLOTS.length).map((p, idx) => {
        const pos = NEIGHBOR_SLOTS[idx];
        const isAlly = p.id === allyId || p.allyId === 'preview';
        const hasCastle = (p.buildings.castle || 0) > 0;
        return (
          <group
            key={p.id}
            position={pos}
            onClick={(e) => {
              e.stopPropagation();
              onSelectNeighbor?.(p, isAlly);
            }}
          >
            {/* Distant snowy island base */}
            <mesh position={[0, -0.5, 0]} receiveShadow>
              <cylinderGeometry args={[4.4, 3.6, 1.0, 14]} />
              <meshStandardMaterial color="#483d37" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.05, 0]} receiveShadow>
              <cylinderGeometry args={[4.2, 4.35, 0.14, 14]} />
              <meshStandardMaterial color="#e6f1fc" roughness={0.75} />
            </mesh>

            {/* Distant miniature keep & cottages */}
            <mesh position={[0, hasCastle ? 0.85 : 0.55, 0]} castShadow>
              <boxGeometry args={[hasCastle ? 1.5 : 1.1, hasCastle ? 1.5 : 0.9, 1.3]} />
              <meshStandardMaterial color="#9aa6b4" roughness={0.8} />
            </mesh>
            <mesh position={[0, hasCastle ? 1.9 : 1.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.15, 0.9, 4]} />
              <meshStandardMaterial color={p.color} roughness={0.65} />
            </mesh>
            <mesh position={[-1.4, 0.45, 0.9]} castShadow>
              <boxGeometry args={[0.75, 0.7, 0.75]} />
              <meshStandardMaterial color="#eadbc8" />
            </mesh>
            <mesh position={[1.35, 0.65, -0.7]} castShadow>
              <cylinderGeometry args={[0.35, 0.45, 1.15, 8]} />
              <meshStandardMaterial color="#8793a1" />
            </mesh>

            {/* Warm window glow at night */}
            <mesh position={[0, 0.75, 0.67]}>
              <boxGeometry args={[0.32, 0.32, 0.05]} />
              <meshStandardMaterial
                color="#ffe082"
                emissive="#ffaa2b"
                emissiveIntensity={0.4 + darkness * 1.4}
              />
            </mesh>

            {/* Floating username & ally/rival tag above the island */}
            <Html position={[0, 3.1, 0]} center distanceFactor={28} zIndexRange={[5, 0]}>
              <button
                onClick={() => onSelectNeighbor?.(p, isAlly)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-black shadow-lg backdrop-blur-sm transition active:scale-95 ${
                  isAlly
                    ? 'border-emerald-300 bg-emerald-950/85 text-emerald-100'
                    : 'border-white/30 bg-slate-950/80 text-white'
                }`}
              >
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                  style={{ background: p.color }}
                >
                  {p.emblem}
                </span>
                <span>{p.name}</span>
                <span className="text-amber-300">{p.kingdomPoints}</span>
                {isAlly && <span className="text-[10px] text-emerald-300">🤝 Ally</span>}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
