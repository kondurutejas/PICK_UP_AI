'use client';

import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { ProjectSummary } from '@/types';
import { formatRelativeTime } from '@/lib/utils';

export function Dashboard() {
  const { data: session } = useSession();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/projects').then(r => r.json()).then(d => { setProjects(Array.isArray(d) ? d : []); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const totalMissed = projects.reduce((s, p) => s + p.missedUpdates, 0);
  const totalBlocked = projects.reduce((s, p) => s + p.blockedTasks, 0);

  return (
    <div className="min-h-screen">
      {/* ═══ Header ═══ */}
      <header className="glass-elevated sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(225,65%,52%)] to-[hsl(255,60%,58%)] flex items-center justify-center shadow-sm">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
              </svg>
            </div>
            <span className="text-lg font-bold tracking-tight">PickUp AI</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[hsl(var(--primary)/0.1)] flex items-center justify-center text-xs font-semibold text-[hsl(var(--primary))]">
                {(session?.user?.name || 'U').slice(0, 2).toUpperCase()}
              </div>
              <span className="text-sm font-medium">{session?.user?.name}</span>
            </div>
            <button onClick={() => signOut()} className="text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* ═══ Summary strip ═══ */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight mb-1">Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {session?.user?.name?.split(' ')[0] || 'there'}</h2>
          <p className="text-[hsl(var(--muted-foreground))]">
            {totalMissed > 0 ? `${totalMissed} updates waiting across ${projects.length} projects` : `${projects.length} projects, all caught up`}
            {totalBlocked > 0 ? ` · ${totalBlocked} blocked` : ''}
          </p>
        </div>

        {/* ═══ Project grid ═══ */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map(i => <div key={i} className="h-52 skeleton" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map(p => (
              <button key={p.id} onClick={() => router.push(`/project/${p.id}`)}
                className={`glass-interactive text-left rounded-2xl p-6 group ${p.needsAttention ? 'border-[hsl(var(--destructive))]/20' : ''}`}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-base">{p.name}</h3>
                    {p.description && (
                      <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 line-clamp-2">{p.description}</p>
                    )}
                  </div>
                  {p.missedUpdates > 0 && (
                    <span className="badge-primary ml-3 shrink-0">{p.missedUpdates}</span>
                  )}
                </div>

                <div className="space-y-2.5 mb-5">
                  {p.blockedTasks > 0 && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="status-dot blocked" />
                      <span className="text-[hsl(var(--destructive))]">{p.blockedTasks} blocked task{p.blockedTasks > 1 ? 's' : ''}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
                    {p.memberCount} member{p.memberCount !== 1 ? 's' : ''}
                  </div>
                  {p.lastActivity && (
                    <div className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                      {formatRelativeTime(p.lastActivity)}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-[hsl(var(--border))]">
                  <span className={`text-xs font-medium ${p.role === 'OWNER' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>
                    {p.role === 'OWNER' ? 'Owner' : 'Member'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
