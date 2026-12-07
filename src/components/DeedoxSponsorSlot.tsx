import React, { useState, useEffect } from 'react';
import { ExternalLink, Sparkles, ArrowUpRight } from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';

interface DemoAd {
  id: string;
  brand: string;
  headline: string;
  body: string;
  url: string;
  cta: string;
}

const DEEDOX_DEMO_ADS: DemoAd[] = [
  {
    id: 'deedox-studio',
    brand: 'DEEDOX Studio: Digital Agency',
    headline: 'Custom Web Platforms & AI SaaS Engineering',
    body: 'DEEDOX Studio builds production Next.js apps, multi-agent systems, and brand identities. Visit deedoxstudio.com',
    url: 'https://deedoxstudio.com',
    cta: 'deedoxstudio.com',
  },
  {
    id: 'deedox-institute',
    brand: 'DEEDOX AI Startup Institute',
    headline: 'Learn AI-Native Product Building',
    body: 'Join the DEEDOX builder ecosystem shipping real multi-agent software. Explore deedox.site',
    url: 'https://deedox.site',
    cta: 'deedox.site',
  },
  {
    id: 'deedox-enterprise',
    brand: 'DEEDOX Enterprise Automation',
    headline: 'Private AI Workflows for Growing Businesses',
    body: 'Deploy custom CRM agents and automated pipelines with DEEDOX Studio.',
    url: 'https://deedoxstudio.com',
    cta: 'Explore Pipelines',
  },
];

interface DeedoxSponsorSlotProps {
  variant?: 'sidebar' | 'banner' | 'ticker';
  currentTheme?: string;
}

export const DeedoxSponsorSlot: React.FC<DeedoxSponsorSlotProps> = ({
  variant = 'sidebar',
  currentTheme = 'nova-dark',
}) => {
  const { shouldShowAds, openBillingModal } = useMonetization();
  const [adIndex, setAdIndex] = useState(0);

  useEffect(() => {
    if (!shouldShowAds) return;
    const timer = setInterval(() => {
      setAdIndex((prev) => (prev + 1) % DEEDOX_DEMO_ADS.length);
    }, 12000);
    return () => clearInterval(timer);
  }, [shouldShowAds]);

  if (!shouldShowAds) return null;

  const isLight = currentTheme === 'soft-light';
  const ad = DEEDOX_DEMO_ADS[adIndex];

  const handleOpenAd = () => {
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(ad.url);
    } else {
      window.open(ad.url, '_blank', 'noopener,noreferrer');
    }
  };

  if (variant === 'ticker') {
    return (
      <div
        className={`px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-[11px] transition-all ${
          isLight
            ? 'bg-zinc-100/80 border-black/[0.08] text-zinc-700'
            : 'bg-[#0c0c10]/90 border-white/[0.08] text-[#A0A0A5]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30 shrink-0">
            Sponsored
          </span>
          <span className="truncate">
            <strong className={isLight ? 'text-zinc-900' : 'text-white'}>{ad.brand}:</strong>{' '}
            {ad.headline}
          </span>
          <button
            type="button"
            onClick={handleOpenAd}
            className="inline-flex items-center gap-0.5 text-[#A3E635] hover:underline font-semibold shrink-0"
          >
            <span>{ad.cta}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => openBillingModal('Remove contextual developer ads with Pro Builder')}
          className="text-[10px] font-semibold text-[#6B3CFF] hover:text-[#8b6bff] shrink-0"
        >
          Remove Ads (Pro)
        </button>
      </div>
    );
  }

  if (variant === 'banner') {
    return (
      <div
        className={`p-3.5 rounded-xl border backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
          isLight
            ? 'bg-white/90 border-black/[0.08] shadow-sm'
            : 'bg-[#0d0d11]/90 border-white/[0.09] shadow-lg'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#6B3CFF]/15 border border-[#6B3CFF]/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#A3E635]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30">
                Sponsored
              </span>
              <span className={`text-[11px] font-semibold ${isLight ? 'text-zinc-600' : 'text-[#A0A0A5]'}`}>
                {ad.brand}
              </span>
            </div>
            <div className={`text-xs font-bold mt-0.5 ${isLight ? 'text-zinc-900' : 'text-white'}`}>
              {ad.headline}
            </div>
            <p className={`text-[11px] mt-0.5 ${isLight ? 'text-zinc-600' : 'text-[#8A8F98]'}`}>
              {ad.body}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenAd}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#70E000] text-[#050505] hover:bg-[#A3E635] transition-colors inline-flex items-center gap-1"
          >
            <span>{ad.cta}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => openBillingModal('Upgrade to Pro Builder for an ad-free workspace')}
            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-semibold border transition-colors ${
              isLight
                ? 'border-zinc-300 text-zinc-600 hover:text-zinc-900'
                : 'border-white/10 text-[#8A8F98] hover:text-white'
            }`}
          >
            Remove Ads (Pro)
          </button>
        </div>
      </div>
    );
  }

  // Default: 'sidebar' compact card
  return (
    <div
      className={`mx-2 mb-2 p-2.5 rounded-xl border backdrop-blur-xl transition-all ${
        isLight
          ? 'bg-white/95 border-black/[0.08] shadow-sm'
          : 'bg-[#121216]/95 border-white/[0.08]'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase tracking-wider bg-[#70E000]/15 text-[#70E000] border border-[#70E000]/30">
          Sponsored
        </span>
        <button
          type="button"
          onClick={() => openBillingModal('Remove contextual developer ads with Pro Builder')}
          className="text-[9.5px] font-semibold text-[#6B3CFF] hover:text-[#9b7cff]"
        >
          Remove Ads (Pro)
        </button>
      </div>
      <div className={`text-[11px] font-bold leading-snug ${isLight ? 'text-zinc-900' : 'text-white'}`}>
        {ad.headline}
      </div>
      <p className={`text-[10px] mt-1 leading-relaxed line-clamp-2 ${isLight ? 'text-zinc-600' : 'text-[#8A8F98]'}`}>
        {ad.body}
      </p>
      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={handleOpenAd}
          className="text-[10px] font-bold text-[#70E000] hover:underline inline-flex items-center gap-1"
        >
          <span>{ad.cta}</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
        <div className="flex items-center gap-1">
          {DEEDOX_DEMO_ADS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAdIndex(idx)}
              aria-label={`Show sponsor ${idx + 1}`}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                idx === adIndex ? 'bg-[#70E000] w-3' : 'bg-white/20'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
