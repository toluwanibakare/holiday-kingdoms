// 20 preset computer-controlled (AI) kingdoms with distinct themes and playstyles.
import type { CharacterId } from './types';

export type BotPersonality = 'aggressive' | 'friendly' | 'builder' | 'balanced';

export interface BotKingdomDef {
  id: string;
  name: string;
  color: string;
  emblem: string;
  character: CharacterId;
  personality: BotPersonality;
  skill: number; // 0.55 to 0.92: influences trivia accuracy & earn round pace
}

export const COMPUTER_KINGDOMS: BotKingdomDef[] = [
  { id: 'bot-1', name: 'Frostspire', color: '#2e6fb0', emblem: '⭐', character: 'monarch', personality: 'aggressive', skill: 0.84 },
  { id: 'bot-2', name: 'Tinselholm', color: '#c0392b', emblem: '🎄', character: 'santa', personality: 'friendly', skill: 0.72 },
  { id: 'bot-3', name: 'Jollof Keep', color: '#ca6f1e', emblem: '🔔', character: 'pip', personality: 'builder', skill: 0.8 },
  { id: 'bot-4', name: 'Suya Bastion', color: '#7d3c98', emblem: '🦌', character: 'guard', personality: 'aggressive', skill: 0.86 },
  { id: 'bot-5', name: 'Northstar', color: '#148f77', emblem: '⭐', character: 'monarch', personality: 'balanced', skill: 0.78 },
  { id: 'bot-6', name: 'Snowdrift', color: '#2e6fb0', emblem: '⛄', character: 'villager', personality: 'friendly', skill: 0.65 },
  { id: 'bot-7', name: 'Kano Citadel', color: '#d4a017', emblem: '🕯️', character: 'guard', personality: 'aggressive', skill: 0.82 },
  { id: 'bot-8', name: 'Lagos Frost', color: '#1e7d46', emblem: '🎁', character: 'pip', personality: 'builder', skill: 0.77 },
  { id: 'bot-9', name: 'Pinecrest', color: '#1e7d46', emblem: '🎄', character: 'villager', personality: 'builder', skill: 0.7 },
  { id: 'bot-10', name: 'Bellhaven', color: '#d4a017', emblem: '🔔', character: 'santa', personality: 'friendly', skill: 0.68 },
  { id: 'bot-11', name: 'Cocoa Vale', color: '#ca6f1e', emblem: '🎁', character: 'villager', personality: 'friendly', skill: 0.62 },
  { id: 'bot-12', name: 'Icicle Hold', color: '#2e6fb0', emblem: '⛄', character: 'guard', personality: 'aggressive', skill: 0.88 },
  { id: 'bot-13', name: 'Yulegarde', color: '#c0392b', emblem: '🎅', character: 'monarch', personality: 'balanced', skill: 0.79 },
  { id: 'bot-14', name: 'Harmattan Gate', color: '#7d3c98', emblem: '🕯️', character: 'guard', personality: 'aggressive', skill: 0.85 },
  { id: 'bot-15', name: 'Starfall', color: '#c0507a', emblem: '⭐', character: 'monarch', personality: 'balanced', skill: 0.74 },
  { id: 'bot-16', name: 'Gingerkeep', color: '#ca6f1e', emblem: '🎁', character: 'pip', personality: 'builder', skill: 0.76 },
  { id: 'bot-17', name: 'Zobo Spire', color: '#c0507a', emblem: '🦌', character: 'villager', personality: 'balanced', skill: 0.71 },
  { id: 'bot-18', name: 'Hollyfort', color: '#1e7d46', emblem: '🎄', character: 'guard', personality: 'aggressive', skill: 0.83 },
  { id: 'bot-19', name: 'Sleighford', color: '#c0392b', emblem: '🎅', character: 'santa', personality: 'friendly', skill: 0.69 },
  { id: 'bot-20', name: 'Wintercrown', color: '#148f77', emblem: '👑', character: 'monarch', personality: 'builder', skill: 0.9 },
];
