import React from "react";
import { View } from "react-native";
import type { PublishJob } from "./socialTypes";
import { Card, colors, Pill, PlatformBadge, SectionHead, Txt, s } from "./ui";
const labels: Record<PublishJob["status"], string> = {
  queued: "Antrean",
  initializing: "Memulai",
  uploading: "Mengunggah",
  processing: "Diproses platform",
  publishing: "Mempublikasikan",
  published: "Terbit",
  failed: "Gagal",
  needs_review: "Perlu diperiksa",
};
export function PublishingHistory({ jobs }: { jobs: PublishJob[] }) {
  if (!jobs.length) return null;
  return (
    <Card>
      <SectionHead
        title="Riwayat publikasi"
        subtitle="Status berasal dari proses pengiriman dan konfirmasi provider"
      />
      <View style={{ gap: 15 }}>
        {[...jobs]
          .reverse()
          .slice(0, 20)
          .map((job) => (
            <View
              key={job.id}
              style={{
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderColor: colors.border,
                gap: 8,
              }}
            >
              <View style={[s.row, { gap: 10, flexWrap: "wrap" }]}>
                <PlatformBadge platform={job.provider} />
                <Pill
                  color={
                    job.status === "published"
                      ? colors.green
                      : job.status === "failed" || job.status === "needs_review"
                        ? "#b56d5e"
                        : colors.accent
                  }
                >
                  {labels[job.status]}
                </Pill>
                <Txt style={{ fontSize: 10, color: colors.muted }}>
                  {new Date(job.created_at).toLocaleString("id-ID")}
                </Txt>
              </View>
              <Txt style={{ fontSize: 12, fontWeight: "600" }}>
                {job.snapshot.title}
              </Txt>
              {job.error && (
                <Txt style={{ fontSize: 11, color: "#b56d5e", lineHeight: 19 }}>
                  {job.error}
                </Txt>
              )}
              {job.result_id && (
                <Txt style={{ fontSize: 10, color: colors.muted }}>
                  ID konten provider: {job.result_id}
                </Txt>
              )}
            </View>
          ))}
      </View>
    </Card>
  );
}
