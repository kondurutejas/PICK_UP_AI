import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { generateHandoffBrief } from '@/lib/ai';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      include: { members: { include: { user: { select: { id: true, name: true, email: true } } } } },
    });
    if (!project) return errorResponse('Not found', 404);

    const recentEvents = await prisma.timelineEvent.findMany({
      where: { projectId: params.id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { timestamp: 'desc' }, take: 20,
    });
    const decisions = await prisma.decision.findMany({
      where: { projectId: params.id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const tasks = await prisma.task.findMany({
      where: { projectId: params.id },
      include: { assignee: { select: { name: true } } },
    });

    const brief = await generateHandoffBrief({
      project: { name: project.name, description: project.description },
      recentEvents: recentEvents as any,
      decisions: decisions.map(d => ({ id: d.id, title: d.title, rationale: d.rationale, status: d.status, madeBy: d.user.name, date: d.createdAt })),
      openTasks: tasks.filter(t => t.status !== 'DONE').map(t => ({ id: t.id, title: t.title, status: t.status, assignee: t.assignee?.name || null, description: t.description })),
      teamMembers: project.members.map(m => ({ name: m.user.name, role: m.role, userId: m.user.id })),
    });
    return NextResponse.json(brief);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
