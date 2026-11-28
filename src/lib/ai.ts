/* AI module - generates catchup summaries, handoff briefs, and chat responses.
   In demo mode (DEMO_MODE=true or no LLM_API_KEY) it builds responses from the data itself. */

import { Citation, RAGContext, HandoffBrief, TimelineEventWithUser } from '@/types';

const isDemoMode = () => process.env.DEMO_MODE === 'true' || !process.env.LLM_API_KEY;

// ── Catchup ───────────────────────────────────────────────────────────
interface CatchupInput {
  projectName: string;
  events: TimelineEventWithUser[];
  tasks: { id: string; title: string; status: string; assignee: string | null }[];
  decisions: { id: string; title: string; rationale: string; status: string }[];
  lastSeenAt: Date | null;
}
interface CatchupResult { text: string; nextStep: string; citations: Citation[] }

export async function generateCatchupSummary(input: CatchupInput): Promise<CatchupResult> {
  const citations: Citation[] = input.events.slice(0, 10).map(e => ({
    id: e.id, eventId: e.id, title: e.title, type: e.type,
    sourceUrl: e.sourceUrl, timestamp: e.timestamp,
  }));
  if (isDemoMode()) return demoCatchup(input, citations);
  return llmCatchup(input, citations);
}

function demoCatchup(input: CatchupInput, citations: Citation[]): CatchupResult {
  const { events, tasks, projectName, lastSeenAt } = input;
  if (!events.length) return { text: `You're all caught up on **${projectName}**!`, nextStep: 'Check open tasks.', citations: [] };

  const prMerges = events.filter(e => e.type === 'PR_MERGED');
  const commits  = events.filter(e => e.type === 'COMMIT');
  const issues   = events.filter(e => ['ISSUE_OPENED', 'ISSUE_CLOSED'].includes(e.type));
  const updates  = events.filter(e => ['MANUAL_UPDATE', 'NOTE'].includes(e.type));
  const blocked  = tasks.filter(t => t.status === 'BLOCKED');
  const open     = tasks.filter(t => t.status === 'OPEN' || t.status === 'IN_PROGRESS');

  let s = `## Catch-up for ${projectName}\n\n`;
  s += `**${events.length} update${events.length !== 1 ? 's' : ''}** since ${lastSeenAt ? new Date(lastSeenAt).toLocaleDateString() : 'you joined'}.\n\n`;

  if (prMerges.length) { s += `### 🔀 PRs Merged (${prMerges.length})\n`; prMerges.forEach(pr => { s += `- **${pr.title}** by ${pr.user?.name || 'someone'}${pr.sourceUrl ? ` [→ View](${pr.sourceUrl})` : ''}\n`; }); s += '\n'; }
  if (commits.length) { s += `### 📝 Commits (${commits.length})\n`; commits.slice(0, 5).forEach(c => { s += `- ${c.title} by ${c.user?.name || 'someone'}${c.sourceUrl ? ` [→ View](${c.sourceUrl})` : ''}\n`; }); if (commits.length > 5) s += `- _...and ${commits.length - 5} more_\n`; s += '\n'; }
  if (issues.length) { s += `### 🐛 Issues\n`; issues.forEach(i => { s += `- ${i.title} (${i.type === 'ISSUE_OPENED' ? 'opened' : 'closed'})${i.sourceUrl ? ` [→ View](${i.sourceUrl})` : ''}\n`; }); s += '\n'; }
  if (updates.length) { s += `### 💬 Team Updates\n`; updates.forEach(u => { s += `- ${u.user?.name || 'A teammate'}: ${u.title}\n`; }); s += '\n'; }
  if (blocked.length) { s += `### ⚠️ Blocked\n`; blocked.forEach(t => { s += `- **${t.title}**${t.assignee ? ` (${t.assignee})` : ''}\n`; }); s += '\n'; }

  let nextStep = 'Review the latest changes and pick up an open task.';
  if (blocked.length) nextStep = `Unblock "${blocked[0].title}" — a dependency may have been resolved.`;
  else if (prMerges.length && open.length) nextStep = `The merged PRs may resolve blockers. Check if "${open[0].title}" can proceed.`;
  else if (open.length) nextStep = `Pick up "${open[0].title}" next.`;

  return { text: s, nextStep, citations };
}

async function llmCatchup(input: CatchupInput, citations: Citation[]): Promise<CatchupResult> {
  const { OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey: process.env.LLM_API_KEY!, baseURL: process.env.LLM_BASE_URL || undefined });
  const res = await client.chat.completions.create({
    model: process.env.LLM_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: `You are PickUp AI. Summarize what happened in "${input.projectName}" since the user was last here. Be concise, cite event titles, end with "**Next step:**".` },
      { role: 'user', content: contextString(input) },
    ],
    temperature: 0.3, max_tokens: 800,
  });
  const text = res.choices[0]?.message?.content || 'Unable to generate summary.';
  const m = text.match(/\*\*Next step:\*\*\s*(.*)/i);
  return { text, nextStep: m?.[1]?.trim() || 'Review recent changes.', citations };
}

