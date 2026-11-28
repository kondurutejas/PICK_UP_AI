import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const tasks = await prisma.task.findMany({
      where: { projectId: params.id },
      include: { assignee: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(tasks);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);
    const body = await request.json();
    const event = await prisma.timelineEvent.create({
      data: { projectId: params.id, userId: user.id, type: 'TASK_CREATED', title: `Task: ${body.title}`, content: body.description || null, timestamp: new Date() },
    });
    const task = await prisma.task.create({
      data: { projectId: params.id, assigneeId: body.assigneeId || null, title: body.title, description: body.description || null, status: body.status || 'OPEN', linkedEventId: event.id },
      include: { assignee: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(task, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);
    const body = await request.json();
    if (!body.taskId) return errorResponse('taskId required');
    const task = await prisma.task.update({
      where: { id: body.taskId },
      data: { status: body.status, ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId } : {}) },
      include: { assignee: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    if (body.status === 'DONE') {
      await prisma.timelineEvent.create({ data: { projectId: params.id, userId: user.id, type: 'TASK_COMPLETED', title: `Completed: ${task.title}`, timestamp: new Date() } });
    }
    return NextResponse.json(task);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
