'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Cpu,
  Clock,
  Users,
  Megaphone,
  Store,
  FileText,
  LogOut,
  ShieldCheck,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/api-gateway', label: 'API Gateway', icon: Cpu },
  { href: '/quotas', label: 'Time Quotas', icon: Clock },
  { href: '/users', label: 'Users & Plans', icon: Users },
  { href: '/ads', label: 'Ad Manager', icon: Megaphone },
  { href: '/marketplace', label: 'Marketplace', icon: Store },
  { href: '/docs-control', label: 'Website & /docs Control', icon: FileText },
];

export function Sidebar({ adminEmail }: { adminEmail?: string }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    router.push('/login');
  };

  return (
    <aside className="w-64 shrink-0 border-r border-white/[0.08] bg-[#0A0A0F] flex flex-col justify-between min-h-screen">
      <div>
        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#70E000]/15 border border-[#70E000]/35 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-[#70E000]" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-tight text-white">DEEDOX Control Plane</div>
              <div className="text-[10px] font-mono text-[#8A8F98]">Admin Operations</div>
            </div>
          </div>
        </div>

        {/* 7-Item Navigation */}
        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#70E000]/10 text-[#70E000] border border-[#70E000]/30 font-semibold'
                    : 'text-[#8A8F98] hover:text-[#EDEDED] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* System Health & Admin Footer */}
      <div className="p-4 border-t border-white/[0.08] space-y-3">
        <div className="p-2.5 rounded-xl bg-[#030305] border border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#70E000] animate-pulse" />
            <span className="text-[11px] font-mono text-[#EDEDED]">Gateway Online</span>
          </div>
          <span className="text-[10px] font-mono text-[#8A8F98]">v1.0</span>
        </div>

        {adminEmail && (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-mono text-[#8A8F98] truncate">{adminEmail}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="p-1.5 rounded-lg text-[#8A8F98] hover:text-white hover:bg-white/[0.06] transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
