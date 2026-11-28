import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { validateString, validateEnum, ValidationError } from '@/lib/validate';

const EVENT_TYPES = ['MANUAL_UPDATE', 'NOTE', 'COMMIT', 'PR_OPENED', 'PR_MERGED', 'PR_CLOSED', 'ISSUE_OPENED', 'ISSUE_CLOSED', 'TASK_CREATED', 'TASK_COMPLETED', 'DECISION'] as const;

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const sp = request.nextUrl.searchParams;
    const after = sp.get('after');
    const types = sp.get('type')?.split(',');
    const rawLimit = parseInt(sp.get('limit') || '50');
    const limit = Math.min(Math.max(1, isNaN(rawLimit) ? 50 : rawLimit), 100);

    const where: Record<string, unknown> = { projectId: params.id };
    if (after) {
      const d = new Date(after);
      if (!isNaN(d.getTime())) (where as any).timestamp = { gt: d };
    }
    if (types?.length) {
      const validTypes = types.filter(t => EVENT_TYPES.includes(t as any));
      if (validTypes.length) (where as any).type = { in: validTypes };
    }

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
    const title = validateString(body.title, 'title', { required: true, maxLength: 200 });
    const content = validateString(body.content, 'content', { maxLength: 10_000 });
    const type = body.type ? validateEnum(body.type, 'type', [...EVENT_TYPES]) : 'MANUAL_UPDATE';

    // Validate sourceUrl if provided
    let sourceUrl: string | null = null;
    if (body.sourceUrl) {
      const url = validateString(body.sourceUrl, 'sourceUrl', { maxLength: 2000 });
      if (url && /^https?:\/\/.+/.test(url)) sourceUrl = url;
    }

    const event = await prisma.timelineEvent.create({
      data: {
        projectId: params.id, userId: user.id,
        type, title, content: content || null,
        sourceUrl, timestamp: new Date(),
      },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(event, { status: 201 });
  } catch (e: unknown) {
    if (e instanceof ValidationError) return errorResponse(e.message, 400);
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}
