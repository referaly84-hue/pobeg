import { Award, Check, Coins, Lock, ShoppingBag, Sparkles, X, Zap } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { getUpgradeCost } from '../game/storage';
import {
  ACHIEVEMENTS,
  RUNNER_SKINS,
  SaveData,
  SkinId,
  UPGRADE_DEFS,
  UpgradeKey,
} from '../game/types';

interface ShopSheetProps {
  open: boolean;
  initialTab?: 'upgrades' | 'skins' | 'achievements';
  save: SaveData;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onBuyOrSelectSkin: (skinId: SkinId) => void;
  onClose: () => void;
}

export const ShopSheet: React.FC<ShopSheetProps> = ({
  open,
  initialTab = 'upgrades',
  save,
  onBuyUpgrade,
  onBuyOrSelectSkin,
  onClose,
}) => {
  const [tab, setTab] = useState<'upgrades' | 'skins' | 'achievements'>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#201d35] text-[#f5f3ef] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 border-b border-white/8 shrink-0">
          <div>
            <h2 className="font-display text-lg text-white">Гараж района</h2>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300 font-mono-num">
              <Coins className="h-3.5 w-3.5" />
              <span>{save.totalCoins} жетонов</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть магазин"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#c7c2d6] hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Control Tabs */}
        <div className="px-5 pt-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#161426]">
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'upgrades' ? 'bg-[#f58220] text-[#1a120a]' : 'text-[#b7b1c8] hover:text-white'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Прокачка</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('skins')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'skins' ? 'bg-[#f58220] text-[#1a120a]' : 'text-[#b7b1c8] hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Прикид</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('achievements')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'achievements' ? 'bg-[#f58220] text-[#1a120a]' : 'text-[#b7b1c8] hover:text-white'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              <span>Достижения</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe space-y-3">
          {tab === 'upgrades' &&
            UPGRADE_DEFS.map((up) => {
              const level = save.upgrades[up.key];
              const isMax = level >= up.maxLevel;
              const cost = getUpgradeCost(up.baseCost, up.costStep, level);
              const canAfford = save.totalCoins >= cost && !isMax;

              return (
                <div
                  key={up.key}
                  className="flex items-center justify-between gap-4 rounded-2xl bg-white/5 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white truncate">{up.name}</span>
                      <span className="text-xs text-[#a8a2b8] font-mono-num shrink-0">
                        {level}/{up.maxLevel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#c7c2d6]">{up.description}</p>
                    <div className="mt-2.5 flex gap-1">
                      {Array.from({ length: up.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 flex-1 rounded-full ${
                            i < level ? 'bg-[#f59e0b]' : 'bg-white/12'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(up.key)}
                    className={`min-h-[44px] min-w-[92px] px-3 rounded-xl text-xs font-bold font-mono-num transition-all shrink-0 ${
                      isMax
                        ? 'bg-emerald-500/15 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-[#f58220] hover:bg-[#ff9436] text-[#1a120a] cursor-pointer active:scale-95'
                          : 'bg-white/8 text-[#7f7a91] cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'МАКС' : `${cost} ◈`}
                  </button>
                </div>
              );
            })}

          {tab === 'skins' &&
            RUNNER_SKINS.map((skin) => {
              const unlocked = save.unlockedSkins.includes(skin.id);
              const active = save.selectedSkin === skin.id;
              const canAfford = save.totalCoins >= skin.cost;

              return (
                <div
                  key={skin.id}
                  className={`flex items-center justify-between gap-4 rounded-2xl p-4 ${
                    active ? 'bg-white/12 border border-[#f58220]/60' : 'bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-12 w-12 rounded-2xl shrink-0 flex items-center justify-center border border-white/15"
                      style={{ backgroundColor: skin.hoodieColor }}
                    >
                      <div
                        className="h-5 w-5 rounded-full"
                        style={{ backgroundColor: skin.beanieColor }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{skin.name}</div>
                      <p className="mt-0.5 text-xs text-[#c7c2d6]">{skin.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onBuyOrSelectSkin(skin.id)}
                    className={`min-h-[44px] min-w-[96px] px-3 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center justify-center gap-1 ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                        : unlocked
                          ? 'bg-white/15 hover:bg-white/25 text-white cursor-pointer'
                          : canAfford
                            ? 'bg-[#f58220] hover:bg-[#ff9436] text-[#1a120a] cursor-pointer active:scale-95 font-mono-num'
                            : 'bg-white/8 text-[#7f7a91] cursor-not-allowed font-mono-num'
                    }`}
                  >
                    {active ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Выбран</span>
                      </>
                    ) : unlocked ? (
                      'Надеть'
                    ) : (
                      `${skin.cost} ◈`
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'achievements' && (
            <>
              <div className="pb-1 flex items-center justify-between text-xs text-[#a8a2b8]">
                <span>Выполнено</span>
                <span className="font-mono-num text-white font-bold">
                  {save.achievements.length} / {ACHIEVEMENTS.length}
                </span>
              </div>
              {ACHIEVEMENTS.map((ach) => {
                const done = save.achievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${
                      done ? 'bg-amber-500/12 border border-amber-400/30' : 'bg-white/5'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`mt-0.5 h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          done ? 'bg-amber-400/25 text-amber-300' : 'bg-white/8 text-[#7f7a91]'
                        }`}
                      >
                        {done ? <Sparkles className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">{ach.title}</div>
                        <p className="mt-0.5 text-xs text-[#c7c2d6]">{ach.description}</p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold font-mono-num shrink-0 ${
                        done ? 'text-emerald-300' : 'text-amber-300/80'
                      }`}
                    >
                      {done ? 'Готово' : `+${ach.rewardCoins} ◈`}
                    </span>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
