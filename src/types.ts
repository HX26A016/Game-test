/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Faction = 'human' | 'fish';

export type GameStatus = 'title' | 'playing' | 'paused' | 'gameover';

export interface PlayerState {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  lives: number;
  maxLives: number;
  score: number;
  shield: number; // 0 to 100
  powerLevel: number; // 1 to 4
  shootCooldown: number;
  isInvulnerable: boolean;
  invulnerableTime: number;
  selectedWeapon: 'normal' | 'special';
  specialAmmo: number;
}

export interface Bullet {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  damage: number;
  color: string;
  isPlayer: boolean;
  type: 'harpoon' | 'bubble' | 'water_blast' | 'scale' | 'laser' | 'enemy';
}

export interface Enemy {
  id: string;
  type: 'crawler' | 'speeder' | 'shooter' | 'tank' | 'boss';
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number;
  scoreValue: number;
  color: string;
  shootCooldown: number;
  shootInterval: number;
  behaviorTimer: number;
  phase?: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  type: 'bubble' | 'spark' | 'blood' | 'splash' | 'star';
}

export interface PowerUp {
  id: string;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
  type: 'shield' | 'power' | 'life' | 'bomb';
  color: string;
  pulseTime: number;
}

export interface HighScore {
  name: string;
  score: number;
  faction: Faction;
  date: string;
}
