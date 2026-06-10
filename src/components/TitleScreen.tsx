/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Anchor, Shield, Ship, Award, Volume2, VolumeX, Flame } from 'lucide-react';
import { Faction, HighScore } from '../types';
import { sound } from '../SoundManager';

interface TitleScreenProps {
  onStart: (faction: Faction) => void;
  highScores: HighScore[];
}

export default function TitleScreen({ onStart, highScores }: TitleScreenProps) {
  const [selected, setSelected] = useState<Faction | null>(null);
  const [isMuted, setIsMuted] = useState(sound.getMuteState());

  useEffect(() => {
    // Sound Manager's sync
    setIsMuted(sound.getMuteState());
  }, []);

  const handleMuteToggle = () => {
    const newState = sound.toggleMute();
    setIsMuted(newState);
  };

  const handleFactionChange = (faction: Faction) => {
    setSelected(faction);
    sound.playShoot(faction, false); // Play quick sound preview
  };

  return (
    <div id="title_screen_container" className="flex flex-col items-center justify-between min-h-screen bg-gradient-to-b from-[#0e1626] via-[#050a14] to-[#01050d] text-white px-4 py-8 relative overflow-hidden select-none">
      
      {/* Decorative Wave Particles or Bubble background */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        {[...Array(25)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-blue-400"
            style={{
              width: `${Math.random() * 8 + 4}px`,
              height: `${Math.random() * 8 + 4}px`,
              left: `${Math.random() * 100}%`,
              bottom: `-20px`,
              animation: `bounce ${Math.random() * 8 + 5}s infinite linear`,
              animationDelay: `${Math.random() * 5}s`,
            }}
          />
        ))}
      </div>

      {/* Floating Sound Toggle */}
      <button
        id="mute_toggle_btn"
        onClick={handleMuteToggle}
        className="absolute top-6 right-6 p-3 rounded-full bg-slate-800/60 border border-slate-700/60 hover:bg-slate-700 transition-all cursor-pointer z-10 text-slate-300"
        title="サウンド切替"
      >
        {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-teal-400" />}
      </button>

      {/* Header */}
      <div className="text-center z-10 max-w-2xl mt-4">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <span className="text-xs tracking-widest text-[#00f5d4] font-mono font-bold bg-[#00f5d4]/10 py-1.5 px-3 rounded-full uppercase">
            Sea Warfare Simulator
          </span>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight mt-4 bg-clip-text text-transparent bg-gradient-to-r from-teal-300 via-sky-400 to-emerald-400">
            人間 対 魚
          </h1>
          <p className="text-sm md:text-base text-slate-400 font-medium tracking-wide mt-3 max-w-lg mx-auto">
            海洋資源を巡る潜水船と、海を守る深海生物の最終戦争。
            あなたはどちらを勝利に導きますか？
          </p>
        </motion.div>
      </div>

      {/* Side Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl z-10 py-8">
        
        {/* Human Card */}
        <motion.div
          id="human_faction_card"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleFactionChange('human')}
          className={`relative rounded-2xl p-6 border-2 transition-all cursor-pointer overflow-hidden backdrop-blur-md flex flex-col justify-between h-[300px] ${
            selected === 'human'
              ? 'border-[#ff4d4d] bg-red-950/20 shadow-[0_0_25px_rgba(255,77,77,0.35)]'
              : 'border-slate-800 bg-slate-900/40 hover:border-slate-600'
          }`}
        >
          {/* Subtle back illumination glow */}
          <div className="absolute -right-16 -top-16 w-36 h-36 rounded-full bg-red-500/10 blur-2xl pointer-events-none" />
          
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold text-red-400 uppercase tracking-widest bg-red-500/10 px-2.5 py-1 rounded">
                Diver Platoon
              </span>
              <Anchor className={`w-8 h-8 ${selected === 'human' ? 'text-red-400' : 'text-slate-500'}`} />
            </div>
            
            <h3 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
              人間（潜水調査隊） <span className="text-sm font-normal text-slate-400">Human</span>
            </h3>
            
            <p className="text-xs text-slate-300 leading-relaxed mt-3">
              強力なハイテクスピアガン（銛）や広範囲のバブルキャノンを発射する潜水艇を操作します。
              海資源回収の任務を邪魔する「狂暴化した深海生物」を駆逐せよ。
            </p>
          </div>

          <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between mt-auto">
            <div className="space-y-1">
              <div className="text-[10px] text-slate-400 font-mono">WEAPONS</div>
              <div className="text-xs font-bold text-slate-200">ハープーン & バブル砲</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="text-[10px] text-slate-400 font-mono">DIFFICULTY</div>
              <div className="text-xs font-bold text-amber-400">★★☆☆☆ Normal</div>
            </div>
          </div>
        </motion.div>

        {/* Fish Card */}
        <motion.div
          id="fish_faction_card"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleFactionChange('fish')}
          className={`relative rounded-2xl p-6 border-2 transition-all cursor-pointer overflow-hidden backdrop-blur-md flex flex-col justify-between h-[300px] ${
            selected === 'fish'
              ? 'border-[#00f5d4] bg-teal-950/20 shadow-[0_0_25px_rgba(0,245,212,0.35)]'
              : 'border-slate-800 bg-slate-900/40 hover:border-slate-600'
          }`}
        >
          {/* Subtle back illumination glow */}
          <div className="absolute -left-16 -top-16 w-36 h-36 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-bold text-teal-400 uppercase tracking-widest bg-teal-500/10 px-2.5 py-1 rounded">
                Deepsea Guard
              </span>
              <Shield className={`w-8 h-8 ${selected === 'fish' ? 'text-teal-400' : 'text-slate-500'}`} />
            </div>

            <h3 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
              魚（深海王国の護り手） <span className="text-sm font-normal text-slate-400">Ocean King</span>
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed mt-3">
              散弾状に鋭い鱗を放つアサルトスケールや、全てを貫く極高圧ウォータージェットブラストを発射。
              海流を汚染し開発を急ぐ「不法ダイバー」と「水中ロボット」を撃退せよ。
            </p>
          </div>

          <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between mt-auto">
            <div className="space-y-1">
              <div className="text-[10px] text-slate-400 font-mono">WEAPONS</div>
              <div className="text-xs font-bold text-slate-200">スケール散弾 & 超高圧水流</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="text-[10px] text-slate-400 font-mono">DIFFICULTY</div>
              <div className="text-xs font-bold text-rose-400">★★★★☆ Expert</div>
            </div>
          </div>
        </motion.div>

      </div>

      {/* Start Button */}
      {selected && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="z-10 w-full max-w-sm mb-6"
        >
          <button
            id="start_game_active_btn"
            onClick={() => onStart(selected)}
            className={`w-full py-4 rounded-xl font-bold text-lg tracking-wider cursor-pointer shadow-lg hover:shadow-2xl transition-all uppercase flex items-center justify-center gap-3 relative overflow-hidden ${
              selected === 'human'
                ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white'
                : 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold'
            }`}
          >
            <Flame className="w-5 h-5 animate-pulse" />
            {selected === 'human' ? '人間側でバトル開始！' : '魚類側で守護バトル開始！'}
          </button>
        </motion.div>
      )}

      {/* High Scores Section & Operational controls */}
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-900 z-10 font-mono text-xs text-slate-400">
        
        {/* Controls block */}
        <div className="space-y-2 p-4 bg-slate-950/40 rounded-xl border border-slate-900/60 leading-relaxed">
          <span className="text-sm font-bold text-slate-300 block mb-1">🎮 操作方法 - Controls</span>
          <div>• <strong className="text-slate-200">↑ ↓ ← → (又は WASD)</strong> : 移動</div>
          <div>• <strong className="text-slate-200">SPACEキー</strong> : 攻撃（長押しで連射可）</div>
          <div>• <strong className="text-slate-200">Xキー 又は Shift</strong> : 武器切り替え（通常 / 特殊）</div>
          <div>• <strong className="text-slate-200">Pキー</strong> : 一時停止（PAUSE）</div>
        </div>

        {/* High Score block */}
        <div id="high_scores_display" className="p-4 bg-slate-950/40 rounded-xl border border-slate-900/60 flex flex-col">
          <span className="text-sm font-bold text-slate-300 flex items-center gap-1.5 mb-2">
            <Award className="w-4 h-4 text-amber-500" /> ハイスコア記録 - Records
          </span>
          {highScores.length === 0 ? (
            <div className="text-slate-500 italic mt-2 text-center">記録なし</div>
          ) : (
            <div className="space-y-1.5 overflow-y-auto max-h-[80px] scrollbar-thin">
              {highScores.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-slate-300 bg-slate-900/20 py-1 px-2 rounded">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 text-[10px] w-4">{idx + 1}.</span>
                    <span className="font-semibold text-slate-200">{item.name}</span>
                    <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                      item.faction === 'human' ? 'bg-red-500/20 text-red-400' : 'bg-teal-500/20 text-teal-400'
                    }`}>
                      {item.faction === 'human' ? 'HUMAN' : 'FISH'}
                    </span>
                  </div>
                  <span className="font-bold text-emerald-400">{item.score.toLocaleString()} pts</span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      <style>{`
        @keyframes bounce {
          0% {
            transform: translateY(0);
            opacity: 0.2;
          }
          50% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(-100vh);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
