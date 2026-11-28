import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { prisma } from './prisma';
import { NextResponse } from 'next/server';

export async function getSession() {
  return getServerSession(authOptions);
}

export async function requireAuth() {
  const session = await getSession();
  if (!(session?.user as Record<string, unknown>)?.id) throw new Error('Unauthorized');
  const userId = (session!.user as Record<string, unknown>).id as string;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('User not found');
  return user;
}

export async function requireProjectAccess(projectId: string) {
  const user = await requireAuth();
  const member = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: user.id, projectId } },
  });
  if (!member) throw new Error('Not a project member');
  return { user, member };
}

export function errorResponse(msg: string, status = 400) {
  // In production, never leak internal details
  const safeMsg = process.env.NODE_ENV === 'production' && status >= 500
    ? 'Internal server error'
    : msg;
  return NextResponse.json({ error: safeMsg }, { status });
}
