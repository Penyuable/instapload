import React, { useState } from "react";
import { Modal, Platform as OS, ScrollView, View } from "react-native";
import * as Linking from "expo-linking";
import { api } from "./api";
import type { Platform } from "./model";
import type { Integrations } from "./socialTypes";
import { Button, Card, colors, Icon, Pill, PlatformBadge, Txt, s } from "./ui";

const settingNames: Record<string, string> = {
  INSTAGRAM_APP_ID: "ID aplikasi Instagram",
  INSTAGRAM_APP_SECRET: "Secret aplikasi Instagram",
  TIKTOK_CLIENT_KEY: "Client key TikTok",
  TIKTOK_CLIENT_SECRET: "Client secret TikTok",
  "PUBLIC_API_URL (HTTPS)": "Alamat callback HTTPS",
};

export function SocialAccounts({
  wide,
  integrations,
  online,
  refresh,
  notify,
  onSync,
}: {
  wide: boolean;
  integrations: Integrations;
  online: boolean;
  refresh: () => Promise<unknown>;
  notify: (message: string) => void;
  onSync: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Platform | null>(null);
  const [setup, setSetup] = useState<Platform | null>(null);
  async function connect(provider: Platform) {
    setBusy(provider);
    try {
      const result = await api.connect(provider);
      if (OS.OS === "web") window.location.assign(result.url);
      else await Linking.openURL(result.url);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Login belum dapat dibuka.",
      );
    } finally {
      setBusy(null);
    }
  }
  async function disconnect() {
    if (!removing) return;
    setBusy(removing);
    try {
      const result = await api.disconnect(removing);
      setRemoving(null);
      await refresh();
      notify(result.notice);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Koneksi belum dapat diputus.",
      );
    } finally {
      setBusy(null);
    }
  }
  const setupConfig = integrations.providers.find(
    (provider) => provider.id === setup,
  );
  const setupName = setup === "instagram" ? "Instagram" : "TikTok";
  const needsSetup =
    online && integrations.providers.some((provider) => !provider.available);

  return (
    <View style={{ gap: 22 }}>
      {(!online || needsSetup) && (
        <Card style={{ padding: 21 }}>
          <View style={[s.row, { gap: 14, alignItems: "flex-start" }]}>
            <View
              style={{
                padding: 10,
                backgroundColor: colors.accentSoft,
                borderRadius: 9,
              }}
            >
              <Icon
                name={online ? "settings" : "wifi-off"}
                size={18}
                color={colors.accent}
              />
            </View>
            <View style={{ flex: 1, gap: 7 }}>
              <Txt style={{ fontSize: 14, fontWeight: "600" }}>
                {online
                  ? "Koneksi sosial perlu disiapkan"
                  : "Server belum terhubung"}
              </Txt>
              <Txt
                style={{ fontSize: 12, color: colors.muted, lineHeight: 20 }}
              >
                {online
                  ? "Daftarkan aplikasi developer dan alamat callback terlebih dahulu. Setelah penyiapan selesai, kamu dapat login melalui akun sosialmu."
                  : "Jalankan backend untuk memuat status akun dan menyimpan perubahan."}
              </Txt>
            </View>
            <Button
              small
              variant="ghost"
              icon="refresh-cw"
              label="Cek status"
              onPress={() => {
                void refresh();
              }}
            />
          </View>
        </Card>
      )}

      <View style={{ flexDirection: wide ? "row" : "column", gap: 18 }}>
        {(["instagram", "tiktok"] as Platform[]).map((provider) => {
          const account = integrations.accounts.find(
            (item) => item.provider === provider,
          );
          const config = integrations.providers.find(
            (item) => item.id === provider,
          );
          return (
            <Card key={provider} style={{ flex: 1, padding: 25, gap: 20 }}>
              <View
                style={[s.row, { justifyContent: "space-between", gap: 8 }]}
              >
                <PlatformBadge platform={provider} />
                <Pill
                  color={account ? colors.green : colors.muted}
                  bg={account ? colors.accentSoft : colors.bg}
                >
                  {account
                    ? "Terhubung"
                    : config?.available
                      ? "Belum terhubung"
                      : "Perlu penyiapan"}
                </Pill>
              </View>
              <View style={{ gap: 9 }}>
                <Txt
                  style={{
                    fontSize: 22,
                    fontWeight: "600",
                    letterSpacing: -0.6,
                  }}
                >
                  {account?.username ||
                    (provider === "instagram" ? "Instagram" : "TikTok")}
                </Txt>
                <Txt
                  style={{ color: colors.muted, fontSize: 12, lineHeight: 21 }}
                >
                  {provider === "instagram"
                    ? "Kelola foto dan Reels, lalu pantau performa akun Business atau Creator."
                    : "Publikasikan video dan lihat performa konten publik dari akun kreatormu."}
                </Txt>
              </View>
              {config?.available ? (
                <Button
                  label={account ? "Hubungkan ulang" : "Hubungkan akun"}
                  icon="link"
                  disabled={!online || busy !== null || integrations.syncing}
                  loading={busy === provider}
                  onPress={() => connect(provider)}
                />
              ) : (
                <Button
                  label="Panduan penyiapan"
                  variant="secondary"
                  icon="arrow-right"
                  onPress={() => setSetup(provider)}
                />
              )}
              {account ? (
                <View style={{ gap: 12 }}>
                  <Txt style={{ fontSize: 11, color: colors.muted }}>
                    Sinkronisasi terakhir:{" "}
                    {account.synced_at
                      ? new Date(account.synced_at).toLocaleString("id-ID")
                      : "Belum disinkronkan"}
                  </Txt>
                  {account.sync_error && (
                    <Txt
                      style={{ fontSize: 11, color: "#a76b51", lineHeight: 19 }}
                    >
                      {account.sync_error}
                    </Txt>
                  )}
                  <Button
                    small
                    label="Putuskan koneksi"
                    variant="ghost"
                    disabled={busy !== null || integrations.syncing}
                    onPress={() => setRemoving(provider)}
                  />
                </View>
              ) : (
                <View style={[s.row, { gap: 7 }]}>
                  <Icon name="lock" size={12} />
                  <Txt style={{ fontSize: 10, color: colors.muted }}>
                    Login resmi. Password akun tidak disimpan.
                  </Txt>
                </View>
              )}
            </Card>
          );
        })}
      </View>

      <Card style={{ gap: 16 }}>
        <View
          style={{
            flexDirection: wide ? "row" : "column",
            justifyContent: "space-between",
            gap: 18,
            alignItems: wide ? "center" : "flex-start",
          }}
        >
          <View style={{ flex: 1, gap: 7 }}>
            <Txt style={{ fontWeight: "600", fontSize: 15 }}>
              Sinkronisasi analytics
            </Txt>
            <Txt style={{ color: colors.muted, fontSize: 12, lineHeight: 20 }}>
              Perbarui performa dari {integrations.accounts.length} akun
              terhubung. Data yang belum tersedia akan tetap ditandai kosong.
            </Txt>
          </View>
          <Button
            variant="secondary"
            label={
              integrations.syncing ? "Menyinkronkan" : "Sinkronkan sekarang"
            }
            icon="refresh-cw"
            loading={integrations.syncing}
            disabled={
              !online || !integrations.accounts.length || integrations.syncing
            }
            onPress={onSync}
          />
        </View>
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <Txt style={{ color: colors.muted, fontSize: 11, lineHeight: 20 }}>
          Metrik bergantung pada izin dan jenis konten yang disediakan platform.
          Filter tanggal mengikuti tanggal unggah.
        </Txt>
      </Card>

      <View style={[s.row, { gap: 9, paddingHorizontal: 3 }]}>
        <Icon name="shield" size={15} color={colors.muted} />
        <Txt
          style={{ flex: 1, fontSize: 11, lineHeight: 19, color: colors.muted }}
        >
          Akses dapat dicabut kapan saja. Token akun disimpan terenkripsi dan
          publikasi selalu membutuhkan persetujuanmu.
        </Txt>
      </View>

      <Modal
        visible={setup !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSetup(null)}
      >
        <View
          style={{
            flex: 1,
            padding: 22,
            backgroundColor: "#18251e66",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              maxWidth: 560,
              width: "100%",
              maxHeight: "90%",
              borderRadius: 12,
              overflow: "hidden",
              backgroundColor: colors.card,
            }}
          >
            <View
              style={[
                s.row,
                {
                  padding: 24,
                  justifyContent: "space-between",
                  gap: 10,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <Txt style={{ fontSize: 19, fontWeight: "600" }}>
                  Siapkan {setupName}
                </Txt>
                <Txt style={{ fontSize: 12, color: colors.muted }}>
                  Penyiapan satu kali oleh pemilik aplikasi.
                </Txt>
              </View>
              <Button
                small
                label="Tutup"
                variant="ghost"
                icon="x"
                onPress={() => setSetup(null)}
              />
            </View>
            <ScrollView contentContainerStyle={{ padding: 24, gap: 22 }}>
              {(setup === "instagram"
                ? [
                    [
                      "Buat aplikasi Meta",
                      "Pilih Instagram API dengan Instagram Login, lalu siapkan akun Business atau Creator untuk pengujian.",
                    ],
                    [
                      "Daftarkan callback HTTPS",
                      "Tambahkan alamat domain aplikasi dengan path /api/oauth/instagram/callback pada pengaturan OAuth.",
                    ],
                    [
                      "Lengkapi konfigurasi server",
                      "Isi ID dan secret aplikasi pada services/api/.env, kemudian restart backend dan cek status koneksi.",
                    ],
                  ]
                : [
                    [
                      "Buat aplikasi TikTok",
                      "Aktifkan Login Kit, Display API dan Content Posting API sesuai izin aplikasi.",
                    ],
                    [
                      "Daftarkan domain dan callback",
                      "Tambahkan callback /api/oauth/tiktok/callback pada domain HTTPS. Verifikasi domain media untuk publikasi.",
                    ],
                    [
                      "Lengkapi konfigurasi server",
                      "Isi client key dan client secret pada services/api/.env, kemudian restart backend dan cek status koneksi.",
                    ],
                  ]
              ).map(([title, text], index) => (
                <View key={title} style={{ flexDirection: "row", gap: 14 }}>
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Txt style={{ fontSize: 11, color: colors.muted }}>
                      {index + 1}
                    </Txt>
                  </View>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Txt style={{ fontWeight: "600", fontSize: 13 }}>
                      {title}
                    </Txt>
                    <Txt
                      style={{
                        fontSize: 12,
                        lineHeight: 21,
                        color: colors.muted,
                      }}
                    >
                      {text}
                    </Txt>
                  </View>
                </View>
              ))}
              {!!setupConfig?.missing.length && (
                <View
                  style={{
                    backgroundColor: colors.bg,
                    borderRadius: 9,
                    padding: 17,
                    gap: 11,
                  }}
                >
                  <Txt style={{ fontSize: 11, fontWeight: "600" }}>
                    Konfigurasi yang belum tersedia
                  </Txt>
                  {setupConfig.missing.map((key) => (
                    <View key={key} style={{ gap: 4 }}>
                      <Txt style={{ fontSize: 12 }}>
                        {settingNames[key] || key}
                      </Txt>
                      <Txt style={{ fontSize: 10, color: colors.muted }}>
                        {key}
                      </Txt>
                    </View>
                  ))}
                </View>
              )}
              <Txt
                style={{ fontSize: 11, color: colors.muted, lineHeight: 20 }}
              >
                Panduan lengkap ada di docs/INTEGRATIONS.md. Secret hanya diisi
                di backend, bukan pada frontend atau chat.
              </Txt>
            </ScrollView>
            <View
              style={[
                s.row,
                {
                  padding: 20,
                  gap: 10,
                  justifyContent: "flex-end",
                  borderTopWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <Button
                label="Nanti"
                variant="secondary"
                onPress={() => setSetup(null)}
              />
              <Button
                label="Portal developer"
                icon="external-link"
                onPress={() => {
                  void Linking.openURL(
                    setup === "instagram"
                      ? "https://developers.facebook.com/apps/"
                      : "https://developers.tiktok.com/",
                  ).catch(() => notify("Portal developer belum dapat dibuka."));
                }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={removing !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setRemoving(null);
        }}
      >
        <View
          style={{
            flex: 1,
            padding: 20,
            backgroundColor: "#18251e66",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Card style={{ maxWidth: 440, width: "100%", gap: 18 }}>
            <Txt style={{ fontSize: 19, fontWeight: "600" }}>
              Putuskan koneksi akun?
            </Txt>
            <Txt style={{ fontSize: 12, color: colors.muted, lineHeight: 21 }}>
              Token dan cache analytics akun ini akan dihapus dari workspace.
              Draft dan konten yang sudah terbit tetap ada.
            </Txt>
            <View style={[s.row, { justifyContent: "flex-end", gap: 8 }]}>
              <Button
                label="Batal"
                variant="secondary"
                disabled={busy !== null}
                onPress={() => setRemoving(null)}
              />
              <Button
                label="Putuskan"
                variant="danger"
                loading={busy !== null}
                onPress={disconnect}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </View>
  );
}
