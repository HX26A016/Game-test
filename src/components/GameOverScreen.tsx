/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trophy, Award, Gamepad2, ArrowRight, User, RefreshCw, Undo2 } from 'lucide-react';
import { Faction, HighScore } from '../types';

interface GameOverScreenProps {
  score: number;
  wavesCleared: number;
  faction: Faction;
  onRestart: () => void;
  onGoHome: () => void;
  onSaveHighScore: (record: HighScore) => void;
}

export default function GameOverScreen({
  score,
  wavesCleared,
  faction,
  onRestart,
  onGoHome,
  onSaveHighScore
}: GameOverScreenProps) {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newRecord: HighScore = {
      name: name.trim(),
      score,
      faction,
      date: new Date().toLocaleDateString('ja-JP')
    };

    onSaveHighScore(newRecord);
    setSaved(true);
  };

  return (
    <div id="game_over_viewport" className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-[#09050d] via-[#100305] to-[#010103] text-white px-4 relative select-none">
      
      {/* Visual glowing border container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md bg-slate-950/60 rounded-2xl p-6 md:p-8 border-2 border-red-900/60 shadow-[0_0_50px_rgba(239,68,68,0.2)] backdrop-blur-md space-y-6"
      >
        {/* Melancholy Trophy icon */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-full bg-red-950/40 border border-red-500/30 flex items-center justify-center mx-auto text-red-500 animate-pulse">
            <Trophy className="w-7 h-7" />
          </div>
          <h2 className="text-3xl md:text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-red-500 via-amber-500 to-rose-400">
            作戦終了
          </h2>
          <p className="text-slate-400 text-xs tracking-wider">Mission Finished</p>
        </div>

        {/* Vital stats rows */}
        <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800/80 space-y-3 font-mono">
          <div className="flex justify-between items-center text-sm border-b border-slate-800/60 pb-2">
            <span className="text-slate-400">勢力 (Faction):</span>
            <span className={`font-bold uppercase text-xs px-2.5 py-0.5 rounded ${
              faction === 'human' ? 'bg-red-500/20 text-red-400' : 'bg-teal-500/20 text-teal-400'
            }`}>
              {faction === 'human' ? '人間ダイバー隊' : '深海生物。魚類'}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm border-b border-slate-800/60 pb-2">
            <span className="text-slate-400">討伐ウェーブ (Waves):</span>
            <span className="text-slate-100 font-bold text-sm">
              {wavesCleared} <span className="text-[10px] text-slate-500 font-normal">クリア</span>
            </span>
          </div>

          <div className="flex justify-between items-center pt-1">
            <span className="text-slate-400 text-sm font-semibold">獲得スコア:</span>
            <span className="text-2xl font-black text-emerald-400 tracking-tight">
              {score.toLocaleString()} <span className="text-xs text-slate-500 font-normal font-sans">pts</span>
            </span>
          </div>
        </div>

        {/* High Score interactive save form */}
        {score > 0 && !saved ? (
          <form onSubmit={handleSave} className="space-y-3 p-3.5 bg-slate-900/30 rounded-xl border border-slate-800/40">
            <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-1">
              <User className="w-3.5 h-3.5 text-teal-400" /> スコアをランキングに登録
            </div>
            <div className="flex gap-2">
              <input
                id="high_score_sender_name"
                required
                type="text"
                maxLength={10}
                placeholder={faction === 'human' ? 'ダイバー大佐' : 'オオグソクムシ'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 transition-colors font-bold text-xs rounded-lg text-slate-950 flex items-center gap-1 cursor-pointer"
              >
                登録 <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        ) : (
          saved && (
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center font-bold text-xs text-emerald-400 py-3 bg-emerald-950/20 rounded-xl border border-emerald-900/40"
            >
              🎉 ハイスコアを登録しました！
            </motion.div>
          )
        )}

        {/* Option action controllers */}
        <div className="flex flex-col gap-2.5 pt-2">
          {/* Quick restart */}
          <button
            onClick={onRestart}
            className={`w-full py-3.5 rounded-xl font-bold text-sm tracking-wider shadow-lg hover:shadow-2xl transition-all uppercase flex items-center justify-center gap-2 cursor-pointer ${
              faction === 'human'
                ? 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white'
                : 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-black'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            この勢力で再出撃する
          </button>

          {/* Go to titles selection to change faction */}
          <button
            onClick={onGoHome}
            className="w-full py-3 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800/80 transition-all font-semibold text-xs tracking-wider text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> 勢力を変更してタイトルへ戻る
          </button>
        </div>

      </motion.div>
    </div>
  );
}
