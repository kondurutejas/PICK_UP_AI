export type EventType =
  | 'COMMIT' | 'PR_OPENED' | 'PR_MERGED' | 'PR_CLOSED'
  | 'ISSUE_OPENED' | 'ISSUE_CLOSED' | 'NOTE'
  | 'TASK_CREATED' | 'TASK_COMPLETED' | 'DECISION' | 'MANUAL_UPDATE';

export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE';
export type DecisionStatus = 'ACTIVE' | 'SUPERSEDED' | 'REVERSED';
export type MemberRole = 'OWNER' | 'MEMBER' | 'VIEWER';

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  missedUpdates: number;
  blockedTasks: number;
  needsAttention: boolean;
  lastActivity: string | null;
  memberCount: number;
  role: string;
}

export interface TimelineEventWithUser {
  id: string;
  type: string;
  title: string;
  content: string | null;
  sourceUrl: string | null;
  sourceId: string | null;
  timestamp: string;
  createdAt: string;
  metadata: Record<string, unknown> | null;
  user: { id: string; name: string; email: string; avatarUrl: string | null } | null;
}

export interface Citation {
  id: string;
  eventId: string;
  title: string;
  type: string;
  sourceUrl: string | null;
  timestamp: string;
}

export interface CatchupSummary {
  projectId: string;
  projectName: string;
  userId: string;
  newEvents: TimelineEventWithUser[];
  lastSeenAt: string | null;
  summary: string;
  suggestedNextStep: string;
  citations: Citation[];
}

export interface HandoffBrief {
  projectName: string;
  projectDescription: string | null;
  goal: string;
  recentWork: { event: TimelineEventWithUser; summary: string }[];
  keyDecisions: { id: string; title: string; rationale: string; status: string; madeBy: string; date: string }[];
  openTasks: { id: string; title: string; status: string; assignee: string | null; description: string | null }[];
  teamMembers: { name: string; role: string; recentContributions: string[] }[];
  citations: Citation[];
}

export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  createdAt: string;
}

export interface RAGContext {
  events: TimelineEventWithUser[];
  tasks: { id: string; title: string; status: string; assignee: string | null }[];
  decisions: { id: string; title: string; rationale: string; status: string }[];
  githubEvents: TimelineEventWithUser[];
}
