import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { api } from "./api";
import { Composer, ComposerSeed } from "./Composer";
import { Dashboard } from "./dashboard";
import { PublishDialog } from "./PublishDialog";
import { PublishingHistory } from "./PublishingHistory";
import type { Integrations, PublishJob } from "./socialTypes";
import {
  AccountsScreen,
  AnalyticsScreen,
  CalendarScreen,
  ContentScreen,
  IdeasScreen,
} from "./screens";
import {
  ContentPost,
  Idea,
  Metric,
  Page,
  PlatformFilter,
  selectMetrics,
} from "./model";
import { Button, Card, colors, Icon, IconName, Pill, s, Txt } from "./ui";

const navigation: {
  page: Page;
  label: string;
  icon: IconName;
  short: string;
}[] = [
  { page: "dashboard", label: "Ringkasan", short: "Beranda", icon: "grid" },
  {
    page: "calendar",
    label: "Kalender konten",
    short: "Kalender",
    icon: "calendar",
  },
  { page: "content", label: "Pustaka konten", short: "Konten", icon: "layers" },
  {
    page: "analytics",
    label: "Analytics",
    short: "Analytics",
    icon: "bar-chart-2",
  },
  { page: "ideas", label: "Ide konten", short: "Ide", icon: "zap" },
  { page: "accounts", label: "Akun sosial", short: "Akun", icon: "link" },
];
const headings: Record<Page, [string, string]> = {
  dashboard: [
    "Ringkasan",
    "Kelola konten dan pantau performa akun dalam satu workspace.",
  ],
  calendar: [
    "Kalender konten",
    "Susun rencana konten dan temukan ritme kreatifmu.",
  ],
  content: [
    "Pustaka konten",
    "Kelola draft dan rencana konten sebelum siap dibagikan.",
  ],
  analytics: [
    "Analytics",
    "Ubah angka menjadi insight untuk langkah kreatif berikutnya.",
  ],
  ideas: ["Ide konten", "Temukan arah kreatif dari pola performa kontenmu."],
  accounts: [
    "Akun sosial",
    "Kelola akses Instagram dan TikTok melalui koneksi resmi.",
  ],
};

const loadWorkspace = () =>
  Promise.allSettled([
    api.posts(),
    api.metrics(),
    api.integrations(),
    api.jobs(),
  ]);

