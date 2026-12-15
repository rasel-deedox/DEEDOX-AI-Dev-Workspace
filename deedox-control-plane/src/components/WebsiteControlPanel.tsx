'use client';

import React, { useEffect, useState } from 'react';
import { Monitor, Save, Loader2, Palette } from 'lucide-react';
import { useToast } from './ToastProvider';

interface WebsiteControlConfig {
  websiteDefaultTheme: 'light' | 'dark';
  demoThemeMode: 'dark_demo' | 'opposite_theme' | 'sync_theme' | 'force_light';
  announcementEnabled: boolean;
  announcementText: string;
  announcementHref: string;
  heroTitle: string;
  heroSubtitle: string;
  demoVideoUrl: string;
  downloadExeUrl: string;
  contactEmail: string;
}

export function WebsiteControlPanel() {
  const { showToast } = useToast();
  const [cfg, setCfg] = useState<WebsiteControlConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/admin/website-control', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.websiteConfig) setCfg(d.websiteConfig);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/website-control', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      if (res.ok) {
        showToast('Website & Demo Theme settings synced to deedoxbd.cv');
      } else {
        showToast('Failed to save website settings', 'error');
      }
    } catch {
      showToast('Failed to save website settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 text-xs font-mono text-[#8A8F98]">
        Loading Website Control settings...
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#70E000]/10 border border-[#70E000]/30 flex items-center justify-center">
            <Palette className="w-4 h-4 text-[#70E000]" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">
              Public Website &amp; Demo Preview Control (deedoxbd.cv)
            </h2>
            <p className="text-[11px] font-mono text-[#8A8F98]">
              Control default Website Theme, Demo Preview Black/White mode, Banner, Video &amp; Download URLs from one place
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 disabled:opacity-50 flex items-center gap-2"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>Save Website Settings</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            Website Default Theme
          </label>
          <select
            value={cfg.websiteDefaultTheme}
            onChange={(e) =>
              setCfg({ ...cfg, websiteDefaultTheme: e.target.value as 'light' | 'dark' })
            }
            className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white"
          >
            <option value="light">White / Day Mode (Default)</option>
            <option value="dark">Black / Night Mode</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] flex items-center gap-1.5 mb-1.5">
            <Monitor className="w-3 h-3 text-[#70E000]" />
            <span>Demo Preview Theme Policy</span>
          </label>
          <select
            value={cfg.demoThemeMode}
            onChange={(e) =>
              setCfg({
                ...cfg,
                demoThemeMode: e.target.value as 'dark_demo' | 'opposite_theme' | 'sync_theme' | 'force_light',
              })
            }
            className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white"
          >
            <option value="dark_demo">Always Black Demo on White Website (Default)</option>
            <option value="opposite_theme">Opposite Contrast (White Site = Black Demo, Black Site = White Demo)</option>
            <option value="sync_theme">Sync Demo with Website (White=White, Black=Black)</option>
            <option value="force_light">Always White Demo Default</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            Demo Video URL (YouTube)
          </label>
          <input
            type="text"
            value={cfg.demoVideoUrl}
            onChange={(e) => setCfg({ ...cfg, demoVideoUrl: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white"
          />
        </div>

        <div>
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            Contact Email
          </label>
          <input
            type="email"
            value={cfg.contactEmail}
            onChange={(e) => setCfg({ ...cfg, contactEmail: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white"
          />
        </div>

        <div className="md:col-span-2">
          <label className="text-[11px] font-mono text-[#8A8F98] block mb-1.5">
            Windows Installer (.exe) Download URL
          </label>
          <input
            type="text"
            value={cfg.downloadExeUrl}
            onChange={(e) => setCfg({ ...cfg, downloadExeUrl: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white"
          />
        </div>

        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 items-center pt-1">
          <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#030305] border border-white/[0.08] cursor-pointer">
            <span className="text-xs font-semibold text-white">Announcement Banner</span>
            <input
              type="checkbox"
              checked={cfg.announcementEnabled}
              onChange={(e) => setCfg({ ...cfg, announcementEnabled: e.target.checked })}
              className="accent-[#70E000]"
            />
          </label>
          <input
            type="text"
            value={cfg.announcementText}
            onChange={(e) => setCfg({ ...cfg, announcementText: e.target.value })}
            placeholder="Announcement text..."
            className="md:col-span-2 px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-white"
          />
        </div>
      </div>
    </form>
  );
}
