export type VaultTier = 'hot' | 'warm' | 'cold';

export type InboxCheckbox = 'pending' | 'approved' | 'rejected';

export type InboxDecision = 'approve' | 'reject';

export interface VaultStatusReport {
  status: string;
  schema_version: number;
  embedder_id: string;
  embedding_dim: number;
  active_amus: number;
  pending_inbox_count: number;
  approved_inbox_count: number;
  hot_tokens_used: number;
  hot_token_budget: number;
  prefix_hash: string;
}

export interface InboxEntry {
  checkbox: InboxCheckbox;
  tier: VaultTier;
  scope: string;
  proposed_fact: string;
  candidate_id: string;
  target_link: string | null;
  proposed_by: string;
  proposed_date: string;
  supersedes_amu_id: string | null;
}

export interface InboxListResponse {
  inbox_path: string;
  approved_mirror_path: string;
  pending: InboxEntry[];
}

export interface InboxReconcileReport {
  compiled: number;
  rejected: number;
  remaining_pending: number;
}

export interface DecideResponse {
  candidate_id: string;
  decision: InboxDecision;
  reconcile: InboxReconcileReport;
}

export interface DreamReport {
  daily_notes_scanned: number;
  daily_notes_skipped_unchanged: number;
  candidates_staged: number;
  contradictions_flagged: number;
  staged_candidate_ids: string[];
}

export interface SyncReport {
  files_scanned: number;
  files_skipped_unchanged: number;
  files_skipped_self_write: number;
  files_updated: number;
  files_removed: number;
  private_skipped: number;
  amus_indexed: number;
  inbox_approved: number;
  inbox_rejected: number;
  reindexed_amus: number;
}

export interface GitSyncOptionsRequest {
  remote?: string;
  branch?: string;
  push?: boolean;
  commit_message?: string;
}

export interface GitSyncReport {
  remote: string;
  branch: string;
  head_commit: string;
  merged_cleanly: boolean;
  aether_conflicts_resolved: number;
  conflicted_files: string[];
  sync_report: SyncReport;
  pushed: boolean;
}

export interface VaultNotePush {
  path: string;
  content: string;
}

export interface VaultPushRequest {
  notes?: VaultNotePush[];
  deleted_paths?: string[];
  private_paths?: string[];
  inbox_markdown?: string;
  aetherignore?: string;
  run_dream?: boolean;
}

export interface VaultPushResponse {
  sync_report: SyncReport;
  dream_report?: DreamReport;
  inbox_path: string;
  inbox_markdown: string;
  approved_mirror_path: string;
  approved_mirror_markdown: string;
}

export interface VaultPullResponse {
  manifest: Record<string, string>;
  inbox_path: string;
  inbox_markdown: string;
  approved_mirror_path: string;
  approved_mirror_markdown: string;
}

export type VaultEvent =
  | {kind: 'create' | 'modify'; path: string}
  | {kind: 'delete'; path: string}
  | {kind: 'rename'; oldPath: string; newPath: string};
