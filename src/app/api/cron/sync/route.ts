/* Background GitHub Sync — cron endpoint.
   Call this from a cron job (e.g. every 15 min) or via the Next.js route handler.
   It syncs all projects that have a GitHub repo configured. */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { syncGitHub } from '@/lib/github';

/** GET /api/cron/sync — triggers background sync for all GitHub-connected projects.
 *  Secured by CRON_SECRET header to prevent unauthorized access. */
export async function GET(request: NextRequest) {
  // Verify cron secret (skip in demo mode for easy testing)
  const isDemo = process.env.DEMO_MODE === 'true';
  if (!isDemo) {
    const secret = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const projects = await prisma.project.findMany({
    where: { githubRepo: { not: null }, githubOwner: { not: null } },
    select: { id: true, name: true, githubOwner: true, githubRepo: true },
  });

  const results = await Promise.allSettled(
    projects.map(async (project) => {
      try {
        const result = await syncGitHub(project);
        return { projectId: project.id, name: project.name, ...result };
      } catch (err) {
        return { projectId: project.id, name: project.name, success: false, error: String(err) };
      }
    })
  );

  const summary = results.map((r, i) => ({
    project: projects[i].name,
    status: r.status,
    result: r.status === 'fulfilled' ? r.value : { error: String(r.reason) },
  }));

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    projectCount: projects.length,
    results: summary,
  });
}
