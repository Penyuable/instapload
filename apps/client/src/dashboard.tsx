import React from "react";
import { PlatformDonut } from "./PlatformDonut";
import { View, Image, useWindowDimensions } from "react-native";
import Svg, {
  Path,
  Line,
  Defs,
  LinearGradient as SvgGradient,
  Stop,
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
  interactions,
} from "./model";

export function Thumbnail({
  index = 0,
  size = 44,
}: {
  index?: number;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        backgroundColor: ["#edf2ee", "#f1f4f1", "#eaf0ed", "#f3f5f3"][
          index % 4
        ],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name="file" size={size * 0.35} color={colors.muted} />
    </View>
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
      value: compact(d.viewsKnown ? d.views : null),
      note: "Views yang disediakan platform",
      icon: "eye",
      color: "#59776b",
      bg: "#f0f4f1",
    },
    {
      label: "Total interaksi",
      value: compact(d.engagementKnown ? d.engagement : null),
      note: "Like, komentar & share tersedia",
      icon: "heart",
      color: "#6a7e87",
      bg: "#f0f3f5",
    },
    {
      label: "Engagement rate",
      value: d.rate === null ? "—" : `${d.rate.toFixed(2)}%`,
      note: "Like + komentar + share / views",
      icon: "activity",
      color: "#438271",
      bg: "#eef5f0",
    },
    {
      label: "Konten dianalisis",
      value: String(d.count),
      note: "Konten asli pada tanggal unggah",
      icon: "layers",
      color: "#99855c",
      bg: "#f7f5ef",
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
  const count = days;
  const dateKey = (date: Date) =>
    [date.getFullYear(), date.getMonth(), date.getDate()].join("-");
  const dates = Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (count - 1 - i));
    return d;
  });
  const buckets = dates.map((d) =>
    records.filter((r) => dateKey(new Date(r.date)) === dateKey(d)),
  );
  const values = (platform: Platform) =>
    buckets.map((bucket) => {
      if (!records.some((r) => r.platform === platform && r.views !== null))
        return null;
      const own = bucket.filter((r) => r.platform === platform);
      const known = own.filter((r) => r.views !== null);
      return own.length && !known.length
        ? null
        : known.reduce((sum, r) => sum + (r.views ?? 0), 0);
    });
  const ig = values("instagram"),
    tt = values("tiktok");
  const max = Math.max(
    ...ig.filter((v): v is number => v !== null),
    ...tt.filter((v): v is number => v !== null),
    1,
  );
  const x = (i: number) => 47 + (i * 572) / (count - 1),
    y = (value: number) => 180 - (value / max) * 140;
  const path = (values: (number | null)[]) => {
    let pen = false;
    return values
      .map((value, i) => {
        if (value === null) {
          pen = false;
          return "";
        }
        const command = pen ? "L" : "M";
        pen = true;
        return command + x(i) + " " + y(value);
      })
      .join(" ");
  };
  if (!records.some((m) => m.views !== null))
    return (
      <Empty
        title="Belum ada tayangan"
        text="Hubungkan akun lalu sinkronkan analytics untuk melihat performa sebenarnya."
      />
    );
  return (
    <View
      accessibilityLabel="Grafik akumulasi tayangan per tanggal unggah"
      style={{ width: "100%" }}
    >
      <Svg width="100%" height={220} viewBox="0 0 650 220">
        <Defs>
          <SvgGradient id="chartfill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#a4b9ae" stopOpacity="0.24" />
            <Stop offset="1" stopColor="#a4b9ae" stopOpacity="0" />
          </SvgGradient>
        </Defs>
        {[0, 1, 2, 3].map((i) => (
          <React.Fragment key={i}>
            <Line
              x1="47"
              x2="619"
              y1={40 + i * 46.6}
              y2={40 + i * 46.6}
              stroke="#ebefec"
              strokeDasharray="4 5"
            />
            <SvgText
              x="34"
              y={44 + i * 46.6}
              textAnchor="end"
              fill="#8b958e"
              fontSize="10"
            >
              {compact(max * (1 - i / 3))}
            </SvgText>
          </React.Fragment>
        ))}
        {tt.some((v) => v !== null) && (
          <Path
            d={path(tt)}
            stroke="#587780"
            strokeWidth="2.7"
            fill="none"
            strokeLinejoin="round"
          />
        )}
        {ig.some((v) => v !== null) && (
          <Path
            d={path(ig)}
            stroke="#4d9381"
            strokeWidth="2.7"
            fill="none"
            strokeLinejoin="round"
          />
        )}
        {dates.map(
          (d, i) =>
            (i % (days === 7 ? 1 : 5) === 0 || i === count - 1) && (
              <SvgText
                key={i}
                x={x(i)}
                y="209"
                fill="#8b958e"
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
  const stats = summarize(records);
  const total = stats.views;
  return (
    <Card style={{ flex: 1, minWidth: 240 }}>
      <SectionHead
        title="Performa platform"
        subtitle="Distribusi views yang tersedia"
      />
      <View style={{ alignItems: "center", marginTop: 1, marginBottom: 19 }}>
        <PlatformDonut
          total={stats.viewsKnown ? total : null}
          share={
            total
              ? records
                  .filter((r) => r.platform === "tiktok")
                  .reduce((v, r) => v + (r.views ?? 0), 0) / total
              : 0
          }
        />
      </View>
      {(["instagram", "tiktok"] as Platform[]).map((p) => {
        const known = records.filter(
          (r) => r.platform === p && r.views !== null,
        ).length;
        const views = records
          .filter((r) => r.platform === p)
          .reduce((s, r) => s + (r.views ?? 0), 0);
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
              {known && total ? `${((views / total) * 100).toFixed(1)}%` : "—"}{" "}
              <Txt style={{ color: colors.muted, fontSize: 10 }}>
                · {compact(known ? views : null)}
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
            {m.thumbnail_url ? (
              <Image
                source={{ uri: m.thumbnail_url }}
                style={{ width: 44, height: 44, borderRadius: 8 }}
                accessibilityLabel="Thumbnail konten akun"
              />
            ) : (
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 8,
                  backgroundColor: colors.bg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="file" />
              </View>
            )}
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
                  {interactions(m) !== null && m.views > 0
                    ? `${((interactions(m)! / m.views) * 100).toFixed(1)}%`
                    : "—"}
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
          text="Hubungkan akun dan sinkronkan konten. Views yang belum tersedia tidak masuk ranking."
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
  onUseIdea,
  wide,
}: Props) {
  const ideas = getIdeas(records);
  const idea = ideas[0];
  return (
    <View style={{ gap: 22 }}>
      <Card style={{ padding: 24 }}>
        <View
          style={{
            flexDirection: wide ? "row" : "column",
            justifyContent: "space-between",
            gap: 22,
            alignItems: wide ? "center" : "flex-start",
          }}
        >
          <View style={{ gap: 9 }}>
            <Txt
              style={{
                fontSize: 10,
                letterSpacing: 1.4,
                color: colors.muted,
                fontWeight: "600",
              }}
            >
              WORKSPACE KONTEN
            </Txt>
            <Txt
              style={{ fontSize: 19, fontWeight: "600", letterSpacing: -0.5 }}
            >
              Rencana yang siap dilanjutkan
            </Txt>
            <Txt style={{ fontSize: 12, color: colors.muted }}>
              {posts.filter((p) => p.status === "draft").length} draft tersimpan
              / {posts.filter((p) => p.status === "planned").length} rencana
              konten
            </Txt>
          </View>
          <View style={[s.row, { gap: 9, flexWrap: "wrap" }]}>
            <Button
              variant="secondary"
              label="Kalender"
              icon="calendar"
              onPress={() => navigate("calendar")}
            />
            <Button
              variant="secondary"
              label="Pustaka konten"
              icon="arrow-right"
              onPress={() => navigate("content")}
            />
          </View>
        </View>
      </Card>
      <StatCards records={records} />
      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        <Card style={{ flex: 2.05, minWidth: 0 }}>
          <SectionHead
            title="Performa konten"
            subtitle="Akumulasi views menurut tanggal unggah"
            action={
              <View style={[s.row, { gap: 12 }]}>
                {[
                  ["#4d9381", "Instagram"],
                  ["#587780", "TikTok"],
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
            title="Konten teratas"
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
            action={<Icon name="compass" color={colors.accent} />}
          />
          {idea && (
            <>
              <Pill>REKOMENDASI AKUN</Pill>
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
