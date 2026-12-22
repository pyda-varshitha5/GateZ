import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { canInstall, hasNativePrompt, isIosSafari, isInstalled, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await promptInstall();
    } else if (isIosSafari) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-lg bg-[#EDE7FA] hover:bg-[#E1D8F6] text-[#5B3CA6] text-xs font-medium transition-colors whitespace-nowrap'
            : 'w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-[13.5px] font-medium text-[#5B3CA6] bg-[#F4F0FC] hover:bg-[#EDE7FA] border border-[#E0D6F5] transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="truncate">{compact ? 'Install' : 'Install GateZ App'}</span>
      </button>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-[70] bg-[#242234]/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="bg-white border border-[#E6E1F2] rounded-2xl max-w-sm w-full p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="ios-install-title" className="font-display text-base font-semibold text-[#242234]">
                Install GateZ on iPhone / iPad
              </h2>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-[#777486] hover:bg-[#F8F7FC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm text-[#3F3C4F] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#6E4FBC] mt-0.5 shrink-0">1.</span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline-block mx-0.5 text-[#6E4FBC]" /> <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#6E4FBC] mt-0.5 shrink-0">2.</span>
                <span>Scroll down and select <strong>Add to Home Screen</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#6E4FBC] mt-0.5 shrink-0">3.</span>
                <span>Tap <strong>Add</strong> to launch GateZ full-screen anytime.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#6E4FBC] hover:bg-[#5E3FA9] text-white text-sm font-medium transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
