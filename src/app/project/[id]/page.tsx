'use client';

import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { TimelineEventWithUser, CatchupSummary, ChatMsg, Citation, HandoffBrief } from '@/types';
import { formatRelativeTime, getEventLabel } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

type Tab = 'timeline' | 'tasks' | 'decisions' | 'chat' | 'handoff';

/* ═══ Inline SVG icons — context-specific, consistent stroke ═══ */
const icons = {
  back: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>,
  sync: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 11-6.22-8.56"/><path d="M21 3v9h-9"/></svg>,
  zap: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>,
  link: <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>,
  send: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7z"/><path d="M22 2 11 13"/></svg>,
  pin: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 01-1.11 1.79l-1.78.9A2 2 0 005 15.24V16a1 1 0 001 1h12a1 1 0 001-1v-.76a2 2 0 00-1.11-1.79l-1.78-.9A2 2 0 0115 10.76V7a1 1 0 011-1 1 1 0 001-1V4a1 1 0 00-1-1H8a1 1 0 00-1 1v1a1 1 0 001 1 1 1 0 011 1z"/></svg>,
  check: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>,
  chevron: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>,
};

const eventTypeIcon = (type: string) => {
  const map: Record<string, { icon: string; color: string }> = {
    COMMIT: { icon: 'C', color: 'bg-blue-100 text-blue-700' },
    PR_OPENED: { icon: 'PR', color: 'bg-violet-100 text-violet-700' },
    PR_MERGED: { icon: 'M', color: 'bg-green-100 text-green-700' },
    PR_CLOSED: { icon: 'X', color: 'bg-red-100 text-red-700' },
    ISSUE_OPENED: { icon: 'I', color: 'bg-amber-100 text-amber-700' },
    ISSUE_CLOSED: { icon: 'D', color: 'bg-emerald-100 text-emerald-700' },
    NOTE: { icon: 'N', color: 'bg-slate-100 text-slate-600' },
    TASK_CREATED: { icon: 'T', color: 'bg-cyan-100 text-cyan-700' },
    TASK_COMPLETED: { icon: 'T', color: 'bg-green-100 text-green-700' },
    DECISION: { icon: 'D', color: 'bg-purple-100 text-purple-700' },
    MANUAL_UPDATE: { icon: 'U', color: 'bg-orange-100 text-orange-700' },
  };
  return map[type] || { icon: '?', color: 'bg-gray-100 text-gray-600' };
};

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
    setChat(prev => [...prev, { id: Date.now().toString(), role: 'user', content: chatInput, createdAt: new Date().toISOString() }]);
    const input = chatInput;
    setChatInput('');
    setChatLoading(true);
    try {
      const d = await fetch(`/api/projects/${id}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: input }) }).then(r => r.json());
      setChat(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', content: d.content, citations: d.citations, createdAt: new Date().toISOString() }]);
    } catch {
      setChat(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', content: 'Something went wrong. Please try again.', createdAt: new Date().toISOString() }]);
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

  const tabs: { key: Tab; label: string }[] = [
    { key: 'timeline', label: 'Timeline' },
    { key: 'tasks', label: 'Tasks' },
    { key: 'decisions', label: 'Decisions' },
    { key: 'chat', label: 'AI Chat' },
    { key: 'handoff', label: 'Handoff' },
  ];

  if (loading) return (
    <div className="min-h-screen flex flex-col">
      <div className="glass-elevated h-14" />
      <div className="max-w-3xl mx-auto w-full p-6 space-y-4 mt-8">
        {[1, 2, 3, 4].map(i => <div key={i} className="skeleton h-20" />)}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* ═══ HEADER ═══ */}
      <header className="glass-elevated sticky top-0 z-30">
        <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => router.push('/')} className="p-1.5 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors shrink-0">{icons.back}</button>
            <h1 className="text-base font-semibold truncate">{projectName}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={doSync} disabled={syncLoading} className="btn-ghost text-xs sm:text-sm">
              {syncLoading ? <span className="animate-spin">{icons.sync}</span> : icons.sync}
              <span className="hidden sm:inline">Sync GitHub</span>
            </button>
            <button onClick={doCatchup} disabled={catchupLoading} className="btn-primary text-xs sm:text-sm">
              {catchupLoading ? <span className="animate-spin">{icons.sync}</span> : icons.zap}
              <span>Catch me up</span>
            </button>
          </div>
        </div>
        <div className="px-4 sm:px-6 flex gap-0.5 overflow-x-auto custom-scroll">
          {tabs.map(t => (
            <button key={t.key}
              onClick={() => { if (t.key === 'handoff' && !handoff) loadHandoff(); else setTab(t.key); }}
              className={`tab whitespace-nowrap ${tab === t.key ? 'active' : ''}`}>
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-auto custom-scroll">
        {/* ═══ TIMELINE ═══ */}
        {tab === 'timeline' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold">Timeline</h2>
              <span className="badge-muted">{events.length} events</span>
            </div>
            {!events.length ? (
              <div className="glass rounded-2xl p-12 text-center">
                <p className="text-[hsl(var(--muted-foreground))]">No events yet. Sync from GitHub or add an update.</p>
              </div>
            ) : (
              <div className="relative">
                <div className="timeline-track" />
                <div className="space-y-3">
                  {events.map(ev => {
                    const ti = eventTypeIcon(ev.type);
                    return (
                      <div key={ev.id} className="relative pl-14">
                        <div className={`timeline-node ${['PR_MERGED', 'TASK_COMPLETED'].includes(ev.type) ? 'active' : ''}`}>
                          <span className="font-mono text-[9px] font-bold">{ti.icon}</span>
                        </div>
                        <div className="glass rounded-xl p-4 hover:bg-white/60 transition-colors">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1.5">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium ${ti.color}`}>
                                  {getEventLabel(ev.type)}
                                </span>
                                <span className="text-xs text-[hsl(var(--muted-foreground))]">{formatRelativeTime(ev.timestamp)}</span>
                              </div>
                              <h3 className="text-sm font-medium leading-snug">{ev.title}</h3>
                              {ev.content && <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 line-clamp-2 leading-relaxed">{ev.content}</p>}
                            </div>
                            {ev.sourceUrl && (
                              <a href={ev.sourceUrl} target="_blank" rel="noopener noreferrer" className="citation shrink-0">
                                {icons.link} <span>Source</span>
                              </a>
                            )}
                          </div>
                          {ev.user && <div className="text-xs text-[hsl(var(--muted-foreground))] mt-2.5">{ev.user.name}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══ TASKS ═══ */}
        {tab === 'tasks' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            <h2 className="text-lg font-semibold mb-6">Tasks</h2>
            {!tasks.length ? (
              <div className="glass rounded-2xl p-12 text-center"><p className="text-[hsl(var(--muted-foreground))]">No tasks yet.</p></div>
            ) : (
              <div className="space-y-2">
                {tasks.map((t: any) => {
                  const statusClass = t.status === 'DONE' ? 'done' : t.status === 'BLOCKED' ? 'blocked' : t.status === 'IN_PROGRESS' ? 'in-progress' : 'open';
                  return (
                    <div key={t.id} className={`glass rounded-xl p-4 ${t.status === 'BLOCKED' ? 'border-[hsl(var(--destructive))]/15' : ''}`}>
                      <div className="flex items-center gap-3">
                        <span className={`status-dot ${statusClass}`} />
                        <div className="flex-1 min-w-0">
                          <h3 className={`text-sm font-medium ${t.status === 'DONE' ? 'line-through text-[hsl(var(--muted-foreground))]' : ''}`}>{t.title}</h3>
                          {t.description && <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 line-clamp-1">{t.description}</p>}
                        </div>
                        <span className={`badge ${t.status === 'BLOCKED' ? 'badge-warn' : t.status === 'DONE' ? 'badge-success' : 'badge-muted'}`}>
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                      {t.assignee && <p className="text-xs text-[hsl(var(--muted-foreground))] mt-2 pl-5">{t.assignee.name}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ DECISIONS ═══ */}
        {tab === 'decisions' && <DecisionsPanel decisions={decisions} onAdd={addDecision} />}

        {/* ═══ CHAT ═══ */}
        {tab === 'chat' && (
          <div className="flex flex-col h-[calc(100vh-120px)]">
            <div className="flex-1 overflow-auto custom-scroll p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-4">
                {!chat.length && (
                  <div className="text-center py-16">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-[hsl(225,65%,52%)] to-[hsl(255,60%,58%)] mb-4 shadow-lg shadow-[hsl(225,65%,52%)]/15">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                    </div>
                    <h3 className="font-semibold mb-1.5">Ask anything about this project</h3>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] mb-6 max-w-xs mx-auto">Get answers grounded in your team's timeline, tasks, and decisions.</p>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {['Am I still blocked?', 'What changed this week?', 'Why was this approach chosen?'].map(q => (
                        <button key={q} onClick={() => setChatInput(q)} className="btn-ghost text-xs">{q}</button>
                      ))}
                    </div>
                  </div>
                )}
                {chat.map(m => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] ${m.role === 'user' ? 'chat-user' : 'chat-assistant'}`}>
                      <div className="text-sm prose prose-sm max-w-none prose-p:leading-relaxed prose-li:leading-relaxed"><ReactMarkdown>{m.content}</ReactMarkdown></div>
                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-[hsl(var(--border))]/40 flex flex-wrap gap-1.5">
                          {m.citations.map((c, i) => (
                            <a key={i} href={c.sourceUrl || '#'} target={c.sourceUrl ? '_blank' : undefined} rel="noopener noreferrer" className="citation" title={c.title}>
                              {icons.link} <span>{c.title.length > 28 ? c.title.slice(0, 28) + '...' : c.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start"><div className="chat-assistant"><div className="flex gap-1.5 py-1">
                    {[0, 1, 2].map(i => <span key={i} className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--muted-foreground))]/50 animate-bounce" style={{ animationDelay: `${i * 100}ms` }} />)}
                  </div></div></div>
                )}
                {catchup && (
                  <div className="flex justify-center pt-2">
                    <button onClick={markCaughtUp} className="btn bg-[hsl(var(--success))] text-white shadow-lg shadow-[hsl(var(--success))]/20 hover:shadow-[hsl(var(--success))]/30 transition-all">
                      {icons.check} Mark caught up
                    </button>
                  </div>
                )}
                <div ref={chatEnd} />
              </div>
            </div>
            <div className="glass-elevated border-t-0 p-4">
              <form onSubmit={sendChat} className="max-w-3xl mx-auto flex gap-2">
                <input value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="Ask about your project..."
                  className="input-glass flex-1" disabled={chatLoading} />
                <button type="button" onClick={() => chatInput && saveUpdate(chatInput)} className="btn-ghost" title="Save as team update">
                  {icons.pin}
                </button>
                <button type="submit" disabled={chatLoading || !chatInput.trim()} className="btn-primary">
                  {icons.send}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ═══ HANDOFF ═══ */}
        {tab === 'handoff' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6">
            {!handoff ? (
              <div className="glass rounded-2xl p-16 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[hsl(var(--primary)/0.1)] mb-4">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--primary))" strokeWidth="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4-4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
                </div>
                <h3 className="font-semibold mb-1.5">Handoff Brief</h3>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mb-6 max-w-sm mx-auto">Generate a structured brief for a teammate joining this project.</p>
                <button onClick={loadHandoff} className="btn-primary">Generate brief</button>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold mb-1">Handoff: {handoff.projectName}</h2>
                  <p className="text-[hsl(var(--muted-foreground))]">{handoff.projectDescription}</p>
                </div>
                <section className="glass rounded-xl p-5">
                  <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-2">Goal</h3>
                  <p className="text-sm leading-relaxed">{handoff.goal}</p>
                </section>
                <section>
                  <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">Recent work</h3>
                  <div className="space-y-2">
                    {handoff.recentWork.map((item, i) => {
                      const ti = eventTypeIcon(item.event.type);
                      return (
                        <div key={i} className="glass rounded-xl p-3.5 flex items-start gap-3">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold ${ti.color} shrink-0 mt-0.5`}>{ti.icon}</span>
                          <div className="flex-1 min-w-0 text-sm">
                            <span className="font-medium">{item.summary}</span>
                            {item.event.user && <span className="text-[hsl(var(--muted-foreground))] ml-1.5">by {item.event.user.name}</span>}
                          </div>
                          {item.event.sourceUrl && <a href={item.event.sourceUrl} target="_blank" rel="noopener noreferrer" className="citation shrink-0">{icons.link}</a>}
                        </div>
                      );
                    })}
                  </div>
                </section>
                {handoff.keyDecisions.length > 0 && (
                  <section>
                    <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">Key decisions</h3>
                    <div className="space-y-2">{handoff.keyDecisions.map(d => (
                      <div key={d.id} className="glass rounded-xl p-4">
                        <div className="text-sm font-medium mb-1">{d.title}</div>
                        <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">{d.rationale}</p>
                        <div className="text-xs text-[hsl(var(--muted-foreground))] mt-2">{d.madeBy} · {d.status}</div>
                      </div>
                    ))}</div>
                  </section>
                )}
                {handoff.openTasks.length > 0 && (
                  <section>
                    <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">Open tasks</h3>
                    <div className="space-y-2">{handoff.openTasks.map(t => {
                      const sc = t.status === 'BLOCKED' ? 'blocked' : t.status === 'IN_PROGRESS' ? 'in-progress' : 'open';
                      return (
                        <div key={t.id} className="glass rounded-xl p-3.5 flex items-center gap-3 text-sm">
                          <span className={`status-dot ${sc}`} />
                          <span className="flex-1 font-medium">{t.title}</span>
                          {t.assignee && <span className="text-[hsl(var(--muted-foreground))]">{t.assignee}</span>}
                          <span className="badge-muted text-[10px]">{t.status}</span>
                        </div>
                      );
                    })}</div>
                  </section>
                )}
                <section>
                  <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">Team</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{handoff.teamMembers.map((m, i) => (
                    <div key={i} className="glass rounded-xl p-4">
                      <div className="text-sm font-medium">{m.name} <span className="text-xs text-[hsl(var(--muted-foreground))]">{m.role}</span></div>
                      {m.recentContributions.length > 0 && <ul className="mt-1.5 text-xs text-[hsl(var(--muted-foreground))] space-y-0.5">{m.recentContributions.map((c, j) => <li key={j} className="truncate">{c}</li>)}</ul>}
                    </div>
                  ))}</div>
                </section>
                {handoff.citations.length > 0 && (
                  <section>
                    <h3 className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">Sources</h3>
                    <div className="flex flex-wrap gap-1.5">{handoff.citations.map((c, i) => (
                      <a key={i} href={c.sourceUrl || '#'} target={c.sourceUrl ? '_blank' : undefined} rel="noopener noreferrer" className="citation">
                        {icons.link} <span>{c.title.length > 36 ? c.title.slice(0, 36) + '...' : c.title}</span>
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

/* ═══ DECISIONS PANEL ═══ */
function DecisionsPanel({ decisions, onAdd }: { decisions: any[]; onAdd: (t: string, r: string) => void }) {
  const [show, setShow] = useState(false);
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (!title || !rationale) return; onAdd(title, rationale); setTitle(''); setRationale(''); setShow(false); };
  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold">Decision History</h2>
        <button onClick={() => setShow(!show)} className="btn-primary text-sm">Record decision</button>
      </div>
      {show && (
        <form onSubmit={submit} className="glass-elevated rounded-xl mb-6 p-5 space-y-3">
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="What was decided?" className="input-glass" required />
          <textarea value={rationale} onChange={e => setRationale(e.target.value)} placeholder="Why? What alternatives were considered?" className="input-glass min-h-[80px] resize-y" rows={3} required />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShow(false)} className="btn-ghost text-sm">Cancel</button>
            <button type="submit" className="btn-primary text-sm">Save</button>
          </div>
        </form>
      )}
      {!decisions.length ? (
        <div className="glass rounded-2xl p-12 text-center"><p className="text-[hsl(var(--muted-foreground))]">No decisions recorded yet.</p></div>
      ) : (
        <div className="space-y-2">{decisions.map((d: any) => (
          <div key={d.id} className="glass rounded-xl p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-medium">{d.title}</h3>
              <span className={`badge ${d.status === 'ACTIVE' ? 'badge-success' : d.status === 'SUPERSEDED' ? 'badge-warn' : 'badge-muted'}`}>{d.status}</span>
            </div>
            <p className="text-sm text-[hsl(var(--muted-foreground))] mt-2 leading-relaxed">{d.rationale}</p>
            <div className="text-xs text-[hsl(var(--muted-foreground))] mt-2">{d.user?.name} · {formatRelativeTime(d.createdAt)}</div>
          </div>
        ))}</div>
      )}
    </div>
  );
}
