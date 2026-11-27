import React from 'react';
import { isSafeUrl } from '../../lib/commerce';

interface UpiQrDisplayProps {
  qrUrl: string | null;
  size?: number;
}

export function UpiQrDisplay({ qrUrl, size = 188 }: UpiQrDisplayProps) {
  const hasImage = isSafeUrl(qrUrl, true);

  return (
    <div className="flex flex-col items-center">
      <div
        className="bg-white border border-[var(--ink)] rounded-[12px] p-3 flex items-center justify-center overflow-hidden"
        style={{ width: size, height: size }}
      >
        {hasImage && qrUrl ? (
          <img
            src={qrUrl}
            alt="Shop UPI QR code"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        ) : (
          <svg
            viewBox="0 0 120 120"
            className="w-full h-full"
            role="img"
            aria-label="Shop UPI QR placeholder"
          >
            {/* Top-left finder */}
            <rect x="6" y="6" width="32" height="32" fill="none" stroke="#1A1A1A" strokeWidth="7" />
            <rect x="16" y="16" width="12" height="12" fill="#1A1A1A" />
            {/* Top-right finder */}
            <rect x="82" y="6" width="32" height="32" fill="none" stroke="#1A1A1A" strokeWidth="7" />
            <rect x="92" y="16" width="12" height="12" fill="#1A1A1A" />
            {/* Bottom-left finder */}
            <rect x="6" y="82" width="32" height="32" fill="none" stroke="#1A1A1A" strokeWidth="7" />
            <rect x="16" y="92" width="12" height="12" fill="#1A1A1A" />
            {/* Data modules matching screenshots */}
            <rect x="52" y="8" width="14" height="14" fill="#1A1A1A" />
            <rect x="52" y="34" width="14" height="22" fill="#1A1A1A" />
            <rect x="34" y="54" width="22" height="10" fill="#1A1A1A" />
            <rect x="66" y="62" width="22" height="10" fill="#1A1A1A" />
            <rect x="96" y="52" width="16" height="12" fill="#1A1A1A" />
            <rect x="52" y="80" width="22" height="10" fill="#1A1A1A" />
            <rect x="82" y="86" width="12" height="24" fill="#1A1A1A" />
            <rect x="98" y="98" width="16" height="14" fill="#1A1A1A" />
            <rect x="52" y="102" width="14" height="12" fill="#1A1A1A" />
          </svg>
        )}
      </div>
      <span className="mt-2 text-[12px] text-[var(--muted)]">[Shop UPI QR image]</span>
    </div>
  );
}
