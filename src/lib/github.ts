/* GitHub sync — idempotent upsert via sourceId, supports real Octokit + demo mode */
import { prisma } from './prisma';

interface SyncResult { success: boolean; eventsCreated: number; eventsSkipped: number; errors: string[] }

export async function syncGitHub(project: { id: string; githubOwner: string | null; githubRepo: string | null }): Promise<SyncResult> {
  if (!project.githubOwner || !project.githubRepo) return { success: false, eventsCreated: 0, eventsSkipped: 0, errors: ['No GitHub repo configured'] };

  await prisma.githubSyncState.upsert({
    where: { projectId: project.id },
    create: { projectId: project.id, status: 'SYNCING' },
    update: { status: 'SYNCING', errorMessage: null },
  });

  try {
    if (process.env.DEMO_MODE === 'true' || !process.env.GITHUB_TOKEN) return await demoSync(project);
    return await realSync(project);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    await prisma.githubSyncState.update({ where: { projectId: project.id }, data: { status: 'ERROR', errorMessage: msg } });
    return { success: false, eventsCreated: 0, eventsSkipped: 0, errors: [msg] };
  }
}

async function demoSync(project: { id: string }): Promise<SyncResult> {
  const existing = await prisma.timelineEvent.count({ where: { projectId: project.id, sourceId: { startsWith: 'github:' } } });
  await prisma.githubSyncState.update({ where: { projectId: project.id }, data: { status: 'IDLE', lastSyncedAt: new Date() } });
  return { success: true, eventsCreated: 0, eventsSkipped: existing, errors: [] };
}

async function realSync(project: { id: string; githubOwner: string | null; githubRepo: string | null }): Promise<SyncResult> {
  const { Octokit } = await import('@octokit/rest');
  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const owner = project.githubOwner!, repo = project.githubRepo!;
  let created = 0, skipped = 0;
  const errors: string[] = [];

  // Commits
  try {
    const { data: commits } = await octokit.repos.listCommits({ owner, repo, per_page: 30 });
    for (const c of commits) {
      const sid = `github:commit:${c.sha}`;
      if (await prisma.timelineEvent.findFirst({ where: { projectId: project.id, sourceId: sid } })) { skipped++; continue; }
      await prisma.timelineEvent.create({ data: { projectId: project.id, type: 'COMMIT', title: c.commit.message.split('\n')[0], content: c.commit.message, sourceUrl: c.html_url, sourceId: sid, timestamp: new Date(c.commit.committer?.date || Date.now()), metadata: { sha: c.sha.slice(0, 7), author: c.commit.author?.name } } });
      created++;
    }
  } catch (e: unknown) { errors.push(`Commits: ${e instanceof Error ? e.message : e}`); }

  // Pull Requests
  try {
    const { data: prs } = await octokit.pulls.list({ owner, repo, state: 'all', per_page: 20, sort: 'updated' });
    for (const pr of prs) {
      const sid = `github:pr:${pr.number}`;
      const type = pr.merged_at ? 'PR_MERGED' : pr.state === 'closed' ? 'PR_CLOSED' : 'PR_OPENED';
      const existing = await prisma.timelineEvent.findFirst({ where: { projectId: project.id, sourceId: sid } });
      if (existing) { if (existing.type !== type) await prisma.timelineEvent.update({ where: { id: existing.id }, data: { type } }); skipped++; continue; }
      await prisma.timelineEvent.create({ data: { projectId: project.id, type, title: pr.title, content: pr.body, sourceUrl: pr.html_url, sourceId: sid, timestamp: new Date(pr.merged_at || pr.closed_at || pr.created_at), metadata: { prNumber: pr.number, author: pr.user?.login } } });
      created++;
    }
  } catch (e: unknown) { errors.push(`PRs: ${e instanceof Error ? e.message : e}`); }

  // Issues (skip PRs from issues endpoint)
  try {
    const { data: issues } = await octokit.issues.listForRepo({ owner, repo, state: 'all', per_page: 20, sort: 'updated' });
    for (const issue of issues) {
      if (issue.pull_request) continue;
      const sid = `github:issue:${issue.number}`;
      const type = issue.state === 'closed' ? 'ISSUE_CLOSED' : 'ISSUE_OPENED';
      const existing = await prisma.timelineEvent.findFirst({ where: { projectId: project.id, sourceId: sid } });
      if (existing) { if (existing.type !== type) await prisma.timelineEvent.update({ where: { id: existing.id }, data: { type } }); skipped++; continue; }
      await prisma.timelineEvent.create({ data: { projectId: project.id, type, title: issue.title, content: issue.body, sourceUrl: issue.html_url, sourceId: sid, timestamp: new Date(issue.closed_at || issue.created_at), metadata: { issueNumber: issue.number, author: issue.user?.login } } });
      created++;
    }
  } catch (e: unknown) { errors.push(`Issues: ${e instanceof Error ? e.message : e}`); }

  await prisma.githubSyncState.update({ where: { projectId: project.id }, data: { status: 'IDLE', lastSyncedAt: new Date(), errorMessage: errors.length ? errors.join('; ') : null } });
  return { success: !errors.length, eventsCreated: created, eventsSkipped: skipped, errors };
}
