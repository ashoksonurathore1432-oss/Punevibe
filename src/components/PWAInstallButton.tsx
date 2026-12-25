import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/40 bg-[#1B1714] px-3 py-2 text-xs font-medium text-[#DFBF83] hover:bg-[#28211B] hover:border-[#C9A25E] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/40 bg-[#1B1714] px-3 py-2 text-xs font-medium text-[#DFBF83] hover:bg-[#28211B] hover:border-[#C9A25E] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Pune Vibes on iPhone or iPad"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#C9A25E]/35 bg-[#191512] p-6 text-[#F5EFE6] shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                    Install Pune Vibes
                  </h3>
                  <p className="text-xs text-[#A99A88] mt-1">
                    Add to your iPhone or iPad home screen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1.5 rounded-full text-[#C8B9A6] hover:text-[#F5EFE6] hover:bg-white/5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#D6C7B5] leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#DFBF83]">01.</span>
                  <span>
                    Tap the <strong className="text-[#F5EFE6] inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline text-[#C9A25E]" /> Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#DFBF83]">02.</span>
                  <span>
                    Scroll down and tap <strong className="text-[#F5EFE6]">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#DFBF83]">03.</span>
                  <span>
                    Tap <strong className="text-[#F5EFE6]">Add</strong> to launch it like an app.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#C9A25E] py-2.5 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
