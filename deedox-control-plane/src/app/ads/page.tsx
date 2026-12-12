'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { AdPreviewCard } from '@/components/AdPreviewCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { AdCampaign, AdDisplaySettings, AdPlacementZone } from '@/lib/types';
import {
  deleteAdFromFirestore,
  saveAdSettingsToFirestore,
  saveAdToFirestore,
  subscribeToAdSettingsAdmin,
  subscribeToLiveAdsAdmin,
  syncGlobalFlagsToFirestore,
} from '@/lib/firebaseClient';
import { Upload, Plus, Trash2, Power, Save, Wifi, Sliders, AlertTriangle } from 'lucide-react';

const PLACEMENT_OPTIONS: Array<{ id: AdPlacementZone; label: string; group: string }> = [
  { id: 'desktop_header', label: 'Top Header Bar', group: 'Desktop' },
  { id: 'desktop_footer', label: 'Bottom Footer Bar', group: 'Desktop' },
  { id: 'desktop_sidebar', label: 'Sidebar Card', group: 'Desktop' },
  { id: 'desktop_marketplace', label: 'Marketplace Banner', group: 'Desktop' },
  { id: 'website_hero', label: 'Website Hero/Top Promo', group: 'Website' },
  { id: 'website_footer', label: 'Website Footer/Inline Promo', group: 'Website' },
];

