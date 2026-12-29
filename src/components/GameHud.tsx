import { Coins, Pause, Shield, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onActivateShield: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  soundEnabled,
  onToggleSound,
  onPause,
  onActivateShield,
}) => {
  const andreyDanger = hud.andreyGap < 38;
  const shieldReady = hud.powerups.troikaCharge >= 100 && !hud.powerups.troikaShield;

  return (
    <>
      {/* Top Unobtrusive HUD */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 pt-safe px-3 sm:px-5">
        <div className="mx-auto max-w-2xl flex items-start justify-between gap-2">
          {/* Left: Score & Distance */}
          <div className="rounded-2xl bg-[#18162b]/72 backdrop-blur-md px-3.5 py-2 border border-white/10">
            <div className="font-display text-xl leading-none text-white font-mono-num">
              {hud.score}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#d2cde0] font-mono-num">
              <span>{hud.distance} м</span>
              <span aria-hidden="true">·</span>
              <span>{hud.zone.shortName}</span>
              {hud.multiplier > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">×{hud.multiplier}</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Coins + Audio + Pause */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="min-h-[44px] flex items-center gap-1.5 rounded-2xl bg-[#18162b]/72 backdrop-blur-md px-3 border border-white/10 text-amber-300 text-xs font-bold font-mono-num">
              <Coins className="h-3.5 w-3.5" />
              <span>{hud.coins}</span>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#18162b]/72 backdrop-blur-md border border-white/10 text-white hover:bg-[#2a2644] transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#a8a2b8]" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Пауза"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#18162b]/72 backdrop-blur-md border border-white/10 text-white hover:bg-[#2a2644] transition-colors cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Andrey Proximity Strip */}
        <div className="mx-auto mt-2 max-w-[260px] rounded-xl bg-[#18162b]/68 backdrop-blur-sm px-3 py-1.5 border border-white/8">
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className={andreyDanger ? 'text-rose-300' : 'text-[#d2cde0]'}>
              {andreyDanger ? 'АНДРЕЙ РЯДОМ!' : 'Отрыв от Андрея'}
            </span>
            <span className="font-mono-num text-white/90">{Math.round(hud.andreyGap * 0.3)} м</span>
          </div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                andreyDanger ? 'bg-rose-500' : hud.andreyGap < 60 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(6, Math.min(100, hud.andreyGap))}%` }}
            />
          </div>
        </div>

        {/* Active Powerup Timers */}
        {(hud.powerups.raf > 0 || hud.powerups.magnet > 0 || hud.powerups.sneakers > 0 || hud.powerups.troikaShield) && (
          <div className="mx-auto mt-2 max-w-sm flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
            {hud.powerups.raf > 0 && (
              <span className="rounded-lg bg-amber-500/85 text-[#1a120a] px-2 py-0.5 font-mono-num">
                РАФ {hud.powerups.raf.toFixed(1)}с
              </span>
            )}
            {hud.powerups.magnet > 0 && (
              <span className="rounded-lg bg-rose-500/85 text-white px-2 py-0.5 font-mono-num">
                МАГНИТ {hud.powerups.magnet.toFixed(1)}с
              </span>
            )}
            {hud.powerups.sneakers > 0 && (
              <span className="rounded-lg bg-emerald-500/85 text-[#082217] px-2 py-0.5 font-mono-num">
                ПРЫЖОК {hud.powerups.sneakers.toFixed(1)}с
              </span>
            )}
            {hud.powerups.troikaShield && (
              <span className="rounded-lg bg-sky-500/85 text-[#082133] px-2 py-0.5">
                ЩИТ «ТРОЙКА»
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom-Right Thumb-Zone «Тройка» Shield Button */}
      <div className="fixed bottom-0 right-0 z-20 pb-safe pr-3 sm:pr-5">
        <button
          type="button"
          onClick={onActivateShield}
          disabled={!shieldReady}
          aria-label="Активировать щит карта Тройка"
          className={`min-h-[56px] min-w-[56px] flex flex-col items-center justify-center rounded-2xl border transition-all ${
            hud.powerups.troikaShield
              ? 'bg-sky-500/35 border-sky-300/70 text-sky-100'
              : shieldReady
                ? 'bg-sky-500 hover:bg-sky-400 border-sky-200 text-[#072033] shadow-lg shadow-sky-500/30 active:scale-95 cursor-pointer'
                : 'bg-[#18162b]/65 border-white/12 text-[#a8a2b8] cursor-default'
          }`}
        >
          <Shield className="h-5 w-5" />
          <span className="mt-0.5 text-[10px] font-bold font-mono-num">
            {hud.powerups.troikaShield ? 'АКТ' : `${Math.floor(hud.powerups.troikaCharge)}%`}
          </span>
        </button>
      </div>
    </>
  );
};