// ── Handoff ───────────────────────────────────────────────────────────
interface HandoffInput {
  project: { name: string; description: string | null };
  recentEvents: TimelineEventWithUser[];
  decisions: { id: string; title: string; rationale: string; status: string; madeBy: string; date: Date }[];
  openTasks: { id: string; title: string; status: string; assignee: string | null; description: string | null }[];
  teamMembers: { name: string; role: string; userId: string }[];
}

export async function generateHandoffBrief(input: HandoffInput): Promise<HandoffBrief> {
  const { project, recentEvents, decisions, openTasks, teamMembers } = input;
  const citations: Citation[] = recentEvents.slice(0, 15).map(e => ({ id: e.id, eventId: e.id, title: e.title, type: e.type, sourceUrl: e.sourceUrl, timestamp: e.timestamp }));
  const contribs: Record<string, string[]> = {};
  teamMembers.forEach(m => { contribs[m.userId] = []; });
  recentEvents.forEach(e => { if (e.user && contribs[e.user.id]) contribs[e.user.id].push(e.title); });
  return {
    projectName: project.name,
    projectDescription: project.description,
    goal: project.description || `Development of ${project.name}`,
    recentWork: recentEvents.slice(0, 10).map(e => ({ event: e, summary: e.title })),
    keyDecisions: decisions.map(d => ({ ...d, date: String(d.date) })),
    openTasks,
    teamMembers: teamMembers.map(m => ({ name: m.name, role: m.role, recentContributions: (contribs[m.userId] || []).slice(0, 3) })),
    citations,
  };
}

// ── Chat ──────────────────────────────────────────────────────────────
interface ChatInput { message: string; projectId: string; userId: string; context: RAGContext }

export async function chatWithContext(input: ChatInput): Promise<{ role: string; content: string; citations: Citation[] }> {
  if (isDemoMode()) return demoChat(input.message, input.context);

  const { OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey: process.env.LLM_API_KEY!, baseURL: process.env.LLM_BASE_URL || undefined });
  const res = await client.chat.completions.create({
    model: process.env.LLM_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You are PickUp AI. Answer using ONLY the provided context. Cite events by title. If info is missing say so.' },
      { role: 'user', content: `Context:\n${contextString({ projectName: 'this project', events: input.context.events, tasks: input.context.tasks, decisions: input.context.decisions, lastSeenAt: null })}\n\nQuestion: ${input.message}` },
    ],
    temperature: 0.3, max_tokens: 600,
  });
  const text = res.choices[0]?.message?.content || 'Unable to answer.';
  const citations: Citation[] = [];
  input.context.events.forEach(e => { if (text.toLowerCase().includes(e.title.toLowerCase().slice(0, 20))) citations.push({ id: e.id, eventId: e.id, title: e.title, type: e.type, sourceUrl: e.sourceUrl, timestamp: e.timestamp }); });
  return { role: 'assistant', content: text, citations };
}

