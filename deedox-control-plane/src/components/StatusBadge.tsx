import React from 'react';

type BadgeVariant =
  | 'HEALTHY'
  | 'COOLDOWN'
  | 'RATE_LIMITED'
  | 'EXHAUSTED'
  | 'DISABLED'
  | 'PRO'
  | 'FREE'
  | 'TEAM'
  | 'ACTIVE'
  | 'BANNED'
  | 'LIVE'
  | 'PAUSED';

const STYLE_MAP: Record<BadgeVariant, string> = {
  HEALTHY: 'bg-[#70E000]/10 text-[#70E000] border-[#70E000]/30',
  LIVE: 'bg-[#70E000]/10 text-[#70E000] border-[#70E000]/30',
  ACTIVE: 'bg-[#70E000]/10 text-[#70E000] border-[#70E000]/30',
  COOLDOWN: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  RATE_LIMITED: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  EXHAUSTED: 'bg-red-500/10 text-red-400 border-red-500/30',
  BANNED: 'bg-red-500/10 text-red-400 border-red-500/30',
  DISABLED: 'bg-white/[0.04] text-[#8A8F98] border-white/[0.08]',
  PAUSED: 'bg-white/[0.04] text-[#8A8F98] border-white/[0.08]',
  PRO: 'bg-[#6B3CFF]/15 text-[#A98BFF] border-[#6B3CFF]/35',
  TEAM: 'bg-[#6B3CFF]/20 text-white border-[#6B3CFF]/45',
  FREE: 'bg-white/[0.06] text-[#EDEDED] border-white/[0.12]',
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toUpperCase() as BadgeVariant;
  const cls = STYLE_MAP[key] || 'bg-white/[0.05] text-[#8A8F98] border-white/[0.08]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase tracking-wider ${cls}`}>
      {status.toUpperCase()}
    </span>
  );
}
