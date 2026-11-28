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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary mb-2">🚀 PickUp AI</h1>
          <p className="text-muted-foreground">Where did I leave off?</p>
        </div>
        <div className="bg-card rounded-xl shadow-lg p-8 border">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none" placeholder="you@example.com" required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary outline-none" placeholder="••••••••" required />
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 disabled:opacity-50 transition">
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="mt-6 pt-6 border-t">
            <p className="text-xs text-muted-foreground mb-3 text-center">🎭 Demo Mode — Click to sign in as:</p>
            <div className="space-y-2">
              {[
                { name: 'Alex Chen', email: 'alex@demo.com', desc: 'Developer returning after a week' },
                { name: 'Jordan Lee', email: 'jordan@demo.com', desc: 'Teammate who merged the fix' },
                { name: 'Sam Rivera', email: 'sam@demo.com', desc: 'New teammate joining the project' },
              ].map(u => (
                <button key={u.email} onClick={() => loginAs(u.email)}
                  className="w-full text-left px-3 py-2 rounded-lg border hover:bg-accent transition text-sm">
                  <span className="font-medium">{u.name}</span>
                  <span className="text-muted-foreground ml-2">— {u.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
