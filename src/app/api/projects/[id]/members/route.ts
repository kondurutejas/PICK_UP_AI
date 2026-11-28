import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { validateEmail, validateEnum, ValidationError } from '@/lib/validate';
import { checkRateLimit } from '@/lib/rate-limit';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const members = await prisma.projectMember.findMany({
      where: { projectId: params.id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(members);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    return errorResponse(msg, 500);
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { member, user } = await requireProjectAccess(params.id);
    if (member.role !== 'OWNER') return errorResponse('Only owners can invite', 403);

    // Rate limit invitations: 10 per minute per user
    const rl = checkRateLimit({ key: `invite:${user.id}`, limit: 10, windowSeconds: 60 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many invitation attempts. Please wait.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const email = validateEmail(body.email);
    const role = body.role ? validateEnum(body.role, 'role', ['MEMBER', 'OWNER']) : 'MEMBER';

    const invitee = await prisma.user.findUnique({ where: { email } });
    if (!invitee) return errorResponse('User not found', 404);
    const existing = await prisma.projectMember.findUnique({ where: { userId_projectId: { userId: invitee.id, projectId: params.id } } });
    if (existing) return errorResponse('Already a member');
    const m = await prisma.projectMember.create({
      data: { userId: invitee.id, projectId: params.id, role },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
    return NextResponse.json(m, { status: 201 });
  } catch (e: unknown) {
    if (e instanceof ValidationError) return errorResponse(e.message, 400);
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    return errorResponse(msg, 500);
  }
}
