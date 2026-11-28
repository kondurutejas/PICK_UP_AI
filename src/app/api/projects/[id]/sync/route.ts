import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireProjectAccess, errorResponse } from '@/lib/session';
import { syncGitHub } from '@/lib/github';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { user } = await requireProjectAccess(params.id);

    // Rate limit sync: 5 times per minute per project
    const rl = checkRateLimit({ key: `sync:${params.id}`, limit: 5, windowSeconds: 60 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Sync rate limited. Please wait before syncing again.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    const project = await prisma.project.findUnique({ where: { id: params.id } });
    if (!project) return errorResponse('Not found', 404);
    if (!project.githubRepo || !project.githubOwner) return errorResponse('No GitHub repo configured', 400);
    const result = await syncGitHub(project);
    return NextResponse.json(result);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    if (msg === 'Not a project member') return errorResponse('Forbidden', 403);
    return errorResponse(msg, 500);
  }
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireProjectAccess(params.id);
    const state = await prisma.githubSyncState.findUnique({ where: { projectId: params.id } });
    return NextResponse.json(state || { status: 'IDLE', lastSyncedAt: null });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    return errorResponse(msg, 500);
  }
}
