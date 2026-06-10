/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Faction } from './types';

class SoundManager {
  private ctx: AudioContext | null = null;
  private bgmInterval: any = null;
  private isMuted: boolean = false;
  private currentBgmFaction: Faction | null = null;
  private tempo: number = 130; // bpm
  private stepCount: number = 0;

  constructor() {
    // Lazy loaded context
  }

  private initCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopBGM();
    } else if (this.currentBgmFaction) {
      this.startBGM(this.currentBgmFaction);
    }
    return this.isMuted;
  }

  public getMuteState() {
    return this.isMuted;
  }

  private createOscillator(
    type: OscillatorType,
    freq: number,
    duration: number,
    gainStart: number
  ) {
    if (!this.ctx || this.isMuted) return null;
    
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gainNode.gain.setValueAtTime(gainStart, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    return { osc, gainNode };
  }

  public playShoot(faction: Faction, isSpecial: boolean = false) {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    
    if (faction === 'human') {
      if (!isSpecial) {
        // Harpoon shoot sound: metallic rising "ting"
        const sound = this.createOscillator('triangle', 300, 0.15, 0.2);
        if (sound) {
          sound.osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
          sound.osc.start();
          sound.osc.stop(now + 0.15);
        }
      } else {
        // Bubble shot sound: oscillating "bloop"
        const sound = this.createOscillator('sine', 150, 0.3, 0.3);
        if (sound) {
          sound.osc.frequency.linearRampToValueAtTime(450, now + 0.1);
          sound.osc.frequency.linearRampToValueAtTime(200, now + 0.25);
          sound.osc.start();
          sound.osc.stop(now + 0.3);
        }
      }
    } else {
      // Fish faction
      if (!isSpecial) {
        // Scale / spike shoot: organic swift high pitch clicks
        const sound = this.createOscillator('sine', 800, 0.08, 0.15);
        if (sound) {
          sound.osc.frequency.exponentialRampToValueAtTime(100, now + 0.08);
          sound.osc.start();
          sound.osc.stop(now + 0.08);
        }
      } else {
        // High-pressure water blast: noisy swoosh + pitch sweeps
        const sound = this.createOscillator('sawtooth', 60, 0.4, 0.25);
        if (sound) {
          // Low-pass filter for water feel
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1000, now);
          filter.frequency.exponentialRampToValueAtTime(150, now + 0.4);
          
          sound.osc.disconnect();
          sound.osc.connect(filter);
          
          // Re-route gain
          const destGain = this.ctx.createGain();
          destGain.gain.setValueAtTime(0.2, now);
          destGain.gain.linearRampToValueAtTime(0, now + 0.4);
          
          filter.connect(destGain);
          destGain.connect(this.ctx.destination);
          
          sound.osc.start();
          sound.osc.stop(now + 0.4);
        }
      }
    }
  }

  public playImpact() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    // Fast high-pitch drop for hit
    const sound = this.createOscillator('triangle', 350, 0.06, 0.1);
    if (sound) {
      sound.osc.frequency.exponentialRampToValueAtTime(80, now + 0.06);
      sound.osc.start();
      sound.osc.stop(now + 0.06);
    }
  }

  public playExplosion() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    
    // Bubble rupture / mechanical explosion (deep underwater)
    // Low frequency rumbler
    const sound = this.createOscillator('sawtooth', 120, 0.6, 0.4);
    if (sound) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(30, now + 0.5);
      
      sound.osc.disconnect();
      sound.osc.connect(filter);
      
      // Separate gain
      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(0.4, now);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      
      filter.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      
      sound.osc.start();
      sound.osc.stop(now + 0.61);
    }
  }

  public playPowerUp() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    // Pleasant arpeggio: C5 -> E5 -> G5 -> C6
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (this.isMuted) return;
        const noteSound = this.createOscillator('sine', freq, 0.25, 0.15);
        if (noteSound) {
          noteSound.osc.start();
          noteSound.osc.stop(this.ctx!.currentTime + 0.25);
        }
      }, i * 60);
    });
  }

  public playDamaged() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    // Deep warning buzzer
    const sound1 = this.createOscillator('sawtooth', 130, 0.25, 0.25);
    const sound2 = this.createOscillator('sawtooth', 125, 0.25, 0.25);
    if (sound1 && sound2) {
      sound1.osc.start();
      sound1.osc.stop(now + 0.25);
      sound2.osc.start();
      sound2.osc.stop(now + 0.25);
    }
  }

  public playGameOver() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    // Descending melancholy tones
    const notes = [392.00, 349.23, 311.13, 261.63]; // G4, F4, Eb4, C4
    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (this.isMuted) return;
        const noteSound = this.createOscillator('triangle', freq, 0.35, 0.2);
        if (noteSound) {
          noteSound.osc.start();
          noteSound.osc.stop(this.ctx!.currentTime + 0.35);
        }
      }, i * 150);
    });
  }

  public playWarning() {
    this.initCtx();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    // High alert siren
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        if (this.isMuted) return;
        const sound = this.createOscillator('sawtooth', 440, 0.3, 0.15);
        if (sound) {
          sound.osc.frequency.linearRampToValueAtTime(880, this.ctx!.currentTime + 0.15);
          sound.osc.frequency.linearRampToValueAtTime(440, this.ctx!.currentTime + 0.3);
          sound.osc.start();
          sound.osc.stop(this.ctx!.currentTime + 0.3);
        }
      }, i * 400);
    }
  }

  public startBGM(faction: Faction) {
    this.initCtx();
    this.stopBGM();
    this.currentBgmFaction = faction;
    
    if (this.isMuted) return;

    const secPerBeat = 60 / this.tempo;
    this.stepCount = 0;

    // Submarine/Ocean synth loops
    const humanBassline = [110, 110, 130, 130, 146.83, 146.83, 164.81, 110]; // A2, C3, D3, E3...
    const fishBassline = [73.42, 73.42, 87.31, 87.31, 98, 98, 110, 73.42]; // D2, F2, G2, A2...

    this.bgmInterval = setInterval(() => {
      if (!this.ctx || this.isMuted) return;
      const now = this.ctx.currentTime;

      // Play bass note of sequencer
      const seq = faction === 'human' ? humanBassline : fishBassline;
      const bassFreq = seq[this.stepCount % seq.length];
      
      // Soft bass synth
      const bassSound = this.createOscillator('triangle', bassFreq, secPerBeat * 0.9, 0.12);
      if (bassSound) {
        // Lowpass filter for underwater feel
        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(300, now);
        bassSound.osc.disconnect();
        bassSound.osc.connect(lowpass);
        
        const gainNode2 = this.ctx.createGain();
        gainNode2.gain.setValueAtTime(0.12, now);
        gainNode2.gain.exponentialRampToValueAtTime(0.001, now + secPerBeat * 0.9);
        
        lowpass.connect(gainNode2);
        gainNode2.connect(this.ctx.destination);
        
        bassSound.osc.start();
        bassSound.osc.stop(now + secPerBeat * 0.95);
      }

      // Add a light hi-hat / bubble sound on offbeats
      if (this.stepCount % 2 === 1) {
        const bubbleSound = this.createOscillator('sine', faction === 'human' ? 600 : 800, 0.05, 0.03);
        if (bubbleSound) {
          bubbleSound.osc.start();
          bubbleSound.osc.stop(now + 0.05);
        }
      }

      // Add simple high melody note on step 4 or 7
      if (this.stepCount % 8 === 4) {
        const melFreq = faction === 'human' ? bassFreq * 4 : bassFreq * 3; // Octave harmonics
        const melodySound = this.createOscillator('sine', melFreq, secPerBeat * 0.4, 0.04);
        if (melodySound) {
          melodySound.osc.start();
          melodySound.osc.stop(now + secPerBeat * 0.4);
        }
      }

      this.stepCount++;
    }, secPerBeat * 1000);
  }

  public stopBGM() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const sound = new SoundManager();
