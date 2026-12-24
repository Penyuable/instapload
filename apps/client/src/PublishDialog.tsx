import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import * as Linking from "expo-linking";
import { useVideoPlayer, VideoView } from "expo-video";
import { api, API_URL } from "./api";
import { PrivacyPicker } from "./PrivacyPicker";
import type { ContentPost, Platform } from "./model";
import type {
  CreatorResponse,
  Integrations,
  PublishJob,
  PublishOptions,
} from "./socialTypes";
import { Button, Card, colors, Icon, Pill, PlatformBadge, Txt, s } from "./ui";

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      style={{
        width: "100%",
        height: 230,
        borderRadius: 10,
        backgroundColor: "#1e2923",
      }}
    />
  );
}
function Check({
  label,
  checked,
  onPress,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        s.row,
        { gap: 10, paddingVertical: 9, opacity: disabled ? 0.55 : 1 },
      ]}
    >
      <Icon
        name={checked ? "check-square" : "square"}
        size={18}
        color={checked ? colors.accent : colors.muted}
      />
      <Txt style={{ flex: 1, fontSize: 12, lineHeight: 20 }}>{label}</Txt>
    </Pressable>
  );
}
export function PublishDialog({
  post,
  integrations,
  close,
  enqueued,
}: {
  post: ContentPost;
  integrations: Integrations;
  close: () => void;
  enqueued: (jobs: PublishJob[]) => void;
}) {
  const [selected, setSelected] = useState<Platform[]>(
    post.platforms.filter((p) =>
      integrations.accounts.some((a) => a.provider === p),
    ),
  );
  const [creator, setCreator] = useState<CreatorResponse | null>(null);
  const [creatorError, setCreatorError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [music, setMusic] = useState(false);
  const [media, setMedia] = useState<{ mime: string; size: number } | null>(
    null,
  );
  const [options, setOptions] = useState<PublishOptions>({
    privacy_level: null,
    disable_comment: true,
    disable_duet: true,
    disable_stitch: true,
    commercial_content: false,
    brand_organic: false,
    brand_content: false,
    is_aigc: false,
  });
  const needsTikTok = selected.includes("tiktok");
  useEffect(() => {
    let active = true;
    if (needsTikTok && !integrations.syncing)
      api
        .creator()
        .then((info) => {
          if (active) {
            setCreator(info);
            setCreatorError("");
          }
        })
        .catch((e) => {
          if (active)
            setCreatorError(
              e instanceof Error ? e.message : "Creator info gagal dimuat.",
            );
        });
    return () => {
      active = false;
    };
  }, [needsTikTok, integrations.syncing]);
  useEffect(() => {
    let active = true;
    if (post.media_id)
      api
        .mediaInfo(post.media_id)
        .then((m) => {
          if (active) setMedia(m);
        })
        .catch((e) => {
          if (active)
            setError(e instanceof Error ? e.message : "Media tidak tersedia.");
        });
    return () => {
      active = false;
    };
  }, [post.media_id]);
  function change(key: keyof PublishOptions) {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  }
  async function submit() {
    setError("");
    if (integrations.syncing)
      return setError(
        "Tunggu sinkronisasi akun selesai sebelum mempublikasikan.",
      );
    if (!selected.length)
      return setError("Pilih akun tujuan yang sudah terhubung.");
    if (!consent)
      return setError(
        "Berikan persetujuan publikasi setelah memeriksa preview.",
      );
    if (!post.media_id)
      return setError("Unggah media pada draft terlebih dahulu.");
    if (needsTikTok && (!creator || !options.privacy_level || !music))
      return setError(
        "Lengkapi creator info, privasi dan persetujuan Music Usage TikTok.",
      );
    setBusy(true);
    try {
      const result = await api.publish(post.id, selected, options, music);
      enqueued(result.jobs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publikasi gagal dimulai.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <View
        style={{
          flex: 1,
          padding: 18,
          backgroundColor: "#18251e66",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            maxWidth: 660,
            width: "100%",
            maxHeight: "94%",
            backgroundColor: colors.bg,
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          <View
            style={[
              s.row,
              {
                padding: 22,
                justifyContent: "space-between",
                backgroundColor: "#fff",
              },
            ]}
          >
            <View style={{ gap: 6 }}>
              <Txt style={{ fontSize: 20, fontWeight: "700" }}>
                Siap dibagikan?
              </Txt>
              <Txt style={{ fontSize: 11, color: colors.muted }}>
                Periksa media, caption, akun, dan pengaturan publikasi.
              </Txt>
            </View>
            <Button
              small
              label="Tutup"
              icon="x"
              variant="ghost"
              disabled={busy}
              onPress={close}
            />
          </View>
          <ScrollView contentContainerStyle={{ padding: 22, gap: 19 }}>
            <Card style={{ gap: 14, padding: 18 }}>
              <Pill>PREVIEW KONTEN</Pill>
              {post.media_id && media ? (
                media.mime.startsWith("video/") ? (
                  <VideoPreview uri={`${API_URL}/api/media/${post.media_id}`} />
                ) : (
                  <Image
                    source={{ uri: `${API_URL}/api/media/${post.media_id}` }}
                    style={{ width: "100%", height: 210, borderRadius: 10 }}
                    resizeMode="contain"
                  />
                )
              ) : (
                <Txt style={{ fontSize: 11, color: colors.muted }}>
                  {post.media_id
                    ? "Memuat media..."
                    : "Draft belum memiliki media."}
                </Txt>
              )}
              <Txt style={{ fontSize: 15, fontWeight: "700" }}>
                {post.title}
              </Txt>
              <Txt style={{ fontSize: 12, lineHeight: 22 }}>
                {post.caption || "(Tanpa caption)"}
              </Txt>
            </Card>
            <View style={{ gap: 8 }}>
              <Txt style={{ fontSize: 13, fontWeight: "700" }}>Akun tujuan</Txt>
              {post.platforms.map((p) => {
                const account = integrations.accounts.find(
                  (a) => a.provider === p,
                );
                return (
                  <View key={p} style={[s.row, { gap: 10 }]}>
                    <View style={{ flex: 1 }}>
                      <Check
                        label={
                          account
                            ? `${p === "instagram" ? "Instagram" : "TikTok"} · ${account.username}`
                            : `${p} — belum terhubung`
                        }
                        checked={selected.includes(p)}
                        disabled={!account || busy}
                        onPress={() => {
                          setConsent(false);
                          setSelected((v) =>
                            v.includes(p)
                              ? v.filter((a) => a !== p)
                              : [...v, p],
                          );
                        }}
                      />
                    </View>
                    <PlatformBadge platform={p} label={false} />
                  </View>
                );
              })}
            </View>
            {selected.includes("instagram") && (
              <Txt
                style={{ fontSize: 11, color: colors.muted, lineHeight: 20 }}
              >
                Instagram: satu foto JPEG atau satu video/Reels. Media akan
                diambil oleh Meta melalui URL HTTPS backend yang sudah
                dikonfigurasi.
              </Txt>
            )}
            {needsTikTok && (
              <Card style={{ padding: 18, gap: 12 }}>
                <Txt style={{ fontWeight: "700", fontSize: 14 }}>
                  Pengaturan TikTok
                </Txt>
                {creatorError ? (
                  <Txt
                    style={{ color: "#b55d6a", fontSize: 12, lineHeight: 20 }}
                  >
                    {creatorError}
                  </Txt>
                ) : !creator ? (
                  <ActivityIndicator color={colors.accent} />
                ) : (
                  <>
                    <Txt style={{ fontSize: 12 }}>
                      Posting sebagai{" "}
                      {creator.creator.creator_nickname ||
                        creator.account.username}
                      {creator.creator.creator_username
                        ? ` (@${creator.creator.creator_username})`
                        : ""}
                    </Txt>
                    <Txt style={{ fontSize: 11, color: colors.muted }}>
                      Durasi maksimal akun:{" "}
                      {creator.creator.max_video_post_duration_sec} detik.
                    </Txt>
                    <Txt style={{ fontSize: 12, fontWeight: "600" }}>
                      Siapa yang dapat melihat? Pilih salah satu.
                    </Txt>
                    <PrivacyPicker
                      value={options.privacy_level}
                      options={creator.creator.privacy_level_options}
                      disabled={busy}
                      branded={options.brand_content}
                      onChange={(value) =>
                        setOptions((prev) => ({
                          ...prev,
                          privacy_level: value,
                        }))
                      }
                    />
                    <Check
                      label="Izinkan komentar"
                      checked={
                        !options.disable_comment &&
                        !creator.creator.comment_disabled
                      }
                      disabled={busy || creator.creator.comment_disabled}
                      onPress={() => change("disable_comment")}
                    />
                    <Check
                      label="Izinkan Duet"
                      checked={
                        !options.disable_duet && !creator.creator.duet_disabled
                      }
                      disabled={busy || creator.creator.duet_disabled}
                      onPress={() => change("disable_duet")}
                    />
                    <Check
                      label="Izinkan Stitch"
                      checked={
                        !options.disable_stitch &&
                        !creator.creator.stitch_disabled
                      }
                      disabled={busy || creator.creator.stitch_disabled}
                      onPress={() => change("disable_stitch")}
                    />
                    <Check
                      label="Konten ini mempromosikan merek, produk, atau layanan"
                      checked={options.commercial_content}
                      disabled={busy}
                      onPress={() => {
                        setMusic(false);
                        setOptions((prev) => ({
                          ...prev,
                          commercial_content: !prev.commercial_content,
                          brand_content: false,
                          brand_organic: false,
                        }));
                      }}
                    />
                    {options.commercial_content && (
                      <View style={{ paddingLeft: 12 }}>
                        <Check
                          label="Merek saya sendiri (Promotional content)"
                          checked={options.brand_organic}
                          disabled={busy}
                          onPress={() => change("brand_organic")}
                        />
                        <Check
                          label="Merek pihak lain (Paid partnership)"
                          checked={options.brand_content}
                          disabled={
                            busy || options.privacy_level === "SELF_ONLY"
                          }
                          onPress={() => {
                            setMusic(false);
                            setOptions((prev) => ({
                              ...prev,
                              brand_content: !prev.brand_content,
                            }));
                          }}
                        />
                        {options.privacy_level === "SELF_ONLY" && (
                          <Txt
                            style={{
                              fontSize: 11,
                              color: colors.muted,
                              lineHeight: 19,
                            }}
                          >
                            Branded content tidak dapat dipublikasikan privat.
                            Pilih visibilitas lain terlebih dahulu.
                          </Txt>
                        )}
                        <Txt
                          style={{
                            fontSize: 11,
                            color: colors.muted,
                            lineHeight: 19,
                          }}
                        >
                          {options.brand_content
                            ? "Video akan diberi label Paid partnership."
                            : options.brand_organic
                              ? "Video akan diberi label Promotional content."
                              : "Pilih merek sendiri, merek pihak lain, atau keduanya sebelum melanjutkan."}
                        </Txt>
                      </View>
                    )}
                    <Check
                      label="Konten dibuat atau diubah secara signifikan dengan AI"
                      checked={options.is_aigc}
                      disabled={busy}
                      onPress={() => change("is_aigc")}
                    />
                    <Check
                      label={
                        options.brand_content
                          ? "Dengan memposting, saya menyetujui Branded Content Policy dan Music Usage Confirmation TikTok serta memiliki hak atas media ini."
                          : "Dengan memposting, saya menyetujui Music Usage Confirmation TikTok dan memiliki hak atas media ini."
                      }
                      checked={music}
                      disabled={busy}
                      onPress={() => setMusic((v) => !v)}
                    />
                    <Button
                      small
                      label="Baca Music Usage Confirmation"
                      variant="ghost"
                      icon="external-link"
                      onPress={() => {
                        void Linking.openURL(
                          "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en",
                        );
                      }}
                    />
                    {options.brand_content && (
                      <Button
                        small
                        label="Baca Branded Content Policy"
                        variant="ghost"
                        icon="external-link"
                        onPress={() => {
                          void Linking.openURL(
                            "https://www.tiktok.com/legal/page/global/bc-policy/en",
                          );
                        }}
                      />
                    )}
                    <Txt
                      style={{
                        fontSize: 10,
                        color: colors.muted,
                        lineHeight: 18,
                      }}
                    >
                      Aplikasi yang belum lolos audit TikTok dapat dibatasi ke
                      publikasi privat oleh platform. Ikuti pilihan privasi yang
                      tersedia; aplikasi tidak mengubahnya diam-diam.
                    </Txt>
                  </>
                )}
              </Card>
            )}
            <Check
              label="Saya menyetujui publikasi media dan caption ini ke akun yang dipilih sekarang."
              checked={consent}
              disabled={busy}
              onPress={() => setConsent((v) => !v)}
            />
            <Txt style={{ fontSize: 10, color: colors.muted, lineHeight: 19 }}>
              Publikasi masuk antrean backend dan statusnya diperiksa ke
              provider. Jangan mengirim ulang saat status perlu diperiksa.
              Rencana tanggal pada kalender tidak menjalankan publikasi
              otomatis.
            </Txt>
            {error && (
              <View
                accessibilityRole="alert"
                style={{
                  backgroundColor: "#ffedf0",
                  padding: 13,
                  borderRadius: 9,
                }}
              >
                <Txt style={{ color: "#b55d6a", fontSize: 12, lineHeight: 20 }}>
                  {error}
                </Txt>
              </View>
            )}
          </ScrollView>
          <View
            style={[
              s.row,
              {
                justifyContent: "flex-end",
                gap: 10,
                padding: 18,
                backgroundColor: "#fff",
              },
            ]}
          >
            <Button
              label="Batal"
              variant="secondary"
              disabled={busy}
              onPress={close}
            />
            <Button
              label="Publikasikan sekarang"
              icon="send"
              disabled={
                !consent ||
                !selected.length ||
                !media ||
                integrations.syncing ||
                (needsTikTok &&
                  (!options.privacy_level ||
                    !music ||
                    (options.commercial_content &&
                      !options.brand_content &&
                      !options.brand_organic))) ||
                (needsTikTok && (!creator || !!creatorError))
              }
              loading={busy}
              onPress={submit}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
