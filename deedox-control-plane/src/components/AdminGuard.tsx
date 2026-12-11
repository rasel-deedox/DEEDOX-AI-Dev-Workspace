'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { Sidebar } from './Sidebar';

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'authorized' | 'unauthorized'>('loading');
  const [adminEmail, setAdminEmail] = useState<string>('');

  useEffect(() => {
    const verify = async () => {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        if (res.status === 403) {
          setStatus('unauthorized');
          return;
        }
        if (!res.ok) {
          router.replace('/login');
          return;
        }
        const data = await res.json();
        if (data.authenticated) {
          setAdminEmail(data.email || 'admin@deedox.site');
          setStatus('authorized');
        } else {
          router.replace('/login');
        }
      } catch {
        router.replace('/login');
      }
    };
    verify();
  }, [router]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#030305] flex items-center justify-center text-[#8A8F98] text-xs font-mono gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#70E000]" />
        <span>Verifying Admin Session...</span>
      </div>
    );
  }

  if (status === 'unauthorized') {
    return (
      <div className="min-h-screen bg-[#030305] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-red-500/30 bg-[#0A0A0F] p-6 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-red-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">403 Unauthorized</h1>
          <p className="text-xs text-[#8A8F98]">
            This email is not in the whitelisted super-admin list.
          </p>
          <button
            type="button"
            onClick={() => router.push('/login')}
            className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs font-semibold text-white hover:bg-white/[0.1]"
          >
            Back to Admin Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030305] text-[#EDEDED] flex">
      <Sidebar adminEmail={adminEmail} />
      <main className="flex-1 min-w-0 p-6 lg:p-8 overflow-y-auto">{children}</main>
    </div>
  );
}
