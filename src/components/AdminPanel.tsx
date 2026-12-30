import {
  DoorOpen,
  FastForward,
  Ghost,
  KeyRound,
  MapPin,
  Shield,
  Snowflake,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import React from 'react';
import { AdminState, TELEPORT_ZONES, TeleportZoneId } from '../game3d/types';

interface AdminPanelProps {
  open: boolean;
  admin: AdminState;
  onClose: () => void;
  onToggleFlag: (key: keyof AdminState) => void;
  onTeleport: (zone: TeleportZoneId) => void;
  onUnlockDoors: () => void;
  onGiveAllItems: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  open,
  admin,
  onClose,
  onToggleFlag,
  onTeleport,
  onUnlockDoors,
  onGiveAllItems,
}) => {
  if (!open) return null;

  const toggles: Array<{
    key: keyof AdminState;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
  }> = [
    {
      key: 'godMode',
      label: 'Невидимость',
      icon: <Ghost className="h-3.5 w-3.5 shrink-0" />,
      activeClass: 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200',
    },
    {
      key: 'freezeAndrey',
      label: 'Стоп Андрей',
      icon: <Snowflake className="h-3.5 w-3.5 shrink-0" />,
      activeClass: 'bg-sky-500/25 border-sky-400/60 text-sky-200',
    },
    {
      key: 'noclip',
      label: 'Сквозь стены',
      icon: <Wind className="h-3.5 w-3.5 shrink-0" />,
      activeClass: 'bg-purple-500/25 border-purple-400/60 text-purple-200',
    },
    {
      key: 'fastMove',
      label: 'Скорость ×2.2',
      icon: <FastForward className="h-3.5 w-3.5 shrink-0" />,
      activeClass: 'bg-amber-500/25 border-amber-400/60 text-amber-200',
    },
    {
      key: 'brightMode',
      label: 'Яркий осмотр',
      icon: <Sun className="h-3.5 w-3.5 shrink-0" />,
      activeClass: 'bg-yellow-500/25 border-yellow-300/60 text-yellow-100',
    },
  ];

  return (
    <div
      className="pointer-events-auto fixed top-14 right-3 z-30 w-[min(92vw,272px)] max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl bg-[#12111d]/94 border border-amber-400/35 p-3 shadow-2xl text-left"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Shield className="h-3.5 w-3.5" />
          <span>Админ-панель (F2)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть админ-панель"
          className="h-7 w-7 flex items-center justify-center rounded-lg bg-white/8 text-white/75 hover:bg-white/16 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Mode toggles */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {toggles.map((t) => {
          const active = admin[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onToggleFlag(t.key)}
              className={`min-h-[34px] px-2 flex items-center gap-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                active
                  ? t.activeClass
                  : 'bg-white/5 border-white/12 text-[#ccc6da] hover:bg-white/10'
              }`}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onUnlockDoors}
          className="min-h-[34px] px-2 flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 text-[11px] font-bold text-white hover:bg-white/15 cursor-pointer"
        >
          <DoorOpen className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span className="truncate">Открыть двери</span>
        </button>
        <button
          type="button"
          onClick={onGiveAllItems}
          className="min-h-[34px] px-2 flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 text-[11px] font-bold text-white hover:bg-white/15 cursor-pointer"
        >
          <KeyRound className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
          <span className="truncate">Все предметы</span>
        </button>
      </div>

      {/* Teleports */}
      <div className="mt-2.5 pt-2 border-t border-white/10">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/55">
          <MapPin className="h-3 w-3" />
          <span>Телепорт по локациям</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {TELEPORT_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => onTeleport(z.id)}
              className="min-h-[30px] px-1.5 rounded-lg border border-white/10 bg-white/5 text-[10px] font-bold text-[#e5e0f0] hover:bg-amber-400/20 hover:border-amber-300/45 hover:text-amber-100 truncate cursor-pointer"
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
