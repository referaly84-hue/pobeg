import {
  Check,
  Download,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { MobileControls3D } from './components/MobileControls3D';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallModal } from './components/PWAInstallModal';
import { MoscowEscape3DEngine } from './game3d/engine';
import { Game3DSnapshot } from './game3d/types';
import { usePWAInstall } from './hooks/usePWAInstall';

const ANDREY_PHOTO = '/textures/andrey_face.jpg';

const INITIAL_SNAP: Game3DSnapshot = {
  phase: 'TITLE_MENU',
  day: 1,
  maxDays: 3,
  zoneName: 'Спальня',
  items: [
    { id: 'aptKey', name: 'Ключ от квартиры', shortName: 'Ключ', collected: false },
    { id: 'cutters', name: 'Кусачки (для цепочки)', shortName: 'Кусачки', collected: false },
    { id: 'intercomChip', name: 'Чип домофона', shortName: 'Чип', collected: false },
  ],
  locks: { aptKeyUnlocked: false, aptChainCut: false, intercomUnlocked: false },
  crouching: false,
  hidingLabel: null,
  flashlightOn: true,
  interactPrompt: null,
  andreyState: 'PATROL',
  andreyDistance: 7.5,
  tvOn: false,
  elapsedSec: 0,
  objectiveText: 'Найди Ключ от квартиры в спальне',
  statusBanner: null,
  andreyLine: null,
  caughtFlash: false,
  soundEnabled: true,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MoscowEscape3DEngine | null>(null);
  const mouseDragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const [snap, setSnap] = useState<Game3DSnapshot>(INITIAL_SNAP);
  const [contextLost, setContextLost] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new MoscowEscape3DEngine(el, {
      onSnapshot: (next) => setSnap(next),
      onContextLost: () => setContextLost(true),
    });
    engineRef.current = engine;

    const onPointerLockMove = (e: MouseEvent) => {
      if (document.pointerLockElement === el.firstElementChild) {
        engine.addLookDelta(e.movementX, e.movementY);
      }
    };
    document.addEventListener('mousemove', onPointerLockMove);

    return () => {
      document.removeEventListener('mousemove', onPointerLockMove);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleDesktopPointerDown = (e: React.PointerEvent) => {
    if (snap.phase !== 'PLAYING' || e.pointerType !== 'mouse') return;
    mouseDragRef.current = { active: true, x: e.clientX, y: e.clientY };
  };

  const handleDesktopPointerMove = (e: React.PointerEvent) => {
    if (!mouseDragRef.current.active || snap.phase !== 'PLAYING' || e.pointerType !== 'mouse') return;
    const dx = e.clientX - mouseDragRef.current.x;
    const dy = e.clientY - mouseDragRef.current.y;
    mouseDragRef.current.x = e.clientX;
    mouseDragRef.current.y = e.clientY;
    engineRef.current?.addLookDelta(dx, dy);
  };

  const handleDesktopPointerUp = () => {
    mouseDragRef.current.active = false;
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setInstallOpen(true);
    } else {
      setInstallOpen(true);
    }
  };

  const isChasing = snap.andreyState === 'CHASE';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#12121d] text-[#f5f3ef]">
      {/* Isolated WebGL mount container (no React re-render teardown!) */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        onPointerDown={handleDesktopPointerDown}
        onPointerMove={handleDesktopPointerMove}
        onPointerUp={handleDesktopPointerUp}
        onPointerLeave={handleDesktopPointerUp}
      />

      {/* Red tension vignette when Andrey chases or catches you */}
      {snap.phase === 'PLAYING' && (isChasing || snap.andreyDistance < 5.5) && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300"
          style={{
            background: isChasing
              ? 'radial-gradient(circle, transparent 42%, rgba(185, 28, 28, 0.45) 100%)'
              : 'radial-gradient(circle, transparent 54%, rgba(153, 27, 27, 0.25) 100%)',
          }}
        />
      )}

      {/* Caught Flash */}
      {snap.caughtFlash && (
        <div className="pointer-events-none fixed inset-0 z-40 bg-red-900/45 flex flex-col items-center justify-center p-6 text-center">
          <img
            src={ANDREY_PHOTO}
            alt="Андрей"
            className="h-32 w-32 rounded-3xl object-cover border-2 border-red-400 shadow-2xl"
          />
          <h2 className="mt-4 font-display text-3xl text-white">ПОПАЛСЯ!</h2>
          {snap.andreyLine && (
            <p className="mt-2 text-base font-bold text-red-100">«{snap.andreyLine}»</p>
          )}
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141320] p-6 text-center">
          <div>
            <h2 className="font-display text-xl text-white">3D-режим был перезагружен</h2>
            <p className="mt-2 text-sm text-[#c7c2d6]">Обновите страницу, чтобы продолжить побег.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[46px] px-6 rounded-xl bg-[#f59e0b] text-[#1a120a] font-bold"
            >
              Обновить
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD (zero backdrop-filter for silky WebGL performance!) */}
      {snap.phase === 'PLAYING' && (
        <>
          {/* Center subtle crosshair */}
          {!snap.hidingLabel && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
              <div
                className={`h-2 w-2 rounded-full border ${
                  snap.interactPrompt
                    ? 'scale-150 bg-amber-300 border-amber-100'
                    : 'bg-white/60 border-black/40'
                } transition-transform`}
              />
              {snap.interactPrompt?.subLabel && (
                <div className="mt-2 rounded-lg bg-[#141320]/88 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 whitespace-nowrap">
                  {snap.interactPrompt.subLabel}
                </div>
              )}
            </div>
          )}

          {/* Top Bar */}
          <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 pt-safe px-3 sm:px-5">
            <div className="mx-auto max-w-4xl flex items-start justify-between gap-2">
              {/* Left: Day + Zone + Objective */}
              <div className="rounded-2xl bg-[#141320]/82 border border-white/12 px-3.5 py-2 max-w-[68vw]">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <span className="font-mono-num">День {snap.day}/{snap.maxDays}</span>
                  <span className="text-white/35" aria-hidden="true">·</span>
                  <span className="text-amber-300 truncate">{snap.zoneName}</span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-[#d4cfe0] leading-tight">
                  {snap.objectiveText}
                </div>
              </div>

              {/* Right: Sound + Pause */}
              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSound()}
                  aria-label="Звук"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#141320]/82 border border-white/12 text-white hover:bg-[#232036] cursor-pointer"
                >
                  {snap.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#9a94ac]" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.pause()}
                  aria-label="Пауза"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#141320]/82 border border-white/12 text-white hover:bg-[#232036] cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Minimal unboxed collected checklist */}
            <div className="mx-auto mt-2 max-w-4xl flex flex-wrap items-center gap-3 px-1 text-[11px] font-bold">
              {snap.items.map((item) => (
                <span
                  key={item.id}
                  className={`flex items-center gap-1 ${
                    item.collected ? 'text-emerald-300' : 'text-white/55'
                  }`}
                >
                  {item.collected && <Check className="h-3.5 w-3.5" />}
                  <span>{item.shortName}</span>
                </span>
              ))}
              {isChasing && (
                <span className="text-red-300 ml-auto">АНДРЕЙ ГОНИТСЯ!</span>
              )}
            </div>
          </div>

          {/* Hiding indicator */}
          {snap.hidingLabel && (
            <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-xl bg-[#141320]/88 border border-sky-400/35 px-4 py-2 text-xs font-bold text-sky-200 whitespace-nowrap">
              <EyeOff className="h-4 w-4" />
              <span>Спрятался ({snap.hidingLabel}) — тишина</span>
            </div>
          )}

          {/* Status Banner */}
          {snap.statusBanner && (
            <div className="pointer-events-none fixed top-[22%] left-1/2 -translate-x-1/2 z-20 rounded-xl bg-[#141320]/90 border border-amber-400/40 px-4 py-2 text-xs font-bold text-amber-200 text-center max-w-[85vw]">
              {snap.statusBanner}
            </div>
          )}

          {/* Andrey Speech Line */}
          {snap.andreyLine && !snap.caughtFlash && (
            <div className="pointer-events-none fixed bottom-[26%] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 rounded-2xl bg-[#161522]/92 border border-white/15 px-3.5 py-2 max-w-[82vw] shadow-xl">
              <img
                src={ANDREY_PHOTO}
                alt="Андрей"
                className="h-8 w-8 rounded-full object-cover border border-[#9b2029] shrink-0"
              />
              <span className="text-xs font-bold text-white leading-tight">«{snap.andreyLine}»</span>
            </div>
          )}

          {/* Mobile Touch Controls (and desktop context interact button) */}
          <MobileControls3D
            visible
            crouching={snap.crouching}
            hiding={!!snap.hidingLabel}
            flashlightOn={snap.flashlightOn}
            interactPrompt={snap.interactPrompt}
            onMove={(x, y) => engineRef.current?.setMoveInput(x, y)}
            onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
            onInteract={() => engineRef.current?.interact()}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          />
        </>
      )}

      {/* TITLE MENU OVERLAY (Live 3D Andrey stands right behind in the Moscow living room!) */}
      {snap.phase === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-b from-[#11121d]/78 via-transparent to-[#11121d]/92 pointer-events-none">
          <header className="pointer-events-auto pt-safe px-4 sm:px-6 flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300">
              Москва · Текстильщики · 3D
            </span>
            <div className="flex items-center gap-2">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-[#1a1829]/85 border border-white/15 px-3 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-amber-300" />
                  <span>Установить</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.toggleSound()}
                aria-label="Звук"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#1a1829]/85 border border-white/15 text-white cursor-pointer"
              >
                {snap.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#a8a2b8]" />}
              </button>
            </div>
          </header>

          <div className="px-5 text-center pb-2 mt-auto">
            <h1
              className="font-display text-white leading-[1.06] drop-shadow-lg"
              style={{ fontSize: 'clamp(2.2rem, 8vw, 3.6rem)', textWrap: 'balance' }}
            >
              Побег от Андрея
            </h1>
            <p className="mt-2 mx-auto max-w-md text-sm text-[#e0dbe9]">
              Выберись из квартиры, через подъезд и вечерний двор к метро «Текстильщики». У тебя 3 дня.
            </p>
          </div>

          <div className="pointer-events-auto pb-safe px-5 mx-auto w-full max-w-sm space-y-2.5">
            <button
              type="button"
              onClick={() => engineRef.current?.startNewGame()}
              className="w-full min-h-[56px] flex items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-[0.98] text-[#1a120a] font-display text-lg shadow-xl transition-transform cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Начать побег</span>
            </button>
            <div className="text-center text-[11px] font-medium text-[#cbc5da]">
              Телефон: джойстик + свайп экрана · ПК: WASD, мышь, E — действие, C — тихо, F — фонарик
            </div>
          </div>
        </div>
      )}

      {/* PAUSED */}
      {snap.phase === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#1e1b2f] border border-white/12 p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl text-white">Пауза</h2>
            <p className="mt-1 text-xs text-[#c7c2d6]">
              День {snap.day}/{snap.maxDays} · {snap.zoneName} · {formatTime(snap.elapsedSec)}
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="w-full min-h-[50px] rounded-2xl bg-[#f59e0b] text-[#1a120a] font-display text-base cursor-pointer"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="w-full min-h-[46px] rounded-2xl bg-white/10 text-sm font-bold text-white cursor-pointer"
              >
                Начать заново
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full min-h-[44px] rounded-2xl text-xs font-semibold text-[#c7c2d6] hover:text-white cursor-pointer"
              >
                В главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY */}
      {snap.phase === 'VICTORY' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#1e1b2f] border border-purple-400/40 p-6 text-center shadow-2xl">
            <div className="text-xs font-bold text-purple-300">Станция «Текстильщики»</div>
            <h2 className="mt-1.5 font-display text-3xl text-white">Ты сбежал!</h2>
            <p className="mt-2 text-sm text-[#dcd7e6]">
              Выбрался из квартиры, открыл домофон и успел уйти во двор раньше Андрея.
            </p>
            <div className="mt-4 flex items-center justify-center gap-4 text-sm font-mono-num text-amber-300">
              <span>Время: {formatTime(snap.elapsedSec)}</span>
              <span>·</span>
              <span>День {snap.day}</span>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.startNewGame()}
              className="mt-6 w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] text-[#1a120a] font-display text-lg cursor-pointer"
            >
              <RotateCcw className="h-5 w-5" />
              <span>Сыграть ещё</span>
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {snap.phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#201822] border border-red-500/40 p-6 text-center shadow-2xl">
            <img
              src={ANDREY_PHOTO}
              alt="Андрей"
              className="mx-auto h-24 w-24 rounded-3xl object-cover border-2 border-red-400"
            />
            <h2 className="mt-4 font-display text-2xl text-white">Конец игры — День 3</h2>
            <p className="mt-1.5 text-sm text-[#e0cfd2]">
              Андрей поймал тебя в третий раз. В следующий раз приседай и отвлекай его телевизором!
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewGame()}
                className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] text-[#1a120a] font-display text-lg cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Попробовать снова</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full min-h-[44px] rounded-2xl bg-white/10 text-xs font-bold text-white cursor-pointer"
              >
                В меню
              </button>
            </div>
          </div>
        </div>
      )}

      <PWAInstallModal
        open={installOpen}
        isInstallable={isInstallable}
        isIOS={isIOS}
        onInstall={install}
        onClose={() => setInstallOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
