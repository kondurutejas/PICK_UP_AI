import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { validateString, validateEnum, ValidationError } from '@/lib/validate';

const TASK_STATUSES = ['OPEN', 'IN_PROGRESS', 'BLOCKED', 'DONE'] as const;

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
    const title = validateString(body.title, 'title', { required: true, maxLength: 200 });
    const description = validateString(body.description, 'description', { maxLength: 5000 });
    const status = body.status ? validateEnum(body.status, 'status', [...TASK_STATUSES]) : 'OPEN';

    // Validate assigneeId is a project member if provided
    if (body.assigneeId) {
      const member = await prisma.projectMember.findUnique({
        where: { userId_projectId: { userId: body.assigneeId, projectId: params.id } },
      });
      if (!member) return errorResponse('Assignee is not a project member', 400);
    }

    const event = await prisma.timelineEvent.create({
      data: { projectId: params.id, userId: user.id, type: 'TASK_CREATED', title: `Task: ${title}`, content: description || null, timestamp: new Date() },
    });
    const task = await prisma.task.create({
      data: { projectId: params.id, assigneeId: body.assigneeId || null, title, description: description || null, status, linkedEventId: event.id },
      include: { assignee: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(task, { status: 201 });
  } catch (e: unknown) {
    if (e instanceof ValidationError) return errorResponse(e.message, 400);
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
    const taskId = validateString(body.taskId, 'taskId', { required: true, maxLength: 100 });
    const status = body.status ? validateEnum(body.status, 'status', [...TASK_STATUSES]) : undefined;

    // Verify the task belongs to this project
    const existing = await prisma.task.findFirst({ where: { id: taskId, projectId: params.id } });
    if (!existing) return errorResponse('Task not found in this project', 404);

    const task = await prisma.task.update({
      where: { id: taskId },
      data: { ...(status ? { status } : {}), ...(body.assigneeId !== undefined ? { assigneeId: body.assigneeId || null } : {}) },
      include: { assignee: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    if (status === 'DONE') {
      await prisma.timelineEvent.create({ data: { projectId: params.id, userId: user.id, type: 'TASK_COMPLETED', title: `Completed: ${task.title}`, timestamp: new Date() } });
    }
    return NextResponse.json(task);
  } catch (e: unknown) {
    if (e instanceof ValidationError) return errorResponse(e.message, 400);
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
