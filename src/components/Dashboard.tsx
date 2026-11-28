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

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚀</span>
            <h1 className="text-xl font-bold">PickUp AI</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground hidden sm:block">{session?.user?.name || session?.user?.email}</span>
            <button onClick={() => signOut()} className="text-sm text-muted-foreground hover:text-foreground transition">Sign out</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-1">Your Projects</h2>
          <p className="text-muted-foreground">{projects.length} project{projects.length !== 1 ? 's' : ''} across your teams</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="h-48 rounded-xl border bg-card animate-pulse" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map(p => (
              <button key={p.id} onClick={() => router.push(`/project/${p.id}`)}
                className={`text-left p-6 rounded-xl border bg-card hover:shadow-lg transition-all duration-200 ${p.needsAttention ? 'border-destructive/30 bg-destructive/5' : 'hover:border-primary/30'}`}>
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-lg">{p.name}</h3>
                  {p.missedUpdates > 0 && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary text-primary-foreground">
                      {p.missedUpdates} new
                    </span>
                  )}
                </div>
                {p.description && <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{p.description}</p>}
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {p.blockedTasks > 0 && <span className="text-destructive">⚠️ {p.blockedTasks} blocked</span>}
                  <span>👥 {p.memberCount}</span>
                  {p.lastActivity && <span>🕐 {formatRelativeTime(p.lastActivity)}</span>}
                </div>
                <div className="mt-4 pt-3 border-t">
                  <span className={`text-xs font-medium ${p.role === 'OWNER' ? 'text-primary' : 'text-muted-foreground'}`}>
                    {p.role === 'OWNER' ? '👑 Owner' : '🧑‍💻 Member'}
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
