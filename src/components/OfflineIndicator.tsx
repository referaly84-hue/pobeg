import { WifiOff } from 'lucide-react';
import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#27223f]/95 border border-amber-400/40 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md whitespace-nowrap">
      <WifiOff className="h-3.5 w-3.5 text-amber-400 shrink-0" />
      <span>Офлайн-режим — игра работает из памяти телефона</span>
    </div>
  );
};