function AppContent() {
  const { width } = useWindowDimensions();
  const desktop = width >= 1050;
  const wide = width >= 860;
  const router = useRouter();
  const { page: routePage, oauth } = useLocalSearchParams<{
    page?: string;
    oauth?: string;
  }>();
  const page: Page = navigation.some((n) => n.page === routePage)
    ? (routePage as Page)
    : "dashboard";
  const setPage = (next: Page) =>
    router.navigate({ pathname: "/[page]", params: { page: next } });
  const [platform, setPlatform] = useState<PlatformFilter>("all");
  const [days, setDays] = useState(7);
  const [records, setRecords] = useState<Metric[]>([]);
  const [integrations, setIntegrations] = useState<Integrations>({
    mode: "live",
    accounts: [],
    providers: [],
    syncing: false,
  });
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const [publishPost, setPublishPost] = useState<ContentPost | null>(null);
  const [dataError, setDataError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seed, setSeed] = useState<ComposerSeed | null>(null);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [help, setHelp] = useState(false);
  const [filter, setFilter] = useState<"platform" | "period" | null>(null);
  const [deleting, setDeleting] = useState<ContentPost | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 6500);
  }, []);
  const applyResults = useCallback(
    (results: Awaited<ReturnType<typeof loadWorkspace>>) => {
      const postResult = results[0],
        metricResult = results[1];
      if (postResult.status === "fulfilled") {
        setPosts(postResult.value);
        setOnline(true);
      } else setOnline(false);
      if (metricResult.status === "fulfilled") {
        setRecords(metricResult.value.records);
        setWarnings(metricResult.value.warnings.map((w) => w.error));
        setDataError("");
      } else
        setDataError(
          metricResult.reason instanceof Error
            ? metricResult.reason.message
            : "Analytics gagal dimuat.",
        );
      if (results[2].status === "fulfilled") setIntegrations(results[2].value);
      if (results[3].status === "fulfilled") setJobs(results[3].value);
      setLoading(false);
    },
    [],
  );
  const refresh = () => {
    setLoading(true);
    return loadWorkspace().then(applyResults);
  };
  useEffect(() => {
    let active = true;
    loadWorkspace().then((results) => {
      if (active) applyResults(results);
    });
    return () => {
      active = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [applyResults]);
  const pollEnabled =
    integrations.syncing ||
    jobs.some(
      (j) => !["published", "failed", "needs_review"].includes(j.status),
    );
  useEffect(() => {
    if (!pollEnabled) return;
    let active = true;
    const timer = setInterval(() => {
      loadWorkspace().then((results) => {
        if (active) applyResults(results);
      });
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pollEnabled, applyResults]);
  useEffect(() => {
    if (oauth !== "connected") return;
    let active = true;
    api
      .sync()
      .then(() => loadWorkspace())
      .then((results) => {
        if (active) applyResults(results);
      })
      .catch((e) => {
        if (active)
          notify(
            e instanceof Error ? e.message : "Sinkronisasi gagal dimulai.",
          );
      });
    return () => {
      active = false;
    };
  }, [oauth, applyResults, notify]);
  async function syncAccounts() {
    try {
      await api.sync();
      await refresh();
      notify("Sinkronisasi akun dimulai. Hasil akan diperbarui otomatis.");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Sinkronisasi gagal dimulai.");
    }
  }
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page]);
  const metrics = selectMetrics(records, platform, days);
  const current = navigation.find((n) => n.page === page)!;
  function ideaDraft(idea: Idea) {
    setSeed({
      title: idea.title,
      caption: idea.hook,
      format: idea.format,
      platform: idea.platform,
    });
  }
  async function deletePost() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.remove(deleting.id);
      setPosts((prev) => prev.filter((p) => p.id !== deleting.id));
      setDeleting(null);
      notify("Konten telah dihapus.");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Gagal menghapus konten.");
    } finally {
      setDeleteBusy(false);
    }
  }
  function navButton(n: (typeof navigation)[number]) {
    return (
      <Pressable
        key={n.page}
        accessibilityRole="button"
        accessibilityState={{ selected: page === n.page }}
        onPress={() => setPage(n.page)}
        style={({ pressed }) => [
          styles.nav,
          page === n.page && styles.navActive,
          pressed && { backgroundColor: "#f2f5f3" },
        ]}
      >
        <Icon
          name={n.icon}
          color={page === n.page ? colors.accent : "#9398a9"}
          size={18}
        />
        <Txt
          style={{
            color: page === n.page ? colors.accent : "#7c8295",
            fontWeight: page === n.page ? "700" : "500",
            fontSize: 12,
          }}
        >
          {n.label}
        </Txt>
        {n.page === "ideas" && (
          <View
            style={{
              width: 5,
              height: 5,
              backgroundColor: "#6a9183",
              borderRadius: 5,
              marginLeft: "auto",
            }}
          />
        )}
        {n.page === "accounts" && (
          <Pill color="#969aaa" bg="#f1f2f7">
            {integrations.accounts.length}
          </Pill>
        )}
      </Pressable>
    );
  }
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#fff" }}
      edges={["top", "bottom"]}
    >
      <StatusBar style="dark" />
      <View style={{ flex: 1, flexDirection: "row" }}>
        {desktop && (
          <View style={styles.sidebar}>
            <View
              style={[
                s.row,
                {
                  gap: 10,
                  paddingHorizontal: 10,
                  marginTop: 10,
                  marginBottom: 43,
                },
              ]}
            >
              <View style={styles.brandIcon}>
                <Icon name="send" color="#fff" size={21} />
              </View>
              <Txt
                style={{ fontSize: 23, fontWeight: "700", letterSpacing: -1 }}
              >
                instapload
                <Txt style={{ color: colors.accent, fontSize: 24 }}>.</Txt>
              </Txt>
            </View>
            <Txt
              style={[
                styles.kicker,
                { paddingHorizontal: 11, marginBottom: 12 },
              ]}
            >
              WORKSPACE
            </Txt>
            <View style={{ gap: 7 }}>
              {navigation.slice(0, 5).map(navButton)}
            </View>
            <View
              style={{
                height: 1,
                backgroundColor: colors.border,
                marginVertical: 24,
                marginHorizontal: 11,
              }}
            />
            <Txt
              style={[
                styles.kicker,
                { paddingHorizontal: 11, marginBottom: 13 },
              ]}
            >
              KONEKSI
            </Txt>
            {navButton(navigation[5])}
            <View style={{ flex: 1 }} />
            <View
              style={{
                margin: 8,
                padding: 17,
                backgroundColor: "#f6f7f6",
                borderRadius: 12,
                gap: 10,
              }}
            >
              <View style={[s.row, { gap: 6 }]}>
                <Icon name="feather" size={15} color={colors.accent} />
                <Txt
                  style={{
                    color: colors.accent,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  Mulai dari satu ide.
                </Txt>
              </View>
              <Txt style={{ fontSize: 10, lineHeight: 17, color: "#77817b" }}>
                Buat ruang untuk kreativitas.{"\n"}Kami bantu merapikannya.
              </Txt>
              <Pressable
                accessibilityRole="button"
                onPress={() => setHelp(true)}
              >
                <Txt
                  style={{
                    color: colors.accent,
                    fontSize: 10,
                    fontWeight: "600",
                  }}
                >
                  Panduan memulai
                </Txt>
              </Pressable>
            </View>
            <View
              style={[
                s.row,
                { paddingTop: 22, paddingHorizontal: 10, gap: 10 },
              ]}
            >
              <View style={styles.avatar}>
                <Txt
                  style={{
                    color: colors.accent,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  IK
                </Txt>
              </View>
              <View style={{ gap: 4 }}>
                <Txt style={{ fontSize: 11, fontWeight: "600" }}>
                  Workspace kreator
                </Txt>
                <Txt style={{ fontSize: 9, color: colors.muted }}>
                  Workspace lokal
                </Txt>
              </View>
            </View>
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0, backgroundColor: colors.bg }}>
          <View
            style={[styles.header, { paddingHorizontal: desktop ? 34 : 20 }]}
          >
            <View style={[s.row, { gap: 9 }]}>
              {desktop ? (
                <>
                  <Txt style={{ fontSize: 11, color: "#9a9faf" }}>
                    Workspace
                  </Txt>
                  <Icon name="chevron-right" size={12} color="#b2b6c4" />
                  <Txt style={{ fontSize: 11, fontWeight: "500" }}>
                    {current.label}
                  </Txt>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.brandIcon,
                      { width: 29, height: 29, borderRadius: 9 },
                    ]}
                  >
                    <Icon name="send" size={16} color="#fff" />
                  </View>
                  <Txt
                    style={{
                      fontSize: 19,
                      fontWeight: "700",
                      letterSpacing: -0.7,
                    }}
                  >
                    instapload.
                  </Txt>
                </>
              )}
            </View>
            <View style={{ flex: 1 }} />
            {width > 760 && (
              <View
                style={[
                  s.row,
                  {
                    gap: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    backgroundColor: "#f6f8f6",
                    borderRadius: 8,
                    width: 200,
                    marginRight: 18,
                  },
                ]}
              >
                <Icon name="search" size={15} color="#acb1c0" />
                <TextInput
                  accessibilityLabel="Cari di pustaka konten"
                  placeholder="Cari kontenmu..."
                  placeholderTextColor="#acb1c0"
                  value={search}
                  onChangeText={(v) => {
                    setSearch(v);
                    setPage("content");
                  }}
                  style={
                    {
                      flex: 1,
                      fontSize: 11,
                      fontFamily: "DMSans_400Regular",
                      outlineStyle: "none",
                    } as any
                  }
                />
              </View>
            )}
            <Pill color="#668173" bg="#f1f4f2">
              {integrations.accounts.length ? "LIVE" : "0 AKUN"}
            </Pill>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka panduan"
              onPress={() => setHelp(true)}
              style={{ padding: 10, marginLeft: 10 }}
            >
              <Icon name="help-circle" size={18} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka akun sosial"
              onPress={() => setPage("accounts")}
              style={[styles.avatar, { marginLeft: 7 }]}
            >
              <Txt
                style={{
                  color: colors.accent,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                IK
              </Txt>
            </Pressable>
          </View>
          <ScrollView
            ref={scroll}
            contentContainerStyle={{
              padding: desktop ? 32 : 18,
              paddingTop: desktop ? 29 : 24,
              paddingBottom: 25,
              maxWidth: 1540,
              alignSelf: "center",
              width: "100%",
            }}
          >
            <View
              style={{
                flexDirection: width > 720 ? "row" : "column",
                alignItems: width > 720 ? "center" : "flex-start",
                justifyContent: "space-between",
                gap: 18,
                marginBottom: 24,
              }}
            >
              <View style={{ flex: 1 }}>
                <Txt
                  style={{
                    fontSize: desktop ? 25 : 23,
                    fontWeight: "700",
                    letterSpacing: -0.8,
                    lineHeight: 33,
                  }}
                >
                  {headings[page][0]}
                </Txt>
                <Txt
                  style={{
                    color: colors.muted,
                    fontSize: 11,
                    marginTop: 8,
                    lineHeight: 18,
                  }}
                >
                  {headings[page][1]}
                </Txt>
              </View>
              <Button
                label="Buat konten"
                icon="plus"
                onPress={() => setSeed({})}
              />
            </View>
            <View
              style={[s.row, { marginBottom: 20, gap: 8, flexWrap: "wrap" }]}
            >
              {["dashboard", "analytics", "ideas"].includes(page) && (
                <>
                  <Button
                    small
                    variant="secondary"
                    icon="sliders"
                    label={
                      platform === "all"
                        ? "Semua platform"
                        : platform === "instagram"
                          ? "Instagram"
                          : "TikTok"
                    }
                    onPress={() => setFilter("platform")}
                  />
                  <Button
                    small
                    variant="secondary"
                    icon="calendar"
                    label={`${days} hari terakhir`}
                    onPress={() => setFilter("period")}
                  />
                </>
              )}
              <View style={{ flex: 1 }} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Muat ulang data API"
                onPress={() => {
                  setLoading(true);
                  void refresh();
                }}
                disabled={loading}
                style={[s.row, { gap: 6, padding: 6 }]}
              >
                {loading ? (
                  <ActivityIndicator size={11} color={colors.accent} />
                ) : (
                  <View
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: online ? "#70b79f" : "#cea761",
                    }}
                  />
                )}
                <Txt style={{ color: colors.muted, fontSize: 10 }}>
                  {loading
                    ? "Memeriksa API..."
                    : online
                      ? "API terhubung"
                      : "API offline"}{" "}
                  · data akun
                </Txt>
                <Icon name="refresh-cw" size={11} />
              </Pressable>
            </View>
            {!!dataError && (
              <Card
                style={{
                  backgroundColor: "#fff1f2",
                  marginBottom: 20,
                  padding: 16,
                }}
              >
                <Txt style={{ color: "#b55d6a", fontSize: 12, lineHeight: 20 }}>
                  {dataError} Data yang sudah pernah dimuat tetap merupakan
                  cache akun asli.
                </Txt>
              </Card>
            )}
            {warnings.map((message, i) => (
              <Card
                key={i}
                style={{
                  backgroundColor: "#fff7e8",
                  marginBottom: 15,
                  padding: 15,
                }}
              >
                <Txt style={{ fontSize: 11, lineHeight: 20, color: "#a08045" }}>
                  {message}
                </Txt>
              </Card>
            ))}
            {!!oauth && (
              <Card style={{ marginBottom: 20, gap: 12 }}>
                <Txt style={{ fontSize: 12, lineHeight: 21 }}>
                  {oauth === "connected"
                    ? "Akun berhasil terhubung. Sinkronisasi data akun dimulai."
                    : oauth === "cancelled"
                      ? "Login dibatalkan. Belum ada akun baru yang terhubung."
                      : "Login belum berhasil. Periksa client ID/secret, redirect URI, akun tester, dan izin aplikasi di dashboard developer."}
                </Txt>
                <Button
                  small
                  label="Tutup pemberitahuan"
                  variant="ghost"
                  onPress={() => router.setParams({ oauth: undefined })}
                />
              </Card>
            )}
            {!integrations.accounts.length &&
              page !== "accounts" &&
              !loading && (
                <Card
                  style={{
                    marginBottom: 20,
                    backgroundColor: "#f2f5f3",
                    gap: 12,
                  }}
                >
                  <Txt style={{ fontWeight: "700", fontSize: 16 }}>
                    Mulai dengan menghubungkan akunmu
                  </Txt>
                  <Txt
                    style={{
                      fontSize: 12,
                      color: colors.muted,
                      lineHeight: 21,
                    }}
                  >
                    Tidak ada angka contoh. Hubungkan Instagram atau TikTok dan
                    sinkronkan akun untuk melihat performa serta rekomendasi
                    sebenarnya. Draft tetap bisa dibuat.
                  </Txt>
                  <Button
                    label="Kelola akun sosial"
                    icon="link"
                    onPress={() => setPage("accounts")}
                    style={{ alignSelf: "flex-start" }}
                  />
                </Card>
              )}
            {page === "dashboard" && (
              <Dashboard
                records={metrics}
                posts={posts}
                days={days}
                navigate={setPage}
                compose={() => setSeed({})}
                onUseIdea={(title, caption) => setSeed({ title, caption })}
                wide={wide}
              />
            )}
            {page === "content" && (
              <ContentScreen
                posts={posts}
                search={search}
                setSearch={setSearch}
                edit={(post) => setSeed({ post })}
                create={() => setSeed({})}
                remove={setDeleting}
                online={online}
                publish={setPublishPost}
                publishingBlocked={integrations.syncing}
              />
            )}
            {page === "calendar" && (
              <CalendarScreen
                posts={posts}
                edit={(post) => setSeed({ post })}
                create={(date) => setSeed({ date })}
              />
            )}
            {page === "analytics" && (
              <AnalyticsScreen
                records={metrics}
                days={days}
                wide={wide}
                notify={notify}
              />
            )}
            {page === "ideas" && (
              <IdeasScreen records={metrics} onUseIdea={ideaDraft} />
            )}
            {page === "accounts" && (
              <AccountsScreen
                wide={wide}
                integrations={integrations}
                online={online}
                refresh={refresh}
                notify={notify}
                onSync={syncAccounts}
              />
            )}
            {page === "content" && (
              <View style={{ marginTop: 20 }}>
                <PublishingHistory jobs={jobs} />
              </View>
            )}
            <View
              style={[
                s.row,
                {
                  justifyContent: "space-between",
                  paddingTop: 27,
                  gap: 10,
                  flexWrap: "wrap",
                },
              ]}
            >
              <Txt style={{ fontSize: 10, color: "#a6aaba" }}>Instapload</Txt>
              <Txt style={{ fontSize: 9, color: "#adb1bf" }}>
                Instapload · Data akun terhubung
              </Txt>
            </View>
          </ScrollView>
          {!desktop && (
            <View
              style={{
                flexDirection: "row",
                backgroundColor: "#fff",
                borderTopWidth: 1,
                borderColor: colors.border,
                paddingTop: 10,
                paddingBottom: 9,
              }}
            >
              {navigation.map((n) => (
                <Pressable
                  key={n.page}
                  accessibilityRole="button"
                  accessibilityState={{ selected: page === n.page }}
                  onPress={() => setPage(n.page)}
                  style={{ flex: 1, alignItems: "center", gap: 5 }}
                >
                  <Icon
                    name={n.icon}
                    size={19}
                    color={page === n.page ? colors.accent : "#a1a6b5"}
                  />
                  <Txt
                    style={{
                      fontSize: 8,
                      color: page === n.page ? colors.accent : "#a1a6b5",
                      fontWeight: page === n.page ? "700" : "400",
                    }}
                  >
                    {n.short}
                  </Txt>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
      {!!toast && (
        <Pressable
          onPress={() => setToast("")}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{
            position: "absolute",
            bottom: desktop ? 25 : 80,
            left: desktop ? 260 : 15,
            right: 20,
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: "#25322b",
              paddingHorizontal: 20,
              paddingVertical: 14,
              borderRadius: 12,
              maxWidth: 600,
            }}
          >
            <Txt style={{ color: "#fff", lineHeight: 20, fontSize: 12 }}>
              {toast}
            </Txt>
          </View>
        </Pressable>
      )}
      {publishPost && (
        <PublishDialog
          post={publishPost}
          integrations={integrations}
          close={() => setPublishPost(null)}
          enqueued={(created) => {
            setJobs((prev) => [...prev, ...created]);
            setPublishPost(null);
            notify(
              "Publikasi masuk antrean. Pantau konfirmasi provider di riwayat publikasi.",
            );
          }}
        />
      )}
      {seed && (
        <Composer
          seed={seed}
          close={() => setSeed(null)}
          saved={(post) => {
            setPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
            setOnline(true);
            setSeed(null);
            setPage("content");
            notify(
              post.status === "planned"
                ? "Rencana lokal tersimpan. Konten belum dipublikasikan."
                : "Draft tersimpan. Kamu bisa melanjutkannya kapan saja.",
            );
          }}
        />
      )}
      <Modal
        transparent
        visible={!!filter}
        animationType="fade"
        onRequestClose={() => setFilter(null)}
      >
        <Pressable onPress={() => setFilter(null)} style={styles.overlay}>
          <Card style={{ width: 310, gap: 8 }}>
            <Txt style={{ fontSize: 17, fontWeight: "700", marginBottom: 10 }}>
              {filter === "platform" ? "Pilih platform" : "Pilih periode"}
            </Txt>
            {(filter === "platform"
              ? [
                  ["all", "Semua platform"],
                  ["instagram", "Instagram"],
                  ["tiktok", "TikTok"],
                ]
              : [
                  ["7", "7 hari terakhir"],
                  ["30", "30 hari terakhir"],
                ]
            ).map(([key, label]) => (
              <Button
                key={key}
                variant={
                  (
                    filter === "platform"
                      ? platform === key
                      : String(days) === key
                  )
                    ? "primary"
                    : "secondary"
                }
                label={label}
                onPress={() => {
                  if (filter === "platform") setPlatform(key as PlatformFilter);
                  else setDays(Number(key));
                  setFilter(null);
                }}
              />
            ))}
          </Card>
        </Pressable>
      </Modal>
      <Modal
        transparent
        visible={!!deleting}
        animationType="fade"
        onRequestClose={() => {
          if (!deleteBusy) setDeleting(null);
        }}
      >
        <View style={styles.overlay}>
          <Card style={{ maxWidth: 420, width: "100%", gap: 18 }}>
            <Icon name="trash-2" color="#cb7187" size={27} />
            <Txt style={{ fontSize: 19, fontWeight: "700" }}>
              Hapus konten ini?
            </Txt>
            <Txt style={{ color: colors.muted, fontSize: 12, lineHeight: 21 }}>
              “{deleting?.title}” akan dihapus dari ruang kerjamu. Media tidak
              akan dihapus dari penyimpanan.
            </Txt>
            <View style={[s.row, { gap: 10, justifyContent: "flex-end" }]}>
              <Button
                label="Batal"
                variant="secondary"
                disabled={deleteBusy}
                onPress={() => setDeleting(null)}
              />
              <Button
                label="Hapus konten"
                variant="danger"
                loading={deleteBusy}
                onPress={deletePost}
              />
            </View>
          </Card>
        </View>
      </Modal>
      <Modal
        visible={help}
        transparent
        animationType="fade"
        onRequestClose={() => setHelp(false)}
      >
        <View style={styles.overlay}>
          <Card style={{ maxWidth: 470, width: "100%", gap: 17 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Txt style={{ fontWeight: "700", fontSize: 20 }}>
                Selamat datang di Instapload
              </Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup panduan"
                onPress={() => setHelp(false)}
              >
                <Icon name="x" />
              </Pressable>
            </View>
            {[
              [
                "1",
                "Mulai dari ide",
                "Hubungkan akun untuk mendapatkan saran dari performa asli, atau buat konten dari awal.",
              ],
              [
                "2",
                "Rapikan draft",
                "Upload foto/video, tentukan platform, dan tulis caption. Backend harus aktif untuk menyimpan.",
              ],
              [
                "3",
                "Susun rencana",
                "Pilih tanggal di kalender. Rencana lokal belum dikirim otomatis ke sosial media.",
              ],
              [
                "4",
                "Siapkan koneksi resmi",
                "Hubungkan Instagram/TikTok lewat menu Akun sosial. Administrator perlu mengisi konfigurasi developer di backend.",
              ],
            ].map(([n, title, text]) => (
              <View key={n} style={{ flexDirection: "row", gap: 13 }}>
                <View
                  style={{
                    height: 27,
                    width: 27,
                    borderRadius: 8,
                    backgroundColor: colors.accentSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Txt
                    style={{
                      color: colors.accent,
                      fontWeight: "600",
                      fontSize: 12,
                    }}
                  >
                    {n}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Txt style={{ fontWeight: "600", fontSize: 12 }}>{title}</Txt>
                  <Txt
                    style={{
                      color: colors.muted,
                      fontSize: 11,
                      lineHeight: 19,
                    }}
                  >
                    {text}
                  </Txt>
                </View>
              </View>
            ))}
            <Button
              label="Mulai berkarya"
              icon="arrow-right"
              onPress={() => setHelp(false)}
            />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
export default function App() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  if (!loaded && !error)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  sidebar: {
    width: 225,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderColor: colors.border,
    padding: 19,
    paddingBottom: 26,
  },
  brandIcon: {
    height: 35,
    width: 35,
    backgroundColor: colors.accent,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: {
    fontSize: 9,
    color: "#afb3c0",
    letterSpacing: 1.7,
    fontWeight: "600",
  },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    gap: 12,
    borderRadius: 9,
  },
  navActive: { backgroundColor: "#edf3ef" },
  avatar: {
    height: 33,
    width: 33,
    backgroundColor: "#eef2ef",
    borderWidth: 2,
    borderColor: "#fff",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    backgroundColor: "#fff",
    height: 74,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#18251e66",
    padding: 20,
  },
});
