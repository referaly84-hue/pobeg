import { Download, Share, Smartphone, X, Check } from 'lucide-react';
import React from 'react';

interface PWAInstallModalProps {
  open: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  isInstallable,
  isIOS,
  onInstall,
  onClose,
}) => {
  if (!open) return null;

  const handleDirectInstall = async () => {
    const ok = await onInstall();
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#221f38] text-[#f5f3ef] border border-white/10 p-6 pb-safe shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Иконка игры Побег от Андрея"
              className="h-14 w-14 rounded-2xl object-cover bg-[#1b1930] shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <h2 className="font-display text-lg leading-tight text-white">
                Установка на телефон
              </h2>
              <p className="mt-1 text-xs text-[#c7c2d6]">
                Полный экран · Работает без интернета
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#c7c2d6] hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isInstallable && (
          <button
            type="button"
            onClick={handleDirectInstall}
            className="mt-5 w-full min-h-[50px] flex items-center justify-center gap-2 rounded-2xl bg-[#f58220] hover:bg-[#ff9436] active:scale-[0.98] text-[#1a120a] font-bold text-sm transition-all cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Установить прямо сейчас</span>
          </button>
        )}

        <div className="mt-5 space-y-4">
          <div className={`rounded-2xl p-4 ${isIOS ? 'bg-white/10 border border-[#f58220]/50' : 'bg-white/5'}`}>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Share className="h-4 w-4 text-[#f59e0b]" />
              <span>На iPhone / iPad (Safari)</span>
            </div>
            <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#d7d3e3]">
              <li>1. Откройте ссылку игры в браузере Safari.</li>
              <li>2. Нажмите кнопку «Поделиться» внизу экрана.</li>
              <li>3. Выберите «На экран «Домой»» и нажмите «Добавить».</li>
            </ol>
          </div>

          <div className={`rounded-2xl p-4 ${!isIOS ? 'bg-white/10 border border-[#f58220]/50' : 'bg-white/5'}`}>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Smartphone className="h-4 w-4 text-[#c084fc]" />
              <span>На Android (Chrome / Яндекс)</span>
            </div>
            <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#d7d3e3]">
              <li>1. Нажмите меню (три точки) в углу браузера.</li>
              <li>2. Выберите «Установить приложение» или «Добавить на главный экран».</li>
              <li>3. Игра появится среди приложений и запустится даже в метро офлайн.</li>
            </ol>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-[#a8a2b8]">
          <Check className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>Рекорды, жетоны и костюмы сохраняются на вашем устройстве.</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          Понятно
        </button>
      </div>
    </div>
  );
};
