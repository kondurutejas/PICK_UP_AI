/* Seed script – creates the flagship demo scenario:
   Alex Chen was building the login page, got blocked by a broken API.
   Jordan Lee merged the fix on GitHub while Alex was away.
   Sam Rivera is a new teammate who needs a handoff brief.
   Three projects, three users, full timeline. */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding PickUp AI demo data...');

  // Clean slate
  await prisma.chatMessage.deleteMany();
  await prisma.catchupPosition.deleteMany();
  await prisma.eventRelation.deleteMany();
  await prisma.decision.deleteMany();
  await prisma.task.deleteMany();
  await prisma.githubSyncLog.deleteMany();
  await prisma.githubSyncState.deleteMany();
  await prisma.timelineEvent.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  const hash = await bcrypt.hash('password123', 10);

  // ── Users ──────────────────────────────────────────────────────────
  const alex = await prisma.user.create({ data: { name: 'Alex Chen', email: 'alex@demo.com', passwordHash: hash, avatarUrl: null } });
  const jordan = await prisma.user.create({ data: { name: 'Jordan Lee', email: 'jordan@demo.com', passwordHash: hash, avatarUrl: null } });
  const sam = await prisma.user.create({ data: { name: 'Sam Rivera', email: 'sam@demo.com', passwordHash: hash, avatarUrl: null } });

  // ── Projects ───────────────────────────────────────────────────────
  const authApp = await prisma.project.create({ data: { name: 'Auth Service', description: 'Authentication microservice with OAuth2 and SSO. Currently rebuilding the login flow.', githubOwner: 'acme', githubRepo: 'auth-service' } });
  const dashboard = await prisma.project.create({ data: { name: 'Dashboard UI', description: 'Customer-facing analytics dashboard. React + D3 charts.', githubOwner: 'acme', githubRepo: 'dashboard-ui' } });
  const mobileApp = await prisma.project.create({ data: { name: 'Mobile App', description: 'iOS and Android app using React Native.', githubOwner: 'acme', githubRepo: 'mobile-app' } });

  // ── Memberships ────────────────────────────────────────────────────
  await prisma.projectMember.createMany({ data: [
    { userId: alex.id, projectId: authApp.id, role: 'OWNER' },
    { userId: jordan.id, projectId: authApp.id, role: 'MEMBER' },
    { userId: sam.id, projectId: authApp.id, role: 'MEMBER' },
    { userId: alex.id, projectId: dashboard.id, role: 'MEMBER' },
    { userId: jordan.id, projectId: dashboard.id, role: 'OWNER' },
    { userId: alex.id, projectId: mobileApp.id, role: 'MEMBER' },
    { userId: sam.id, projectId: mobileApp.id, role: 'OWNER' },
  ] });

  // ── GitHub Sync State ──────────────────────────────────────────────
  await prisma.githubSyncState.createMany({ data: [
    { projectId: authApp.id, status: 'IDLE', lastSyncedAt: new Date() },
    { projectId: dashboard.id, status: 'IDLE' },
    { projectId: mobileApp.id, status: 'IDLE' },
  ] });

  // ── Auth Service Timeline (the flagship demo) ─────────────────────
  const now = new Date();
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);
  const hoursAgo = (n: number) => new Date(now.getTime() - n * 3600000);

  // Week ago: Alex was working on login page
  const e1 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: alex.id, type: 'NOTE',
    title: 'Started login page redesign',
    content: 'Beginning work on the new login page with OAuth2 support. Using the new design mockups from Figma.',
    timestamp: daysAgo(10),
  } });

  const e2 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: alex.id, type: 'COMMIT',
    title: 'feat: Add login form component',
    content: 'Added the basic login form with email/password fields and OAuth buttons.',
    sourceUrl: 'https://github.com/acme/auth-service/commit/abc1234',
    sourceId: 'github:commit:abc1234',
    timestamp: daysAgo(9),
    metadata: { sha: 'abc1234', author: 'Alex Chen' },
  } });

  // Alex hits the API blocker
  const e3 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: alex.id, type: 'ISSUE_OPENED',
    title: 'API returns 500 on /auth/token endpoint',
    content: 'The token endpoint is returning 500 errors. This blocks the login page work since we can\'t test authentication.',
    sourceUrl: 'https://github.com/acme/auth-service/issues/42',
    sourceId: 'github:issue:42',
    timestamp: daysAgo(8),
    metadata: { issueNumber: 42, author: 'alexchen' },
  } });

  const e4 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: alex.id, type: 'MANUAL_UPDATE',
    title: 'Pausing login page — blocked by API bug',
    content: 'Can\'t proceed with login page testing until the /auth/token 500 error is fixed. Moving to other tasks.',
    timestamp: daysAgo(7),
  } });

  // ─── While Alex is away (days 6 → 1) ──────────────────────────────
  const e5 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: jordan.id, type: 'COMMIT',
    title: 'fix: Resolve null pointer in token handler',
    content: 'The token handler was not checking for null user context. Added null check and proper error handling.',
    sourceUrl: 'https://github.com/acme/auth-service/commit/def5678',
    sourceId: 'github:commit:def5678',
    timestamp: daysAgo(5),
    metadata: { sha: 'def5678', author: 'Jordan Lee' },
  } });

  const e6 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: jordan.id, type: 'PR_OPENED',
    title: 'Fix token endpoint null pointer (#43)',
    content: 'Fixes #42. The /auth/token endpoint was crashing because the user context wasn\'t being passed from middleware.',
    sourceUrl: 'https://github.com/acme/auth-service/pull/43',
    sourceId: 'github:pr:43',
    timestamp: daysAgo(4),
    metadata: { prNumber: 43, author: 'jordanlee', closesIssues: [42] },
  } });

  const e7 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: jordan.id, type: 'PR_MERGED',
    title: 'Fix token endpoint null pointer (#43)',
    content: 'Merged! The /auth/token endpoint should now work correctly. Tests passing.',
    sourceUrl: 'https://github.com/acme/auth-service/pull/43',
    sourceId: 'github:pr:43:merged',
    timestamp: daysAgo(3),
    metadata: { prNumber: 43, author: 'jordanlee', closesIssues: [42] },
  } });

  const e8 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: jordan.id, type: 'COMMIT',
    title: 'test: Add integration tests for token endpoint',
    content: 'Added tests to prevent regression on the token endpoint.',
    sourceUrl: 'https://github.com/acme/auth-service/commit/ghi9012',
    sourceId: 'github:commit:ghi9012',
    timestamp: daysAgo(2),
    metadata: { sha: 'ghi9012', author: 'Jordan Lee' },
  } });

  const e9 = await prisma.timelineEvent.create({ data: {
    projectId: authApp.id, userId: jordan.id, type: 'MANUAL_UPDATE',
    title: 'Token endpoint fix deployed to staging',
    content: 'The fix is now on staging. Login page work can resume. The sign-in test still needs to be run.',
    timestamp: daysAgo(1),
  } });

  // Link the PR merge to the issue (resolves relationship)
  await prisma.eventRelation.create({ data: { fromEventId: e7.id, toEventId: e3.id, relationType: 'resolves' } });

  // ── Tasks ──────────────────────────────────────────────────────────
  const t1 = await prisma.task.create({ data: {
    projectId: authApp.id, assigneeId: alex.id,
    title: 'Implement login page UI', status: 'BLOCKED',
    description: 'Complete the login page with OAuth2 buttons. Blocked by API issue #42.',
  } });
  const t2 = await prisma.task.create({ data: {
    projectId: authApp.id, assigneeId: null,
    title: 'Run sign-in end-to-end test', status: 'OPEN',
    description: 'After the API fix is deployed, run the full sign-in test suite.',
  } });
  const t3 = await prisma.task.create({ data: {
    projectId: authApp.id, assigneeId: jordan.id,
    title: 'Fix /auth/token 500 error', status: 'DONE',
    description: 'Null pointer in token handler caused 500 errors.',
    linkedEventId: e7.id,
  } });
  const t4 = await prisma.task.create({ data: {
    projectId: authApp.id, assigneeId: alex.id,
    title: 'Add SSO provider configuration', status: 'OPEN',
    description: 'Set up configuration for Google and GitHub SSO providers.',
  } });

  // ── Decisions ──────────────────────────────────────────────────────
  await prisma.decision.create({ data: {
    projectId: authApp.id, userId: alex.id,
    title: 'Use OAuth2 PKCE flow for login',
    rationale: 'PKCE flow is more secure for SPAs than implicit flow. It prevents authorization code interception attacks. We considered implicit flow (simpler but deprecated) and server-side flow (requires backend sessions).',
    status: 'ACTIVE', linkedEventId: e1.id,
  } });
  await prisma.decision.create({ data: {
    projectId: authApp.id, userId: jordan.id,
    title: 'Add null checks in middleware chain',
    rationale: 'The middleware was passing potentially null user context. Rather than adding null checks everywhere, we added a guard middleware that returns 401 early if context is missing. This is a pattern we should adopt across all endpoints.',
    status: 'ACTIVE', linkedEventId: e5.id,
  } });

  // ── Alex's catchup position: 7 days ago (before Jordan's fix) ─────
  await prisma.catchupPosition.create({ data: {
    userId: alex.id, projectId: authApp.id,
    lastSeenAt: daysAgo(7), lastSeenEventId: e4.id,
  } });

  // Jordan is caught up
  await prisma.catchupPosition.create({ data: {
    userId: jordan.id, projectId: authApp.id,
    lastSeenAt: now, lastSeenEventId: e9.id,
  } });

  // Sam has never visited
  // (no catchup position = sees everything)

  // ── Dashboard UI Project ───────────────────────────────────────────
  await prisma.timelineEvent.create({ data: {
    projectId: dashboard.id, userId: jordan.id, type: 'COMMIT',
    title: 'feat: Add bar chart component',
    sourceUrl: 'https://github.com/acme/dashboard-ui/commit/xyz111',
    sourceId: 'github:commit:xyz111',
    timestamp: daysAgo(3),
    metadata: { sha: 'xyz111', author: 'Jordan Lee' },
  } });
  await prisma.timelineEvent.create({ data: {
    projectId: dashboard.id, userId: alex.id, type: 'NOTE',
    title: 'Need to decide on chart library',
    content: 'We need to choose between D3, Recharts, and Nivo for the dashboard charts.',
    timestamp: daysAgo(5),
  } });
  await prisma.task.create({ data: { projectId: dashboard.id, assigneeId: jordan.id, title: 'Build date range filter', status: 'IN_PROGRESS' } });
  await prisma.task.create({ data: { projectId: dashboard.id, assigneeId: alex.id, title: 'Design mobile layout', status: 'OPEN' } });

  // ── Mobile App Project ─────────────────────────────────────────────
  await prisma.timelineEvent.create({ data: {
    projectId: mobileApp.id, userId: sam.id, type: 'COMMIT',
    title: 'chore: Set up React Native project',
    sourceUrl: 'https://github.com/acme/mobile-app/commit/mob111',
    sourceId: 'github:commit:mob111',
    timestamp: daysAgo(6),
    metadata: { sha: 'mob111', author: 'Sam Rivera' },
  } });
  await prisma.timelineEvent.create({ data: {
    projectId: mobileApp.id, userId: sam.id, type: 'NOTE',
    title: 'iOS simulator working, Android still pending',
    content: 'Got the iOS sim running. Need to set up Android SDK and emulator.',
    timestamp: daysAgo(4),
  } });
  await prisma.task.create({ data: { projectId: mobileApp.id, assigneeId: sam.id, title: 'Set up Android development environment', status: 'IN_PROGRESS' } });
  await prisma.task.create({ data: { projectId: mobileApp.id, assigneeId: alex.id, title: 'Implement shared auth module', status: 'OPEN' } });

  console.log('✅ Seed complete!');
  console.log('');
  console.log('Demo accounts (password: password123):');
  console.log('  alex@demo.com   — Developer returning after a week (sees missed updates)');
  console.log('  jordan@demo.com — Teammate who merged the fix (fully caught up)');
  console.log('  sam@demo.com    — New teammate joining (sees everything, can use handoff)');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
