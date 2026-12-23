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
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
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
  instagram: { name: "Instagram", color: "#b74b8b", bg: "#fceef5" },
  tiktok: { name: "TikTok", color: "#29304a", bg: "#edf0f5" },
};
export const compact = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
export const number = (n: number) => new Intl.NumberFormat("id-ID").format(n);
export const interactions = (m: Metric) =>
  m.likes + m.comments + m.shares + m.saves;
export function demoMetrics(): Metric[] {
  const samples: [string, Format, Platform, number][] = [
    ["Rutinitas pagi yang bikin produktif", "Reels", "instagram", 48200],
    ["3 tools favorit kreator", "Video", "tiktok", 72100],
    ["Di balik layar: studio kecilku", "Reels", "instagram", 31500],
    ["Cara bikin konten dalam 15 menit", "Video", "tiktok", 58900],
    ["Checklist sebelum posting", "Carousel", "instagram", 22400],
    ["Satu hari jadi content creator", "Video", "tiktok", 41200],
    ["5 ide konten saat kehabisan ide", "Carousel", "instagram", 36700],
    ["Setup meja kerja minimalis", "Foto", "instagram", 18200],
  ];
  return Array.from({ length: 56 }, (_, i) => {
    const [title, format, platform, base] = samples[i % 8];
    const views = Math.floor((base * (70 + ((i * 17) % 60))) / 100);
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(i / 2));
    return {
      id: `sample-${i}`,
      title,
      format,
      platform,
      date: date.toISOString(),
      hour: [9, 12, 18, 19, 20, 21][i % 6],
      views,
      likes: Math.floor(views / 19),
      comments: Math.floor(views / 260),
      shares: Math.floor(views / 145),
      saves: Math.floor(views / 96),
    };
  });
}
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
  const views = records.reduce((s, m) => s + m.views, 0);
  const engagement = records.reduce((s, m) => s + interactions(m), 0);
  const groups = Object.entries(
    records.reduce<Record<string, { count: number; views: number }>>((a, m) => {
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
    records.reduce<Record<string, { count: number; views: number }>>((a, m) => {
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
    rate: views ? (engagement / views) * 100 : 0,
    count: records.length,
    groups,
    hours,
    top: [...records].sort((a, b) => b.views - a.views),
  };
}
export function getIdeas(records: Metric[]): Idea[] {
  const stats = summarize(records);
  const top = stats.top[0];
  if (!top) return [];
  const format = stats.groups[0].format;
  return [
    {
      title: "Bikin seri lanjutan konten terbaikmu",
      hook: `Banyak yang tanya soal ${top.title.toLowerCase()}. Ini bagian keduanya!`,
      reason: `“${top.title}” mendapat ${compact(top.views)} views, tertinggi pada periode ini.`,
      format: top.format,
      platform: top.platform,
      category: "Lanjutkan momentum",
    },
    {
      title: "Bagikan 3 tips praktis dalam 30 detik",
      hook: "Kalau baru mulai bikin konten, simpan 3 tips ini dulu.",
      reason: `${format} punya rata-rata ${compact(stats.groups[0].average)} views dari ${stats.groups[0].count} sampel, paling tinggi di periode ini.`,
      format,
      platform: format === "Video" ? "tiktok" : "instagram",
      category: "Format unggulan",
    },
    {
      title: "Ceritakan proses di balik hasilnya",
      hook: "Hasilnya kelihatan mudah. Ini proses yang jarang diperlihatkan.",
      reason: `Coba rencanakan pukul ${stats.hours[0].hour}.00, jam dengan rata-rata views tertinggi dari ${stats.hours[0].count} sampel. Ini eksperimen, bukan jaminan hasil.`,
      format: "Reels",
      platform: "instagram",
      category: "Eksperimen berikutnya",
    },
  ];
}
