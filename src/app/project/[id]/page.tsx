'use client';

import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { TimelineEventWithUser, CatchupSummary, ChatMsg, Citation, HandoffBrief } from '@/types';
import { formatRelativeTime, getEventIcon, getEventLabel } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

type Tab = 'timeline' | 'tasks' | 'decisions' | 'chat' | 'handoff';

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('timeline');
  const [events, setEvents] = useState<TimelineEventWithUser[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [catchup, setCatchup] = useState<CatchupSummary | null>(null);
  const [handoff, setHandoff] = useState<HandoffBrief | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [catchupLoading, setCatchupLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [projectName, setProjectName] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/projects/${id}/timeline`).then(r => r.json()),
      fetch(`/api/projects/${id}/tasks`).then(r => r.json()),
      fetch(`/api/projects/${id}/decisions`).then(r => r.json()),
      fetch('/api/projects').then(r => r.json()),
    ]).then(([ev, tk, dc, pj]) => {
      setEvents(Array.isArray(ev) ? ev : []);
      setTasks(Array.isArray(tk) ? tk : []);
      setDecisions(Array.isArray(dc) ? dc : []);
      const p = (pj || []).find((x: any) => x.id === id);
      if (p) setProjectName(p.name);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  const doCatchup = async () => {
    setCatchupLoading(true);
    try {
      const d = await fetch(`/api/projects/${id}/catchup`).then(r => r.json());
      setCatchup(d);
      setTab('chat');
      setChat(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: d.summary + (d.suggestedNextStep ? `\n\n**Suggested next step:** ${d.suggestedNextStep}` : ''), citations: d.citations, createdAt: new Date().toISOString() }]);
    } catch {}
    setCatchupLoading(false);
  };

  const markCaughtUp = async () => {
    await fetch(`/api/projects/${id}/catchup`, { method: 'POST' });
    setCatchup(null);
    setEvents(await fetch(`/api/projects/${id}/timeline`).then(r => r.json()).then(d => Array.isArray(d) ? d : []));
  };

  const doSync = async () => {
    setSyncLoading(true);
    try {
      await fetch(`/api/projects/${id}/sync`, { method: 'POST' });
      setEvents(await fetch(`/api/projects/${id}/timeline`).then(r => r.json()).then(d => Array.isArray(d) ? d : []));
    } catch {}
    setSyncLoading(false);
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const msg: ChatMsg = { id: Date.now().toString(), role: 'user', content: chatInput, createdAt: new Date().toISOString() };
    setChat(prev => [...prev, msg]);
    const input = chatInput;
    setChatInput('');
    setChatLoading(true);
    try {
      const d = await fetch(`/api/projects/${id}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: input }) }).then(r => r.json());
      setChat(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', content: d.content, citations: d.citations, createdAt: new Date().toISOString() }]);
    } catch {
      setChat(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', content: 'Error. Try again.', createdAt: new Date().toISOString() }]);
    }
    setChatLoading(false);
  };

  const saveUpdate = async (msg: string) => {
    const d = await fetch(`/api/projects/${id}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg, saveAsUpdate: true }) }).then(r => r.json());
    setChat(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: d.content, createdAt: new Date().toISOString() }]);
    setEvents(await fetch(`/api/projects/${id}/timeline`).then(r => r.json()).then(d => Array.isArray(d) ? d : []));
  };

  const loadHandoff = async () => {
    const d = await fetch(`/api/projects/${id}/handoff`).then(r => r.json());
    setHandoff(d);
    setTab('handoff');
  };

  const addDecision = async (title: string, rationale: string) => {
    await fetch(`/api/projects/${id}/decisions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, rationale }) });
    setDecisions(await fetch(`/api/projects/${id}/decisions`).then(r => r.json()).then(d => Array.isArray(d) ? d : []));
  };

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat]);

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'timeline', label: 'Timeline', icon: '📋' },
    { key: 'tasks', label: 'Tasks', icon: '✅' },
    { key: 'decisions', label: 'Decisions', icon: '⚖️' },
    { key: 'chat', label: 'AI Chat', icon: '🤖' },
    { key: 'handoff', label: 'Handoff', icon: '🤝' },
  ];

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-muted-foreground">Loading...</div></div>;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card sticky top-0 z-20">
        <div className="px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/')} className="text-muted-foreground hover:text-foreground">← Back</button>
            <h1 className="text-lg font-semibold">{projectName || 'Project'}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={doSync} disabled={syncLoading}
              className="px-3 py-1.5 text-sm border rounded-lg hover:bg-accent transition disabled:opacity-50">
              {syncLoading ? '⏳ Syncing...' : '🔄 Sync GitHub'}
            </button>
            <button onClick={doCatchup} disabled={catchupLoading}
              className="px-4 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 disabled:opacity-50 transition">
              {catchupLoading ? '⏳...' : '✨ Catch me up'}
            </button>
          </div>
        </div>
        <div className="px-4 sm:px-6 flex gap-1 overflow-x-auto">
          {tabs.map(t => (
            <button key={t.key}
              onClick={() => { if (t.key === 'handoff' && !handoff) loadHandoff(); else setTab(t.key); }}
              className={`px-3 py-2 text-sm whitespace-nowrap transition ${tab === t.key ? 'tab-active' : 'tab-inactive'}`}>
              <span className="mr-1">{t.icon}</span><span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-auto">
        {/* ───── TIMELINE ───── */}
        {tab === 'timeline' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold">Timeline</h2>
              <span className="text-sm text-muted-foreground">{events.length} events</span>
            </div>
            {!events.length ? <p className="text-muted-foreground text-center py-12">No events yet. Sync from GitHub or add an update.</p> : (
              <div className="relative">
                <div className="timeline-line" />
                <div className="space-y-4">
                  {events.map(ev => (
                    <div key={ev.id} className="relative pl-14">
                      <div className="absolute left-4 w-5 h-5 flex items-center justify-center text-sm bg-background z-10">{getEventIcon(ev.type)}</div>
                      <div className="p-4 rounded-lg border bg-card hover:shadow-sm transition">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-secondary">{getEventLabel(ev.type)}</span>
                              <span className="text-xs text-muted-foreground">{formatRelativeTime(ev.timestamp)}</span>
                            </div>
                            <h3 className="font-medium text-sm">{ev.title}</h3>
                            {ev.content && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{ev.content}</p>}
                          </div>
                          {ev.sourceUrl && (
                            <a href={ev.sourceUrl} target="_blank" rel="noopener noreferrer" className="citation-link shrink-0">🔗 Source</a>
                          )}
                        </div>
                        {ev.user && <div className="text-xs text-muted-foreground mt-2">by {ev.user.name || ev.user.email}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ───── TASKS ───── */}
        {tab === 'tasks' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            <h2 className="text-lg font-semibold mb-6">Tasks</h2>
            {!tasks.length ? <p className="text-muted-foreground text-center py-12">No tasks yet.</p> : (
              <div className="space-y-3">
                {tasks.map((t: any) => (
                  <div key={t.id} className={`p-4 rounded-lg border bg-card ${t.status === 'BLOCKED' ? 'border-destructive/30' : ''}`}>
                    <div className="flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full ${t.status === 'DONE' ? 'bg-green-500' : t.status === 'BLOCKED' ? 'bg-red-500' : t.status === 'IN_PROGRESS' ? 'bg-yellow-500' : 'bg-gray-300'}`} />
                      <div className="flex-1">
                        <h3 className={`font-medium text-sm ${t.status === 'DONE' ? 'line-through text-muted-foreground' : ''}`}>{t.title}</h3>
                        {t.description && <p className="text-xs text-muted-foreground mt-0.5">{t.description}</p>}
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${t.status === 'BLOCKED' ? 'bg-red-100 text-red-700' : t.status === 'DONE' ? 'bg-green-100 text-green-700' : t.status === 'IN_PROGRESS' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-700'}`}>
                        {t.status}
                      </span>
                    </div>
                    {t.assignee && <p className="text-xs text-muted-foreground mt-2">Assigned to {t.assignee.name || t.assignee.email}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ───── DECISIONS ───── */}
        {tab === 'decisions' && <DecisionsPanel decisions={decisions} onAdd={addDecision} />}

        {/* ───── CHAT ───── */}
        {tab === 'chat' && (
          <div className="flex flex-col h-[calc(100vh-120px)]">
            <div className="flex-1 overflow-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-4">
                {!chat.length && (
                  <div className="text-center py-12">
                    <p className="text-4xl mb-4">🤖</p>
                    <h3 className="font-semibold mb-2">AI Assistant</h3>
                    <p className="text-muted-foreground text-sm mb-4">Ask questions about your project, or click &quot;Catch me up&quot;.</p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {['Am I still blocked?', 'What changed this week?', 'Why was this approach chosen?'].map(q => (
                        <button key={q} onClick={() => setChatInput(q)} className="px-3 py-1.5 text-sm border rounded-lg hover:bg-accent transition">{q}</button>
                      ))}
                    </div>
                  </div>
                )}
                {chat.map(m => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-lg p-4 ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card border'}`}>
                      <div className="text-sm prose prose-sm max-w-none"><ReactMarkdown>{m.content}</ReactMarkdown></div>
                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-current/10 flex flex-wrap gap-1.5">
                          {m.citations.map((c, i) => (
                            <a key={i} href={c.sourceUrl || '#'} target={c.sourceUrl ? '_blank' : undefined} rel="noopener noreferrer" className="citation-link" title={c.title}>
                              {getEventIcon(c.type)} {c.title.length > 30 ? c.title.slice(0, 30) + '...' : c.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start"><div className="bg-card border rounded-lg p-4"><div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground animate-bounce [animation-delay:0.1s]" />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground animate-bounce [animation-delay:0.2s]" />
                  </div></div></div>
                )}
                {catchup && (
                  <div className="flex justify-center">
                    <button onClick={markCaughtUp} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition">
                      ✓ Mark caught up
                    </button>
                  </div>
                )}
                <div ref={chatEnd} />
              </div>
            </div>
            <div className="border-t bg-card p-4">
              <form onSubmit={sendChat} className="max-w-3xl mx-auto flex gap-2">
                <input value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="Ask about your project..."
                  className="flex-1 px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary outline-none" disabled={chatLoading} />
                <button type="button" onClick={() => chatInput && saveUpdate(chatInput)} className="px-3 py-2 text-sm border rounded-lg hover:bg-accent transition" title="Save as team update">📌</button>
                <button type="submit" disabled={chatLoading || !chatInput.trim()} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 disabled:opacity-50 transition">Send</button>
              </form>
            </div>
          </div>
        )}

        {/* ───── HANDOFF ───── */}
        {tab === 'handoff' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            {!handoff ? (
              <div className="text-center py-12">
                <p className="text-4xl mb-4">🤝</p>
                <h3 className="font-semibold mb-2">Handoff Brief</h3>
                <p className="text-muted-foreground text-sm mb-4">Generate a brief for someone joining this project.</p>
                <button onClick={loadHandoff} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition">Generate Handoff Brief</button>
              </div>
            ) : (
              <div className="space-y-6">
                <div><h2 className="text-xl font-bold mb-1">🤝 Handoff Brief: {handoff.projectName}</h2><p className="text-muted-foreground">{handoff.projectDescription}</p></div>
                <section><h3 className="font-semibold mb-2">🎯 Goal</h3><p className="text-sm bg-accent/50 rounded-lg p-3">{handoff.goal}</p></section>
                <section>
                  <h3 className="font-semibold mb-2">📋 Recent Work</h3>
                  <div className="space-y-2">
                    {handoff.recentWork.map((item, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-card text-sm">
                        <span>{getEventIcon(item.event.type)}</span>
                        <div className="flex-1"><span className="font-medium">{item.summary}</span>{item.event.user && <span className="text-muted-foreground ml-2">— {item.event.user.name}</span>}</div>
                        {item.event.sourceUrl && <a href={item.event.sourceUrl} target="_blank" rel="noopener noreferrer" className="citation-link">🔗</a>}
                      </div>
                    ))}
                  </div>
                </section>
                {handoff.keyDecisions.length > 0 && (
                  <section>
                    <h3 className="font-semibold mb-2">⚖️ Key Decisions</h3>
                    <div className="space-y-2">{handoff.keyDecisions.map(d => (
                      <div key={d.id} className="p-3 rounded-lg border bg-card text-sm">
                        <div className="font-medium">{d.title}</div><p className="text-muted-foreground mt-1">{d.rationale}</p>
                        <div className="text-xs text-muted-foreground mt-1">by {d.madeBy} · {d.status}</div>
                      </div>
                    ))}</div>
                  </section>
                )}
                {handoff.openTasks.length > 0 && (
                  <section>
                    <h3 className="font-semibold mb-2">✅ Open Tasks</h3>
                    <div className="space-y-2">{handoff.openTasks.map(t => (
                      <div key={t.id} className="p-3 rounded-lg border bg-card text-sm flex items-center gap-3">
                        <span className={`w-2 h-2 rounded-full ${t.status === 'BLOCKED' ? 'bg-red-500' : t.status === 'IN_PROGRESS' ? 'bg-yellow-500' : 'bg-gray-300'}`} />
                        <div className="flex-1"><span className="font-medium">{t.title}</span>{t.assignee && <span className="text-muted-foreground ml-2">— {t.assignee}</span>}</div>
                        <span className="text-xs">{t.status}</span>
                      </div>
                    ))}</div>
                  </section>
                )}
                <section>
                  <h3 className="font-semibold mb-2">👥 Team</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{handoff.teamMembers.map((m, i) => (
                    <div key={i} className="p-3 rounded-lg border bg-card text-sm">
                      <div className="font-medium">{m.name} <span className="text-xs text-muted-foreground">({m.role})</span></div>
                      {m.recentContributions.length > 0 && <ul className="mt-1 text-xs text-muted-foreground">{m.recentContributions.map((c, j) => <li key={j}>· {c}</li>)}</ul>}
                    </div>
                  ))}</div>
                </section>
                {handoff.citations.length > 0 && (
                  <section>
                    <h3 className="font-semibold mb-2">📎 Sources</h3>
                    <div className="flex flex-wrap gap-1.5">{handoff.citations.map((c, i) => (
                      <a key={i} href={c.sourceUrl || '#'} target={c.sourceUrl ? '_blank' : undefined} rel="noopener noreferrer" className="citation-link">
                        {getEventIcon(c.type)} {c.title.length > 40 ? c.title.slice(0, 40) + '...' : c.title}
                      </a>
                    ))}</div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───── DECISIONS PANEL ───── */
function DecisionsPanel({ decisions, onAdd }: { decisions: any[]; onAdd: (t: string, r: string) => void }) {
  const [show, setShow] = useState(false);
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (!title || !rationale) return; onAdd(title, rationale); setTitle(''); setRationale(''); setShow(false); };
  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold">Decision History</h2>
        <button onClick={() => setShow(!show)} className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition">+ Record Decision</button>
      </div>
      {show && (
        <form onSubmit={submit} className="mb-6 p-4 border rounded-lg bg-card space-y-3">
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Decision title..." className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary outline-none" required />
          <textarea value={rationale} onChange={e => setRationale(e.target.value)} placeholder="Why? What alternatives?" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary outline-none" rows={3} required />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShow(false)} className="px-3 py-1.5 text-sm border rounded-lg">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg">Save</button>
          </div>
        </form>
      )}
      {!decisions.length ? <p className="text-muted-foreground text-center py-12">No decisions yet.</p> : (
        <div className="space-y-3">{decisions.map((d: any) => (
          <div key={d.id} className="p-4 rounded-lg border bg-card">
            <div className="flex items-start justify-between">
              <h3 className="font-medium">{d.title}</h3>
              <span className={`text-xs px-2 py-0.5 rounded-full ${d.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : d.status === 'SUPERSEDED' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>{d.status}</span>
            </div>
            <p className="text-sm text-muted-foreground mt-2">{d.rationale}</p>
            <div className="text-xs text-muted-foreground mt-2">by {d.user?.name || '?'} · {formatRelativeTime(d.createdAt)}</div>
          </div>
        ))}</div>
      )}
    </div>
  );
}
