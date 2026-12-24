import { ContentPost, PostInput, Platform } from "./model";
import {
  AnalyticsResponse,
  CreatorResponse,
  Integrations,
  PublishJob,
  PublishOptions,
} from "./socialTypes";
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/$/, "");
async function request<T>(
  path: string,
  init?: RequestInit,
  timeout = 15000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error || `Permintaan gagal (${res.status}).`);
    }
    return res.status === 204 ? (undefined as T) : await res.json();
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError")
      throw new Error(
        "Permintaan melewati batas waktu. Muat ulang status sebelum mencoba lagi.",
      );
    if (
      e instanceof Error &&
      (e.name === "AbortError" ||
        e.message.includes("fetch") ||
        e.message.includes("Network"))
    )
      throw new Error(
        "API belum terhubung. Jalankan backend Rust dan periksa EXPO_PUBLIC_API_URL.",
      );
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export const api = {
  posts: () => request<ContentPost[]>("/posts"),
  metrics: async () => {
    const result = await request<AnalyticsResponse>("/analytics");
    if (result.source !== "live")
      throw new Error(
        "Backend masih versi demo. Restart backend Rust untuk memakai integrasi asli.",
      );
    return {
      ...result,
      records: result.records.map((m) => ({
        ...m,
        hour: new Date(m.date).getHours(),
      })),
    };
  },
  integrations: () => request<Integrations>("/integrations"),
  jobs: () => request<PublishJob[]>("/publishing"),
  sync: () =>
    request<{ started: boolean; syncing: boolean }>("/analytics/sync", {
      method: "POST",
    }),
  creator: () => request<CreatorResponse>("/tiktok/creator"),
  publish: (
    id: string,
    platforms: Platform[],
    options: PublishOptions,
    music: boolean,
  ) =>
    request<{ jobs: PublishJob[] }>(
      `/posts/${id}/publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platforms,
          consent: true,
          music_usage_confirmed: music,
          tiktok: options,
        }),
      },
      90000,
    ),
  mediaInfo: (id: string) =>
    request<{ id: string; mime: string; size: number }>(`/media/${id}/info`),
  disconnect: (provider: Platform) =>
    request<{ disconnected: boolean; revoked: boolean; notice: string }>(
      `/integrations/${provider}`,
      { method: "DELETE" },
    ),
  save: (data: PostInput, id?: string) =>
    request<ContentPost>(id ? `/posts/${id}` : "/posts", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  remove: (id: string) => request<void>(`/posts/${id}`, { method: "DELETE" }),
  upload: async (uri: string) => {
    const blob = await (await fetch(uri)).blob();
    return request<{ id: string; mime: string; size: number }>("/media", {
      method: "POST",
      headers: { "Content-Type": blob.type || "application/octet-stream" },
      body: blob,
    });
  },
  connect: (provider: string) =>
    request<{ url: string; expires_in: number }>(
      `/integrations/${provider}/connect`,
      { method: "POST" },
    ),
};