const EMPTY_AD: Partial<AdCampaign> = {
  title: '',
  body: '',
  description: '',
  imageUrl: '',
  thumbnailUrl: '',
  badgeText: 'SPONSORED',
  format: 'text_card',
  ctaLabel: 'Explore Now',
  ctaText: 'Explore Now',
  targetUrl: 'https://deedoxstudio.com',
  zone: 'desktop_header',
  placements: ['desktop_header', 'desktop_footer', 'website_footer'],
  priority: 1,
  active: true,
};

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdsPage() {
  const { showToast } = useToast();
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [draft, setDraft] = useState<Partial<AdCampaign>>(EMPTY_AD);
  const [uploading, setUploading] = useState(false);
  const [thumbBroken, setThumbBroken] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [displaySettings, setDisplaySettings] = useState<AdDisplaySettings>({
    globalAdsEnabled: true,
    hideForProUsers: true,
    maxAdsPerPage: 2,
    scrollAdLimit: 5,
    autoRotateSeconds: 6,
  });

  const loadFallbackAds = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/ads?all=1', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAds((prev) => (prev.length === 0 ? data.ads || [] : prev));
      }
    } catch {}
  }, []);

  useEffect(() => {
    void loadFallbackAds();
    const unsubAds = subscribeToLiveAdsAdmin(
      (liveList) => {
        setAds(liveList);
      },
      (connected) => {
        setFirestoreConnected(connected);
      }
    );
    const unsubSettings = subscribeToAdSettingsAdmin((s) => {
      setDisplaySettings(s);
    });
    return () => {
      unsubAds();
      unsubSettings();
    };
  }, [loadFallbackAds]);

  useEffect(() => {
    setThumbBroken(false);
  }, [draft.imageUrl, draft.thumbnailUrl]);

  const handleSaveDisplayRules = async () => {
    try {
      await saveAdSettingsToFirestore(displaySettings);
      await syncGlobalFlagsToFirestore({ contextualAdsEnabled: displaySettings.globalAdsEnabled });
      showToast('Display Rules Saved & Synced to Firestore');
    } catch (err: any) {
      showToast(err?.message || 'Connect Google Admin to save rules', 'error');
    }
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
      const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
      if (cloudName && uploadPreset) {
        const form = new FormData();
        form.append('file', file);
        form.append('upload_preset', uploadPreset);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: 'POST',
          body: form,
        });
        if (res.ok) {
          const json = await res.json();
          setDraft((prev) => ({ ...prev, imageUrl: json.secure_url, thumbnailUrl: json.secure_url }));
          showToast('Image uploaded to Cloudinary');
          setUploading(false);
          return;
        }
      }

      const dataUrl = await compressImageToDataUrl(file);
      setDraft((prev) => ({ ...prev, imageUrl: dataUrl, thumbnailUrl: dataUrl }));
      showToast('Image compressed & attached');
    } catch {
      showToast('Image upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const togglePlacement = (zone: AdPlacementZone) => {
    const current = draft.placements || [];
    const next = current.includes(zone) ? current.filter((z) => z !== zone) : [...current, zone];
    setDraft({
      ...draft,
      placements: next,
      zone: next[0] || 'desktop_header',
    });
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = draft.id || `ad-${Date.now()}`;
    const placements =
      draft.placements && draft.placements.length > 0
        ? draft.placements
        : [draft.zone || 'desktop_header'];
    const img = (draft.thumbnailUrl || draft.imageUrl || '').trim();
    const desc = (draft.description || draft.body || '').trim();
    const cta = (draft.ctaText || draft.ctaLabel || 'Explore Now').trim();

    const fullAd: AdCampaign = {
      id,
      title: (draft.title || 'Sponsored').trim(),
      body: desc,
      description: desc,
      imageUrl: img,
      thumbnailUrl: img,
      badgeText: (draft.badgeText || 'SPONSORED').trim().toUpperCase(),
      format: draft.format || 'text_card',
      ctaLabel: cta,
      ctaText: cta,
      targetUrl: (draft.targetUrl || 'https://deedoxstudio.com').trim(),
      zone: placements[0],
      placement: placements[0],
      placements,
      priority: Number(draft.priority || 1),
      active: draft.active !== false,
      impressions: draft.impressions || 0,
      clicks: draft.clicks || 0,
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveAdToFirestore(fullAd);
      await fetch('/api/v1/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullAd),
      }).catch(() => {});
      setDraft(EMPTY_AD);
      showToast('Campaign Saved & Synced to Firestore');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save campaign to Firestore', 'error');
    }
  };

  const handleToggle = async (ad: AdCampaign) => {
    const updated: AdCampaign = { ...ad, active: !ad.active, updatedAt: new Date().toISOString() };
    try {
      await saveAdToFirestore(updated);
      await fetch('/api/v1/ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ad.id, active: updated.active }),
      }).catch(() => {});
      showToast(updated.active ? 'Campaign Activated' : 'Campaign Paused');
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle campaign', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdFromFirestore(id);
      await fetch(`/api/v1/ads?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      showToast('Campaign deleted from Firestore');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete campaign', 'error');
    }
  };

  const activeCount = ads.filter((a) => a.active !== false).length;
  const previewThumb = (draft.thumbnailUrl || draft.imageUrl || '').trim();

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Promotional &amp; Ad Control Center</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Real-time Firestore campaigns synced across DEEDOX Desktop Software and Public Website
            </p>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-mono inline-flex items-center gap-2 ${
              firestoreConnected
                ? 'bg-[#70E000]/10 border-[#70E000]/30 text-[#70E000]'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>
              {firestoreConnected
                ? `Connected to Firestore | ${activeCount} Active Campaigns`
                : 'Local Fallback (Connect Google Admin for Firestore)'}
            </span>
          </div>
        </div>

        {/* Display & Scroll Rules Control Bar */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#70E000]" />
              <div>
                <div className="text-xs font-bold text-white">Display &amp; Scroll Rules (system_config/ad_settings)</div>
                <div className="text-[11px] text-[#8A8F98]">
                  Controls simultaneous ads per view, carousel pool size, and auto-scroll timing
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveDisplayRules()}
              className="px-3.5 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Display Rules</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() =>
                setDisplaySettings((prev) => ({ ...prev, globalAdsEnabled: !prev.globalAdsEnabled }))
              }
              className={`px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all ${
                displaySettings.globalAdsEnabled
                  ? 'border-[#70E000]/45 bg-[#70E000]/10 text-[#70E000]'
                  : 'border-white/[0.08] bg-[#030305] text-[#8A8F98]'
              }`}
            >
              <div className="text-[10px] font-mono uppercase opacity-80">Master Ads</div>
              <div>{displaySettings.globalAdsEnabled ? 'ON (Active)' : 'OFF (Paused)'}</div>
            </button>

            <button
              type="button"
              onClick={() =>
                setDisplaySettings((prev) => ({ ...prev, hideForProUsers: !prev.hideForProUsers }))
              }
              className={`px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all ${
                displaySettings.hideForProUsers
                  ? 'border-[#70E000]/45 bg-[#70E000]/10 text-[#70E000]'
                  : 'border-white/[0.08] bg-[#030305] text-[#8A8F98]'
              }`}
            >
              <div className="text-[10px] font-mono uppercase opacity-80">Hide For PRO</div>
              <div>{displaySettings.hideForProUsers ? 'ON (Ad-Free PRO)' : 'OFF (Show All)'}</div>
            </button>

            <div className="px-3 py-2 rounded-xl border border-white/[0.08] bg-[#030305]">
              <label className="text-[10px] font-mono uppercase text-[#8A8F98] block">
                Ads Per Page (1-6)
              </label>
              <select
                value={displaySettings.maxAdsPerPage}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, maxAdsPerPage: Number(e.target.value) }))
                }
                className="w-full bg-transparent text-xs font-bold text-white outline-none mt-0.5"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n} className="bg-[#0A0A0F]">
                    {n} {n === 1 ? 'Ad' : 'Ads'}
                  </option>
                ))}
              </select>
            </div>

            <div className="px-3 py-2 rounded-xl border border-white/[0.08] bg-[#030305]">
              <label className="text-[10px] font-mono uppercase text-[#8A8F98] block">
                Scroll Pool Limit
              </label>
              <select
                value={displaySettings.scrollAdLimit}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, scrollAdLimit: Number(e.target.value) }))
                }
                className="w-full bg-transparent text-xs font-bold text-white outline-none mt-0.5"
              >
                {[1, 2, 3, 5, 8, 10, 15].map((n) => (
                  <option key={n} value={n} className="bg-[#0A0A0F]">
                    Up to {n} Ads
                  </option>
                ))}
              </select>
            </div>

            <div className="px-3 py-2 rounded-xl border border-white/[0.08] bg-[#030305]">
              <label className="text-[10px] font-mono uppercase text-[#8A8F98] block">
                Auto-Scroll Speed
              </label>
              <select
                value={displaySettings.autoRotateSeconds}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, autoRotateSeconds: Number(e.target.value) }))
                }
                className="w-full bg-transparent text-xs font-bold text-white outline-none mt-0.5"
              >
                <option value={0} className="bg-[#0A0A0F]">Manual Scroll</option>
                <option value={4} className="bg-[#0A0A0F]">Every 4s</option>
                <option value={6} className="bg-[#0A0A0F]">Every 6s</option>
                <option value={10} className="bg-[#0A0A0F]">Every 10s</option>
              </select>
            </div>
          </div>
        </div>

        {/* Two-Column Builder + Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAd}
            className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
              {draft.id ? 'Edit Promotional Campaign' : 'Create Promotional Campaign'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={draft.title || ''}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Headline Title"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              />
              <input
                type="text"
                value={draft.badgeText || ''}
                onChange={(e) => setDraft({ ...draft, badgeText: e.target.value })}
                placeholder="Badge (SPONSORED)"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white uppercase outline-none"
              />
            </div>

            <textarea
              rows={2}
              required
              value={draft.description ?? draft.body ?? ''}
              onChange={(e) => setDraft({ ...draft, body: e.target.value, description: e.target.value })}
              placeholder="Short description / promo subtitle..."
              className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
            />

            {/* Thumbnail URL + Live Thumbnail Preview */}
            <div className="space-y-2">
              <label className="text-[11px] font-mono text-[#8A8F98] block">
                Thumbnail Image URL (Instant Preview) or Upload
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft.thumbnailUrl ?? draft.imageUrl ?? ''}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value, thumbnailUrl: e.target.value })}
                  placeholder="https://... image URL"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
                />
                <label className="px-3.5 py-2 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#70E000]" />
                  <span>{uploading ? 'Compressing...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f);
                    }}
                  />
                </label>
              </div>
              {previewThumb && (
                <div className="p-2.5 rounded-xl bg-[#030305] border border-white/[0.06] flex items-center gap-3">
                  {!thumbBroken ? (
                    <img
                      src={previewThumb}
                      alt="Thumbnail Preview"
                      onError={() => setThumbBroken(true)}
                      className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    </div>
                  )}
                  <div className="text-[11px] text-[#8A8F98] truncate">
                    {thumbBroken ? 'Warning: Image URL failed to load preview' : 'Thumbnail preview loaded'}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={draft.ctaText ?? draft.ctaLabel ?? ''}
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value, ctaText: e.target.value })}
                placeholder="CTA Button Label"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              />
              <input
                type="text"
                value={draft.targetUrl || ''}
                onChange={(e) => setDraft({ ...draft, targetUrl: e.target.value })}
                placeholder="Target URL (https://...)"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
              />
              <input
                type="number"
                min={1}
                value={draft.priority ?? 1}
                onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
                placeholder="Priority (1, 2...)"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
              />
            </div>

            {/* Multi-Target Placement Checkboxes */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[#8A8F98]">
                Placements (Desktop Software &amp; Public Website)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PLACEMENT_OPTIONS.map((opt) => {
                  const checked = (draft.placements || []).includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] flex items-center gap-2 cursor-pointer transition-all ${
                        checked
                          ? 'border-[#70E000]/45 bg-[#70E000]/10 text-white'
                          : 'border-white/[0.08] bg-[#030305] text-[#8A8F98]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlacement(opt.id)}
                        className="accent-[#70E000]"
                      />
                      <span className="truncate">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs text-[#EDEDED] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.active !== false}
                  onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                  className="accent-[#70E000]"
                />
                <span>Active Campaign</span>
              </label>

              <div className="flex gap-2">
                {draft.id && (
                  <button
                    type="button"
                    onClick={() => setDraft(EMPTY_AD)}
                    className="px-3 py-2 rounded-xl border border-white/[0.08] text-xs text-[#8A8F98] hover:text-white"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{draft.id ? 'Update Campaign' : 'Publish Campaign'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Live Desktop Preview */}
          <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
                Live Preview Card
              </span>
              <StatusBadge status={draft.active !== false ? 'LIVE' : 'PAUSED'} />
            </div>
            <div className="p-4 rounded-xl bg-[#030305] border border-white/[0.06]">
              <AdPreviewCard ad={draft} />
            </div>
            <p className="text-[11px] text-[#8A8F98]">
              Changes sync instantly to Firestore `ads` and update the Desktop Software and Public Website without redeploying.
            </p>
          </div>
        </div>

        {/* Campaigns Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
            <span className="text-xs font-bold text-white">All Promotional Campaigns ({ads.length})</span>
            <span className="text-[11px] font-mono text-[#8A8F98]">Sorted by Priority</span>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {ads.map((ad) => (
              <div key={ad.id} className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]">
                <div className="flex items-center gap-3 min-w-0">
                  {(ad.thumbnailUrl || ad.imageUrl) && (
                    <img
                      src={ad.thumbnailUrl || ad.imageUrl}
                      alt={ad.title}
                      className="w-14 h-10 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">{ad.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-[#8A8F98]">
                        P{ad.priority}
                      </span>
                      <StatusBadge status={ad.active ? 'ACTIVE' : 'PAUSED'} />
                    </div>
                    <div className="text-[11px] text-[#8A8F98] truncate max-w-md">
                      {ad.description || ad.body}
                    </div>
                    <div className="text-[10px] font-mono text-[#686870] mt-0.5">
                      Placements: {(ad.placements || [ad.zone]).join(', ')} | Clicks: {ad.clicks || 0}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft(ad)}
                    className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-[11px] text-[#EDEDED] hover:bg-white/[0.06]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggle(ad)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] inline-flex items-center gap-1 ${
                      ad.active
                        ? 'border-[#70E000]/35 text-[#70E000]'
                        : 'border-white/[0.08] text-[#8A8F98]'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    <span>{ad.active ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(ad.id)}
                    className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
