import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(date: string | Date): string {
  const now = new Date();
  const d = new Date(date);
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return d.toLocaleDateString();
}

export function getEventIcon(type: string): string {
  const icons: Record<string, string> = {
    COMMIT: '📝', PR_OPENED: '🔀', PR_MERGED: '✅', PR_CLOSED: '❌',
    ISSUE_OPENED: '🐛', ISSUE_CLOSED: '✔️', NOTE: '📒',
    TASK_CREATED: '📋', TASK_COMPLETED: '🎉', DECISION: '⚖️', MANUAL_UPDATE: '💬',
  };
  return icons[type] || '📌';
}

export function getEventLabel(type: string): string {
  const labels: Record<string, string> = {
    COMMIT: 'Commit', PR_OPENED: 'PR Opened', PR_MERGED: 'PR Merged', PR_CLOSED: 'PR Closed',
    ISSUE_OPENED: 'Issue Opened', ISSUE_CLOSED: 'Issue Closed', NOTE: 'Note',
    TASK_CREATED: 'Task Created', TASK_COMPLETED: 'Task Completed',
    DECISION: 'Decision', MANUAL_UPDATE: 'Update',
  };
  return labels[type] || type;
}

export function truncate(str: string, max: number): string {
  return str.length <= max ? str : str.slice(0, max - 3) + '...';
}
