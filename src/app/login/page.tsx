'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await signIn('credentials', { email, password, redirect: false });
    if (result?.error) { setError('Invalid email or password'); setLoading(false); }
    else { router.push('/'); router.refresh(); }
  };

  const loginAs = (e: string) => { setEmail(e); setPassword('password123'); };

  const demoUsers = [
    { name: 'Alex Chen', email: 'alex@demo.com', desc: 'Returning after a week away', avatar: 'AC' },
    { name: 'Jordan Lee', email: 'jordan@demo.com', desc: 'Merged the API fix', avatar: 'JL' },
    { name: 'Sam Rivera', email: 'sam@demo.com', desc: 'New to the project', avatar: 'SR' },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-[420px]">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[hsl(225,65%,52%)] to-[hsl(255,60%,58%)] mb-4 shadow-lg shadow-[hsl(225,65%,52%)]/20">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">PickUp AI</h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">Pick up where you left off</p>
        </div>

        {/* Login card */}
        <div className="glass-elevated rounded-2xl p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-2">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                className="input-glass" placeholder="you@company.com" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-2">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                className="input-glass" placeholder="Enter your password" required />
            </div>
            {error && (
              <div className="glass-subtle rounded-xl px-4 py-3 text-sm text-[hsl(var(--destructive))]">
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                  Signing in...
                </span>
              ) : 'Sign in'}
            </button>
          </form>
        </div>

        {/* Demo accounts */}
        <div className="mt-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px flex-1 bg-[hsl(var(--border))]" />
            <span className="text-xs text-[hsl(var(--muted-foreground))] font-medium uppercase tracking-wider">Demo accounts</span>
            <div className="h-px flex-1 bg-[hsl(var(--border))]" />
          </div>
          <div className="space-y-2">
            {demoUsers.map(u => (
              <button key={u.email} onClick={() => loginAs(u.email)}
                className="glass-interactive w-full text-left rounded-xl px-4 py-3 flex items-center gap-3 group">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[hsl(var(--primary)/0.15)] to-[hsl(var(--primary)/0.05)] flex items-center justify-center text-xs font-semibold text-[hsl(var(--primary))]">
                  {u.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{u.name}</div>
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">{u.desc}</div>
                </div>
                <svg className="w-4 h-4 text-[hsl(var(--muted-foreground))] opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
