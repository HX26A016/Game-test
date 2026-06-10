/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Heart, Shield, Zap, CircleAlert, Play, Pause, RotateCcw, 
  ChevronRight, Volume2, VolumeX, Crosshair, HelpCircle 
} from 'lucide-react';
import { 
  Faction, PlayerState, Bullet, Enemy, Particle, PowerUp, GameStatus 
} from '../types';
import { sound } from '../SoundManager';

interface GameCanvasProps {
  faction: Faction;
  onGameOver: (finalScore: number, wavesCleared: number) => void;
}

export default function GameCanvas({ faction, onGameOver }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Game states in react for UI tracking
  const [playerState, setPlayerState] = useState<PlayerState>({
    x: 100,
    y: 300,
    width: 60,
    height: 40,
    speed: 5.5,
    lives: 3,
    maxLives: 5,
    score: 0,
    shield: 100,
    powerLevel: 1,
    shootCooldown: 0,
    isInvulnerable: true,
    invulnerableTime: 120, // Frames
    selectedWeapon: 'normal',
    specialAmmo: 20
  });

  const [paused, setPaused] = useState(false);
  const [wave, setWave] = useState(1);
  const [bossActive, setBossActive] = useState(false);
  const [bossHealthPercent, setBossHealthPercent] = useState(0);
  const [bossName, setBossName] = useState('');
  const [isMuted, setIsMuted] = useState(sound.getMuteState());
  const [showTutorial, setShowTutorial] = useState(true);

  // References for high performance rendering loop (prevents closure state lag)
  const stateRef = useRef({
    player: {
      x: 100,
      y: 300,
      width: 60,
      height: 40,
      speed: 5.5,
      lives: 3,
      maxLives: 5,
      score: 0,
      shield: 100,
      powerLevel: 1,
      shootCooldown: 0,
      isInvulnerable: true,
      invulnerableTime: 120,
      selectedWeapon: 'normal' as 'normal' | 'special',
      specialAmmo: 25
    },
    canvasWidth: 800,
    canvasHeight: 500,
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    powUps: [] as PowerUp[],
    particles: [] as Particle[],
    wave: 1,
    enemiesKilled: 0,
    bossSpawned: false,
    keys: {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false,
      KeyW: false,
      KeyS: false,
      KeyA: false,
      KeyD: false,
      Space: false,
      KeyX: false,
      ShiftLeft: false
    } as Record<string, boolean>,
    frameCount: 0,
    bgStars: [] as { x: number; y: number; speed: number; size: number }[],
    bgPlants: [] as { x: number; type: number; height: number; speed: number }[]
  });

  // Handle Resize using ResizeObserver
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;

    sound.startBGM(faction);

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = Math.max(width, 400);
          canvas.height = Math.max(height, 350);
          stateRef.current.canvasWidth = canvas.width;
          stateRef.current.canvasHeight = canvas.height;
          
          // Re-clamp player pos
          stateRef.current.player.y = Math.min(stateRef.current.player.y, canvas.height - 50);
        }
      }
    });

    resizeObserver.observe(containerRef.current);

    // Populate Background parallax stars / bubbles
    const bgStars: { x: number; y: number; speed: number; size: number }[] = [];
    for (let i = 0; i < 40; i++) {
      bgStars.push({
        x: Math.random() * 1200,
        y: Math.random() * 800,
        speed: Math.random() * 1.5 + 0.3,
        size: Math.random() * 3 + 1
      });
    }
    stateRef.current.bgStars = bgStars;

    // Plants rising roots
    const bgPlants: { x: number; type: number; height: number; speed: number }[] = [];
    for (let i = 0; i < 8; i++) {
      bgPlants.push({
        x: Math.random() * 1200,
        type: Math.floor(Math.random() * 3),
        height: Math.random() * 100 + 50,
        speed: Math.random() * 0.8 + 0.2
      });
    }
    stateRef.current.bgPlants = bgPlants;

    return () => {
      resizeObserver.disconnect();
      sound.stopBGM();
    };
  }, [faction]);

  // Handle Inputs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault(); // Prevents page scrolling
      }

      if (code in stateRef.current.keys) {
        stateRef.current.keys[code] = true;
      }

      // Quick toggle weapons on KeyX or Shift
      if (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') {
        const currentWep = stateRef.current.player.selectedWeapon;
        stateRef.current.player.selectedWeapon = currentWep === 'normal' ? 'special' : 'normal';
        setPlayerState(prev => ({
          ...prev,
          selectedWeapon: stateRef.current.player.selectedWeapon
        }));
        sound.playImpact();
      }

      // Pause key trigger
      if (code === 'KeyP') {
        setPaused(p => !p);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code in stateRef.current.keys) {
        stateRef.current.keys[code] = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Sync mute state
  const handleMuteBtn = () => {
    const fresh = sound.toggleMute();
    setIsMuted(fresh);
  };

  // Main Loop
  useEffect(() => {
    let animId: number;
    let isGameRunning = true;

    const gameLoop = () => {
      if (!isGameRunning) return;
      
      if (!paused) {
        updateGame();
      }
      renderGame();
      
      animId = requestAnimationFrame(gameLoop);
    };

    // --- Core Update Systems ---
    const updateGame = () => {
      const state = stateRef.current;
      state.frameCount++;

      // 1. Player translation & bounds bounding
      const player = state.player;
      let dx = 0;
      let dy = 0;

      if (state.keys.ArrowUp || state.keys.KeyW) dy -= player.speed;
      if (state.keys.ArrowDown || state.keys.KeyS) dy += player.speed;
      if (state.keys.ArrowLeft || state.keys.KeyA) dx -= player.speed;
      if (state.keys.ArrowRight || state.keys.KeyD) dx += player.speed;

      player.x = Math.max(30, Math.min(state.canvasWidth * 0.45, player.x + dx));
      player.y = Math.max(30, Math.min(state.canvasHeight - 50, player.y + dy));

      // Invulnerable countdown
      if (player.isInvulnerable) {
        player.invulnerableTime--;
        if (player.invulnerableTime <= 0) {
          player.isInvulnerable = false;
        }
      }

      // Shoot trigger
      if (player.shootCooldown > 0) {
        player.shootCooldown--;
      }

      if (state.keys.Space && player.shootCooldown === 0) {
        shootPlayerWeapon();
      }

      // 2. Enemy Spawning Wave Orchestrator
      handleSpawning();

      // 3. Entity Movement & Cleanup bounds
      // Bullets
      state.bullets.forEach((b) => {
        b.x += b.vx;
        b.y += b.vy;
      });
      state.bullets = state.bullets.filter(
        (b) => b.x > -50 && b.x < state.canvasWidth + 50 && b.y > -50 && b.y < state.canvasHeight + 50
      );

      // Enemies
      state.enemies.forEach((e) => {
        // Move with sine curve adjustments for organics or linear for machines
        if (e.type === 'speeder') {
          e.x += e.vx * 1.5;
        } else if (e.type === 'crawler') {
          e.x += e.vx;
          e.y += Math.sin(state.frameCount * 0.05 + e.behaviorTimer) * 1.5;
        } else if (e.type === 'shooter') {
          e.x += e.vx;
          // Hold position horizontally and move up and down
          if (e.x < state.canvasWidth * 0.8) {
            e.vx = e.vx * 0.95; // decelerate
          }
          e.y += Math.sin(state.frameCount * 0.02 + e.behaviorTimer) * 1.2;
        } else if (e.type === 'tank') {
          e.x += e.vx;
          if (e.x < state.canvasWidth * 0.7) {
            e.vx = Math.sin(state.frameCount * 0.01) * 1.5 - 0.5;
          }
        } else if (e.type === 'boss') {
          // Boss hovering
          const targetX = state.canvasWidth * 0.75;
          e.x += (targetX - e.x) * 0.05;
          e.y += Math.sin(state.frameCount * 0.03) * 2;
        } else {
          e.x += e.vx;
        }

        // Auto shootings for shooters / boss / tanks
        if (e.shootCooldown > 0) {
          e.shootCooldown--;
        }

        if (e.shootCooldown === 0 && e.x > 100 && e.x < state.canvasWidth + 50) {
          enemyAttack(e);
        }
      });

      // Filter escaped or dead enemies
      state.enemies = state.enemies.filter((e) => {
        if (e.x < -100) {
          // escaped, minor shield penalty
          if (e.type !== 'boss') {
            player.shield = Math.max(0, player.shield - 5);
          }
          return false;
        }
        return true;
      });

      // Power Ups
      state.powUps.forEach((p) => {
        p.x -= 1.8; // moves leftward smoothly
        p.y += Math.sin(state.frameCount * 0.04 + p.pulseTime) * 0.8;
      });
      state.powUps = state.powUps.filter((p) => p.x > -50);

      // Particles
      state.particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        p.alpha = Math.max(0, p.life / p.maxLife);
      });
      state.particles = state.particles.filter((p) => p.life > 0);

      // 4. Background bubble creators
      if (state.frameCount % 5 === 0) {
        // Random rising bubbles
        state.particles.push({
          id: Math.random().toString(),
          x: Math.random() * state.canvasWidth,
          y: state.canvasHeight + 10,
          vx: Math.random() * 0.5 - 0.25,
          vy: -(Math.random() * 1.5 + 0.8),
          size: Math.random() * 6 + 2,
          color: 'rgba(156,211,255,0.4)',
          alpha: 0.5,
          life: 250,
          maxLife: 250,
          type: 'bubble'
        });
      }

      // Propeller bubble exhaust from player
      if (state.frameCount % 3 === 0) {
        state.particles.push({
          id: Math.random().toString(),
          x: player.x - 20,
          y: player.y + (Math.random() * 12 - 6),
          vx: -(Math.random() * 3 + 2),
          vy: Math.random() * 1 - 0.5,
          size: Math.random() * 5 + 1.5,
          color: faction === 'human' ? 'rgba(255,255,255,0.6)' : 'rgba(0,250,220,0.6)',
          alpha: 0.7,
          life: 40,
          maxLife: 40,
          type: 'bubble'
        });
      }

      // 5. Collisions Engine (Damage detection)
      checkCollisions();

      // 6. Push stats up to React at low frequency to avoid render overheads
      if (state.frameCount % 10 === 0) {
        setPlayerState({ ...player });
      }
    };

    // Shoot weapon trigger
    const shootPlayerWeapon = () => {
      const state = stateRef.current;
      const player = state.player;

      if (player.selectedWeapon === 'normal') {
        player.shootCooldown = 12; // Cooldown frames
        sound.playShoot(faction, false);

        // Power density patterns
        const level = player.powerLevel;
        if (level === 1) {
          // Single direct fire
          state.bullets.push(createBulletHelper(player.x + 30, player.y, 10, 0, 15, 'normal'));
        } else if (level === 2) {
          // Double parallel fire
          state.bullets.push(createBulletHelper(player.x + 30, player.y - 10, 10, 0, 12, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y + 10, 10, 0, 12, 'normal'));
        } else if (level === 3) {
          // Triple fan-out fire
          state.bullets.push(createBulletHelper(player.x + 30, player.y, 11, 0, 12, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y - 5, 10.5, -1.5, 10, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y + 5, 10.5, 1.5, 10, 'normal'));
        } else {
          // Quad spreads + high damage
          state.bullets.push(createBulletHelper(player.x + 30, player.y - 12, 11.5, -0.5, 12, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y + 12, 11.5, 0.5, 12, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y - 4, 12, -2.5, 10, 'normal'));
          state.bullets.push(createBulletHelper(player.x + 30, player.y + 4, 12, 2.5, 10, 'normal'));
        }
      } else {
        // Special Weapon (Consumes Special Ammo)
        if (player.specialAmmo > 0) {
          player.specialAmmo--;
          player.shootCooldown = 22; // Longer cooldown
          sound.playShoot(faction, true);

          if (faction === 'human') {
            // Mega explosive bubble bomb
            state.bullets.push(createBulletHelper(player.x + 35, player.y, 18, 0, 35, 'special'));
          } else {
            // Penetrating ultra hydro laser
            state.bullets.push(createBulletHelper(player.x + 35, player.y, 28, 0, 25, 'special'));
          }
        } else {
          // Auto switch to normal weapon if out of ammo
          player.selectedWeapon = 'normal';
          sound.playImpact();
        }
      }
    };

    const createBulletHelper = (
      x: number, 
      y: number, 
      vx: number, 
      vy: number, 
      damage: number, 
      mode: 'normal' | 'special'
    ): Bullet => {
      let bType: Bullet['type'] = 'harpoon';
      let width = 16;
      let height = 5;
      let color = '#fff';

      if (faction === 'human') {
        if (mode === 'normal') {
          bType = 'harpoon';
          color = '#ff6b6b';
          width = 18;
          height = 4;
        } else {
          bType = 'bubble';
          color = '#a5d8ff';
          width = 24;
          height = 24;
        }
      } else {
        if (mode === 'normal') {
          bType = 'scale';
          color = '#20c997';
          width = 14;
          height = 8;
        } else {
          bType = 'water_blast';
          color = '#22b8cf';
          width = 38;
          height = 12;
        }
      }

      return {
        id: Math.random().toString(),
        x,
        y,
        vx,
        vy,
        width,
        height,
        damage,
        color,
        isPlayer: true,
        type: bType
      };
    };

    const enemyAttack = (e: Enemy) => {
      const state = stateRef.current;
      e.shootCooldown = e.shootInterval;

      if (e.type === 'shooter') {
        // Shoots direct bubble/harpoon towards player
        const angle = Math.atan2(state.player.y - e.y, state.player.x - e.x);
        const bulletSpeed = faction === 'human' ? 3.5 : 4.5; // Fish shoot faster at player
        state.bullets.push({
          id: Math.random().toString(),
          x: e.x - 20,
          y: e.y,
          vx: Math.cos(angle) * bulletSpeed,
          vy: Math.sin(angle) * bulletSpeed,
          width: 8,
          height: 8,
          damage: 15,
          color: '#f783ac',
          isPlayer: false,
          type: 'enemy'
        });
      } else if (e.type === 'tank') {
        // Twin direct shots
        state.bullets.push({
          id: Math.random().toString(),
          x: e.x - 20,
          y: e.y - 15,
          vx: -5.5,
          vy: 0,
          width: 10,
          height: 6,
          damage: 20,
          color: '#e8590c',
          isPlayer: false,
          type: 'enemy'
        });
        state.bullets.push({
          id: Math.random().toString(),
          x: e.x - 20,
          y: e.y + 15,
          vx: -5.5,
          vy: 0,
          width: 10,
          height: 6,
          damage: 20,
          color: '#e8590c',
          isPlayer: false,
          type: 'enemy'
        });
      } else if (e.type === 'boss') {
        // Boss heavy attack patterns!
        const rand = Math.random();
        
        if (rand < 0.45) {
          // Five bullets spread wave
          for (let degree = -2; degree <= 2; degree++) {
            const angle = Math.PI + (degree * 0.15);
            state.bullets.push({
              id: Math.random().toString(),
              x: e.x - 40,
              y: e.y,
              vx: Math.cos(angle) * 5,
              vy: Math.sin(angle) * 5,
              width: 10,
              height: 10,
              damage: 22,
              color: '#f03e3e',
              isPlayer: false,
              type: 'enemy'
            });
          }
        } else if (rand < 0.8) {
          // Direct heatseeking or rapid burst
          const angle = Math.atan2(state.player.y - e.y, state.player.x - e.x);
          for (let i = 0; i < 3; i++) {
            setTimeout(() => {
              if (paused || !stateRef.current.enemies.find(temp => temp.id === e.id)) return;
              stateRef.current.bullets.push({
                id: Math.random().toString(),
                x: e.x - 40,
                y: e.y + (i * 12 - 12),
                vx: Math.cos(angle) * 7,
                vy: Math.sin(angle) * 7,
                width: 12,
                height: 8,
                damage: 25,
                color: '#ae3ec9',
                isPlayer: false,
                type: 'enemy'
              });
            }, i * 110);
          }
        } else {
          // Massive laser sweep! (Fires a series of quick forward beams)
          for (let i = 0; i < 8; i++) {
            state.bullets.push({
              id: Math.random().toString(),
              x: e.x - 40 - (i * 30),
              y: e.y,
              vx: -1.5,
              vy: 0,
              width: 25,
              height: 18,
              damage: 30,
              color: '#d9480f',
              isPlayer: false,
              type: 'enemy'
            });
          }
        }
      }
    };

    // Spawning waves
    const handleSpawning = () => {
      const state = stateRef.current;
      
      // Don't spawn any new enemies if Boss is active or we are spawning Boss
      if (state.bossSpawned) {
        // Verify if boss is dead
        const bossExists = state.enemies.some((e) => e.type === 'boss');
        if (!bossExists) {
          // Boss killed! Next Wave trigger
          state.bossSpawned = false;
          state.wave++;
          state.enemiesKilled = 0;
          setWave(state.wave);
          setBossActive(false);
          sound.playPowerUp();
          
          // Reward power levels
          state.player.score += 2500;
          state.player.shield = Math.min(100, state.player.shield + 40);
          state.player.specialAmmo = Math.min(60, state.player.specialAmmo + 15);
        }
        return;
      }

      // Progress trigger for wave boss
      const maxNormalKills = 11 + state.wave * 4;
      if (state.enemiesKilled >= maxNormalKills) {
        // Trigger Boss Battle!
        spawnBoss();
        return;
      }

      // Spawning interval logic for normal waves
      const spawnRate = Math.max(35, 120 - state.wave * 8); // faster over wave progression
      if (state.frameCount % spawnRate === 0) {
        const heightBound = state.canvasHeight;
        const randY = Math.random() * (heightBound - 120) + 60;
        
        // Pick random enemy type
        const types: Enemy['type'][] = ['crawler', 'crawler', 'speeder'];
        if (state.wave >= 2) types.push('shooter');
        if (state.wave >= 3) types.push('tank');

        const chosenType = types[Math.floor(Math.random() * types.length)];
        
        let width = 36;
        let height = 30;
        let hp = 10 + state.wave * 8;
        let color = '#5c7cfa';
        let name = 'Enemy';
        let shootInt = 180 - state.wave * 10;
        let scoreVal = 100 * state.wave;

        // Custom properties based on active Faction (Human fights Marine things, Fish fights Human tech/divers)
        if (faction === 'human') {
          // Human fighting Sea creatures
          if (chosenType === 'crawler') {
            name = 'クラゲ (Jellyfish)';
            color = '#eebefa';
            width = 32;
            height = 36;
            hp = 12 + state.wave * 5;
            shootInt = 150;
          } else if (chosenType === 'speeder') {
            name = 'トビウオ (Speedy Minnow)';
            color = '#74c0fc';
            width = 30;
            height = 20;
            hp = 8 + state.wave * 3;
          } else if (chosenType === 'shooter') {
            name = 'フグ (Puffer Bomb)';
            color = '#ffd43b';
            width = 36;
            height = 36;
            hp = 20 + state.wave * 6;
            shootInt = 110;
          } else {
            name = 'オオカニ (Guard Crab)';
            color = '#ff8787';
            width = 50;
            height = 42;
            hp = 55 + state.wave * 12;
            shootInt = 140;
          }
        } else {
          // Fish fighting Human polluters / drills
          if (chosenType === 'crawler') {
            name = '探査ロボドローン (Aqua Drone)';
            color = '#868e96';
            width = 30;
            height = 30;
            hp = 14 + state.wave * 4;
            shootInt = 160;
          } else if (chosenType === 'speeder') {
            name = '自動魚雷探知艇 (Torpedo Glide)';
            color = '#adb5bd';
            width = 38;
            height = 18;
            hp = 10 + state.wave * 3;
          } else if (chosenType === 'shooter') {
            name = '深海水中兵 (Scuba Patrol)';
            color = '#4dabf7';
            width = 32;
            height = 40;
            hp = 25 + state.wave * 5;
            shootInt = 120;
          } else {
            name = '密漁潜水ヘビー (Harpoon Striker)';
            color = '#f59f00';
            width = 48;
            height = 42;
            hp = 60 + state.wave * 15;
            shootInt = 130;
          }
        }

        state.enemies.push({
          id: Math.random().toString(),
          type: chosenType,
          name,
          x: state.canvasWidth + 50,
          y: randY,
          vx: -(Math.random() * 1.5 + 1.2 + state.wave * 0.2), // slightly faster on high waves
          vy: 0,
          width,
          height,
          health: hp,
          maxHealth: hp,
          scoreValue: scoreVal,
          color,
          shootCooldown: Math.floor(Math.random() * shootInt),
          shootInterval: shootInt,
          behaviorTimer: Math.random() * 100
        });
      }
    };

    const spawnBoss = () => {
      const state = stateRef.current;
      state.bossSpawned = true;
      setBossActive(true);
      sound.playWarning();

      let bossNameLocal = '';
      let hp = 400 + state.wave * 150;
      let color = '#d9480f';

      if (faction === 'human') {
        bossNameLocal = `深海の主「オオメジロザメ」(Lvl ${state.wave} Alpha Megalodon)`;
        color = '#25262b';
      } else {
        bossNameLocal = `海洋破壊機「ギガドリル潜水空母」(Lvl ${state.wave} Drill Dreadnought)`;
        color = '#bf121d';
      }

      setBossName(bossNameLocal);
      setBossHealthPercent(100);

      state.enemies.push({
        id: Math.random().toString(),
        type: 'boss',
        name: bossNameLocal,
        x: state.canvasWidth + 120,
        y: state.canvasHeight / 2,
        vx: -1.0,
        vy: 0,
        width: 130,
        height: 100,
        health: hp,
        maxHealth: hp,
        scoreValue: 5000 + state.wave * 1000,
        color,
        shootCooldown: 90,
        shootInterval: 75,
        behaviorTimer: 0,
        phase: 1
      });
    };

    // Collisions Check
    const checkCollisions = () => {
      const state = stateRef.current;
      const player = state.player;

      // 1. Bullets checking
      state.bullets.forEach((b) => {
        if (b.isPlayer) {
          // Player Bullet hitting dynamic Enemies
          state.enemies.forEach((e) => {
            if (isColliding(b, e)) {
              e.health -= b.damage;
              b.x = -999; // mark bullet for instant discard
              sound.playImpact();
              
              // Spark hit particles
              const pCount = b.type === 'water_blast' ? 12 : 4;
              for (let i = 0; i < pCount; i++) {
                state.particles.push({
                  id: Math.random().toString(),
                  x: e.x - e.width / 4,
                  y: e.y + (Math.random() * 16 - 8),
                  vx: -(Math.random() * 3 + 1),
                  vy: Math.random() * 4 - 2,
                  size: Math.random() * 4 + 1,
                  color: b.color,
                  alpha: 1,
                  life: 20 + Math.random() * 15,
                  maxLife: 35,
                  type: 'spark'
                });
              }

              // Enemy health tracking or dead trigger
              if (e.health <= 0) {
                e.x = -999; // trigger cull
                player.score += e.scoreValue;
                
                if (e.type !== 'boss') {
                  state.enemiesKilled++;
                }

                sound.playExplosion();

                // Drop powerup with a low chance
                if (Math.random() < 0.22) {
                  spawnPowerUp(e.x, e.y);
                }

                // Generous bubbles/blood splash particle effects on deletion
                for (let i = 0; i < 20; i++) {
                  state.particles.push({
                    id: Math.random().toString(),
                    x: e.x,
                    y: e.y,
                    vx: Math.random() * 6 - 3,
                    vy: Math.random() * 6 - 3,
                    size: Math.random() * 8 + 3,
                    color: e.color,
                    alpha: 1,
                    life: 30 + Math.random() * 30,
                    maxLife: 60,
                    type: faction === 'human' ? 'blood' : 'spark' // organic splash vs mechanic sparks
                  });
                }
              }

              // Update Boss health view
              if (e.type === 'boss') {
                const percent = Math.max(0, Math.floor((e.health / e.maxHealth) * 100));
                setBossHealthPercent(percent);
              }
            }
          });
        } else {
          // Enemy Bullet hitting friendly Player
          if (isColliding(b, player)) {
            b.x = -999; // discard bullet
            damagePlayer(b.damage);
          }
        }
      });

      // Filter out hit bullets
      state.bullets = state.bullets.filter((b) => b.x !== -999);
      // Filter out killed enemies in collision step
      state.enemies = state.enemies.filter((e) => e.x !== -999);

      // 2. Play Collision Directly with Enemies (Body hit)
      state.enemies.forEach((e) => {
        if (isColliding(player, e)) {
          if (e.type !== 'boss') {
            e.x = -999; // destroy weak enemy instantly
            damagePlayer(35);
            sound.playExplosion();
          } else {
            // Boss deals continuous rapid shields decrease
            damagePlayer(4);
          }
        }
      });
      state.enemies = state.enemies.filter((e) => e.x !== -999);

      // 3. Power-Ups collisions
      state.powUps.forEach((p) => {
        if (isColliding(player, p)) {
          p.x = -999; // dismiss power up
          applyPowerUp(p.type);
        }
      });
      state.powUps = state.powUps.filter((p) => p.x !== -999);
    };

    const isColliding = (r1: any, r2: any): boolean => {
      return (
        r1.x - r1.width / 2 < r2.x + r2.width / 2 &&
        r1.x + r1.width / 2 > r2.x - r2.width / 2 &&
        r1.y - r1.height / 2 < r2.y + r2.height / 2 &&
        r1.y + r1.height / 2 > r2.y - r2.height / 2
      );
    };

    const damagePlayer = (amt: number) => {
      const state = stateRef.current;
      const player = state.player;

      if (player.isInvulnerable) return;

      sound.playDamaged();

      // Shield acts as damage dampener
      if (player.shield > 0) {
        player.shield = Math.max(0, player.shield - amt);
        // Quick visual screen flashing effects or smoke particles
        for (let i = 0; i < 8; i++) {
          state.particles.push({
            id: Math.random().toString(),
            x: player.x,
            y: player.y,
            vx: Math.random() * 4 - 2,
            vy: Math.random() * 4 - 2,
            size: Math.random() * 5 + 2,
            color: 'rgba(255, 100, 100, 0.8)',
            alpha: 1,
            life: 20,
            maxLife: 20,
            type: 'spark'
          });
        }
      } else {
        // Direct life lost
        player.lives--;
        player.shield = 100; // Reset shields on life loss
        player.isInvulnerable = true;
        player.invulnerableTime = 120; // 2 seconds safety
        
        // Downgrade weapon power on death
        player.powerLevel = Math.max(1, player.powerLevel - 1);

        if (player.lives <= 0) {
          // Game Over sequence
          isGameRunning = false;
          sound.stopBGM();
          sound.playGameOver();
          onGameOver(player.score, state.wave - 1);
        }
      }

      setPlayerState({ ...player });
    };

    const spawnPowerUp = (x: number, y: number) => {
      const state = stateRef.current;
      
      const types: PowerUp['type'][] = ['shield', 'power', 'special'] as any;
      // Add rare item
      if (Math.random() < 0.15) types.push('life');
      if (Math.random() < 0.2) types.push('bomb');

      const randType = types[Math.floor(Math.random() * types.length)];
      
      let color = '#00f5d4';
      if (randType === 'shield') color = '#22b8cf';
      else if (randType === 'power') color = '#ffd43b';
      else if (randType === 'life') color = '#ff6b6b';
      else if (randType === 'bomb') color = '#e8590c';
      else color = '#9c36b5'; // special ammo purple

      state.powUps.push({
        id: Math.random().toString(),
        x,
        y,
        vy: 0,
        width: 25,
        height: 25,
        type: randType === ('special' as any) ? 'special' as any : randType,
        color,
        pulseTime: Math.random() * 10
      });
    };

    const applyPowerUp = (type: any) => {
      const state = stateRef.current;
      const player = state.player;
      sound.playPowerUp();

      if (type === 'shield') {
        player.shield = Math.min(100, player.shield + 40);
      } else if (type === 'power') {
        player.powerLevel = Math.min(4, player.powerLevel + 1);
        player.score += 500;
      } else if (type === 'life') {
        player.lives = Math.min(player.maxLives, player.lives + 1);
      } else if (type === 'bomb') {
        // Shockwave bomb that damages all screen enemies
        state.enemies.forEach((e) => {
          if (e.type !== 'boss') {
            e.health = 0; // destroyed
            player.score += e.scoreValue;
            state.enemiesKilled++;
            
            // Blast debris
            for (let i = 0; i < 10; i++) {
              state.particles.push({
                id: Math.random().toString(),
                x: e.x,
                y: e.y,
                vx: Math.random() * 8 - 4,
                vy: Math.random() * 8 - 4,
                size: Math.random() * 6 + 2,
                color: '#ff6b6b',
                alpha: 1,
                life: 30,
                maxLife: 30,
                type: 'spark'
              });
            }
          } else {
            e.health = Math.max(20, e.health - 120); // big boss hit
            const percent = Math.max(0, Math.floor((e.health / e.maxHealth) * 100));
            setBossHealthPercent(percent);
          }
        });
        
        // Clear non-boss enemies
        state.enemies = state.enemies.filter((e) => e.health > 0);
        player.score += 1000;

        // Big flash particle shockwave bounds
        for (let rad = 0; rad < 360; rad += 15) {
          const radVal = (rad * Math.PI) / 180;
          state.particles.push({
            id: Math.random().toString(),
            x: player.x,
            y: player.y,
            vx: Math.cos(radVal) * 9,
            vy: Math.sin(radVal) * 9,
            size: 8,
            color: '#ffd43b',
            alpha: 1,
            life: 45,
            maxLife: 45,
            type: 'bubble'
          });
        }
      } else {
        // Special ammo purple pill
        player.specialAmmo = Math.min(60, player.specialAmmo + 15);
        player.score += 300;
      }

      setPlayerState({ ...player });
    };

    // --- Core Canvas Render Systems ---
    const renderGame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const state = stateRef.current;

      // 1. Refresh deep ocean background gradient
      ctx.fillStyle = '#050c1e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Abyssal light filters
      const grd = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grd.addColorStop(0, '#0a1632');
      grd.addColorStop(0.5, '#050c1d');
      grd.addColorStop(1, '#010309');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw background parallax dust / micro-bubbles
      state.bgStars.forEach((star) => {
        // update slightly even in paused
        if (!paused) {
          star.x -= star.speed;
          if (star.x < -10) star.x = canvas.width + 10;
        }
        
        ctx.fillStyle = 'rgba(100, 180, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw background ocean seaweed/plants
      state.bgPlants.forEach((p) => {
        if (!paused) {
          p.x -= p.speed * 0.5;
          if (p.x < -100) p.x = canvas.width + 100;
        }

        ctx.strokeStyle = 'rgba(12, 74, 96, 0.45)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        
        // Draw wavy seaweed line from bottom
        ctx.moveTo(p.x, canvas.height);
        
        ctx.bezierCurveTo(
          p.x + Math.sin(state.frameCount * 0.015 + p.x) * 35, 
          canvas.height - p.height * 0.4,
          p.x - Math.sin(state.frameCount * 0.015 + p.x) * 35, 
          canvas.height - p.height * 0.8,
          p.x + Math.sin(state.frameCount * 0.015 + p.x) * 20, 
          canvas.height - p.height
        );
        ctx.stroke();
      });

      // 2. Draw Power-Ups
      state.powUps.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        
        // Pulsate outline glow
        const glow = Math.sin(state.frameCount * 0.1) * 6 + 8;
        ctx.shadowBlur = glow;
        ctx.shadowColor = p.color;

        // Draw diamond box for items
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.height / 2);
        ctx.lineTo(p.width / 2, 0);
        ctx.lineTo(0, p.height / 2);
        ctx.lineTo(-p.width / 2, 0);
        ctx.closePath();
        ctx.fill();

        // Inner item letter symbol
        ctx.fillStyle = '#050c1e';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        let label = 'S';
        if (p.type === 'shield') label = '🛡️';
        else if (p.type === 'power') label = '🔥';
        else if (p.type === 'life') label = '❤️';
        else if (p.type === 'bomb') label = '💥';
        else label = '⚡'; // special ammo

        ctx.fillText(label, 0, 0);
        ctx.restore();
      });

      // 3. Draw Bullets
      state.bullets.forEach((b) => {
        ctx.save();
        ctx.translate(b.x, b.y);

        if (b.isPlayer) {
          ctx.fillStyle = b.color;
          ctx.shadowBlur = 10;
          ctx.shadowColor = b.color;
          
          if (b.type === 'harpoon') {
            // Draw sleek steel spear pointing right
            ctx.fillStyle = '#ced4da';
            ctx.strokeStyle = '#f03e3e';
            ctx.lineWidth = 1;
            ctx.fillRect(-b.width/2, -b.height/2, b.width, b.height);
            // Bullet Tip
            ctx.beginPath();
            ctx.moveTo(b.width/2, -b.height/2 - 2);
            ctx.lineTo(b.width/2 + 6, 0);
            ctx.lineTo(b.width/2, b.height/2 + 2);
            ctx.closePath();
            ctx.fill();
          } else if (b.type === 'bubble') {
            // Exploding heavy bubble ball
            ctx.strokeStyle = '#a5d8ff';
            ctx.lineWidth = 2;
            ctx.fillStyle = 'rgba(165, 216, 255, 0.2)';
            ctx.beginPath();
            ctx.arc(0, 0, b.width/2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            
            // Specular sheen highlight
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(-b.width/5, -b.height/5, 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (b.type === 'scale') {
            // Curved neon scale bullet
            ctx.fillStyle = '#20c997';
            ctx.beginPath();
            ctx.ellipse(0, 0, b.width/2, b.height/2, Math.PI / 4, 0, Math.PI * 2);
            ctx.fill();
          } else if (b.type === 'water_blast') {
            // Thick water blast beam
            const beamGrd = ctx.createLinearGradient(-b.width/2, 0, b.width/2, 0);
            beamGrd.addColorStop(0, 'rgba(34, 184, 207, 0.1)');
            beamGrd.addColorStop(0.5, '#22b8cf');
            beamGrd.addColorStop(1, '#e0f7fa');
            
            ctx.fillStyle = beamGrd;
            ctx.fillRect(-b.width/2, -b.height/2, b.width, b.height);
          }
        } else {
          // Enemy standard projectile (bubbles, robotic rockets or teeth)
          ctx.fillStyle = b.color;
          ctx.shadowBlur = 8;
          ctx.shadowColor = b.color;
          
          ctx.beginPath();
          ctx.arc(0, 0, b.width / 2, 0, Math.PI * 2);
          ctx.fill();
          
          // Outer flare ring
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, b.width / 2 + 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // 4. Draw Enemies
      state.enemies.forEach((e) => {
        ctx.save();
        ctx.translate(e.x, e.y);

        // Flash boss or hit indicators
        ctx.shadowBlur = e.type === 'boss' ? 15 : 6;
        ctx.shadowColor = e.color;

        // Custom sprites / shapes drawing for each enemy
        if (faction === 'human') {
          // --- ENEMIES ARE FISH/SEA LIFE ---
          if (e.type === 'crawler') {
            // Jellyfish
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.arc(0, -4, e.width/2, Math.PI, 0, false); // Dome head
            ctx.closePath();
            ctx.fill();

            // Jelly body fill details
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fillRect(-e.width/3, -4, e.width*0.6, 3);

            // Wavy stingers swinging
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let offset = -8; offset <= 8; offset += 5) {
              ctx.moveTo(offset, 0);
              ctx.quadraticCurveTo(
                offset + Math.sin(state.frameCount * 0.1 + offset) * 4, e.height * 0.4,
                offset + Math.sin(state.frameCount * 0.15 + offset) * 2, e.height * 0.7
              );
            }
            ctx.stroke();
          } else if (e.type === 'speeder') {
            // Fast aerodynamic blue minnow
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.moveTo(e.width/2, 0); // Head point left
            ctx.quadraticCurveTo(0, -e.height/2, -e.width/2, -3); // Top back
            ctx.lineTo(-e.width/2 - 6, -e.height/3); // Tail notch
            ctx.lineTo(-e.width/2, 0);
            ctx.lineTo(-e.width/2 - 6, e.height/3); // Tail notch
            ctx.quadraticCurveTo(0, e.height/2, e.width/2, 0); // Bottom back
            ctx.closePath();
            ctx.fill();

            // Bright eye
            ctx.fillStyle = '#ff6b6b';
            ctx.beginPath();
            ctx.arc(e.width/4, -2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (e.type === 'shooter') {
            // Fat pufferfish
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.arc(0, 0, e.width / 2, 0, Math.PI * 2);
            ctx.fill();

            // Puffer Spikes
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            for (let deg = 0; deg < 360; deg += 45) {
              const rad = (deg * Math.PI) / 180;
              ctx.beginPath();
              ctx.moveTo(Math.cos(rad) * (e.width/2), Math.sin(rad) * (e.height/2));
              ctx.lineTo(Math.cos(rad) * (e.width/2 + 5), Math.sin(rad) * (e.height/2 + 5));
              ctx.stroke();
            }

            // Eyes & grumpy mouth
            ctx.fillStyle = '#050c1e';
            ctx.beginPath();
            ctx.arc(-4, -4, 3, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = '#050c1e';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(-4, 4, 3, Math.PI, 0, false);
            ctx.stroke();
          } else if (e.type === 'tank') {
            // Giant Guard Crab
            ctx.fillStyle = e.color;
            // Shell
            ctx.beginPath();
            ctx.ellipse(0, 4, e.width/2, e.height/2.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Crab Claws pincers
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            // Left Pincher
            ctx.beginPath();
            ctx.moveTo(-10, -5);
            ctx.lineTo(-24, -15);
            ctx.stroke();

            ctx.fillStyle = '#ff3333';
            ctx.beginPath();
            ctx.arc(-24, -15, 8, 0, Math.PI * 2);
            ctx.fill();

            // Legs
            ctx.strokeStyle = e.color;
            ctx.lineWidth = 3;
            for (let i = -1; i <= 1; i++) {
              ctx.beginPath();
              ctx.moveTo(i * 12, 10);
              ctx.lineTo(i * 18, 22);
              ctx.stroke();
            }
          } else if (e.type === 'boss') {
            // Giant BOSS Alpha Megalodon Shark!
            // Deep charcoal gray skin
            ctx.fillStyle = '#212529';
            ctx.beginPath();
            ctx.moveTo(e.width/2, 0); // nose pointing left
            // Shark top arc
            ctx.quadraticCurveTo(e.width/4, -e.height/2, -e.width/4, -e.height/3);
            ctx.lineTo(-e.width/2, -e.height/2); // Big back dorsal fin
            ctx.lineTo(-e.width/3, -e.height/4);
            // Tail joint
            ctx.quadraticCurveTo(-e.width/2, 0, -e.width/3, e.height/4);
            // Bottom belly
            ctx.quadraticCurveTo(e.width/4, e.height/2, e.width/2, 0);
            ctx.closePath();
            ctx.fill();

            // Cybernetic neon eye glowing visor
            ctx.fillStyle = '#ff003c';
            ctx.shadowColor = '#ff003c';
            ctx.shadowBlur = 15;
            ctx.fillRect(e.width/4, -10, 15, 4);

            // Tail Fin waving dynamically
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#212529';
            const waveFin = Math.sin(state.frameCount * 0.12) * 12;
            ctx.beginPath();
            ctx.moveTo(-e.width/3, 0);
            ctx.lineTo(-e.width/2, -25 + waveFin);
            ctx.lineTo(-e.width/2 * 1.15, waveFin);
            ctx.lineTo(-e.width/2, 25 + waveFin);
            ctx.closePath();
            ctx.fill();

            // Menacing white teeth rows
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(e.width/3, 5);
            ctx.lineTo(e.width/3 - 10, 12);
            ctx.lineTo(e.width/3 - 12, 5);
            ctx.lineTo(e.width/3 - 22, 10);
            ctx.lineTo(e.width/3 - 20, 3);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          // --- ENEMIES ARE HUMANS / TECH ---
          if (e.type === 'crawler') {
            // Aqua patrol drone
            ctx.fillStyle = e.color;
            ctx.fillRect(-e.width/2, -e.height/2, e.width, e.height);
            // Yellow blinking mechanical sensor light
            ctx.fillStyle = '#ffd43b';
            ctx.beginPath();
            ctx.arc(-e.width/3, 0, 3.5, 0, Math.PI * 2);
            ctx.fill();
            // Tiny dynamic revolving propellers
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5;
            const screwAngle = state.frameCount * 0.3;
            ctx.beginPath();
            ctx.moveTo(e.width/2, 0);
            ctx.lineTo(e.width/2 + Math.cos(screwAngle) * 8, Math.sin(screwAngle) * 8);
            ctx.stroke();
          } else if (e.type === 'speeder') {
            // Sleek gray torpedo glide drone
            ctx.fillStyle = '#adb5bd';
            ctx.beginPath();
            ctx.ellipse(0, 0, e.width/2, e.height/2, 0, 0, Math.PI * 2);
            ctx.fill();
            // red weapon port
            ctx.fillStyle = '#ff6b6b';
            ctx.fillRect(-e.width/2, -2, 5, 4);
          } else if (e.type === 'shooter') {
            // Diver soldier with swim flippers
            ctx.fillStyle = '#1c7ed6'; // orange/blue wetsuit
            // Helmet/Visor
            ctx.beginPath();
            ctx.arc(0, -6, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e0f7fa'; // gold/shining glass visor
            ctx.beginPath();
            ctx.arc(-4, -6, 5, 0, Math.PI * 2);
            ctx.fill();

            // Diver body/airtank
            ctx.fillStyle = '#495057';
            ctx.fillRect(-6, 0, 12, 18);
            ctx.fillStyle = '#ff6b6b'; // Red air tank
            ctx.fillRect(4, -2, 4, 18);

            // Swimming leg flippers
            ctx.strokeStyle = '#ffd43b';
            ctx.lineWidth = 3.5;
            const flip = Math.sin(state.frameCount * 0.08) * 6;
            ctx.beginPath();
            ctx.moveTo(-4, 18);
            ctx.lineTo(-8, 28 + flip);
            ctx.moveTo(2, 18);
            ctx.lineTo(-2, 28 - flip);
            ctx.stroke();
          } else if (e.type === 'tank') {
            // Deep Sea harpoon mini-submarine
            ctx.fillStyle = '#1864ab';
            ctx.beginPath();
            ctx.roundRect(-e.width/2, -e.height/2, e.width, e.height, 8);
            ctx.fill();

            // Submarine hatch bubble
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.beginPath();
            ctx.arc(-e.width/6, -e.height/6, 7, 0, Math.PI * 2);
            ctx.fill();

            // Long front harpoon launching rail
            ctx.fillStyle = '#868e96';
            ctx.fillRect(-e.width/2 - 12, e.height/6, 14, 5);
          } else if (e.type === 'boss') {
            // GIGA SUBMARINE DREADNOUGHT WARSHIP!
            ctx.fillStyle = '#495057'; // battleship metal
            // Heavy armored hull
            ctx.beginPath();
            ctx.roundRect(-e.width/2, -e.height/2, e.width, e.height, 16);
            ctx.fill();

            // Decals / Danger stripes
            ctx.fillStyle = '#f59f00';
            ctx.fillRect(-e.width/4, -e.height/2, 12, e.height);
            ctx.fillRect(e.width/5, -e.height/2, 12, e.height);

            // Glowing cockpit portal
            ctx.fillStyle = '#f03e3e';
            ctx.shadowColor = '#f03e3e';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(-e.width/3, -e.height/10, 14, 0, Math.PI * 2);
            ctx.fill();

            // Gigantic rotating Drill / weapon node in front pointing left!
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#ced4da';
            ctx.beginPath();
            ctx.moveTo(-e.width/2, -22);
            ctx.lineTo(-e.width/2 - 24, 0);
            ctx.lineTo(-e.width/2, 22);
            ctx.closePath();
            ctx.fill();

            // Tiny mechanical rotor engines spinning in back
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3.5;
            const spin = state.frameCount * 0.4;
            ctx.beginPath();
            ctx.moveTo(e.width/2, -18);
            ctx.lineTo(e.width/2 + Math.cos(spin)*15, -18 + Math.sin(spin)*15);
            ctx.moveTo(e.width/2, 18);
            ctx.lineTo(e.width/2 + Math.sin(spin)*15, 18 + Math.cos(spin)*15);
            ctx.stroke();
          }
        }
        ctx.restore();
      });

      // 5. Draw Particles (Fluid visual assets)
      state.particles.forEach((p) => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        ctx.beginPath();
        if (p.type === 'bubble') {
          // Circle outline bubbles with shine
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.2;
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Sparkly solid sparks / blood particles
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // 6. Draw Player (Main focus avatar)
      const player = state.player;
      ctx.save();
      ctx.translate(player.x, player.y);

      // Flash on invuln frames
      let shouldDraw = true;
      if (player.isInvulnerable) {
        shouldDraw = Math.floor(state.frameCount / 6) % 2 === 0;
      }

      if (shouldDraw) {
        // Active visual selection
        if (faction === 'human') {
          // --- HUMAN DIVER CAPTAIN SUBMARINE ---
          // Main chassis
          ctx.fillStyle = '#ffd43b'; // High visibility deep-sea yellow sub
          ctx.beginPath();
          ctx.roundRect(-player.width/2, -player.height/2, player.width, player.height, 10);
          ctx.fill();

          // Submarine windows
          ctx.fillStyle = 'rgba(77,200,255,0.7)';
          ctx.beginPath();
          ctx.arc(player.width/4, -3, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd43b';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Submarine bubble shield indicator
          if (player.shield > 2) {
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#4dabf7';
            ctx.strokeStyle = `rgba(165,216,255, ${0.45 + Math.sin(state.frameCount*0.1)*0.25})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, player.width * 0.76, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Search Headlight shining forward
          const lGrd = ctx.createLinearGradient(player.width/2, 0, player.width/2 + 200, 0);
          lGrd.addColorStop(0, 'rgba(255, 255, 230, 0.45)');
          lGrd.addColorStop(1, 'rgba(255, 255, 230, 0)');
          ctx.fillStyle = lGrd;
          ctx.beginPath();
          ctx.moveTo(player.width/2, -5);
          ctx.lineTo(player.width/2 + 180, -45);
          ctx.lineTo(player.width/2 + 180, 45);
          ctx.lineTo(player.width/2, 5);
          ctx.closePath();
          ctx.fill();

          // Propeller blade in back spinning
          ctx.strokeStyle = '#adb5bd';
          ctx.lineWidth = 3;
          const propY = Math.sin(state.frameCount * 0.5) * 12;
          ctx.beginPath();
          ctx.moveTo(-player.width/2, 0);
          ctx.lineTo(-player.width/2 - 6, propY);
          ctx.moveTo(-player.width/2, 0);
          ctx.lineTo(-player.width/2 - 6, -propY);
          ctx.stroke();
        } else {
          // --- FACTION FISH: GLOWING CYBER-SHARK ---
          ctx.fillStyle = '#0ca678'; // Teal aquatic biome scaled fish
          ctx.beginPath();
          ctx.moveTo(-player.width/2, 0); // start tail
          
          const wag = Math.sin(state.frameCount * 0.15) * 8;
          ctx.quadraticCurveTo(-player.width/4, -player.height/1.6, player.width/3, -player.height/2.2); // top arch
          ctx.lineTo(player.width/2, 0); // mouth
          ctx.quadraticCurveTo(player.width/3, player.height/2.2, -player.width/4, player.height/1.6); // bottom arch
          ctx.closePath();
          ctx.fill();

          // Glowing neon visors / cybernetic enhancement eye
          ctx.fillStyle = '#00f5d4';
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#00f5d4';
          ctx.fillRect(player.width * 0.12, -4, 10, 3.5);

          // Kinetic Cyber Fin in back waving
          ctx.fillStyle = '#0ca678';
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.moveTo(-player.width/2, 0);
          ctx.lineTo(-player.width/2 - 12, -15 + wag);
          ctx.lineTo(-player.width/2 - 8, wag);
          ctx.lineTo(-player.width/2 - 12, 15 + wag);
          ctx.closePath();
          ctx.fill();

          // Cyber force-field plasma shield ring
          if (player.shield > 2) {
            ctx.shadowBlur = 14;
            ctx.shadowColor = '#00f5d4';
            ctx.strokeStyle = `rgba(0, 245, 212, ${0.45 + Math.sin(state.frameCount*0.1)*0.25})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, player.width * 0.72, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    };

    animId = requestAnimationFrame(gameLoop);

    return () => {
      isGameRunning = false;
      cancelAnimationFrame(animId);
    };
  }, [paused, faction]);

  return (
    <div 
      id="game_board_viewport" 
      ref={containerRef} 
      className="w-full h-full relative overflow-hidden flex flex-col justify-between select-none"
    >
      {/* Canvas Element */}
      <canvas 
        ref={canvasRef} 
        id="shooting_arena_canvas"
        className="absolute inset-0 block cursor-crosshair bg-[#050c1e] z-0" 
      />

      {/* Heads Up Display (HUD) overlay */}
      <div id="hud_display_container" className="relative z-10 w-full p-4 flex justify-between items-start pointer-events-none text-white select-none">
        {/* Left Side: Lives, Shields & Weapon Stats */}
        <div className="space-y-2 pointer-events-auto">
          {/* Faction details banner */}
          <div className="flex items-center gap-2">
            <span className={`text-[10px] tracking-wider font-bold px-2 py-0.5 rounded ${
              faction === 'human' ? 'bg-amber-500 text-slate-950' : 'bg-teal-500 text-slate-950'
            }`}>
              {faction === 'human' ? 'ダイバー調査隊 【HUMAN】' : '海の王国の守護者 【FISH】'}
            </span>
            <span className="text-[10px] text-slate-400 font-mono">WAVE {wave}</span>
          </div>

          {/* Lives Display */}
          <div className="flex gap-1 items-center">
            <Heart className="w-4.5 h-4.5 text-rose-500 fill-rose-500" />
            {[...Array(playerState.maxLives)].map((_, idx) => (
              <div 
                key={idx} 
                className={`w-3.5 h-3.5 rounded-full border border-rose-500/80 transition-all ${
                  idx < playerState.lives ? 'bg-rose-500 scale-100 shadow-[0_0_8px_rgba(244,63,94,0.6)]' : 'bg-transparent scale-90 opacity-40'
                }`}
              />
            ))}
          </div>

          {/* Shield Health Indicator Bar */}
          <div className="flex items-center gap-1.5 w-48 bg-slate-950/80 p-1.5 rounded-lg border border-slate-800 backdrop-blur-sm">
            <Shield className="w-3.5 h-3.5 text-[#339af0] fill-[#339af0]" />
            <div className="flex-1 h-2 rounded bg-slate-800 overflow-hidden relative">
              <div 
                className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all duration-100"
                style={{ width: `${playerState.shield}%` }}
              />
            </div>
            <span className="text-[10px] font-mono font-bold text-sky-400 min-w-8">{playerState.shield}%</span>
          </div>

          {/* Weapon upgrades Level Indicator */}
          <div className="flex items-center gap-1.5 w-48 bg-slate-950/80 p-1.5 rounded-lg border border-slate-800 backdrop-blur-sm">
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <div className="flex-1 flex gap-1">
              {[...Array(4)].map((_, i) => (
                <div 
                  key={i} 
                  className={`flex-1 h-1.5 rounded ${
                    i < playerState.powerLevel ? 'bg-amber-400 shadow-[0_0_6px_#ffd43b]' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <span className="text-[9px] font-mono font-bold text-amber-400 text-right">LVL {playerState.powerLevel}</span>
          </div>
        </div>

        {/* Right Side: Score, Weapon toggles, controls */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          {/* Active Score display */}
          <div className="bg-slate-950/80 border border-slate-800/80 backdrop-blur-sm px-4 py-2 rounded-xl text-right">
            <div className="text-[9px] tracking-widest text-[#00f5d4] font-mono">CORE SCORE</div>
            <div className="text-xl md:text-2xl font-black tracking-tight text-white font-mono">
              {playerState.score.toLocaleString()}
            </div>
          </div>

          {/* Active Weapon Toggles (Buttons clickable to swap) */}
          <div className="flex p-1 gap-1 bg-slate-950/85 border border-slate-800 rounded-xl backdrop-blur-sm text-xs">
            {/* NORMAL */}
            <button
              onClick={() => {
                stateRef.current.player.selectedWeapon = 'normal';
                setPlayerState(p => ({ ...p, selectedWeapon: 'normal' }));
              }}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer ${
                playerState.selectedWeapon === 'normal'
                  ? 'bg-gradient-to-r from-teal-500 to-sky-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Crosshair className="w-3 h-3" /> 通常弾
            </button>
            {/* SPECIAL */}
            <button
              onClick={() => {
                if (playerState.specialAmmo > 0) {
                  stateRef.current.player.selectedWeapon = 'special';
                  setPlayerState(p => ({ ...p, selectedWeapon: 'special' }));
                }
              }}
              disabled={playerState.specialAmmo <= 0}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer ${
                playerState.selectedWeapon === 'special'
                  ? 'bg-gradient-to-r from-purple-500/90 to-fuchsia-600/90 text-white shadow'
                  : playerState.specialAmmo <= 0 
                    ? 'text-slate-600 cursor-not-allowed opacity-50'
                    : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>💥 特殊砲</span>
              <span className={`text-[10px] font-mono px-1 rounded ${
                playerState.selectedWeapon === 'special' ? 'bg-white/20 text-white' : 'bg-slate-800 text-purple-400'
              }`}>
                {playerState.specialAmmo}
              </span>
            </button>
          </div>

          {/* Practical system controllers */}
          <div className="flex gap-2">
            <button
              onClick={() => setShowTutorial(p => !p)}
              className="p-2 rounded-lg bg-slate-950/80 border border-slate-800/80 hover:bg-slate-800 text-slate-300 transition-all cursor-pointer"
              title="ヘルプを表示"
            >
              <HelpCircle className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={handleMuteBtn}
              className="p-2 rounded-lg bg-slate-950/80 border border-slate-800/80 hover:bg-slate-800 text-slate-300 transition-all cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4.5 h-4.5" /> : <Volume2 className="w-4.5 h-4.5 text-teal-400" />}
            </button>
            <button
              onClick={() => setPaused(p => !p)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800/80 hover:bg-slate-800 font-semibold text-slate-300 transition-all cursor-pointer flex items-center gap-1"
            >
              {paused ? (
                <>
                  <Play className="w-3.5 h-3.5 text-teal-400 fill-teal-400" /> 再開
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" /> PAUSE
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Top Center Boss HP Bar (Sleek & Non-intrusive) */}
      <AnimatePresence>
        {bossActive && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-4 left-1/2 -translate-x-1/2 w-full max-w-md px-4 z-10"
          >
            <div className="bg-slate-950/90 border border-red-500/50 rounded-xl px-4 py-2 flex flex-col gap-1 shadow-[0_0_15px_rgba(239,68,68,0.3)] backdrop-blur-sm pointer-events-none">
              <div className="flex justify-between items-center text-[10px] text-red-400 font-mono">
                <span className="font-bold tracking-wider">{bossName}</span>
                <span className="font-bold">{bossHealthPercent}%</span>
              </div>
              <div className="w-full h-2 rounded bg-slate-900 border border-red-950/60 overflow-hidden relative">
                <div 
                  className="h-full bg-gradient-to-r from-red-600 to-rose-500 shadow-[0_0_6px_#ef4444] transition-all duration-150"
                  style={{ width: `${bossHealthPercent}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Mini Tutorial Card */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            className="absolute bottom-6 left-6 max-w-xs bg-slate-950/90 border border-slate-800/80 p-3.5 rounded-xl text-white backdrop-blur-md z-10 text-xs space-y-1.5"
          >
            <div className="flex justify-between items-center pb-1 border-b border-slate-800">
              <span className="font-bold flex items-center gap-1">🎮 ミニ操作ヘルプ</span>
              <button 
                onClick={() => setShowTutorial(false)}
                className="text-slate-400 hover:text-white font-black cursor-pointer px-1 rounded bg-slate-900"
              >
                ✕
              </button>
            </div>
            <div className="text-slate-300 font-mono space-y-1">
              <div>• 移動: <span className="text-teal-400">WASD / 矢印キー</span></div>
              <div>• 攻撃: <span className="text-teal-400">スペースキー (長押し可)</span></div>
              <div>• 武器切替: <span className="text-teal-400">Xキー 又は Shift</span></div>
              <div>• 一時停止: <span className="text-teal-400">Pキー</span></div>
              <div className="text-[10px] text-amber-400/90 italic pt-1">
                ※敵を倒すと偶に『🔥攻撃強化』『🛡️シールド』『⚡特殊弾』が出現！
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause Screen Overlay */}
      <AnimatePresence>
        {paused && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-md flex flex-col justify-center items-center z-20 text-white"
          >
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl text-center max-w-xs shadow-2xl relative space-y-5">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-teal-400 animate-pulse">
                <Pause className="w-6 h-6 fill-teal-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black tracking-tight">GAME PAUSED</h3>
                <p className="text-xs text-slate-400">一時停止中</p>
              </div>
              <button
                onClick={() => setPaused(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-500 to-sky-500 hover:from-teal-400 hover:to-sky-400 text-slate-950 font-black tracking-wider shadow-lg hover:shadow-2xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-slate-950" /> ゲーム再開
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
