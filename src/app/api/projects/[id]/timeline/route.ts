import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const sp = request.nextUrl.searchParams;
    const after = sp.get('after');
    const types = sp.get('type')?.split(',');
    const limit = Math.min(parseInt(sp.get('limit') || '50'), 100);

    const where: Record<string, unknown> = { projectId: params.id };
    if (after) (where as any).timestamp = { gt: new Date(after) };
    if (types?.length) (where as any).type = { in: types };

    const events = await prisma.timelineEvent.findMany({
      where: where as any,
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
    return NextResponse.json(events);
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
      data: {
        projectId: params.id, userId: user.id,
        type: body.type || 'MANUAL_UPDATE',
        title: body.title, content: body.content || null,
        sourceUrl: body.sourceUrl || null, timestamp: new Date(),
      },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(event, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
