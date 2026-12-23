import React from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Path,
  Line,
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Circle,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import {
  Button,
  Card,
  colors,
  Icon,
  Pill,
  PlatformBadge,
  SectionHead,
  Txt,
  s,
  IconName,
  Empty,
} from "./ui";
import {
  compact,
  ContentPost,
  getIdeas,
  Metric,
  Page,
  Platform,
  summarize,
} from "./model";

export function Thumbnail({
  index = 0,
  size = 44,
}: {
  index?: number;
  size?: number;
}) {
  const palettes: [string, string][] = [
    ["#e8cbb2", "#a97f63"],
    ["#bacbc1", "#6d8c7d"],
    ["#d1c8e2", "#8d7baf"],
    ["#b6cedc", "#688caa"],
  ];
  return (
    <LinearGradient
      colors={palettes[index % 4]}
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: size * 0.55,
          height: size * 0.7,
          backgroundColor: "#ffffff65",
          borderRadius: 4,
          transform: [{ rotate: "-12deg" }],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          name={
            (["sun", "monitor", "coffee", "camera"] as IconName[])[index % 4]
          }
          size={size * 0.3}
          color="#fff"
        />
      </View>
    </LinearGradient>
  );
}
function GrowthArt() {
  return (
    <Svg width={235} height={175} viewBox="0 0 235 175">
      <Circle
        cx="132"
        cy="86"
        r="76"
        stroke="#ffffff12"
        strokeWidth="1"
        fill="none"
      />
      <Circle
        cx="132"
        cy="86"
        r="57"
        stroke="#ffffff12"
        strokeWidth="1"
        fill="none"
      />
      <Rect
        x="34"
        y="67"
        width="148"
        height="88"
        rx="13"
        fill="#3c3a68"
        transform="rotate(-8 34 67)"
      />
      <Rect
        x="50"
        y="48"
        width="148"
        height="92"
        rx="13"
        fill="#fbfaff"
        transform="rotate(6 50 48)"
      />
      <Rect x="67" y="104" width="15" height="23" rx="4" fill="#ddd4fb" />
      <Rect x="91" y="91" width="15" height="36" rx="4" fill="#c4b4f0" />
      <Rect x="115" y="80" width="15" height="47" rx="4" fill="#a992ec" />
      <Rect x="139" y="64" width="15" height="63" rx="4" fill="#8a6de0" />
      <Path
        d="M66 91 L95 77 L119 80 L158 45"
        stroke="#8970da"
        strokeWidth="2.5"
        fill="none"
      />
      <Path
        d="M148 45 L158 45 L158 55"
        stroke="#8970da"
        strokeWidth="2.5"
        fill="none"
      />
      <Circle cx="185" cy="53" r="22" fill="#d5f4e7" />
      <Path
        d="M176 54 L182 60 L194 46"
        stroke="#449d80"
        strokeWidth="3"
        fill="none"
      />
      <Path
        d="M34 28 L34 42 M27 35 L41 35 M208 115 L208 129 M201 122 L215 122"
        stroke="#b9a7f3"
        strokeWidth="2"
      />
      <Circle cx="61" cy="152" r="4" fill="#bdabed" />
    </Svg>
  );
}

export function StatCards({ records }: { records: Metric[] }) {
  const d = summarize(records);
  const stats: {
    label: string;
    value: string;
    note: string;
    icon: IconName;
    color: string;
    bg: string;
  }[] = [
    {
      label: "Total tayangan",
      value: compact(d.views),
      note: "Views seluruh konten contoh",
      icon: "eye",
      color: "#8470d5",
      bg: "#f1edfc",
    },
    {
      label: "Total interaksi",
      value: compact(d.engagement),
      note: "Like, komentar, share & simpan",
      icon: "heart",
      color: "#d9839a",
      bg: "#fceef3",
    },
    {
      label: "Engagement rate",
      value: `${d.rate.toFixed(2)}%`,
      note: "Interaksi dibagi total views",
      icon: "activity",
      color: "#4ca58e",
      bg: "#eaf7f1",
    },
    {
      label: "Konten dianalisis",
      value: String(d.count),
      note: "Sampel pada periode terpilih",
      icon: "layers",
      color: "#d3a353",
      bg: "#fdf5e7",
    },
  ];
  const { width } = useWindowDimensions();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
      {stats.map((a) => (
        <Card
          key={a.label}
          style={{
            flexGrow: 1,
            flexBasis: width < 700 ? "43%" : "20%",
            padding: width < 700 ? 17 : 21,
          }}
        >
          <View
            style={[
              s.row,
              { justifyContent: "space-between", marginBottom: 15 },
            ]}
          >
            <Txt style={{ fontSize: 11, color: colors.muted }}>{a.label}</Txt>
            <View
              style={{ padding: 8, backgroundColor: a.bg, borderRadius: 9 }}
            >
              <Icon name={a.icon} size={17} color={a.color} />
            </View>
          </View>
          <Txt style={{ fontSize: 29, fontWeight: "700", letterSpacing: -1 }}>
            {a.value}
          </Txt>
          <Txt
            style={{
              fontSize: 10,
              color: colors.muted,
              marginTop: 10,
              lineHeight: 15,
            }}
          >
            {a.note}
          </Txt>
        </Card>
      ))}
    </View>
  );
}

