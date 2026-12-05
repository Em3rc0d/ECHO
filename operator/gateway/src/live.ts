import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { config } from "./config.js";
import { db } from "./db.js";
import { ingest, Rejected } from "./ingest.js";
import {
  snapshotFreshness,
  workerDiagnostics,
  type WorkerDiagnostics,
} from "./worker-diagnostics.js";
export type Live = {
  source_id: string;
  state: string;
  at?: string;
  updated_at?: string;
  snapshot_age_ms?: number | null;
  diagnostics?: WorkerDiagnostics;
  session?: string;
  worker_generation?: number;
  scores: Record<string, number>;
  signal_quality?: "NOT_OBSERVED" | "UNASSESSED_NONZERO" | "NO_SIGNAL" | "INVALID_SIGNAL";
  signal_quality_reason?: string;
  signal_quality_at?: string;
  waveform_envelope: number[];
  windows?: number;
  rms?: number;
  peak?: number;
  window_start_utc?: string;
  window_end_utc?: string;
  estimated_lag_ms?: number | null;
  events: unknown[];
  mode: string;
  age_ms: number | null;
  stale: boolean;
};
export const live = new Map<string, Live>();
const processedDiagnostics = new Set<string>();
export async function refreshLive() {
  const rows = (await db.query("SELECT source_id FROM sources WHERE enabled"))
    .rows;
  for (const { source_id: id } of rows) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) continue;
    try {
      const path = join(config.liveDir, id + ".json");
      if ((await stat(path)).size > 256 * 1024)
        throw new Error("Snapshot oversized");
      const data = JSON.parse(await readFile(path, "utf8"));
      if (data.source_id !== id) throw new Error("Snapshot source mismatch");
      const stamp = Date.parse(data.at);
      const freshness = snapshotFreshness(data);
      const scores: Record<string, number> = {};
      for (const label of ["GLASS_SHATTER", "SIREN", "VEHICLE_HORN"]) {
        const value = data.scores?.[label];
        if (
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= 0 &&
          value <= 1
        )
          scores[label] = value;
      }
      const current: Live = {
        source_id: id,
        ...freshness,
        at: data.at,
        updated_at: data.updated_at,
        diagnostics: workerDiagnostics(data.diagnostics),
        session: data.session,
        worker_generation: data.stream_generation,
        scores,
        signal_quality: [
          "NOT_OBSERVED", "UNASSESSED_NONZERO", "NO_SIGNAL", "INVALID_SIGNAL",
        ].includes(data.signal_quality) ? data.signal_quality : "NOT_OBSERVED",
        signal_quality_reason: [
          "EXACT_DIGITAL_ZERO", "NONFINITE_PCM", "NONNUMERIC_PCM",
          "EMPTY_PCM", "NONZERO_NOT_FIELD_CALIBRATED",
        ].includes(data.signal_quality_reason) ? data.signal_quality_reason : undefined,
        signal_quality_at: typeof data.signal_quality_at === "string" &&
          Number.isFinite(Date.parse(data.signal_quality_at))
          ? new Date(data.signal_quality_at).toISOString() : undefined,
        waveform_envelope: Array.isArray(data.waveform_envelope)
          ? data.waveform_envelope
              .slice(0, 64)
              .map((x: unknown) =>
                typeof x === "number" && Number.isFinite(x)
                  ? Math.max(0, Math.min(1, x))
                  : 0,
              )
          : [],
        windows: data.windows,
        rms: data.rms,
        peak: data.peak,
        window_start_utc: data.window_start_utc,
        window_end_utc: data.window_end_utc,
        estimated_lag_ms: Number.isFinite(
          stamp - Date.parse(data.window_end_utc),
        )
          ? Math.max(0, stamp - Date.parse(data.window_end_utc))
          : null,
        events: Array.isArray(data.events) ? data.events.slice(-20) : [],
        mode:
          data.published_target_events === true
            ? "LAB_RTSP_EMULATED_ALERTS"
            : "LAB_RTSP_DIAGNOSTIC_ONLY",
      };
      live.set(id, current);
      // When the worker publishes events to MQTT, that broker path is the
      // authoritative ingestion route. Re-ingesting the same event from the
      // snapshot as LAB_DIAGNOSTIC would create an origin identity conflict.
      if (data.published_target_events !== true)
        for (const event of current.events) {
          const candidate = event as {
            event_id?: string;
            provenance?: { lifecycle?: string };
          };
          const key =
            typeof candidate?.event_id === "string" &&
            candidate.provenance?.lifecycle
              ? `${candidate.event_id}:${candidate.provenance.lifecycle}`
              : null;
          if (key && processedDiagnostics.has(key)) continue;
          try {
            await ingest(event, true);
            if (key) {
              if (processedDiagnostics.size >= 5000) processedDiagnostics.clear();
              processedDiagnostics.add(key);
            }
          } catch (err) {
            if (!(err instanceof Rejected)) throw err;
          }
        }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT")
        live.set(id, {
          source_id: id,
          state: "NO_DATA",
          scores: {},
          waveform_envelope: [],
          events: [],
          mode: "LAB_RTSP_DIAGNOSTIC_ONLY",
          stale: true,
          age_ms: null,
        });
      else if (
        (err as Error).message.includes("Snapshot") ||
        err instanceof SyntaxError
      )
        live.delete(id);
      else throw err;
    }
  }
  for (const id of live.keys())
    if (!rows.some((r) => r.source_id === id)) live.delete(id);
}
