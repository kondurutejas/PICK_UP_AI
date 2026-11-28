import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { generateCatchupSummary } from '@/lib/ai';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);
    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project) return errorResponse('Project not found', 404);

    const pos = await prisma.catchupPosition.findUnique({
      where: { userId_projectId: { userId: user.id, projectId: params.id } },
    });

    const where: any = { projectId: params.id };
    if (pos?.lastSeenAt) where.timestamp = { gt: pos.lastSeenAt };

    const newEvents = await prisma.timelineEvent.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { timestamp: 'asc' },
    });

    const tasks = await prisma.task.findMany({
      where: { projectId: params.id },
      include: { assignee: { select: { name: true } } },
    });
    const decisions = await prisma.decision.findMany({
      where: { projectId: params.id, status: 'ACTIVE' },
    });

    const summary = await generateCatchupSummary({
      projectName: project.name,
      events: newEvents as any,
      tasks: tasks.map(t => ({ id: t.id, title: t.title, status: t.status, assignee: t.assignee?.name || null })),
      decisions: decisions.map(d => ({ id: d.id, title: d.title, rationale: d.rationale, status: d.status })),
      lastSeenAt: pos?.lastSeenAt || null,
    });

    return NextResponse.json({
      projectId: params.id, projectName: project.name, userId: user.id,
      newEvents, lastSeenAt: pos?.lastSeenAt || null,
      summary: summary.text, suggestedNextStep: summary.nextStep, citations: summary.citations,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);
    const latest = await prisma.timelineEvent.findFirst({ where: { projectId: params.id }, orderBy: { timestamp: 'desc' } });
    await prisma.catchupPosition.upsert({
      where: { userId_projectId: { userId: user.id, projectId: params.id } },
      create: { userId: user.id, projectId: params.id, lastSeenEventId: latest?.id || null, lastSeenAt: new Date() },
      update: { lastSeenEventId: latest?.id || null, lastSeenAt: new Date() },
    });
    return NextResponse.json({ success: true, markedAt: new Date() });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
