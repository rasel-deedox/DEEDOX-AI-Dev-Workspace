import React, { useState, useEffect, useMemo } from 'react';
import { ExternalLink, ArrowUpRight, Monitor, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMonetization } from '../contexts/MonetizationContext';
import { trackAdClickInFirestore } from '../services/adEngine';
import appLogo from '../assets/logo.png';

interface DemoAd {
  id: string;
  brand: string;
  headline: string;
  body: string;
  url: string;
  cta: string;
  imageUrl?: string;
}

const DEEDOX_DEMO_ADS: DemoAd[] = [
  {
    id: 'deedox-studio',
    brand: 'DEEDOX Studio: Digital Agency',
    headline: 'Custom Web Platforms & AI SaaS Engineering',
    body: 'DEEDOX Studio builds production Next.js apps, multi-agent systems, and brand identities. Visit deedoxstudio.com',
    url: 'https://deedoxstudio.com',
    cta: 'deedoxstudio.com',
    imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_launcher.png',
  },
  {
    id: 'deedox-institute',
    brand: 'DEEDOX AI Startup Institute',
    headline: 'Learn AI-Native Product Building',
    body: 'Join the DEEDOX builder ecosystem shipping real multi-agent software. Explore deedox.site',
    url: 'https://deedox.site',
    cta: 'deedox.site',
    imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/verified_roundtable.png',
  },
  {
    id: 'deedox-enterprise',
    brand: 'DEEDOX Enterprise Automation',
    headline: 'Private AI Workflows for Growing Businesses',
    body: 'Deploy custom CRM agents and automated pipelines with DEEDOX Studio.',
    url: 'https://deedoxstudio.com',
    cta: 'Explore Pipelines',
    imageUrl: 'https://deedox-ai-devworkspace.vercel.app/assets/images/software/software_full_app.png',
  },
];

interface DeedoxSponsorSlotProps {
  variant?: 'header' | 'footer' | 'sidebar' | 'marketplace' | 'banner' | 'ticker';
  currentTheme?: string;
}

