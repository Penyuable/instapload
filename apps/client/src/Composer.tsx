import React, { useState } from "react";
import {
  Modal,
  View,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { API_URL, api } from "./api";
import { ContentPost, Format, Platform, PostInput } from "./model";
import { Button, Card, colors, Icon, Pill, PlatformBadge, Txt, s } from "./ui";

export interface ComposerSeed {
  post?: ContentPost;
  title?: string;
  caption?: string;
  format?: Format;
  platform?: Platform;
  date?: Date;
}
export function Composer({
  seed,
  close,
  saved,
}: {
  seed: ComposerSeed;
  close: () => void;
  saved: (post: ContentPost) => void;
}) {
  const { width } = useWindowDimensions();
  const p = seed.post;
  const [title, setTitle] = useState(p?.title || seed.title || "");
  const [caption, setCaption] = useState(p?.caption || seed.caption || "");
  const [platforms, setPlatforms] = useState<Platform[]>(
    p?.platforms || [seed.platform || "instagram"],
  );
  const [format, setFormat] = useState<Format>(
    p?.format || seed.format || "Reels",
  );
  const [status, setStatus] = useState<"draft" | "planned">(
    p?.status || (seed.date ? "planned" : "draft"),
  );
  const initialDate = p?.scheduled_at ? new Date(p.scheduled_at) : seed.date;
  const dateValue = initialDate
    ? `${initialDate.getFullYear()}-${String(initialDate.getMonth() + 1).padStart(2, "0")}-${String(initialDate.getDate()).padStart(2, "0")}`
    : "";
  const [date, setDate] = useState(dateValue);
  const [time, setTime] = useState(
    p?.scheduled_at
      ? `${String(initialDate!.getHours()).padStart(2, "0")}:${String(initialDate!.getMinutes()).padStart(2, "0")}`
      : "18:00",
  );
  const [mediaId, setMediaId] = useState<string | null>(p?.media_id || null);
  const [preview, setPreview] = useState(
    p?.media_id ? `${API_URL}/api/media/${p.media_id}` : "",
  );
  const [isVideo, setIsVideo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  async function pick() {
    setError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: 0.9,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 50 * 1024 * 1024)
        throw new Error("Ukuran media maksimal 50 MB.");
      setUploading(true);
      const uploaded = await api.upload(asset.uri);
      setMediaId(uploaded.id);
      setPreview(asset.uri);
      setIsVideo(uploaded.mime.startsWith("video/"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload gagal.");
    } finally {
      setUploading(false);
    }
  }
  async function submit() {
    setError("");
    if (!title.trim()) return setError("Berikan judul untuk kontenmu.");
    if (!platforms.length) return setError("Pilih setidaknya satu platform.");
    let scheduled_at: string | null = null;
    if (status === "planned") {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      )
        return setError("Gunakan tanggal YYYY-MM-DD dan jam HH:mm.");
      const parsed = new Date(`${date}T${time}:00`);
      const [y, m, d] = date.split("-").map(Number);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.getFullYear() !== y ||
        parsed.getMonth() !== m - 1 ||
        parsed.getDate() !== d ||
        parsed <= new Date()
      )
        return setError("Pilih tanggal dan jam yang valid di masa depan.");
      scheduled_at = parsed.toISOString();
    }
    const data: PostInput = {
      title,
      caption,
      platforms,
      format,
      status,
      scheduled_at,
      media_id: mediaId,
    };
    setBusy(true);
    try {
      saved(await api.save(data, p?.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan konten.");
    } finally {
      setBusy(false);
    }
  }
  const label = (text: string) => (
    <Txt style={{ fontSize: 11, fontWeight: "600", marginBottom: 8 }}>
      {text}
    </Txt>
  );
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy && !uploading) close();
      }}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#18251e66",
          justifyContent: "center",
          alignItems: "center",
          padding: width < 600 ? 10 : 30,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 850,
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
                padding: 23,
                backgroundColor: "#fff",
                borderBottomWidth: 1,
                borderColor: colors.border,
                justifyContent: "space-between",
              },
            ]}
          >
            <View style={{ gap: 5 }}>
              <Txt style={{ fontSize: 19, fontWeight: "700" }}>
                {p ? "Edit konten" : "Ruang untuk ide barumu"}
              </Txt>
              <Txt style={{ color: colors.muted, fontSize: 11 }}>
                Satu ide, selangkah lebih dekat dengan audiensmu.
              </Txt>
            </View>
            <Pressable
              disabled={busy || uploading}
              accessibilityRole="button"
              accessibilityLabel="Tutup composer"
              onPress={close}
              style={{ padding: 8 }}
            >
              <Icon name="x" />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{ padding: 23, gap: 20 }}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={{ flexDirection: width > 750 ? "row" : "column", gap: 22 }}
            >
              <View style={{ flex: 1.4, gap: 18 }}>
                <View>
                  {label("Judul konten *")}
                  <TextInput
                    accessibilityLabel="Judul konten"
                    style={s.field}
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Misalnya: 3 tips bikin konten konsisten"
                    placeholderTextColor={colors.muted}
                    maxLength={120}
                  />
                </View>
                <View>
                  {label("Tujuan platform *")}
                  <View style={[s.row, { gap: 9 }]}>
                    {(["instagram", "tiktok"] as Platform[]).map((platform) => (
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{
                          checked: platforms.includes(platform),
                        }}
                        accessibilityLabel={platform}
                        key={platform}
                        onPress={() =>
                          setPlatforms((prev) =>
                            prev.includes(platform)
                              ? prev.filter((p) => p !== platform)
                              : [...prev, platform],
                          )
                        }
                        style={[
                          s.row,
                          {
                            gap: 8,
                            padding: 11,
                            borderWidth: 1,
                            borderColor: platforms.includes(platform)
                              ? colors.accent
                              : colors.border,
                            borderRadius: 9,
                            backgroundColor: "#fff",
                          },
                        ]}
                      >
                        <Icon
                          name={
                            platforms.includes(platform)
                              ? "check-square"
                              : "square"
                          }
                          size={15}
                          color={
                            platforms.includes(platform)
                              ? colors.accent
                              : colors.muted
                          }
                        />
                        <PlatformBadge platform={platform} />
                      </Pressable>
                    ))}
                  </View>
                </View>
                <View>
                  {label("Format konten")}
                  <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
                    {(["Reels", "Video", "Carousel", "Foto"] as Format[]).map(
                      (f) => (
                        <Button
                          small
                          key={f}
                          label={f}
                          variant={format === f ? "primary" : "secondary"}
                          onPress={() => setFormat(f)}
                        />
                      ),
                    )}
                  </View>
                </View>
                <View>
                  {label("Caption")}
                  <TextInput
                    accessibilityLabel="Caption konten"
                    multiline
                    textAlignVertical="top"
                    style={[s.field, { minHeight: 140, lineHeight: 22 }]}
                    value={caption}
                    onChangeText={setCaption}
                    placeholder="Tulis cerita, ajakan, dan hashtag kamu di sini..."
                    placeholderTextColor={colors.muted}
                    maxLength={2200}
                  />
                  <Txt
                    style={{
                      textAlign: "right",
                      color: colors.muted,
                      fontSize: 10,
                      marginTop: 6,
                    }}
                  >
                    {caption.length}/2.200 karakter
                  </Txt>
                </View>
              </View>
              <View style={{ flex: 1, gap: 15 }}>
                {label("Media konten")}
                <Pressable
                  disabled={uploading || busy}
                  onPress={pick}
                  accessibilityRole="button"
                  accessibilityLabel="Pilih dan upload media"
                  style={{
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: "#ced8d1",
                    borderRadius: 12,
                    backgroundColor: "#f5f7f5",
                    minHeight: 210,
                    justifyContent: "center",
                    alignItems: "center",
                    overflow: "hidden",
                    padding: 20,
                    gap: 12,
                  }}
                >
                  {preview && !isVideo ? (
                    <Image
                      source={{ uri: preview }}
                      style={{ width: "100%", height: 170, borderRadius: 9 }}
                      resizeMode="contain"
                      onError={() => setIsVideo(true)}
                    />
                  ) : (
                    <>
                      <Icon
                        name={isVideo ? "film" : "upload-cloud"}
                        color={colors.accent}
                        size={34}
                      />
                      <Txt
                        style={{
                          color: colors.accent,
                          fontWeight: "600",
                          textAlign: "center",
                          fontSize: 12,
                        }}
                      >
                        {uploading
                          ? "Mengunggah media..."
                          : mediaId
                            ? "Video siap · ketuk untuk ganti"
                            : "Pilih foto atau video"}
                      </Txt>
                    </>
                  )}
                  <Txt
                    style={{
                      color: "#7c8780",
                      fontSize: 10,
                      textAlign: "center",
                      lineHeight: 17,
                    }}
                  >
                    JPEG, PNG, WebP, MP4/MOV{"\n"}Maksimal 50 MB · disimpan ke
                    backend
                  </Txt>
                </Pressable>
                {mediaId && (
                  <Button
                    label="Lepas media dari draft"
                    small
                    variant="ghost"
                    disabled={busy || uploading}
                    onPress={() => {
                      setMediaId(null);
                      setPreview("");
                      setIsVideo(false);
                    }}
                  />
                )}
                <Card style={{ padding: 17, gap: 10 }}>
                  <Pill>PREVIEW CAPTION</Pill>
                  <Txt style={{ fontSize: 12, lineHeight: 21 }} lines={5}>
                    {caption || "Caption kamu akan tampil di sini."}
                  </Txt>
                </Card>
              </View>
            </View>
            <View
              style={{
                borderTopWidth: 1,
                borderColor: colors.border,
                paddingTop: 17,
                gap: 13,
              }}
            >
              <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
                <Button
                  small
                  label="Simpan sebagai draft"
                  variant={status === "draft" ? "primary" : "secondary"}
                  onPress={() => setStatus("draft")}
                />
                <Button
                  small
                  label="Buat rencana lokal"
                  icon="calendar"
                  variant={status === "planned" ? "primary" : "secondary"}
                  onPress={() => setStatus("planned")}
                />
              </View>
              {status === "planned" && (
                <View style={{ gap: 12 }}>
                  <View style={[s.row, { gap: 10 }]}>
                    <View style={{ flex: 1 }}>
                      {label("Tanggal (YYYY-MM-DD)")}
                      <TextInput
                        accessibilityLabel="Tanggal rencana"
                        style={s.field}
                        value={date}
                        onChangeText={setDate}
                        placeholder="2027-01-15"
                        placeholderTextColor={colors.muted}
                        maxLength={10}
                      />
                    </View>
                    <View style={{ width: 120 }}>
                      {label("Jam lokal (HH:mm)")}
                      <TextInput
                        accessibilityLabel="Jam rencana"
                        style={s.field}
                        value={time}
                        onChangeText={setTime}
                        placeholder="18:00"
                        placeholderTextColor={colors.muted}
                        maxLength={5}
                      />
                    </View>
                  </View>
                  <Txt
                    style={{
                      fontSize: 10,
                      color: colors.muted,
                      lineHeight: 17,
                    }}
                  >
                    Zona waktu perangkat:{" "}
                    {Intl.DateTimeFormat().resolvedOptions().timeZone}. Rencana
                    ini tersimpan lokal dan belum akan dipublikasikan otomatis.
                  </Txt>
                </View>
              )}
              <View
                style={[
                  s.row,
                  {
                    gap: 9,
                    backgroundColor: "#fff7e8",
                    borderRadius: 9,
                    padding: 13,
                  },
                ]}
              >
                <Icon name="info" color="#b09050" size={16} />
                <Txt
                  style={{
                    flex: 1,
                    fontSize: 10,
                    lineHeight: 17,
                    color: "#a18a5f",
                  }}
                >
                  Simpan draft terlebih dahulu. Untuk mengirim ke akun asli,
                  pilih Publikasikan di pustaka konten dan konfirmasi akun serta
                  pengaturannya.
                </Txt>
              </View>
            </View>
            {!!error && (
              <View
                accessibilityRole="alert"
                style={{
                  backgroundColor: "#ffedf0",
                  padding: 13,
                  borderRadius: 9,
                }}
              >
                <Txt style={{ color: "#bc516c", fontSize: 12, lineHeight: 20 }}>
                  {error}
                </Txt>
              </View>
            )}
          </ScrollView>
          <View
            style={[
              s.row,
              {
                backgroundColor: "#fff",
                padding: 18,
                justifyContent: "flex-end",
                gap: 10,
                borderTopWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <Button
              label="Batal"
              variant="secondary"
              disabled={busy || uploading}
              onPress={close}
            />
            <Button
              label={status === "planned" ? "Simpan rencana" : "Simpan draft"}
              icon="check"
              loading={busy}
              disabled={uploading}
              onPress={submit}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
