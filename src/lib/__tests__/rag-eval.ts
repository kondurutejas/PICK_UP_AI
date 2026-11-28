/* RAG Evaluation – tests for outdated info, conflicting updates, missing evidence */

interface TestCase {
  name: string;
  question: string;
  expectContains: string[];
  expectNotContains?: string[];
}

const cases: TestCase[] = [
  {
    name: 'Outdated blocker — should know fix was merged',
    question: 'Am I still blocked on the login page?',
    expectContains: ['merged', 'PR', 'token', 'fix'],
  },
  {
    name: 'Conflicting updates — fix merged but test still open',
    question: 'Is the sign-in test passing?',
    expectContains: ['sign-in test', 'open', 'still'],
  },
  {
    name: 'Missing evidence — no data about deployment',
    question: 'Has the fix been deployed to production?',
    expectContains: ['staging'],  // only staging is mentioned
  },
  {
    name: 'Decision history — should cite rationale',
    question: 'Why did we choose PKCE flow?',
    expectContains: ['PKCE', 'secure', 'SPA'],
  },
  {
    name: 'Who did what — attribute correctly',
    question: 'Who fixed the API issue?',
    expectContains: ['Jordan'],
  },
];

async function runEval() {
  console.log('🧪 RAG Evaluation Suite\n');
  let passed = 0;
  let failed = 0;

  for (const tc of cases) {
    // In a real eval we'd hit the /api/projects/[id]/chat endpoint
    // For now, test the demo chat function directly
    const { chatWithContext } = await import('../ai');
    
    // Build mock context matching the seed data
    const result = await chatWithContext({
      message: tc.question,
      projectId: 'test',
      userId: 'test',
      context: {
        events: [
          { id: '1', type: 'MANUAL_UPDATE', title: 'Pausing login page — blocked by API bug', content: 'Blocked by /auth/token 500 error', sourceUrl: null, sourceId: null, timestamp: new Date(Date.now() - 7 * 86400000).toISOString(), createdAt: '', metadata: null, user: { id: 'a', name: 'Alex Chen', email: 'alex@demo.com', avatarUrl: null } },
          { id: '2', type: 'PR_MERGED', title: 'Fix token endpoint null pointer (#43)', content: 'Fixes #42. Merged.', sourceUrl: 'https://github.com/acme/auth-service/pull/43', sourceId: 'github:pr:43:merged', timestamp: new Date(Date.now() - 3 * 86400000).toISOString(), createdAt: '', metadata: { prNumber: 43, closesIssues: [42] }, user: { id: 'j', name: 'Jordan Lee', email: 'jordan@demo.com', avatarUrl: null } },
          { id: '3', type: 'MANUAL_UPDATE', title: 'Token endpoint fix deployed to staging', content: 'The fix is on staging. Sign-in test still needs to be run.', sourceUrl: null, sourceId: null, timestamp: new Date(Date.now() - 86400000).toISOString(), createdAt: '', metadata: null, user: { id: 'j', name: 'Jordan Lee', email: 'jordan@demo.com', avatarUrl: null } },
        ],
        tasks: [
          { id: 't1', title: 'Implement login page UI', status: 'BLOCKED', assignee: 'Alex Chen' },
          { id: 't2', title: 'Run sign-in end-to-end test', status: 'OPEN', assignee: null },
          { id: 't3', title: 'Fix /auth/token 500 error', status: 'DONE', assignee: 'Jordan Lee' },
        ],
        decisions: [
          { id: 'd1', title: 'Use OAuth2 PKCE flow for login', rationale: 'PKCE flow is more secure for SPAs than implicit flow. It prevents authorization code interception attacks.', status: 'ACTIVE' },
        ],
        githubEvents: [
          { id: '2', type: 'PR_MERGED', title: 'Fix token endpoint null pointer (#43)', content: 'Fixes #42', sourceUrl: 'https://github.com/acme/auth-service/pull/43', sourceId: 'github:pr:43:merged', timestamp: new Date(Date.now() - 3 * 86400000).toISOString(), createdAt: '', metadata: null, user: { id: 'j', name: 'Jordan Lee', email: 'jordan@demo.com', avatarUrl: null } },
        ],
      },
    });

    const content = result.content.toLowerCase();
    const allFound = tc.expectContains.every(kw => content.includes(kw.toLowerCase()));
    const noneFound = tc.expectNotContains ? tc.expectNotContains.every(kw => !content.includes(kw.toLowerCase())) : true;
    const pass = allFound && noneFound;

    console.log(`${pass ? '✅' : '❌'} ${tc.name}`);
    if (!pass) {
      console.log(`   Q: ${tc.question}`);
      console.log(`   A: ${result.content.slice(0, 200)}`);
      console.log(`   Expected: ${tc.expectContains.join(', ')}`);
      failed++;
    } else {
      passed++;
    }
  }

  console.log(`\n${passed}/${cases.length} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

runEval().catch(e => { console.error(e); process.exit(1); });
