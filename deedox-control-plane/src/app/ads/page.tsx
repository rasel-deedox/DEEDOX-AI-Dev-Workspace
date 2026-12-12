'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { AdPreviewCard } from '@/components/AdPreviewCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { AdCampaign, AdPlacementZone } from '@/lib/types';
import { deleteAdFromFirestore, saveAdToFirestore, subscribeToLiveAdsAdmin } from '@/lib/firebaseClient';
import { Upload, Plus, Trash2, Power } from 'lucide-react';

const EMPTY_AD: Partial<AdCampaign> = {
  title: '',
  body: '',
  imageUrl: '',
  format: 'text_card',
  ctaLabel: 'Visit DEEDOX Studio',
  targetUrl: 'https://deedoxstudio.com',
  zone: 'sidebar',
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

  const loadAds = useCallback(async () => {
    const res = await fetch('/api/v1/ads?all=1', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setAds(data.ads || []);
    }
  }, []);

  useEffect(() => {
    loadAds();
    const unsub = subscribeToLiveAdsAdmin((liveList) => {
      if (liveList.length > 0) setAds(liveList);
    });
    return () => unsub();
  }, [loadAds]);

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
          setDraft((prev) => ({ ...prev, imageUrl: json.secure_url }));
          showToast('Image uploaded to Cloudinary');
          setUploading(false);
          return;
        }
      }

      const dataUrl = await compressImageToDataUrl(file);
      setDraft((prev) => ({ ...prev, imageUrl: dataUrl }));
      showToast('Image compressed & attached');
    } catch {
      showToast('Image upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = draft.id || `ad-${Date.now()}`;
    const fullAd: AdCampaign = {
      id,
      title: draft.title || 'Sponsored',
      body: draft.body || '',
      imageUrl: draft.imageUrl || '',
      format: draft.format || 'text_card',
      ctaLabel: draft.ctaLabel || 'Learn More',
      targetUrl: draft.targetUrl || 'https://deedoxstudio.com',
      zone: draft.zone || 'sidebar',
      priority: draft.priority || 1,
      active: draft.active !== false,
      impressions: draft.impressions || 0,
      clicks: draft.clicks || 0,
      updatedAt: new Date().toISOString(),
    };
    const res = await fetch('/api/v1/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fullAd),
    });
    await saveAdToFirestore(fullAd).catch(() => {});
    if (res.ok) {
      setDraft(EMPTY_AD);
      await loadAds();
      showToast('Saved & Synced to Firestore');
    }
  };

  const handleToggle = async (ad: AdCampaign) => {
    const updated = { ...ad, active: !ad.active, updatedAt: new Date().toISOString() };
    await fetch('/api/v1/ads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ad.id, active: !ad.active }),
    });
    await saveAdToFirestore(updated).catch(() => {});
    await loadAds();
    showToast('Saved & Synced');
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/v1/ads?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await deleteAdFromFirestore(id).catch(() => {});
    await loadAds();
    showToast('Ad deleted');
  };

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-white">Visual Advertisement Manager</h1>
          <p className="text-xs text-[#8A8F98] mt-0.5">
            Create sponsor cards and image banners with live desktop Liquid Glass preview
          </p>
        </div>

        {/* Two-Column Builder + Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveAd}
            className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
              {draft.id ? 'Edit Ad Campaign' : 'Create Ad Campaign'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={draft.title || ''}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Ad Title (e.g. DEEDOX Studio)"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              />
              <select
                value={draft.format || 'text_card'}
                onChange={(e) =>
                  setDraft({ ...draft, format: e.target.value as 'text_card' | 'image_banner' })
                }
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              >
                <option value="text_card">Compact Card (Text + Thumbnail)</option>
                <option value="image_banner">Visual Banner (Full Image + CTA)</option>
              </select>
            </div>

            <textarea
              rows={2}
              required
              value={draft.body || ''}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              placeholder="Short body copy..."
              className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
            />

            {/* Image Upload OR Direct URL */}
            <div className="space-y-2">
              <label className="text-[11px] font-mono text-[#8A8F98] block">
                Image Attachment (Upload PNG/JPG/WEBP or Direct URL)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft.imageUrl || ''}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                  placeholder="https://... or upload a file"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
                />
                <label className="px-3.5 py-2 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-white cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#70E000]" />
                  <span>{uploading ? 'Compressing...' : 'Upload Image'}</span>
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={draft.ctaLabel || ''}
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
                placeholder="CTA Button Label"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              />
              <input
                type="text"
                value={draft.targetUrl || ''}
                onChange={(e) => setDraft({ ...draft, targetUrl: e.target.value })}
                placeholder="Target URL"
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
              />
              <select
                value={draft.zone || 'sidebar'}
                onChange={(e) =>
                  setDraft({ ...draft, zone: e.target.value as AdPlacementZone })
                }
                className="px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white outline-none"
              >
                <option value="header">Placement: Header Bar</option>
                <option value="footer">Placement: Footer Bar</option>
                <option value="sidebar">Placement: Sidebar Slot</option>
                <option value="marketplace">Placement: Marketplace Banner</option>
                <option value="roundtable">Placement: Roundtable Ticker</option>
              </select>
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

          {/* Right Column: Live Desktop Preview */}
          <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8A8F98]">
                Live Desktop Preview
              </span>
              <StatusBadge status={draft.active !== false ? 'LIVE' : 'PAUSED'} />
            </div>
            <div className="p-4 rounded-xl bg-[#030305] border border-white/[0.06]">
              <AdPreviewCard ad={draft} />
            </div>
          </div>
        </div>

        {/* Campaigns List */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] divide-y divide-white/[0.06]">
          {ads.map((ad) => (
            <div key={ad.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {ad.imageUrl && (
                  <img
                    src={ad.imageUrl}
                    alt={ad.title}
                    className="w-14 h-10 rounded-lg object-cover border border-white/[0.08] shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white truncate">{ad.title}</span>
                    <StatusBadge status={ad.active ? 'LIVE' : 'PAUSED'} />
                    <span className="text-[10px] font-mono text-[#8A8F98]">{ad.zone}</span>
                  </div>
                  <p className="text-[11px] text-[#8A8F98] truncate max-w-xl">{ad.body}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(ad)}
                  className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs text-[#EDEDED] hover:bg-white/[0.06]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggle(ad)}
                  className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-[#70E000]"
                  title="Toggle Active"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(ad.id)}
                  className="p-1.5 rounded-lg border border-white/[0.08] text-[#8A8F98] hover:text-red-400"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminGuard>
  );
}