export const DeedoxSponsorSlot: React.FC<DeedoxSponsorSlotProps> = ({
  variant = 'sidebar',
  currentTheme = 'nova-dark',
}) => {
  const { shouldShowAds, openCheckoutModal, customAd, liveAds, adSettings } = useMonetization();
  const [adIndex, setAdIndex] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const placementAliases = useMemo(() => {
    if (variant === 'header') return ['desktop_header', 'header', 'all'];
    if (variant === 'footer') return ['desktop_footer', 'footer', 'all'];
    if (variant === 'banner' || variant === 'marketplace') return ['desktop_marketplace', 'marketplace', 'all'];
    if (variant === 'ticker') return ['roundtable', 'desktop_sidebar', 'all'];
    return ['desktop_sidebar', 'sidebar', 'all'];
  }, [variant]);

  const adsList = useMemo(() => {
    const matchingLive = (liveAds || [])
      .filter((a) => a.active && a.placements.some((p) => placementAliases.includes(p)))
      .slice(0, adSettings.scrollAdLimit || 5)
      .map((a) => ({
        id: a.id,
        brand: a.badgeText || 'SPONSORED',
        headline: a.title,
        body: a.description,
        url: a.targetUrl || 'https://deedoxstudio.com',
        cta: a.ctaText || 'Explore Now',
        imageUrl: a.thumbnailUrl || undefined,
      }));

    if (matchingLive.length > 0) return matchingLive;
    if (variant === 'header' || variant === 'footer') {
      const anyLive = (liveAds || [])
        .filter((a) => a.active)
        .slice(0, adSettings.scrollAdLimit || 5)
        .map((a) => ({
          id: a.id,
          brand: a.badgeText || 'SPONSORED',
          headline: a.title,
          body: a.description,
          url: a.targetUrl || 'https://deedoxstudio.com',
          cta: a.ctaText || 'Explore Now',
          imageUrl: a.thumbnailUrl || undefined,
        }));
      if (anyLive.length > 0) return anyLive;
    }

    if (customAd?.enabled && customAd.headline.trim()) {
      return [
        {
          id: 'custom-sponsor-ad',
          brand: customAd.brand || 'SPONSORED',
          headline: customAd.headline,
          body: customAd.body,
          url: customAd.url || 'https://deedoxstudio.com',
          cta: customAd.cta || 'Visit Link',
          imageUrl: customAd.imageUrl || undefined,
        },
        ...DEEDOX_DEMO_ADS,
      ].slice(0, adSettings.scrollAdLimit || 5);
    }
    return DEEDOX_DEMO_ADS.slice(0, adSettings.scrollAdLimit || 5);
  }, [customAd, liveAds, placementAliases, variant, adSettings.scrollAdLimit]);

  useEffect(() => {
    if (!shouldShowAds || adsList.length <= 1 || adSettings.autoRotateSeconds <= 0) return;
    const timer = setInterval(() => {
      setAdIndex((prev) => (prev + 1) % adsList.length);
      setImgFailed(false);
    }, adSettings.autoRotateSeconds * 1000);
    return () => clearInterval(timer);
  }, [shouldShowAds, adsList.length, adSettings.autoRotateSeconds]);

  useEffect(() => {
    setImgFailed(false);
  }, [adIndex, customAd?.imageUrl]);

  if (!shouldShowAds || adsList.length === 0) return null;

  const activeAd = adsList[adIndex % adsList.length];
  const isLight = currentTheme === 'soft-light';

  const openAdUrl = (url: string, adId?: string) => {
    if (adId) void trackAdClickInFirestore(adId);
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  if (variant === 'header' || variant === 'footer') {
    return (
      <div
        className={`mx-4 my-1.5 px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 shrink-0 z-20 ${isLight
          ? 'bg-zinc-50 border-zinc-200 text-zinc-900'
          : 'bg-[#0C0C11] border-white/[0.08] text-[#EDEDED]'
          }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={!imgFailed && activeAd.imageUrl ? activeAd.imageUrl : appLogo}
            onError={() => setImgFailed(true)}
            alt={activeAd.headline}
            className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8A8F98]">
                Sponsored
              </span>
              <span className="text-xs font-semibold truncate">{activeAd.headline}</span>
            </div>
            <div className="text-[11px] text-[#8A8F98] truncate">{activeAd.body}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {adsList.length > 1 && (
            <div className="flex items-center gap-0.5 mr-1">
              <button
                type="button"
                onClick={() => setAdIndex((prev) => (prev - 1 + adsList.length) % adsList.length)}
                className="p-1 rounded hover:bg-white/10 text-[#8A8F98]"
                aria-label="Previous Ad"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAdIndex((prev) => (prev + 1) % adsList.length)}
                className="p-1 rounded hover:bg-white/10 text-[#8A8F98]"
                aria-label="Next Ad"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => openAdUrl(activeAd.url, activeAd.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${isLight ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-950 hover:bg-zinc-200'
              }`}
          >
            <span>{activeAd.cta}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => openCheckoutModal({ itemType: 'pro', itemTitle: 'DEEDOX Pro Builder', priceLabel: '$12/mo' })}
            className="text-[10px] text-[#8A8F98] hover:text-white underline"
          >
            Remove Ads
          </button>
        </div>
      </div>
    );
  }

  const ad = adsList[adIndex % adsList.length];
  const activeImage = !imgFailed && ad.imageUrl ? ad.imageUrl : appLogo;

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
        className={`px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-[11px] transition-all ${isLight
          ? 'bg-zinc-100/90 border-black/[0.08] text-zinc-700'
          : 'bg-[#121215] border-white/[0.07] text-[#A0A0A5]'
          }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wider border shrink-0 ${isLight
              ? 'bg-zinc-200/70 text-zinc-700 border-black/[0.08]'
              : 'bg-white/[0.06] text-[#A0A0A5] border-white/[0.08]'
              }`}
          >
            Sponsored
          </span>
          <span className="truncate">
            <strong className={isLight ? 'text-zinc-900' : 'text-[#EDEDED]'}>{ad.brand}:</strong>{' '}
            {ad.headline}
          </span>
          <button
            type="button"
            onClick={handleOpenAd}
            className={`inline-flex items-center gap-0.5 hover:underline font-semibold shrink-0 ${isLight ? 'text-zinc-900' : 'text-[#EDEDED]'
              }`}
          >
            <span>{ad.cta}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => openCheckoutModal({ itemType: 'pro', itemTitle: 'DEEDOX Pro Builder', priceLabel: '$12/mo' })}
          className={`text-[10px] font-medium shrink-0 hover:underline ${isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-[#8A8F98] hover:text-white'
            }`}
        >
          Remove Ads (Pro)
        </button>
      </div>
    );
  }

  if (variant === 'banner') {
    return (
      <div
        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${isLight
          ? 'bg-white border-black/[0.08] shadow-sm'
          : 'bg-[#121215] border-white/[0.07]'
          }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-14 h-10 rounded-lg border overflow-hidden flex items-center justify-center shrink-0 ${isLight ? 'bg-zinc-100 border-black/[0.06]' : 'bg-[#080809] border-white/[0.08]'
              }`}
          >
            {activeImage ? (
              <img
                src={activeImage}
                alt={ad.brand}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Monitor className="w-4 h-4 text-[#8A8F98]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase tracking-wider border ${isLight
                  ? 'bg-zinc-100 text-zinc-600 border-black/[0.08]'
                  : 'bg-white/[0.06] text-[#A0A0A5] border-white/[0.08]'
                  }`}
              >
                Sponsored
              </span>
              <span className={`text-[11px] font-medium ${isLight ? 'text-zinc-500' : 'text-[#8A8F98]'}`}>
                {ad.brand}
              </span>
            </div>
            <div className={`text-xs font-semibold mt-0.5 ${isLight ? 'text-zinc-900' : 'text-[#EDEDED]'}`}>
              {ad.headline}
            </div>
            <p className={`text-[11px] mt-0.5 truncate ${isLight ? 'text-zinc-500' : 'text-[#8A8F98]'}`}>
              {ad.body}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenAd}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center gap-1 ${isLight
              ? 'bg-zinc-900 text-white hover:bg-black'
              : 'bg-white text-zinc-950 hover:bg-zinc-200'
              }`}
          >
            <span>{ad.cta}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => openCheckoutModal({ itemType: 'pro', itemTitle: 'DEEDOX Pro Builder', priceLabel: '$12/mo' })}
            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-medium border transition-colors ${isLight
              ? 'border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
              : 'border-white/[0.08] text-[#8A8F98] hover:text-white hover:bg-white/[0.04]'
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
      className={`mx-2 mb-2 p-2.5 rounded-xl border transition-all ${isLight
        ? 'bg-white border-black/[0.08] shadow-sm'
        : 'bg-[#121215] border-white/[0.07]'
        }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span
          className={`px-1.5 py-0.5 rounded text-[8.5px] font-mono font-semibold uppercase tracking-wider border ${isLight
            ? 'bg-zinc-100 text-zinc-600 border-black/[0.08]'
            : 'bg-white/[0.06] text-[#8A8F98] border-white/[0.08]'
            }`}
        >
          Sponsored
        </span>
        <button
          type="button"
          onClick={() => openCheckoutModal({ itemType: 'pro', itemTitle: 'DEEDOX Pro Builder', priceLabel: '$12/mo' })}
          className={`text-[9.5px] font-medium hover:underline ${isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-[#8A8F98] hover:text-white'
            }`}
        >
          Remove Ads
        </button>
      </div>

      {activeImage && (
        <div
          onClick={handleOpenAd}
          className={`w-full h-16 rounded-lg overflow-hidden border mb-2 cursor-pointer ${isLight ? 'border-black/[0.06] bg-zinc-100' : 'border-white/[0.06] bg-[#080809]'
            }`}
        >
          <img
            src={activeImage}
            alt={ad.brand}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className={`text-[11px] font-semibold leading-snug ${isLight ? 'text-zinc-900' : 'text-[#EDEDED]'}`}>
        {ad.headline}
      </div>
      <p className={`text-[10px] mt-1 leading-relaxed line-clamp-2 ${isLight ? 'text-zinc-500' : 'text-[#8A8F98]'}`}>
        {ad.body}
      </p>
      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={handleOpenAd}
          className={`text-[10px] font-semibold hover:underline inline-flex items-center gap-1 ${isLight ? 'text-zinc-900' : 'text-[#EDEDED]'
            }`}
        >
          <span>{ad.cta}</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
        <div className="flex items-center gap-1">
          {adsList.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAdIndex(idx)}
              aria-label={`Show sponsor ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${idx === adIndex % adsList.length
                ? isLight
                  ? 'bg-zinc-900 w-3'
                  : 'bg-white w-3'
                : isLight
                  ? 'bg-zinc-300 w-1.5'
                  : 'bg-white/20 w-1.5'
                }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
