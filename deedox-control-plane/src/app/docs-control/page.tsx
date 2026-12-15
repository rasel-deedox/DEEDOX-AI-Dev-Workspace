'use client';

import React, { useEffect, useState } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { WebsiteControlPanel } from '@/components/WebsiteControlPanel';
import { useToast } from '@/components/ToastProvider';
import type { DocsContentConfig, GlobalFlags } from '@/lib/types';
import { Save, Globe, Calendar, Plus, Trash2 } from 'lucide-react';

export default function DocsControlPage() {
  const { showToast } = useToast();
  const [flags, setFlags] = useState<GlobalFlags | null>(null);
  const [docsConfig, setDocsConfig] = useState<DocsContentConfig | null>(null);

  useEffect(() => {
    fetch('/api/admin/docs-control', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setFlags(d.flags);
        setDocsConfig(d.docsConfig);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!flags || !docsConfig) return;
    const res = await fetch('/api/admin/docs-control', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flags, docsConfig }),
    });
    if (res.ok) showToast('Saved & Synced');
  };

  if (!flags || !docsConfig) {
    return (
      <AdminGuard>
        <div className="text-xs text-[#8A8F98] font-mono">Loading /docs configuration...</div>
      </AdminGuard>
    );
  }

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">/docs Visibility &amp; Pitch Control</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Control public documentation visibility, judging schedule window, plan breakdowns, KPIs, and roadmap
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save &amp; Broadcast</span>
          </button>
        </div>

        {/* Unified Website & Demo Theme Control */}
        <WebsiteControlPanel />

        {/* Public Visibility & Judging Schedule */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#70E000]" />
              <span className="text-xs font-bold text-white">Public /docs Visibility &amp; Judging Schedule</span>
            </div>
            <StatusBadge status={flags.docsPublicVisible ? 'LIVE' : 'PAUSED'} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#030305] border border-white/[0.08] cursor-pointer">
              <span className="text-xs font-semibold text-white">/docs Public Visible</span>
              <input
                type="checkbox"
                checked={flags.docsPublicVisible}
                onChange={(e) => setFlags({ ...flags, docsPublicVisible: e.target.checked })}
                className="accent-[#70E000]"
              />
            </label>

            <div>
              <label className="text-[11px] font-mono text-[#8A8F98] flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3" />
                <span>Judging Start (Optional)</span>
              </label>
              <input
                type="datetime-local"
                value={flags.docsScheduleStart || ''}
                onChange={(e) => setFlags({ ...flags, docsScheduleStart: e.target.value || null })}
                className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono text-[#8A8F98] flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3" />
                <span>Judging End (Optional)</span>
              </label>
              <input
                type="datetime-local"
                value={flags.docsScheduleEnd || ''}
                onChange={(e) => setFlags({ ...flags, docsScheduleEnd: e.target.value || null })}
                className="w-full px-3 py-2 rounded-xl bg-[#030305] border border-white/[0.08] text-xs font-mono text-white outline-none"
              />
            </div>
          </div>
        </div>

        {/* Plan Comparison Docs Editor */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['freeFeatures', 'proFeatures', 'teamFeatures'] as const).map((key) => (
            <div key={key} className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
              <div className="text-xs font-bold uppercase text-white">
                {key === 'freeFeatures' ? 'Free Plan Docs' : key === 'proFeatures' ? 'Pro Plan Docs' : 'Team Plan Docs'}
              </div>
              <textarea
                rows={6}
                value={docsConfig.planComparisonDocs[key].join('\n')}
                onChange={(e) =>
                  setDocsConfig({
                    ...docsConfig,
                    planComparisonDocs: {
                      ...docsConfig.planComparisonDocs,
                      [key]: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                    },
                  })
                }
                className="w-full p-3 rounded-xl bg-[#030305] border border-white/[0.08] text-xs text-[#EDEDED] outline-none"
              />
            </div>
          ))}
        </div>

        {/* KPI Metrics & Team Members */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">KPI Metrics</span>
              <button
                type="button"
                onClick={() =>
                  setDocsConfig({
                    ...docsConfig,
                    kpiMetrics: [...docsConfig.kpiMetrics, { label: 'New Metric', value: '0' }],
                  })
                }
                className="text-xs text-[#70E000] inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            <div className="space-y-2">
              {docsConfig.kpiMetrics.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) => {
                      const next = [...docsConfig.kpiMetrics];
                      next[i] = { ...m, label: e.target.value };
                      setDocsConfig({ ...docsConfig, kpiMetrics: next });
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#030305] border border-white/[0.08] text-xs text-white"
                  />
                  <input
                    type="text"
                    value={m.value}
                    onChange={(e) => {
                      const next = [...docsConfig.kpiMetrics];
                      next[i] = { ...m, value: e.target.value };
                      setDocsConfig({ ...docsConfig, kpiMetrics: next });
                    }}
                    className="w-32 px-2.5 py-1.5 rounded-lg bg-[#030305] border border-white/[0.08] text-xs font-mono text-[#70E000]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDocsConfig({
                        ...docsConfig,
                        kpiMetrics: docsConfig.kpiMetrics.filter((_, idx) => idx !== i),
                      })
                    }
                    className="p-1.5 text-[#8A8F98] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Team Members</span>
              <button
                type="button"
                onClick={() =>
                  setDocsConfig({
                    ...docsConfig,
                    teamMembers: [
                      ...docsConfig.teamMembers,
                      { id: `tm-${Date.now()}`, name: 'Member', role: 'Engineer', email: 'team@deedox.site', avatarUrl: '' },
                    ],
                  })
                }
                className="text-xs text-[#70E000] inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            <div className="space-y-2">
              {docsConfig.teamMembers.map((tm, i) => (
                <div key={tm.id} className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={tm.name}
                    onChange={(e) => {
                      const next = [...docsConfig.teamMembers];
                      next[i] = { ...tm, name: e.target.value };
                      setDocsConfig({ ...docsConfig, teamMembers: next });
                    }}
                    placeholder="Name"
                    className="px-2.5 py-1.5 rounded-lg bg-[#030305] border border-white/[0.08] text-xs text-white"
                  />
                  <input
                    type="text"
                    value={tm.role}
                    onChange={(e) => {
                      const next = [...docsConfig.teamMembers];
                      next[i] = { ...tm, role: e.target.value };
                      setDocsConfig({ ...docsConfig, teamMembers: next });
                    }}
                    placeholder="Role"
                    className="px-2.5 py-1.5 rounded-lg bg-[#030305] border border-white/[0.08] text-xs text-white"
                  />
                  <input
                    type="text"
                    value={tm.email}
                    onChange={(e) => {
                      const next = [...docsConfig.teamMembers];
                      next[i] = { ...tm, email: e.target.value };
                      setDocsConfig({ ...docsConfig, teamMembers: next });
                    }}
                    placeholder="Email"
                    className="px-2.5 py-1.5 rounded-lg bg-[#030305] border border-white/[0.08] text-xs font-mono text-[#8A8F98]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminGuard>
  );
}
