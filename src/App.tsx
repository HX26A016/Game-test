/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import TitleScreen from './components/TitleScreen';
import GameCanvas from './components/GameCanvas';
import GameOverScreen from './components/GameOverScreen';
import { Faction, GameStatus, HighScore } from './types';

export default function App() {
  const [status, setStatus] = useState<GameStatus>('title');
  const [faction, setFaction] = useState<Faction>('human');
  const [highScores, setHighScores] = useState<HighScore[]>([]);
  
  const [recentScore, setRecentScore] = useState(0);
  const [recentWaves, setRecentWaves] = useState(0);

  // Load scores on start
  useEffect(() => {
    const stored = localStorage.getItem('human_vs_fish_highscores');
    if (stored) {
      try {
        setHighScores(JSON.parse(stored));
      } catch (err) {
        console.error('Failed to parse persistent highscores', err);
      }
    }
  }, []);

  const handleStartGame = (selectedFaction: Faction) => {
    setFaction(selectedFaction);
    setStatus('playing');
  };

  const handleGameOver = (finalScore: number, wavesCleared: number) => {
    setRecentScore(finalScore);
    setRecentWaves(wavesCleared);
    setStatus('gameover');
  };

  const handleSaveHighScore = (record: HighScore) => {
    setHighScores((prev) => {
      const updated = [...prev, record].sort((a, b) => b.score - a.score);
      localStorage.setItem('human_vs_fish_highscores', JSON.stringify(updated));
      return updated;
    });
  };

  const handleRestart = () => {
    setStatus('playing');
  };

  const handleGoHome = () => {
    setStatus('title');
  };

  return (
    <div id="main_app_wrapper" className="w-screen h-screen bg-[#050c1d] overflow-hidden select-none">
      {status === 'title' && (
        <TitleScreen 
          onStart={handleStartGame} 
          highScores={highScores} 
        />
      )}

      {status === 'playing' && (
        <GameCanvas 
          faction={faction} 
          onGameOver={handleGameOver} 
        />
      )}

      {status === 'gameover' && (
        <GameOverScreen
          score={recentScore}
          wavesCleared={recentWaves}
          faction={faction}
          onRestart={handleRestart}
          onGoHome={handleGoHome}
          onSaveHighScore={handleSaveHighScore}
        />
      )}
    </div>
  );
}
