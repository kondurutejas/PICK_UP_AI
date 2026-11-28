import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const decisions = await prisma.decision.findMany({
      where: { projectId: params.id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } }, linkedEvent: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(decisions);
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
      data: { projectId: params.id, userId: user.id, type: 'DECISION', title: `Decision: ${body.title}`, content: body.rationale, timestamp: new Date() },
    });
    const decision = await prisma.decision.create({
      data: { projectId: params.id, userId: user.id, title: body.title, rationale: body.rationale, status: 'ACTIVE', linkedEventId: event.id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } }, linkedEvent: true },
    });
    return NextResponse.json(decision, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