function demoChat(message: string, ctx: RAGContext): { role: string; content: string; citations: Citation[] } {
  const msg = message.toLowerCase();
  const citations: Citation[] = [];

  if (msg.includes('blocked') || msg.includes('block')) {
    const blocked = ctx.tasks.filter(t => t.status === 'BLOCKED');
    const merges = ctx.events.filter(e => e.type === 'PR_MERGED');
    if (!blocked.length) return { role: 'assistant', content: 'No tasks are currently blocked. You\'re clear to proceed!', citations: [] };
    let r = `You have **${blocked.length} blocked task${blocked.length > 1 ? 's' : ''}**:\n\n`;
    blocked.forEach(t => { r += `- **${t.title}**${t.assignee ? ` (${t.assignee})` : ''}\n`; });
    if (merges.length) {
      r += `\nHowever, ${merges.length} PR${merges.length > 1 ? 's were' : ' was'} recently merged that may resolve the blocker:\n`;
      merges.forEach(pr => { r += `- **${pr.title}** by ${pr.user?.name || 'a teammate'}${pr.sourceUrl ? ` [→ View PR](${pr.sourceUrl})` : ''}\n`; citations.push({ id: pr.id, eventId: pr.id, title: pr.title, type: pr.type, sourceUrl: pr.sourceUrl, timestamp: pr.timestamp }); });
      r += '\n**Suggested action:** Check if the merged PR resolves your blocker and update the task status.';
    }
    return { role: 'assistant', content: r, citations };
  }

  // "Who" questions — attribute actions to people
  if (msg.includes('who') && (msg.includes('fix') || msg.includes('merge') || msg.includes('did') || msg.includes('resolve'))) {
    const relevantEvents = ctx.events.filter(e => ['PR_MERGED', 'COMMIT', 'TASK_COMPLETED'].includes(e.type) && e.user);
    if (relevantEvents.length) {
      let r = 'Based on the project history:\n\n';
      relevantEvents.forEach(e => {
        r += `- **${e.user?.name || 'Someone'}** — ${e.title}${e.sourceUrl ? ` [→ Source](${e.sourceUrl})` : ''}\n`;
        citations.push({ id: e.id, eventId: e.id, title: e.title, type: e.type, sourceUrl: e.sourceUrl, timestamp: e.timestamp });
      });
      return { role: 'assistant', content: r, citations };
    }
  }

  // "Test" / "passing" / "status" questions
  if (msg.includes('test') || msg.includes('passing') || msg.includes('sign-in') || msg.includes('signin')) {
    const testTasks = ctx.tasks.filter(t => t.title.toLowerCase().includes('test') || t.title.toLowerCase().includes('sign-in'));
    const merges = ctx.events.filter(e => e.type === 'PR_MERGED');
    let r = '';
    if (testTasks.length) {
      r += 'Here\'s the current status of testing:\n\n';
      testTasks.forEach(t => { r += `- **${t.title}** — Status: **${t.status}**${t.assignee ? ` (assigned to ${t.assignee})` : ''}\n`; });
      r += '\n';
      if (testTasks.some(t => t.status === 'OPEN') && merges.length) {
        r += 'Note: The sign-in test is still **open** and needs to be run. ';
        r += `However, ${merges.length} PR${merges.length > 1 ? 's were' : ' was'} recently merged:\n`;
        merges.forEach(pr => { r += `- **${pr.title}**${pr.sourceUrl ? ` [→ View](${pr.sourceUrl})` : ''}\n`; citations.push({ id: pr.id, eventId: pr.id, title: pr.title, type: pr.type, sourceUrl: pr.sourceUrl, timestamp: pr.timestamp }); });
      }
    } else {
      r = 'I don\'t see any test-related tasks in the current project.';
    }
    return { role: 'assistant', content: r, citations };
  }

  if (msg.includes('why') || msg.includes('decision') || msg.includes('chose') || msg.includes('approach')) {
    if (ctx.decisions.length) {
      let r = 'Here are the relevant decisions:\n\n';
      ctx.decisions.forEach(d => { r += `### ${d.title}\n**Rationale:** ${d.rationale}\n**Status:** ${d.status}\n\n`; });
      return { role: 'assistant', content: r, citations };
    }
    return { role: 'assistant', content: 'No recorded decisions found. Use the Decision History tab to record one.', citations: [] };
  }

  if (msg.includes('changed') || msg.includes('happened') || msg.includes('what\'s new') || msg.includes('update')) {
    const recent = ctx.events.slice(0, 8);
    if (!recent.length) return { role: 'assistant', content: 'No recent activity found.', citations: [] };
    let r = 'Here\'s what happened recently:\n\n';
    recent.forEach(e => { r += `- **${e.title}** — ${e.user?.name || 'Someone'}${e.sourceUrl ? ` [→ Source](${e.sourceUrl})` : ''}\n`; citations.push({ id: e.id, eventId: e.id, title: e.title, type: e.type, sourceUrl: e.sourceUrl, timestamp: e.timestamp }); });
    return { role: 'assistant', content: r, citations };
  }

  // Default: summarize current state
  const openT = ctx.tasks.filter(t => t.status !== 'DONE');
  const recent = ctx.events.slice(0, 5);
  let r = 'Here\'s what I know:\n\n';
  if (openT.length) { r += `**Open Tasks (${openT.length}):**\n`; openT.forEach(t => { r += `- ${t.title} (${t.status})${t.assignee ? ` — ${t.assignee}` : ''}\n`; }); r += '\n'; }
  if (recent.length) { r += '**Recent Activity:**\n'; recent.forEach(e => { r += `- ${e.title}${e.sourceUrl ? ` [→](${e.sourceUrl})` : ''}\n`; citations.push({ id: e.id, eventId: e.id, title: e.title, type: e.type, sourceUrl: e.sourceUrl, timestamp: e.timestamp }); }); }
  return { role: 'assistant', content: r, citations };
}

function contextString(input: CatchupInput): string {
  let c = `Project: ${input.projectName}\n`;
  if (input.lastSeenAt) c += `Last seen: ${new Date(input.lastSeenAt).toISOString()}\n`;
  c += `\nEvents (${input.events.length}):\n`;
  input.events.forEach(e => { c += `- [${e.type}] ${e.title} (by ${e.user?.name || '?'}, ${e.timestamp})${e.sourceUrl ? ` URL:${e.sourceUrl}` : ''}${e.content ? `\n  ${(e.content).slice(0, 200)}` : ''}\n`; });
  c += `\nTasks (${input.tasks.length}):\n`;
  input.tasks.forEach(t => { c += `- [${t.status}] ${t.title}${t.assignee ? ` (${t.assignee})` : ''}\n`; });
  c += `\nDecisions (${input.decisions.length}):\n`;
  input.decisions.forEach(d => { c += `- [${d.status}] ${d.title}: ${d.rationale.slice(0, 200)}\n`; });
  return c;
}
