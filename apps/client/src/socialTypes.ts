import type { ContentPost, Platform } from "./model";
export interface Account {
  provider: Platform;
  user_id: string;
  username: string;
  connected_at: string;
  synced_at: string | null;
  sync_error: string | null;
}
export interface Integrations {
  mode: "live";
  accounts: Account[];
  providers: { id: Platform; available: boolean; missing: string[] }[];
  syncing: boolean;
}
export interface AnalyticsResponse {
  source: "live";
  records: import("./model").Metric[];
  warnings: { provider: string; error: string }[];
  synced_at: string | null;
  notice: string;
}
export interface PublishOptions {
  privacy_level: string | null;
  disable_comment: boolean;
  disable_duet: boolean;
  disable_stitch: boolean;
  commercial_content: boolean;
  brand_organic: boolean;
  brand_content: boolean;
  is_aigc: boolean;
}
export interface CreatorResponse {
  account: { user_id: string; username: string };
  creator: {
    creator_username?: string;
    creator_nickname?: string;
    creator_avatar_url?: string;
    privacy_level_options: string[];
    comment_disabled: boolean;
    duet_disabled: boolean;
    stitch_disabled: boolean;
    max_video_post_duration_sec: number;
  };
}
export interface PublishJob {
  id: string;
  post_id: string;
  provider: Platform;
  account_id: string;
  status:
    | "queued"
    | "initializing"
    | "uploading"
    | "processing"
    | "publishing"
    | "published"
    | "failed"
    | "needs_review";
  error: string | null;
  result_id: string | null;
  remote_id: string | null;
  created_at: string;
  snapshot: ContentPost;
}
