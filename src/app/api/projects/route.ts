import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth, errorResponse } from '@/lib/session';

export async function GET() {
  try {
    const user = await requireAuth();
    const memberships = await prisma.projectMember.findMany({
      where: { userId: user.id },
      include: {
        project: {
          include: {
            members: true,
            tasks: { where: { status: 'BLOCKED' } },
            events: { orderBy: { timestamp: 'desc' }, take: 1 },
          },
        },
      },
    });

    const projects = await Promise.all(
      memberships.map(async (m) => {
        const pos = await prisma.catchupPosition.findUnique({
          where: { userId_projectId: { userId: user.id, projectId: m.projectId } },
        });
        const missedUpdates = pos?.lastSeenAt
          ? await prisma.timelineEvent.count({ where: { projectId: m.projectId, timestamp: { gt: pos.lastSeenAt } } })
          : await prisma.timelineEvent.count({ where: { projectId: m.projectId } });

        return {
          id: m.project.id,
          name: m.project.name,
          description: m.project.description,
          missedUpdates,
          blockedTasks: m.project.tasks.length,
          needsAttention: m.project.tasks.length > 0 || missedUpdates > 5,
          lastActivity: m.project.events[0]?.timestamp || null,
          memberCount: m.project.members.length,
          role: m.role,
        };
      })
    );
    return NextResponse.json(projects);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error';
    if (msg === 'Unauthorized') return errorResponse(msg, 401);
    return errorResponse(msg, 500);
  }
}
