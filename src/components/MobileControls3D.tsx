import { ArrowDownToLine, Flashlight, Hand } from 'lucide-react';
import React, { useRef, useState } from 'react';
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
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookPrev = useRef<{ x: number; y: number; id: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  if (!visible) return null;

  const MAX_R = 38;

  const handleJoyStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.touches[0];
    if (!t) return;
    joyOrigin.current = { x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (!joyOrigin.current) return;
    const t = e.touches[0];
    if (!t) return;
    let dx = t.clientX - joyOrigin.current.x;
    let dy = t.clientY - joyOrigin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > MAX_R) {
      dx = (dx / d) * MAX_R;
      dy = (dy / d) * MAX_R;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / MAX_R, -dy / MAX_R);
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    if (!t) return;
    lookPrev.current = { x: t.clientX, y: t.clientY, id: t.identifier };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    if (!lookPrev.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookPrev.current.id) {
        const dx = t.clientX - lookPrev.current.x;
        const dy = t.clientY - lookPrev.current.y;
        lookPrev.current = { x: t.clientX, y: t.clientY, id: t.identifier };
        onLook(dx * 1.45, dy * 1.35);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    if (!lookPrev.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookPrev.current.id) {
        lookPrev.current = null;
        break;
      }
    }
  };

  return (
    <>
      {/* Invisible right-side touch-drag look zone */}
      <div
        className="fixed inset-y-0 right-0 w-[62%] z-10 game-touch-surface"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left-thumb Virtual Joystick */}
      {!hiding && (
        <div
          className="fixed bottom-5 left-5 z-20 h-28 w-28 rounded-full border border-white/20 bg-black/30 flex items-center justify-center game-touch-surface md:opacity-65"
          onTouchStart={handleJoyStart}
          onTouchMove={handleJoyMove}
          onTouchEnd={handleJoyEnd}
          onTouchCancel={handleJoyEnd}
        >
          <div
            className="h-12 w-12 rounded-full bg-white/35 border border-white/50 shadow-lg pointer-events-none"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      )}

      {/* Right-thumb Action Buttons */}
      <div className="fixed bottom-5 right-5 z-20 flex flex-col items-end gap-2.5">
        {interactPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="min-h-[52px] px-4 flex items-center gap-2 rounded-2xl bg-[#f59e0b] hover:bg-[#fbbf24] active:scale-95 text-[#17120a] font-bold text-sm shadow-xl transition-transform cursor-pointer"
          >
            <Hand className="h-4 w-4 shrink-0" />
            <span className="max-w-[190px] truncate">{interactPrompt.label}</span>
          </button>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleFlashlight}
            aria-label="Фонарик"
            className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border transition-colors cursor-pointer ${
              flashlightOn
                ? 'bg-amber-200/90 border-amber-100 text-[#1a150b]'
                : 'bg-[#141320]/82 border-white/20 text-[#d4cfe0]'
            }`}
          >
            <Flashlight className="h-5 w-5" />
          </button>

          {!hiding && (
            <button
              type="button"
              onClick={onToggleCrouch}
              aria-label={crouching ? 'Встать' : 'Присесть'}
              className={`min-h-[48px] px-3.5 flex items-center gap-1.5 rounded-2xl border text-xs font-bold transition-colors cursor-pointer ${
                crouching
                  ? 'bg-sky-400/90 border-sky-200 text-[#082032]'
                  : 'bg-[#141320]/82 border-white/20 text-white'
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
