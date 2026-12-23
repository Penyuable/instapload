import React, { useState } from "react";
import {
  View,
  TextInput,
  Pressable,
  Image,
  Share,
  Platform as OS,
} from "react-native";
import {
  Button,
  Card,
  colors,
  Empty,
  Icon,
  Pill,
  PlatformBadge,
  SectionHead,
  Txt,
  s,
} from "./ui";
import { API_URL } from "./api";
import {
  ContentPost,
  getIdeas,
  Idea,
  Metric,
  number,
  Platform,
  summarize,
} from "./model";
import {
  PerformanceChart,
  PlatformCard,
  StatCards,
  Thumbnail,
  TopContent,
} from "./dashboard";

export function ContentScreen({
  posts,
  search,
  setSearch,
  edit,
  create,
  remove,
  online,
}: {
  posts: ContentPost[];
  search: string;
  setSearch: (v: string) => void;
  edit: (post: ContentPost) => void;
  create: () => void;
  remove: (post: ContentPost) => void;
  online: boolean;
}) {
  const [status, setStatus] = useState("all");
  const [platform, setPlatform] = useState("all");
  const filtered = posts.filter(
    (p) =>
      (status === "all" || status === p.status) &&
      (platform === "all" || p.platforms.includes(platform as Platform)) &&
      `${p.title} ${p.caption}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <View style={{ gap: 20 }}>
      <Card>
        <View style={[s.row, { flexWrap: "wrap", gap: 9 }]}>
          {[
            ["all", "Semua konten"],
            ["draft", "Draft"],
            ["planned", "Rencana lokal"],
          ].map(([key, label]) => (
            <Button
              key={key}
              small
              variant={status === key ? "primary" : "ghost"}
              label={`${label} (${posts.filter((p) => key === "all" || p.status === key).length})`}
              onPress={() => setStatus(key)}
            />
          ))}
          <View style={{ flex: 1 }} />
          <Button
            small
            label={
              platform === "all"
                ? "Semua platform"
                : platform === "instagram"
                  ? "Instagram"
                  : "TikTok"
            }
            icon="filter"
            variant="secondary"
            onPress={() =>
              setPlatform((p) =>
                p === "all"
                  ? "instagram"
                  : p === "instagram"
                    ? "tiktok"
                    : "all",
              )
            }
          />
        </View>
        <View style={[s.row, s.field, { marginTop: 18, gap: 9 }]}>
          <Icon name="search" size={16} />
          <TextInput
            accessibilityLabel="Cari konten"
            placeholder="Cari judul atau caption konten..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
            style={
              {
                flex: 1,
                color: colors.ink,
                fontSize: 12,
                fontFamily: "DMSans_400Regular",
                outlineStyle: "none",
              } as any
            }
          />
        </View>
      </Card>
      {!online && (
        <Card style={{ backgroundColor: "#fff8eb", padding: 16 }}>
          <Txt style={{ fontSize: 12, color: "#9c7939" }}>
            Backend belum terhubung. Hubungkan API untuk memuat dan menyimpan
            draft.
          </Txt>
        </Card>
      )}
      {filtered.length === 0 ? (
        <Card>
          <Empty
            title={
              posts.length
                ? "Tidak ada konten yang cocok"
                : "Cerita pertamamu dimulai di sini"
            }
            text={
              posts.length
                ? "Ubah kata pencarian atau filter untuk melihat konten lainnya."
                : "Unggah media, tulis caption, lalu simpan sebagai draft atau rencana konten lokal."
            }
            action={<Button label="Buat konten" icon="plus" onPress={create} />}
          />
        </Card>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
          {filtered.map((p, i) => (
            <Card
              key={p.id}
              style={{
                flexBasis: 285,
                flexGrow: 1,
                maxWidth: 500,
                padding: 20,
              }}
            >
              <View style={[s.row, { gap: 13, marginBottom: 18 }]}>
                {p.media_id ? (
                  <View
                    style={{
                      width: 55,
                      height: 60,
                      borderRadius: 9,
                      overflow: "hidden",
                      backgroundColor: colors.purpleLight,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="film" color={colors.purple} />
                    <Image
                      source={{ uri: `${API_URL}/api/media/${p.media_id}` }}
                      style={{ position: "absolute", width: 55, height: 60 }}
                      accessibilityLabel="Media konten"
                    />
                  </View>
                ) : (
                  <Thumbnail index={i} size={55} />
                )}
                <View style={{ flex: 1, gap: 8 }}>
                  <Pill
                    color={p.status === "draft" ? "#8c83a4" : colors.green}
                    bg={p.status === "draft" ? "#f1eef7" : "#eaf6f1"}
                  >
                    {p.status === "draft" ? "Draft" : "Rencana lokal"}
                  </Pill>
                  <Txt style={{ fontSize: 10, color: colors.muted }}>
                    {p.format}
                    {!p.media_id ? " · Belum ada media" : ""}
                  </Txt>
                </View>
              </View>
              <Txt
                style={{ fontSize: 15, fontWeight: "700", marginBottom: 9 }}
                lines={2}
              >
                {p.title}
              </Txt>
              <Txt
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  lineHeight: 20,
                  minHeight: 40,
                }}
                lines={2}
              >
                {p.caption || "Caption belum ditulis."}
              </Txt>
              <View
                style={[s.row, { gap: 6, marginTop: 14, flexWrap: "wrap" }]}
              >
                {p.platforms.map((platform) => (
                  <PlatformBadge key={platform} platform={platform} />
                ))}
              </View>
              {p.scheduled_at && (
                <Txt
                  style={{ fontSize: 10, color: colors.muted, marginTop: 15 }}
                >
                  {new Date(p.scheduled_at).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </Txt>
              )}
              <View
                style={[
                  s.row,
                  {
                    gap: 8,
                    marginTop: 20,
                    borderTopWidth: 1,
                    borderColor: colors.border,
                    paddingTop: 15,
                  },
                ]}
              >
                <Button
                  small
                  label="Edit konten"
                  icon="edit-2"
                  variant="secondary"
                  onPress={() => edit(p)}
                />
                <Button
                  small
                  label="Hapus"
                  icon="trash-2"
                  variant="ghost"
                  onPress={() => remove(p)}
                />
              </View>
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

export function CalendarScreen({
  posts,
  edit,
  create,
}: {
  posts: ContentPost[];
  edit: (p: ContentPost) => void;
  create: (date?: Date) => void;
}) {
  const [month, setMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selected, setSelected] = useState(new Date());
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const first = (month.getDay() + 6) % 7;
  const count = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const planned = posts.filter((p) => p.status === "planned" && p.scheduled_at);
  const dayPosts = planned
    .filter((p) => key(new Date(p.scheduled_at!)) === key(selected))
    .sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!));
  return (
    <View style={{ gap: 20 }}>
      <Card>
        <SectionHead
          title={month.toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric",
          })}
          subtitle="Rencana lokal · belum terjadwal di platform sosial"
          action={
            <View style={[s.row, { gap: 7 }]}>
              <Button
                small
                variant="secondary"
                label="Sebelumnya"
                icon="chevron-left"
                onPress={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() - 1, 1),
                  )
                }
              />
              <Button
                small
                variant="secondary"
                label="Berikutnya"
                icon="chevron-right"
                onPress={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() + 1, 1),
                  )
                }
              />
            </View>
          }
        />
        <View style={{ flexDirection: "row" }}>
          {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
            <Txt
              key={d}
              style={{
                width: "14.2857%",
                textAlign: "center",
                color: colors.muted,
                fontSize: 11,
                paddingVertical: 12,
              }}
            >
              {d}
            </Txt>
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {Array.from(
            { length: Math.ceil((first + count) / 7) * 7 },
            (_, i) => {
              const day = i - first + 1;
              const valid = day > 0 && day <= count;
              const date = new Date(month.getFullYear(), month.getMonth(), day);
              const contents = valid
                ? planned.filter(
                    (p) => key(new Date(p.scheduled_at!)) === key(date),
                  )
                : [];
              const active = valid && key(date) === key(selected);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    valid ? date.toLocaleDateString("id-ID") : "Di luar bulan"
                  }
                  key={i}
                  disabled={!valid}
                  onPress={() => setSelected(date)}
                  style={{
                    width: "14.2857%",
                    minHeight: 78,
                    borderWidth: 0.5,
                    borderColor: colors.border,
                    padding: 10,
                    gap: 6,
                    backgroundColor: active
                      ? colors.purpleLight
                      : valid
                        ? "#fff"
                        : "#fafbfe",
                  }}
                >
                  {valid && (
                    <>
                      <Txt
                        style={{
                          fontSize: 12,
                          fontWeight: active ? "700" : "400",
                          color: active
                            ? colors.purple
                            : key(date) === key(new Date())
                              ? colors.green
                              : colors.ink,
                        }}
                      >
                        {day}
                      </Txt>
                      {contents.length > 0 && (
                        <>
                          <View style={{ flexDirection: "row", gap: 3 }}>
                            {contents.slice(0, 3).map((p) => (
                              <View
                                key={p.id}
                                style={{
                                  width: 5,
                                  height: 5,
                                  backgroundColor: colors.purple,
                                  borderRadius: 5,
                                }}
                              />
                            ))}
                          </View>
                          <Txt style={{ fontSize: 9, color: colors.purple }}>
                            {contents.length} konten
                          </Txt>
                        </>
                      )}
                    </>
                  )}
                </Pressable>
              );
            },
          )}
        </View>
      </Card>
      <Card>
        <SectionHead
          title={selected.toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
          action={
            <Button
              small
              label="Tambah rencana"
              icon="plus"
              onPress={() => create(selected)}
            />
          }
        />
        {dayPosts.length ? (
          dayPosts.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => edit(p)}
              accessibilityRole="button"
              style={[
                s.row,
                {
                  padding: 15,
                  gap: 14,
                  backgroundColor: colors.bg,
                  marginBottom: 8,
                  borderRadius: 10,
                },
              ]}
            >
              <Icon name="clock" color={colors.purple} />
              <Txt style={{ fontWeight: "600" }}>
                {new Date(p.scheduled_at!).toLocaleTimeString("id-ID", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Txt>
              <Txt style={{ flex: 1 }} lines={1}>
                {p.title}
              </Txt>
              <Icon name="chevron-right" size={16} />
            </Pressable>
          ))
        ) : (
          <Txt
            style={{ color: colors.muted, fontSize: 12, paddingVertical: 15 }}
          >
            Belum ada rencana konten untuk tanggal ini.
          </Txt>
        )}
      </Card>
    </View>
  );
}

export function AnalyticsScreen({
  records,
  days,
  wide,
  notify,
}: {
  records: Metric[];
  days: number;
  wide: boolean;
  notify: (message: string) => void;
}) {
  const stats = summarize(records);
  async function exportData() {
    const csv =
      "\uFEFF" +
      [
        [
          "Judul",
          "Platform",
          "Format",
          "Tanggal",
          "Views",
          "Likes",
          "Komentar",
          "Share",
          "Simpan",
        ],
        ...records.map((m) => [
          m.title,
          m.platform,
          m.format,
          m.date,
          m.views,
          m.likes,
          m.comments,
          m.shares,
          m.saves,
        ]),
      ]
        .map((row) =>
          row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
        )
        .join("\r\n");
    try {
      if (OS.OS === "web") {
        const el = document.createElement("a");
        el.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
        el.download = "instapload-analytics-demo.csv";
        el.click();
      } else {
        await Share.share({
          title: "Analytics Instapload — demo",
          message: csv,
        });
      }
      notify("Laporan data demo siap diekspor.");
    } catch {
      notify("Ekspor belum berhasil. Coba kembali.");
    }
  }
  return (
    <View style={{ gap: 20 }}>
      <StatCards records={records} />
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <Card style={{ flex: 2 }}>
          <SectionHead
            title="Tren tayangan"
            subtitle="Instagram hijau · TikTok ungu · data contoh"
            action={
              <Button
                small
                label="Ekspor CSV"
                icon="download"
                variant="secondary"
                onPress={exportData}
              />
            }
          />
          <PerformanceChart records={records} days={days} />
        </Card>
        <PlatformCard records={records} />
      </View>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <Card style={{ flex: 1 }}>
          <SectionHead
            title="Format yang paling bekerja"
            subtitle="Diurutkan berdasarkan rata-rata views, bukan jumlah unggahan"
          />
          {stats.groups.map((g, i) => (
            <View key={g.format} style={{ marginBottom: 20, gap: 9 }}>
              <View style={[s.row, { justifyContent: "space-between" }]}>
                <Txt style={{ fontSize: 12 }}>
                  {g.format}{" "}
                  <Txt style={{ fontSize: 10, color: colors.muted }}>
                    · {g.count} sampel
                  </Txt>
                </Txt>
                <Txt style={{ fontSize: 12, fontWeight: "600" }}>
                  {number(Math.round(g.average))}
                </Txt>
              </View>
              <View
                style={{
                  height: 7,
                  backgroundColor: "#f3f1f9",
                  borderRadius: 8,
                }}
              >
                <View
                  style={{
                    width: `${(g.average / stats.groups[0].average) * 100}%`,
                    height: 7,
                    borderRadius: 8,
                    backgroundColor: [
                      "#8c74db",
                      "#b3a3e5",
                      "#cec3ed",
                      "#e0d8f4",
                    ][i],
                  }}
                />
              </View>
            </View>
          ))}
        </Card>
        <Card style={{ flex: 1 }}>
          <SectionHead
            title="Jam unggah untuk diuji"
            subtitle="Jam pada dataset contoh; belum mewakili audiens akun Anda"
          />
          {stats.hours.slice(0, 4).map((h, i) => (
            <View
              key={h.hour}
              style={[
                s.row,
                {
                  gap: 12,
                  borderTopWidth: i ? 1 : 0,
                  borderColor: colors.border,
                  paddingVertical: 12,
                },
              ]}
            >
              <View
                style={{
                  padding: 9,
                  borderRadius: 8,
                  backgroundColor: colors.purpleLight,
                }}
              >
                <Icon name="clock" color={colors.purple} size={15} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontWeight: "600", fontSize: 12 }}>
                  {h.hour}.00
                </Txt>
                <Txt
                  style={{ fontSize: 10, color: colors.muted, marginTop: 4 }}
                >
                  {h.count} sampel
                </Txt>
              </View>
              <Txt style={{ fontSize: 12 }}>
                {number(Math.round(h.average))} views
              </Txt>
            </View>
          ))}
        </Card>
      </View>
      <Card>
        <SectionHead
          title="Ranking performa konten"
          subtitle="Tayangan tertinggi pada filter terpilih · data demo"
        />
        <TopContent records={records} limit={10} />
      </Card>
    </View>
  );
}

export function IdeasScreen({
  records,
  onUseIdea,
}: {
  records: Metric[];
  onUseIdea: (idea: Idea) => void;
}) {
  const ideas = getIdeas(records);
  return (
    <View style={{ gap: 20 }}>
      <View
        style={{
          backgroundColor: "#eeebfa",
          padding: 25,
          borderRadius: 16,
          flexDirection: "row",
          gap: 16,
        }}
      >
        <Icon name="zap" size={24} color={colors.purple} />
        <View style={{ flex: 1, gap: 8 }}>
          <Txt style={{ fontWeight: "700", fontSize: 18 }}>
            Inspirasi dengan alasan, bukan tebakan.
          </Txt>
          <Txt style={{ color: "#8b819f", lineHeight: 21, fontSize: 12 }}>
            Rekomendasi berikut dihitung dari data demo pada filter terpilih.
            Gunakan sebagai ide eksperimen; hasil konten berikutnya tidak
            dijamin.
          </Txt>
        </View>
      </View>
      {ideas.map((idea, i) => (
        <Card key={idea.title}>
          <View style={[s.row, { gap: 14, alignItems: "flex-start" }]}>
            <View
              style={{
                padding: 15,
                backgroundColor: ["#f0ecfc", "#eaf7f1", "#fdf5e7"][i],
                borderRadius: 13,
              }}
            >
              <Icon
                name={i === 0 ? "trending-up" : i === 1 ? "play-circle" : "sun"}
                color={[colors.purple, colors.green, "#c79d57"][i]}
                size={23}
              />
            </View>
            <View style={{ flex: 1, gap: 13 }}>
              <Pill>{idea.category}</Pill>
              <Txt style={{ fontWeight: "700", fontSize: 18 }}>
                {idea.title}
              </Txt>
              <Txt
                style={{ fontSize: 12, color: colors.muted, lineHeight: 21 }}
              >
                {idea.reason}
              </Txt>
              <View
                style={{
                  backgroundColor: colors.bg,
                  padding: 17,
                  borderRadius: 10,
                  gap: 6,
                }}
              >
                <Txt style={{ fontSize: 10, color: colors.muted }}>
                  CONTOH OPENING
                </Txt>
                <Txt style={{ fontSize: 13, lineHeight: 22 }}>
                  “{idea.hook}”
                </Txt>
              </View>
              <View style={[s.row, { gap: 9, flexWrap: "wrap" }]}>
                <PlatformBadge platform={idea.platform} />
                <Pill color={colors.muted} bg={colors.bg}>
                  {idea.format}
                </Pill>
                <View style={{ flex: 1 }} />
                <Button
                  small
                  label="Jadikan draft"
                  icon="plus"
                  variant="secondary"
                  onPress={() => onUseIdea(idea)}
                />
              </View>
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

export function AccountsScreen({ wide }: { wide: boolean }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <View style={{ gap: 20 }}>
      <Card style={{ backgroundColor: "#eeebfa", borderColor: "#e3dcf7" }}>
        <View style={[s.row, { gap: 13 }]}>
          <Icon name="shield" size={24} color={colors.purple} />
          <View style={{ flex: 1 }}>
            <Txt style={{ fontWeight: "700", fontSize: 16 }}>
              Akunmu, kendalimu.
            </Txt>
            <Txt
              style={{
                color: "#8b819f",
                fontSize: 12,
                lineHeight: 21,
                marginTop: 6,
              }}
            >
              Koneksi akun akan menggunakan OAuth resmi. Username saja tidak
              memberi akses upload atau analytics. Jangan berikan password
              sosial media ke aplikasi ini.
            </Txt>
          </View>
        </View>
      </Card>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        {(["instagram", "tiktok"] as Platform[]).map((p) => (
          <Card key={p} style={{ flex: 1, gap: 19 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <PlatformBadge platform={p} />
              <Pill color={colors.muted} bg={colors.bg}>
                Belum terhubung
              </Pill>
            </View>
            <Txt style={{ fontWeight: "700", fontSize: 20 }}>
              {p === "instagram"
                ? "Cerita visualmu, lebih terencana."
                : "Ide singkat, kemungkinan besar."}
            </Txt>
            <Txt style={{ color: colors.muted, lineHeight: 21, fontSize: 12 }}>
              {p === "instagram"
                ? "Publishing dan insights memerlukan akun Instagram profesional serta izin dari Meta."
                : "Publishing memerlukan persetujuan TikTok, izin akun, dan pilihan privasi sebelum mengirim konten."}
            </Txt>
            <Button
              label={
                expanded === p
                  ? "Tutup persyaratan"
                  : "Lihat persyaratan koneksi"
              }
              icon="link"
              variant="secondary"
              onPress={() => setExpanded(expanded === p ? null : p)}
            />
            {expanded === p && (
              <View
                style={{
                  padding: 16,
                  backgroundColor: colors.bg,
                  borderRadius: 10,
                  gap: 10,
                }}
              >
                <Txt style={{ fontWeight: "700", fontSize: 12 }}>
                  Integrasi belum tersedia di MVP
                </Txt>
                {(p === "instagram"
                  ? [
                      "Daftarkan aplikasi Meta untuk Instagram API.",
                      "Siapkan akun Business/Creator dan redirect HTTPS.",
                      "Implementasikan OAuth dan token vault di backend.",
                      "Ajukan izin publishing/insights dan app review.",
                    ]
                  : [
                      "Daftarkan aplikasi TikTok Developer dan Login Kit.",
                      "Aktifkan izin Content Posting API yang disetujui.",
                      "Implementasikan OAuth, creator info, privacy dan consent.",
                      "Selesaikan audit sebelum publikasi publik.",
                    ]
                ).map((text, i) => (
                  <Txt
                    key={text}
                    style={{
                      fontSize: 11,
                      color: colors.muted,
                      lineHeight: 19,
                    }}
                  >
                    {i + 1}. {text}
                  </Txt>
                ))}
                <Txt
                  style={{ color: colors.purple, fontSize: 11, lineHeight: 19 }}
                >
                  Lihat README untuk panduan konfigurasi produksi.
                </Txt>
              </View>
            )}
          </Card>
        ))}
      </View>
      <Card>
        <SectionHead title="Status ruang kerja" />
        <View style={{ gap: 15 }}>
          {[
            ["Mode aplikasi", "Development lokal"],
            ["Sumber analytics", "Data demo (56 sampel)"],
            ["Backend API", API_URL],
            ["Publikasi ke sosial media", "Belum tersedia"],
            ["Penyimpanan draft", "Backend Rust · file persisten lokal"],
          ].map(([label, value]) => (
            <View
              key={label}
              style={[
                s.row,
                { flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
              ]}
            >
              <Txt style={{ fontSize: 12, color: colors.muted }}>{label}</Txt>
              <Txt style={{ fontSize: 12 }}>{value}</Txt>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}
