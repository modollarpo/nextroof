'use client';

import { useEffect } from 'react';
import { toast } from 'react-hot-toast';

/**
 * Listens for the `pwa:update-available` event dispatched by AuthProvider when a
 * new service-worker version is installed, and prompts the user to reload.
 */
export function PWAUpdatePrompt() {
  useEffect(() => {
    const onUpdate = () => {
      toast.custom(
        (t) => (
          <div
            onClick={() => window.location.reload()}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#0F2942]/10 bg-white px-4 py-3 text-sm font-medium text-[#0F2942] shadow-lg"
          >
            <span aria-hidden>🔄</span>
            <span>A new version of NextRoof is available — tap to reload</span>
          </div>
        ),
        { duration: 12000, icon: '🔄' }
      );
    };
    window.addEventListener('pwa:update-available', onUpdate as EventListener);
    return () =>
      window.removeEventListener('pwa:update-available', onUpdate as EventListener);
  }, []);

  return null;
}
