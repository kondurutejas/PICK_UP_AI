import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { chatWithContext } from '@/lib/ai';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);
    const body = await request.json();
    const { message, saveAsUpdate } = body;
    if (!message) return errorResponse('Message required');

    // Save as shared timeline update
    if (saveAsUpdate) {
      const event = await prisma.timelineEvent.create({
        data: { projectId: params.id, userId: user.id, type: 'MANUAL_UPDATE', title: message.slice(0, 100), content: message, timestamp: new Date() },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      });
      return NextResponse.json({ role: 'assistant', content: `✅ Saved as a team update: "${message.slice(0, 80)}${message.length > 80 ? '...' : ''}"`, savedEvent: event });
    }

    // RAG context
    const events = await prisma.timelineEvent.findMany({
      where: { projectId: params.id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { timestamp: 'desc' }, take: 30,
    });
    const tasks = await prisma.task.findMany({ where: { projectId: params.id }, include: { assignee: { select: { name: true } } } });
    const decisions = await prisma.decision.findMany({ where: { projectId: params.id }, include: { user: { select: { name: true } } } });

    const response = await chatWithContext({
      message, projectId: params.id, userId: user.id,
      context: {
        events: events as any,
        tasks: tasks.map(t => ({ id: t.id, title: t.title, status: t.status, assignee: t.assignee?.name || null })),
        decisions: decisions.map(d => ({ id: d.id, title: d.title, rationale: d.rationale, status: d.status })),
        githubEvents: (events as any[]).filter(e => ['COMMIT', 'PR_OPENED', 'PR_MERGED', 'PR_CLOSED', 'ISSUE_OPENED', 'ISSUE_CLOSED'].includes(e.type)),
      },
    });
    return NextResponse.json(response);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
