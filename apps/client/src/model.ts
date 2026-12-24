export type Platform = "instagram" | "tiktok";
export type PlatformFilter = Platform | "all";
export type Page =
  "dashboard" | "calendar" | "content" | "analytics" | "ideas" | "accounts";
export type Format = "Reels" | "Video" | "Carousel" | "Foto";
export interface ContentPost {
  id: string;
  title: string;
  caption: string;
  platforms: Platform[];
  format: Format;
  status: "draft" | "planned";
  scheduled_at: string | null;
  media_id: string | null;
  created_at: string;
}
export type PostInput = Omit<ContentPost, "id" | "created_at">;
export interface Metric {
  id: string;
  title: string;
  format: Format;
  platform: Platform;
  date: string;
  hour: number;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  account_id?: string;
  thumbnail_url?: string | null;
  permalink?: string | null;
}
export interface Idea {
  title: string;
  hook: string;
  reason: string;
  format: Format;
  platform: Platform;
  category: string;
}
export const platforms: Record<
  Platform,
  { name: string; color: string; bg: string }
> = {
  instagram: { name: "Instagram", color: "#936174", bg: "#f7f1f2" },
  tiktok: { name: "TikTok", color: "#34423b", bg: "#f0f3f1" },
};
export const compact = (n: number | null) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("id-ID", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n);
export const number = (n: number | null) =>
  n === null ? "—" : new Intl.NumberFormat("id-ID").format(n);
export const interactions = (m: Metric) =>
  m.likes === null || m.comments === null || m.shares === null
    ? null
    : m.likes + m.comments + m.shares;
export function selectMetrics(
  records: Metric[],
  platform: PlatformFilter,
  days: number,
) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  return records.filter(
    (m) =>
      (platform === "all" || m.platform === platform) &&
      new Date(m.date) >= start,
  );
}
export function summarize(records: Metric[]) {
  const known = records.filter(
    (m): m is Metric & { views: number } => m.views !== null,
  );
  const views = known.reduce((s, m) => s + m.views, 0);
  const complete = known.filter((m) => interactions(m) !== null);
  const completeViews = complete.reduce((s, m) => s + m.views, 0);
  const engagement = records.reduce((s, m) => s + (interactions(m) ?? 0), 0);
  const engagementKnown = records.filter(
    (m) => interactions(m) !== null,
  ).length;
  const groups = Object.entries(
    known.reduce<Record<string, { count: number; views: number }>>((a, m) => {
      const g = a[m.format] ?? { count: 0, views: 0 };
      g.count++;
      g.views += m.views;
      a[m.format] = g;
      return a;
    }, {}),
  )
    .map(([format, m]) => ({
      format: format as Format,
      ...m,
      average: m.views / m.count,
    }))
    .sort((a, b) => b.average - a.average);
  const hours = Object.entries(
    known.reduce<Record<string, { count: number; views: number }>>((a, m) => {
      const g = a[m.hour] ?? { count: 0, views: 0 };
      g.count++;
      g.views += m.views;
      a[m.hour] = g;
      return a;
    }, {}),
  )
    .map(([hour, m]) => ({
      hour: Number(hour),
      average: m.views / m.count,
      count: m.count,
    }))
    .sort((a, b) => b.average - a.average);
  return {
    views,
    engagement,
    rate: completeViews
      ? (complete.reduce((s, m) => s + (interactions(m) ?? 0), 0) /
          completeViews) *
        100
      : null,
    rateKnown: complete.length,
    viewsKnown: known.length,
    engagementKnown,
    count: records.length,
    groups,
    hours,
    top: [...known].sort((a, b) => b.views - a.views),
  };
}
export function getIdeas(records: Metric[]): Idea[] {
  const stats = summarize(records);
  const top = stats.top[0];
  if (!top || top.views <= 0) return [];
  const format = stats.groups[0].format;
  return [
    {
      title: "Bikin seri lanjutan konten terbaikmu",
      hook: `Lanjutan dari ${top.title.toLowerCase()}. Ini bagian keduanya!`,
      reason: `“${top.title}” mendapat ${compact(top.views)} views, tertinggi pada periode ini.`,
      format: top.format,
      platform: top.platform,
      category: "Lanjutkan momentum",
    },
    {
      title: "Bagikan 3 tips praktis dalam 30 detik",
      hook: "Kalau baru mulai bikin konten, simpan 3 tips ini dulu.",
      reason: `${format} punya rata-rata ${compact(stats.groups[0].average)} views dari ${stats.groups[0].count} konten, paling tinggi di periode ini.`,
      format,
      platform: format === "Video" ? "tiktok" : "instagram",
      category: "Format unggulan",
    },
    {
      title: "Ceritakan proses di balik hasilnya",
      hook: "Hasilnya kelihatan mudah. Ini proses yang jarang diperlihatkan.",
      reason: `Coba rencanakan pukul ${stats.hours[0].hour}.00 pada zona waktu perangkat, jam dengan rata-rata views tertinggi dari ${stats.hours[0].count} konten. Ini korelasi dan ide eksperimen, bukan jaminan hasil.`,
      format: "Reels",
      platform: "instagram",
      category: "Eksperimen berikutnya",
    },
  ];
}
