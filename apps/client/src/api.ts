import { ContentPost, Metric, PostInput } from "./model";
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/$/, "");
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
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
  metrics: () => request<{ source: "demo"; records: Metric[] }>("/analytics"),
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
    request(`/integrations/${provider}/connect`, { method: "POST" }),
};
