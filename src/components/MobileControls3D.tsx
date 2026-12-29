import { ArrowDownToLine, Flashlight, Hand } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InteractPrompt } from '../game3d/types';

interface MobileControls3DProps {
  visible: boolean;
  crouching: boolean;
  hiding: boolean;
  flashlightOn: boolean;
  interactPrompt: InteractPrompt | null;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onInteract: () => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
}

export const MobileControls3D: React.FC<MobileControls3DProps> = ({
  visible,
  crouching,
  hiding,
  flashlightOn,
  interactPrompt,
  onMove,
  onLook,
  onInteract,
  onToggleCrouch,
  onToggleFlashlight,
}) => {
  // Separate touch identifiers so left joystick & right look work smoothly at the exact same time!
  const joyState = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookState = useRef<{ id: number; x: number; y: number } | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const lastTouchBtnTs = useRef(0);

  const MAX_R = 40;
  const DEADZONE = 0.12;

  const resetJoy = useCallback(() => {
    joyState.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveRef.current(0, 0);
  }, []);

  const resetAll = useCallback(() => {
    joyState.current = null;
    lookState.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveRef.current(0, 0);
  }, []);

  useEffect(() => {
    resetAll();
    const onBlur = () => resetAll();
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      resetAll();
    };
  }, [visible, hiding, resetAll]);

  if (!visible) return null;

  const handleJoyStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (joyState.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    joyState.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    const st = joyState.current;
    if (!st) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === st.id) {
        let dx = t.clientX - st.x;
        let dy = t.clientY - st.y;
        const d = Math.hypot(dx, dy);
        if (d > MAX_R) {
          dx = (dx / d) * MAX_R;
          dy = (dy / d) * MAX_R;
        }
        setKnob({ x: dx, y: dy });
        const nx = dx / MAX_R;
        const ny = -dy / MAX_R;
        const mag = Math.hypot(nx, ny);
        if (mag < DEADZONE) {
          onMove(0, 0);
        } else {
          onMove(nx, ny);
        }
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    const st = joyState.current;
    if (!st) {
      resetJoy();
      return;
    }
    if (e.touches.length === 0) {
      resetJoy();
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === st.id) {
        resetJoy();
        break;
      }
    }
  };

  const handleLookStart = (e: React.TouchEvent) => {
    if (lookState.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (joyState.current && t.identifier === joyState.current.id) continue;
      lookState.current = { id: t.identifier, x: t.clientX, y: t.clientY };
      break;
    }
  };

  const handleLookMove = (e: React.TouchEvent) => {
    const st = lookState.current;
    if (!st) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === st.id) {
        const dx = t.clientX - st.x;
        const dy = t.clientY - st.y;
        st.x = t.clientX;
        st.y = t.clientY;
        onLook(dx * 1.55, dy * 1.3);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    const st = lookState.current;
    if (!st) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === st.id) {
        lookState.current = null;
        break;
      }
    }
  };

  // Instant touch response without 300ms delay or double-firing click
  const bindInstant = (fn: () => void) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.stopPropagation();
      lastTouchBtnTs.current = performance.now();
      fn();
    },
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (performance.now() - lastTouchBtnTs.current < 380) return;
      fn();
    },
  });

  return (
    <>
      {/* Full right/center swipe-look area for comfortable two-thumb horizontal play */}
      <div
        className="fixed inset-y-0 left-[30%] right-0 z-10 game-touch-surface"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left-thumb Virtual Joystick (ergonomic landscape zone + horizontal safe area) */}
      {!hiding && (
        <div
          className="fixed bottom-4 z-20 h-28 w-28 rounded-full border-2 border-white/25 bg-black/32 flex items-center justify-center game-touch-surface md:opacity-65"
          style={{ left: 'max(1.25rem, env(safe-area-inset-left, 0px))' }}
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          onTouchCancel={handleJoyEnd}
        >
          <div className="absolute h-1.5 w-1.5 rounded-full bg-white/30 pointer-events-none" />
          <div
            className="h-12 w-12 rounded-full bg-white/40 border border-white/60 shadow-lg pointer-events-none"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {/* Right-thumb Action Cluster (compact landscape spacing) */}
      <div
        className="fixed bottom-4 z-20 flex flex-col items-end gap-2.5"
        style={{ right: 'max(1.25rem, env(safe-area-inset-right, 0px))' }}
      >
        {interactPrompt && (
          <button
            type="button"
            {...bindInstant(onInteract)}
            className={`min-h-[50px] px-4 flex items-center gap-2 rounded-2xl active:scale-95 font-bold text-sm shadow-xl transition-transform cursor-pointer game-touch-surface ${
              interactPrompt.actionType === 'special'
                ? 'bg-emerald-400 hover:bg-emerald-300 text-[#052417] ring-2 ring-emerald-200/80'
                : interactPrompt.actionType === 'lore'
                  ? 'bg-sky-300 hover:bg-sky-200 text-[#072133]'
                  : 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#17120a]'
            }`}
          >
            <Hand className="h-4 w-4 shrink-0" />
            <span className="max-w-[220px] truncate">{interactPrompt.label}</span>
          </button>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            {...bindInstant(onToggleFlashlight)}
            aria-label="Фонарик"
            className={`h-12 w-12 flex items-center justify-center rounded-full border-2 transition-colors cursor-pointer game-touch-surface ${
              flashlightOn
                ? 'bg-amber-200/92 border-amber-100 text-[#1a150b]'
                : 'bg-[#141320]/82 border-white/25 text-[#d4cfe0]'
            }`}
          >
            <Flashlight className="h-5 w-5" />
          </button>

          {!hiding && (
            <button
              type="button"
              {...bindInstant(onToggleCrouch)}
              aria-label={crouching ? 'Встать' : 'Присесть'}
              className={`h-12 px-4 flex items-center gap-1.5 rounded-full border-2 text-xs font-bold transition-colors cursor-pointer game-touch-surface ${
                crouching
                  ? 'bg-sky-400/92 border-sky-200 text-[#082032]'
                  : 'bg-[#141320]/82 border-white/25 text-white'
              }`}
            >
              <ArrowDownToLine className="h-4 w-4" />
              <span>{crouching ? 'Тихо' : 'Присесть'}</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
