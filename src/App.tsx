import {
  BookOpen,
  Check,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { MobileControls3D } from './components/MobileControls3D';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MoscowEscape3DEngine } from './game3d/engine';
import { AdminState, EndingId, ENDINGS_META, Game3DSnapshot } from './game3d/types';

const ENDING_ORDER: EndingId[] = ['metro', 'receipt', 'shawarma', 'caught'];

const ANDREY_PHOTO = '/textures/andrey_face_clean.png';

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
  lorePopup: null,
  notesFound: 0,
  notesTotal: 5,
  andreyLine: null,
  caughtFlash: false,
  caughtStage: 0,
  caughtNumber: 1,
  caughtBlackout: 0,
  caughtImpactFlash: 0,
  caughtFinal: false,
  endingId: null,
  unlockedEndings: [],
  soundEnabled: true,
  currentFloor: 12,
  maxFloors: 17,
  elevatorOpen: false,
  elevatorMovingTo: null,
  admin: {
    godMode: false,
    freezeAndrey: false,
    noclip: false,
    fastMove: false,
    brightMode: false,
  },
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function tryLockLandscapeFullscreen(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen can be blocked by iOS Safari or preview iframe
  }
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (orient?.lock) {
      await orient.lock('landscape');
    }
  } catch {
    // Rotation lock unsupported on iOS Safari / desktop
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MoscowEscape3DEngine | null>(null);
  const mouseDragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const [snap, setSnap] = useState<Game3DSnapshot>(INITIAL_SNAP);
  const [contextLost, setContextLost] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const secretTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F9') {
        e.preventDefault();
        setAdminOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSecretHudTap = () => {
    const now = performance.now();
    if (now - secretTapRef.current.lastTs > 1500) {
      secretTapRef.current = { count: 1, lastTs: now };
    } else {
      secretTapRef.current.count += 1;
      secretTapRef.current.lastTs = now;
    }
    if (secretTapRef.current.count >= 5) {
      secretTapRef.current = { count: 0, lastTs: 0 };
      setAdminOpen((v) => !v);
    }
  };

  useEffect(() => {
    const checkOrientation = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      const small = Math.min(window.innerWidth, window.innerHeight) <= 560;
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      setIsPortraitMobile(Boolean((coarse || small) && portrait));
      if (!portrait) setRotateDismissed(false);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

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

  const handleStartGame = () => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarse) {
      void tryLockLandscapeFullscreen();
    }
    engineRef.current?.startNewGame();
  };

  const isChasing = snap.andreyState === 'CHASE';
  const showRotatePrompt = isPortraitMobile && !rotateDismissed;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#12121d] text-[#f5f3ef]">
      {/* Isolated WebGL mount container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        onPointerDown={handleDesktopPointerDown}
        onPointerMove={handleDesktopPointerMove}
        onPointerUp={handleDesktopPointerUp}
        onPointerLeave={handleDesktopPointerUp}
      />

      {/* Subtle clean edge frame (removed noisy SVG grain so 3D props stay razor-sharp!) */}
      <div
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 62%, rgba(5, 7, 14, 0.2) 100%)',
        }}
      />

      {/* Red tension vignette when Andrey chases or gets close */}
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

      {/* Cinematic 3D Caught Cutscene Overlay (leaves full 3D Andrey grabbing/shaking/shoving unobstructed!) */}
      {snap.caughtFlash && (
        <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          {/* Hit impact flash (crimson/white burst right on the palm shove!) */}
          {snap.caughtImpactFlash > 0.01 && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  snap.caughtStage === 3
                    ? `rgba(255, 220, 210, ${snap.caughtImpactFlash * 0.85})`
                    : `rgba(185, 28, 28, ${snap.caughtImpactFlash * 0.52})`,
              }}
            />
          )}

          {/* Subtle tense red edge vignette — intensifies each catch! */}
          <div
            className="absolute inset-0"
            style={{
              background:
                snap.caughtNumber === 3
                  ? 'radial-gradient(circle, transparent 30%, rgba(165, 12, 18, 0.78) 100%)'
                  : snap.caughtNumber === 2
                    ? 'radial-gradient(circle, transparent 36%, rgba(155, 16, 22, 0.68) 100%)'
                    : 'radial-gradient(circle, transparent 44%, rgba(135, 22, 26, 0.5) 100%)',
            }}
          />

          {/* Top & bottom cinema letterbox bars + blinking eyelids blackout */}
          <div
            className="absolute top-0 left-0 right-0 bg-black transition-all duration-100"
            style={{ height: `${Math.max(10, snap.caughtBlackout * 54)}%` }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 bg-black transition-all duration-100"
            style={{ height: `${Math.max(12, snap.caughtBlackout * 54)}%` }}
          />

          {/* Full blackout smooth finish right before transition */}
          {snap.caughtBlackout > 0.72 && (
            <div
              className="absolute inset-0 bg-black"
              style={{ opacity: Math.min(1, (snap.caughtBlackout - 0.72) / 0.28) }}
            />
          )}

          {/* Dramatic movie subtitle centered on bottom letterbox bar */}
          <div className="absolute bottom-2 left-0 right-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="text-[10px] font-bold tracking-[0.22em] text-red-400 uppercase">
              {snap.caughtNumber === 3
                ? 'ФИНАЛ · ДЕНЬ 3 · НОКАУТ'
                : snap.caughtNumber === 2
                  ? 'ПОИМКА 2 · УЖЕ НЕ ШУТКИ'
                  : 'ПОИМКА 1 · ПРЕДУПРЕЖДЕНИЕ'}
            </div>
            {snap.andreyLine && (
              <p className="mt-0.5 text-sm sm:text-base font-display text-white drop-shadow-md">
                «{snap.andreyLine}»
              </p>
            )}
          </div>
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

      {/* Portrait Phone Rotate Helper (non-blocking bypass included!) */}
      {showRotatePrompt && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#11101d]/94 p-6 text-center">
          <Smartphone className="h-14 w-14 text-amber-300 rotate-90 transition-transform" />
          <h2 className="mt-4 font-display text-2xl text-white">Поверните телефон горизонтально</h2>
          <p className="mt-2 max-w-xs text-xs text-[#cbc5da]">
            Игра рассчитана на горизонтальный режим — так удобнее двигаться джойстиком и смотреть по сторонам.
          </p>
          <div className="mt-5 flex flex-col w-full max-w-xs gap-2.5">
            <button
              type="button"
              onClick={() => void tryLockLandscapeFullscreen()}
              className="min-h-[48px] w-full rounded-2xl bg-[#f59e0b] text-[#1a120a] font-bold text-sm cursor-pointer"
            >
              Развернуть горизонтально
            </button>
            <button
              type="button"
              onClick={() => setRotateDismissed(true)}
              className="min-h-[42px] w-full rounded-2xl text-xs font-semibold text-[#bcb6cc] hover:text-white cursor-pointer"
            >
              Продолжить как есть
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD (compact landscape-friendly layout!) */}
      {snap.phase === 'PLAYING' && (
        <>
          {!snap.hidingLabel && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
              <div
                className={`h-2 w-2 rounded-full border ${
                  snap.interactPrompt
                    ? 'scale-150 bg-amber-300 border-amber-100'
                    : 'bg-white/65 border-black/45'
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
          <div
            className="pointer-events-none fixed top-0 left-0 right-0 z-20 pt-2"
            style={{
              paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              {/* Left: Day + Zone + Objective + Items (secret 5-tap trigger, zero visual hint) */}
              <div
                onClick={handleSecretHudTap}
                className="pointer-events-auto select-none rounded-xl bg-[#141320]/80 border border-white/12 px-3 py-1.5 max-w-[70vw]"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-white">
                  <span className="font-mono-num">День {snap.day}/{snap.maxDays}</span>
                  <span className="text-white/35" aria-hidden="true">·</span>
                  <span className="text-amber-300">{snap.zoneName}</span>
                  <span className="text-white/35 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-[#dad4e6] font-medium truncate">{snap.objectiveText}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-bold">
                  {snap.items
                    .filter((item) => !item.secret || item.collected)
                    .map((item) => (
                      <span
                        key={item.id}
                        className={`flex items-center gap-0.5 ${
                          item.secret
                            ? 'text-amber-300'
                            : item.collected
                              ? 'text-emerald-300'
                              : 'text-white/50'
                        }`}
                      >
                        {item.collected && <Check className="h-3 w-3" />}
                        <span>{item.shortName}</span>
                      </span>
                    ))}
                  <span className="flex items-center gap-0.5 text-sky-300/90">
                    <BookOpen className="h-3 w-3" />
                    <span className="font-mono-num">{snap.notesFound}/{snap.notesTotal}</span>
                  </span>
                  {isChasing && (
                    <span className="text-red-300 ml-1">АНДРЕЙ ГОНИТСЯ!</span>
                  )}
                </div>
              </div>

              {/* Right: Sound + Pause */}
              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSound()}
                  aria-label="Звук"
                  className="h-10 w-10 flex items-center justify-center rounded-xl bg-[#141320]/82 border border-white/12 text-white hover:bg-[#232036] cursor-pointer"
                >
                  {snap.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#9a94ac]" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.pause()}
                  aria-label="Пауза"
                  className="h-10 w-10 flex items-center justify-center rounded-xl bg-[#141320]/82 border border-white/12 text-white hover:bg-[#232036] cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive 17-floor Elevator Panel */}
          {snap.elevatorOpen && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
              <div className="w-full max-w-xs rounded-2xl bg-[#141622] border border-white/15 p-4 shadow-2xl">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-sm font-display text-white">Лифт · Подъезд 1</div>
                    <div className="text-[11px] text-[#b4adc8]">Сейчас: {snap.currentFloor} из {snap.maxFloors} этажей</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.closeElevator()}
                    className="h-8 w-8 rounded-lg bg-white/10 text-white text-sm font-bold hover:bg-white/20 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5 mb-3">
                  {Array.from({ length: snap.maxFloors }, (_, idx) => snap.maxFloors - idx).map((fl) => {
                    const isHere = fl === snap.currentFloor;
                    const isLobby = fl === 1;
                    const isApt = fl === 12;
                    return (
                      <button
                        key={fl}
                        type="button"
                        onClick={() => engineRef.current?.selectElevatorFloor(fl)}
                        className={`h-10 rounded-xl font-mono-num text-xs font-bold border transition cursor-pointer ${
                          isHere
                            ? 'bg-amber-400 text-[#16120b] border-amber-200'
                            : isLobby
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 hover:bg-emerald-500/35'
                              : isApt
                                ? 'bg-sky-500/20 text-sky-200 border-sky-400/40 hover:bg-sky-500/35'
                                : 'bg-white/5 text-white border-white/10 hover:bg-white/15'
                        }`}
                      >
                        {fl}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#a69fbc]">
                  <span className="text-emerald-300">1 — двор и метро</span>
                  <span className="text-sky-300">12 — кв. 44–57</span>
                </div>
              </div>
            </div>
          )}

          <AdminPanel
            open={adminOpen}
            admin={snap.admin}
            onClose={() => setAdminOpen(false)}
            onToggleFlag={(key: keyof AdminState) => engineRef.current?.toggleAdminFlag(key)}
            onTeleport={(zone) => engineRef.current?.adminTeleport(zone)}
            onUnlockDoors={() => engineRef.current?.adminUnlockAllDoors()}
            onGiveAllItems={() => engineRef.current?.adminGiveAllItems()}
          />

          {snap.hidingLabel && (
            <div className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-xl bg-[#141320]/88 border border-sky-400/35 px-4 py-1.5 text-xs font-bold text-sky-200 whitespace-nowrap">
              <EyeOff className="h-4 w-4" />
              <span>Спрятался ({snap.hidingLabel})</span>
            </div>
          )}

          {snap.statusBanner && !snap.lorePopup && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-[#141320]/90 border border-amber-400/40 px-3.5 py-1.5 text-xs font-bold text-amber-200 text-center max-w-[75vw]">
              {snap.statusBanner}
            </div>
          )}

          {snap.lorePopup && (
            <button
              type="button"
              onClick={() => engineRef.current?.dismissLore()}
              className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-[25] w-[min(90vw,440px)] rounded-2xl bg-[#1b1929]/95 border border-sky-300/40 px-4 py-2.5 text-left shadow-2xl cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  <span>{snap.lorePopup.title}</span>
                </div>
                <X className="h-3.5 w-3.5 text-white/50 shrink-0" />
              </div>
              <p className="mt-1 text-xs text-[#ece8f4] leading-snug">{snap.lorePopup.text}</p>
            </button>
          )}

          {snap.andreyLine && !snap.caughtFlash && (
            <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-2xl bg-[#161522]/92 border border-white/15 px-3 py-1.5 max-w-[52vw] shadow-xl">
              <img
                src={ANDREY_PHOTO}
                alt="Андрей"
                className="h-7 w-7 rounded-full object-contain bg-[#1b161a] border border-[#9b2029] shrink-0"
              />
              <span className="text-[11px] font-bold text-white leading-tight truncate">«{snap.andreyLine}»</span>
            </div>
          )}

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

      {/* TITLE MENU OVERLAY (Side-by-side compact layout so Andrey shines in landscape!) */}
      {snap.phase === 'TITLE_MENU' && (
        <div
          className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#11121d]/82 via-[#11121d]/22 to-[#11121d]/65 pointer-events-none py-3"
          style={{
            paddingLeft: 'max(1.25rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(1.25rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <header className="pointer-events-auto flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300">
              Москва · Текстильщики · 3D
            </span>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-xl bg-[#1a1829]/85 border border-white/15 px-2.5 h-10 text-xs font-bold text-amber-200 font-mono-num">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                <span>{snap.unlockedEndings.length}/4</span>
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleSound()}
                aria-label="Звук"
                className="h-10 w-10 flex items-center justify-center rounded-xl bg-[#1a1829]/85 border border-white/15 text-white cursor-pointer"
              >
                {snap.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#a8a2b8]" />}
              </button>
            </div>
          </header>

          {/* Left-anchored title & CTA keeps Andrey unobstructed in the center-right */}
          <div className="pointer-events-auto my-auto max-w-sm">
            <h1
              className="font-display text-white leading-[1.04] drop-shadow-lg"
              style={{ fontSize: 'clamp(1.9rem, 5vw, 3.2rem)' }}
            >
              Побег от Андрея
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#e0dbe9] leading-snug">
              Андрей купил твидовое пальто с биркой и не выпускает из кв. 47, пока ты его не похвалишь. Выберись к метро или найди секретную концовку!
            </p>
            <button
              type="button"
              onClick={handleStartGame}
              className="mt-4 w-full sm:w-auto sm:min-w-[230px] min-h-[50px] px-7 flex items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-[0.98] text-[#1a120a] font-display text-base shadow-xl transition-transform cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Начать побег</span>
            </button>
          </div>

          <div />
        </div>
      )}

      {/* PAUSED */}
      {snap.phase === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
          <div className="w-full max-w-xs rounded-3xl bg-[#1e1b2f] border border-white/12 p-5 text-center shadow-2xl">
            <h2 className="font-display text-2xl text-white">Пауза</h2>
            <p className="mt-1 text-xs text-[#c7c2d6]">
              День {snap.day}/{snap.maxDays} · {snap.zoneName} · {formatTime(snap.elapsedSec)}
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="w-full min-h-[46px] rounded-2xl bg-[#f59e0b] text-[#1a120a] font-display text-base cursor-pointer"
              >
                Продолжить
              </button>
              <button
                type="button"
                onClick={handleStartGame}
                className="w-full min-h-[42px] rounded-2xl bg-white/10 text-sm font-bold text-white cursor-pointer"
              >
                Начать заново
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="w-full min-h-[40px] rounded-2xl text-xs font-semibold text-[#c7c2d6] hover:text-white cursor-pointer"
              >
                В главное меню
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY (3 distinct endings: metro / receipt / shawarma) */}
      {snap.phase === 'VICTORY' && (() => {
        const end = ENDINGS_META[snap.endingId ?? 'metro'];
        const borderCls =
          end.accent === 'amber'
            ? 'border-amber-400/50'
            : end.accent === 'emerald'
              ? 'border-emerald-400/50'
              : 'border-purple-400/50';
        const badgeCls =
          end.accent === 'amber'
            ? 'text-amber-300'
            : end.accent === 'emerald'
              ? 'text-emerald-300'
              : 'text-purple-300';
        return (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-3">
            <div className={`w-full max-w-lg rounded-3xl bg-[#1e1b2f] border ${borderCls} p-4 sm:p-5 text-center shadow-2xl`}>
              <div className={`text-[11px] font-bold uppercase tracking-wider ${badgeCls}`}>{end.badge}</div>
              <h2 className="mt-0.5 font-display text-2xl text-white">{end.title}</h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#dcd7e6] leading-snug">{end.story}</p>
              <div className="mt-2.5 flex items-center justify-center gap-3 text-xs font-mono-num text-amber-300">
                <span>Время: {formatTime(snap.elapsedSec)}</span>
                <span>·</span>
                <span>День {snap.day}</span>
                <span>·</span>
                <span>Записки: {snap.notesFound}/{snap.notesTotal}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5 text-left">
                {ENDING_ORDER.map((id) => {
                  const info = ENDINGS_META[id];
                  const unlocked = snap.unlockedEndings.includes(id);
                  return (
                    <div
                      key={id}
                      className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] font-bold border ${
                        unlocked
                          ? 'bg-white/10 border-white/20 text-white'
                          : 'bg-black/25 border-white/5 text-white/40'
                      }`}
                    >
                      <Check className={`h-3 w-3 shrink-0 ${unlocked ? 'text-emerald-300' : 'opacity-20'}`} />
                      <span className="truncate">{unlocked ? info.title : '??? (не открыто)'}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3.5 flex gap-2">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-2xl bg-[#f59e0b] text-[#1a120a] font-display text-sm sm:text-base cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Сыграть ещё ({snap.unlockedEndings.length}/4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="min-h-[46px] px-4 rounded-2xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Меню
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* GAME OVER (Ending 4: Caught) */}
      {snap.phase === 'GAME_OVER' && (() => {
        const end = ENDINGS_META.caught;
        return (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3">
            <div className="w-full max-w-lg rounded-3xl bg-[#201822] border border-red-500/45 p-4 sm:p-5 text-left shadow-2xl">
              <div className="flex items-center gap-3.5">
                <img
                  src={ANDREY_PHOTO}
                  alt="Андрей"
                  className="h-20 w-20 rounded-2xl object-contain bg-[#1b161a] p-1 border-2 border-red-400 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-red-400">{end.badge}</div>
                  <h2 className="font-display text-xl text-white">{end.title}</h2>
                  <p className="mt-0.5 text-xs text-[#e0cfd2] leading-snug">{end.story}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {ENDING_ORDER.map((id) => {
                  const info = ENDINGS_META[id];
                  const unlocked = snap.unlockedEndings.includes(id);
                  return (
                    <div
                      key={id}
                      className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] font-bold border ${
                        unlocked
                          ? 'bg-white/10 border-white/20 text-white'
                          : 'bg-black/25 border-white/5 text-white/40'
                      }`}
                    >
                      <Check className={`h-3 w-3 shrink-0 ${unlocked ? 'text-emerald-300' : 'opacity-20'}`} />
                      <span className="truncate">{unlocked ? info.title : '??? (не открыто)'}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-[#f59e0b] text-[#1a120a] font-display text-sm cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Снова ({snap.unlockedEndings.length}/4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Меню
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <OfflineIndicator />
    </div>
  );
}
