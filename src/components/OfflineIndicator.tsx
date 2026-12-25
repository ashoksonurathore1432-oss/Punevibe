import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-[#1A1613]/95 backdrop-blur-md px-4 py-2 text-xs font-medium text-amber-200 shadow-[0_12px_30px_rgba(0,0,0,0.55)] no-print"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
      <span>Offline mode — showing saved menu</span>
    </div>
  );
};