export function PerformanceChart({
  records,
  days,
}: {
  records: Metric[];
  days: number;
}) {
  const count = days === 7 ? 7 : 15;
  const dates = Array.from({ length: count }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (count - 1 - i) * (days === 7 ? 1 : 2));
    return date;
  });
  const buckets = dates.map((d, i) => {
    const key = (v: Date) =>
      `${v.getFullYear()}-${v.getMonth()}-${v.getDate()}`;
    const next = dates[i + 1];
    return records.filter((r) => {
      const day = new Date(r.date);
      day.setHours(0, 0, 0, 0);
      const start = new Date(d);
      start.setHours(0, 0, 0, 0);
      return days === 7
        ? key(day) === key(start)
        : day >= start &&
            (!next || day < new Date(new Date(next).setHours(0, 0, 0, 0)));
    });
  });
  const values = (platform: Platform) =>
    buckets.map((b) =>
      b.filter((r) => r.platform === platform).reduce((v, r) => v + r.views, 0),
    );
  const ig = values("instagram"),
    tt = values("tiktok");
  const max = Math.max(...ig, ...tt, 100);
  const x = (i: number) => 47 + (i * 572) / (count - 1),
    y = (v: number) => 180 - (v / max) * 140;
  const path = (a: number[]) =>
    a.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)} ${y(v)}`).join(" ");
  return (
    <View
      accessibilityLabel="Grafik tayangan Instagram dan TikTok; data contoh"
      style={{ width: "100%" }}
    >
      <Svg width="100%" height={220} viewBox="0 0 650 220">
        <Defs>
          <SvgGradient id="chartfill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#b7a7ee" stopOpacity="0.24" />
            <Stop offset="1" stopColor="#b7a7ee" stopOpacity="0" />
          </SvgGradient>
        </Defs>
        {[0, 1, 2, 3].map((i) => (
          <React.Fragment key={i}>
            <Line
              x1="47"
              x2="619"
              y1={40 + i * 46.6}
              y2={40 + i * 46.6}
              stroke="#eef0f5"
              strokeDasharray="4 5"
            />
            <SvgText
              x="34"
              y={44 + i * 46.6}
              textAnchor="end"
              fill="#9ba0ae"
              fontSize="10"
            >
              {compact(max * (1 - i / 3))}
            </SvgText>
          </React.Fragment>
        ))}
        <Path d={`${path(tt)} L619 180 L47 180 Z`} fill="url(#chartfill)" />
        <Path
          d={path(tt)}
          stroke="#8a73dd"
          strokeWidth="2.7"
          fill="none"
          strokeLinejoin="round"
        />
        <Path
          d={path(ig)}
          stroke="#8ac8ba"
          strokeWidth="2.7"
          fill="none"
          strokeLinejoin="round"
        />
        {dates.map(
          (d, i) =>
            (i % (days === 7 ? 1 : 2) === 0 || i === count - 1) && (
              <SvgText
                key={i}
                x={x(i)}
                y="209"
                fill="#9ba0ae"
                fontSize="10"
                textAnchor="middle"
              >
                {d.toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                })}
              </SvgText>
            ),
        )}
      </Svg>
    </View>
  );
}
export function PlatformCard({ records }: { records: Metric[] }) {
  const total = summarize(records).views;
  return (
    <Card style={{ flex: 1, minWidth: 240 }}>
      <SectionHead
        title="Performa platform"
        subtitle="Distribusi tayangan konten contoh"
      />
      <View style={{ alignItems: "center", marginTop: 1, marginBottom: 19 }}>
        <Svg width={145} height={145} viewBox="0 0 145 145">
          <Circle
            cx="72.5"
            cy="72.5"
            r="54"
            stroke="#efecf7"
            strokeWidth="16"
            fill="none"
          />
          <Circle
            cx="72.5"
            cy="72.5"
            r="54"
            stroke="#9981df"
            strokeWidth="16"
            fill="none"
            strokeDasharray={`${total ? (records.filter((r) => r.platform === "tiktok").reduce((s, r) => s + r.views, 0) / total) * 339.3 : 0} 339.3`}
            rotation="-90"
            origin="72.5,72.5"
            strokeLinecap="round"
          />
          <SvgText
            x="72.5"
            y="73"
            textAnchor="middle"
            fill={colors.ink}
            fontSize="23"
            fontWeight="700"
          >
            {compact(total)}
          </SvgText>
          <SvgText
            x="72.5"
            y="93"
            textAnchor="middle"
            fill={colors.muted}
            fontSize="10"
          >
            total tayangan
          </SvgText>
        </Svg>
      </View>
      {(["instagram", "tiktok"] as Platform[]).map((p) => {
        const views = records
          .filter((r) => r.platform === p)
          .reduce((s, r) => s + r.views, 0);
        return (
          <View
            key={p}
            style={[
              s.row,
              {
                justifyContent: "space-between",
                paddingVertical: 10,
                borderTopWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <PlatformBadge platform={p} />
            <Txt style={{ fontWeight: "600", fontSize: 12 }}>
              {total ? ((views / total) * 100).toFixed(1) : 0}%{" "}
              <Txt style={{ color: colors.muted, fontSize: 10 }}>
                · {compact(views)}
              </Txt>
            </Txt>
          </View>
        );
      })}
    </Card>
  );
}
export function TopContent({
  records,
  limit = 4,
}: {
  records: Metric[];
  limit?: number;
}) {
  const top = summarize(records).top.slice(0, limit);
  const { width } = useWindowDimensions();
  return (
    <View>
      {top.length ? (
        top.map((m, i) => (
          <View
            key={m.id}
            style={[
              s.row,
              {
                gap: 12,
                paddingVertical: 13,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              },
            ]}
          >
            <Txt style={{ color: colors.muted, width: 14, fontSize: 11 }}>
              0{i + 1}
            </Txt>
            <Thumbnail index={i} />
            <View style={{ flex: 1, gap: 5 }}>
              <Txt style={{ fontWeight: "600", fontSize: 12 }} lines={1}>
                {m.title}
              </Txt>
              <View style={[s.row, { gap: 8 }]}>
                <PlatformBadge platform={m.platform} />
                <Txt style={{ fontSize: 10, color: colors.muted }}>
                  {m.format}
                </Txt>
              </View>
            </View>
            <View style={{ alignItems: "flex-end", minWidth: 55 }}>
              <Txt style={{ fontSize: 12, fontWeight: "600" }}>
                {compact(m.views)}
              </Txt>
              <Txt style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>
                views
              </Txt>
            </View>
            {width > 700 && (
              <View style={{ alignItems: "flex-end", width: 80 }}>
                <Txt
                  style={{
                    fontSize: 12,
                    color: colors.green,
                    fontWeight: "600",
                  }}
                >
                  {(
                    ((m.likes + m.comments + m.shares + m.saves) / m.views) *
                    100
                  ).toFixed(1)}
                  %
                </Txt>
                <Txt
                  style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}
                >
                  engagement
                </Txt>
              </View>
            )}
          </View>
        ))
      ) : (
        <Empty
          title="Belum ada data"
          text="Coba pilih platform atau periode lainnya."
        />
      )}
    </View>
  );
}

interface Props {
  records: Metric[];
  days: number;
  posts: ContentPost[];
  navigate: (page: Page) => void;
  compose: () => void;
  onUseIdea: (title: string, caption: string) => void;
  wide: boolean;
}
export function Dashboard({
  records,
  days,
  posts,
  navigate,
  compose,
  onUseIdea,
  wide,
}: Props) {
  const ideas = getIdeas(records);
  const idea = ideas[0];
  return (
    <View style={{ gap: 22 }}>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <LinearGradient
          colors={["#292a48", "#3f375f"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            flex: 1.9,
            borderRadius: 16,
            padding: 28,
            minHeight: 204,
            overflow: "hidden",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1, zIndex: 1 }}>
            <View style={[s.row, { gap: 7, marginBottom: 13 }]}>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 5,
                  backgroundColor: "#b5a1ef",
                }}
              />
              <Txt
                style={{
                  color: "#cdc2ed",
                  fontSize: 10,
                  letterSpacing: 1.5,
                  fontWeight: "600",
                }}
              >
                CREATE. CONNECT. GROW.
              </Txt>
            </View>
            <Txt
              style={{
                color: "#fff",
                fontSize: 25,
                fontWeight: "700",
                lineHeight: 34,
                letterSpacing: -0.6,
              }}
            >
              Konten hebat dimulai{wide ? "\n" : " "}dari satu ide kecil.
            </Txt>
            <Txt
              style={{
                color: "#c1bdd2",
                fontSize: 11,
                lineHeight: 19,
                marginTop: 9,
                maxWidth: 280,
              }}
            >
              Rencanakan, kelola, dan temukan peluang baru untuk tumbuh bersama
              kontenmu.
            </Txt>
            <Pressable
              onPress={compose}
              accessibilityRole="button"
              style={[
                s.row,
                { gap: 8, marginTop: 18, alignSelf: "flex-start" },
              ]}
            >
              <Txt
                style={{ color: "#e3d9ff", fontWeight: "600", fontSize: 11 }}
              >
                Wujudkan idemu
              </Txt>
              <Icon name="arrow-right" size={14} color="#e3d9ff" />
            </Pressable>
          </View>
          {wide && (
            <View style={{ marginRight: -24, marginLeft: -10 }}>
              <GrowthArt />
            </View>
          )}
        </LinearGradient>
        <View
          style={{
            flex: 1,
            backgroundColor: "#eeebfa",
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#e5dff6",
            padding: 23,
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <View style={[s.row, { gap: 8 }]}>
            <Icon name="zap" color={colors.purple} size={18} />
            <Txt
              style={{ color: colors.purple, fontWeight: "700", fontSize: 12 }}
            >
              Sedikit insight, ide besar
            </Txt>
          </View>
          <Txt style={{ fontWeight: "700", fontSize: 16, lineHeight: 24 }}>
            Konten terbaikmu bisa jadi{wide ? "\n" : " "}awal cerita berikutnya.
          </Txt>
          <Txt style={{ color: "#8b819f", fontSize: 11, lineHeight: 18 }}>
            Temukan saran berdasarkan pola performa data contoh, lengkap dengan
            alasannya.
          </Txt>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigate("ideas")}
            style={[s.row, { gap: 7 }]}
          >
            <Txt
              style={{ color: colors.purple, fontSize: 11, fontWeight: "700" }}
            >
              Jelajahi ide konten
            </Txt>
            <Icon name="arrow-up-right" size={14} color={colors.purple} />
          </Pressable>
        </View>
      </View>
      <StatCards records={records} />
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <Card style={{ flex: 2.05, minWidth: 0 }}>
          <SectionHead
            title="Perjalanan kontenmu"
            subtitle="Tayangan harian · data demo"
            action={
              <View style={[s.row, { gap: 12 }]}>
                {[
                  ["#8ac8ba", "Instagram"],
                  ["#8a73dd", "TikTok"],
                ].map(([c, name]) => (
                  <View key={name} style={[s.row, { gap: 5 }]}>
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 5,
                        backgroundColor: c,
                      }}
                    />
                    <Txt style={{ fontSize: 10, color: colors.muted }}>
                      {name}
                    </Txt>
                  </View>
                ))}
              </View>
            }
          />
          <PerformanceChart records={records} days={days} />
        </Card>
        <PlatformCard records={records} />
      </View>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <Card style={{ flex: 2.05, minWidth: 0 }}>
          <SectionHead
            title="Konten paling bersinar"
            subtitle="Diurutkan berdasarkan total tayangan"
            action={
              <Button
                small
                variant="ghost"
                label="Lihat semua"
                icon="arrow-right"
                onPress={() => navigate("analytics")}
              />
            }
          />
          <TopContent records={records} />
        </Card>
        <Card style={{ flex: 1, minWidth: 240 }}>
          <SectionHead
            title="Langkah berikutnya"
            action={<Icon name="compass" color={colors.purple} />}
          />
          {idea && (
            <>
              <Pill>REKOMENDASI DEMO</Pill>
              <Txt
                style={{
                  fontSize: 17,
                  fontWeight: "700",
                  lineHeight: 25,
                  marginTop: 18,
                }}
              >
                {idea.title}
              </Txt>
              <Txt
                style={{
                  fontSize: 11,
                  lineHeight: 19,
                  color: colors.muted,
                  marginTop: 12,
                }}
              >
                {idea.reason}
              </Txt>
              <View style={{ marginVertical: 19 }}>
                <PlatformBadge platform={idea.platform} />
              </View>
              <Button
                label="Jadikan draft"
                icon="plus"
                variant="secondary"
                onPress={() => onUseIdea(idea.title, idea.hook)}
              />
            </>
          )}
          <View
            style={{
              borderTopWidth: 1,
              borderColor: colors.border,
              marginTop: 22,
              paddingTop: 17,
              gap: 9,
            }}
          >
            <Txt style={{ color: colors.muted, fontSize: 10 }}>
              RUANG KERJAMU
            </Txt>
            <Txt style={{ fontSize: 12 }}>
              {posts.filter((p) => p.status === "draft").length} draft ·{" "}
              {posts.filter((p) => p.status === "planned").length} rencana lokal
            </Txt>
          </View>
        </Card>
      </View>
    </View>
  );
}
