'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AdminGuard } from '@/components/AdminGuard';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/components/ToastProvider';
import type { MarketplaceCatalogItem } from '@/lib/types';
import { RefreshCw, Search } from 'lucide-react';

export default function MarketplaceControlPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<MarketplaceCatalogItem[]>([]);
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);

  const loadCatalog = useCallback(async () => {
    const res = await fetch('/api/v1/marketplace/catalog', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const handleForceSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/v1/marketplace/sync', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setItems(data.items || []);
        showToast(`Synced ${data.totalCount} catalog items`);
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleTier = async (item: MarketplaceCatalogItem) => {
    const nextTier = item.tier === 'pro' ? 'free' : 'pro';
    const res = await fetch('/api/v1/marketplace/sync', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, tier: nextTier }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      showToast('Saved & Synced');
    }
  };

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <AdminGuard>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Marketplace Catalog Controller</h1>
            <p className="text-xs text-[#8A8F98] mt-0.5">
              Crawl aitmpl.com Skills, MCP Tools, and Agents and assign Free vs. Pro tier gating
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={handleForceSync}
            className="px-4 py-2 rounded-xl bg-[#70E000] text-[#030305] text-xs font-bold hover:brightness-110 flex items-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing aitmpl.com...' : 'Force Re-Sync from aitmpl.com'}</span>
          </button>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter skills, MCP tools, agents..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0A0A0F] border border-white/[0.08] text-xs text-white outline-none"
          />
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0F] overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.06] text-[10px] font-mono uppercase text-[#8A8F98]">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3 text-right">Toggle Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{item.title}</div>
                    <div className="text-[11px] text-[#8A8F98] truncate max-w-md">{item.description}</div>
                  </td>
                  <td className="px-4 py-3 font-mono uppercase text-[#8A8F98]">{item.type}</td>
                  <td className="px-4 py-3 text-[#EDEDED]">{item.category}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.tier} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleTier(item)}
                      className="px-3 py-1 rounded-lg border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-mono font-semibold text-white"
                    >
                      Set {item.tier === 'pro' ? 'FREE' : 'PRO'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminGuard>
  );
}
