import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { AdCampaign } from '@/lib/types';

export function AdPreviewCard({ ad }: { ad: Partial<AdCampaign> }) {
  const isBanner = ad.format === 'image_banner';
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0F]/95 p-3.5 space-y-2.5 shadow-xl">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8A8F98] border border-white/[0.08]">
          Sponsored | {ad.zone || 'sidebar'}
        </span>
        <span className="text-[10px] font-mono text-[#70E000]">Remove Ads (Pro)</span>
      </div>

      {ad.imageUrl && (
        <div className={`w-full overflow-hidden rounded-lg border border-white/[0.08] bg-[#030305] ${isBanner ? 'h-36' : 'h-24'}`}>
          <img
            src={ad.imageUrl}
            alt={ad.title || 'Ad Preview'}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="space-y-1">
        <div className="text-xs font-bold text-white">{ad.title || 'Campaign Title'}</div>
        <p className="text-[11px] text-[#8A8F98] leading-relaxed">
          {ad.body || 'Campaign description appears here inside the desktop workspace.'}
        </p>
      </div>

      <div className="pt-1 flex items-center justify-between">
        <span className="text-[10px] font-mono text-[#686870] truncate max-w-[160px]">
          {ad.targetUrl || 'https://deedoxstudio.com'}
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#70E000]/15 border border-[#70E000]/35 text-[#70E000] text-[10px] font-semibold">
          <span>{ad.ctaLabel || 'Learn More'}</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </span>
      </div>
    </div>
  );
}
