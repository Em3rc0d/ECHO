# ECHO Operator · MK1 VMT-emulated operations platform

**IMPLEMENTED / RUNTIME-ACCEPTED VMT-EMULATED VERTICAL / MOBILE PUSH OBSERVED**

ECHO Operator is the mobile/desktop PWA for the current MK1 vertical. Because
authorized access to the real VMT security cameras was not provided, the official
demonstration topology uses the repository's four-camera VMT emulator as the
explicit source substitute. Acoustic inference remains real: RTSP audio is decoded,
scored by the selected model and consolidated by the Temporal Event Engine.

The integrated demo path is:

```text
VMT camera emulator (RTSP)
  -> ECHO scorer + Temporal Event Engine
  -> echo/events (MQTT QoS 1)
  -> Operator gateway + PostgreSQL
  -> EMULATED_ACCEPTED alert
  -> SSE while the PWA is open / Web Push while installed or backgrounded
```

`EMULATED_ACCEPTED` is deliberately distinct from
`ACCEPTED_OPERATIONAL`: it proves the product flow using simulated cameras and
does not claim field validation or access to the real VMT camera estate.

## Boundaries

* Source flow: VMT-emulated RTSP → real scorer → Temporal Event Engine →
  MQTT event publication plus bounded diagnostic snapshots.
* Event flow: `echo/events` QoS1 → strict versioned schema → lifecycle receipts →
  PostgreSQL occurrence/alert → authorized API/SSE → PWA and Web Push.
* Real-field operational push still requires an independently authorized upstream
  acceptance profile and matching evidence. The real-field profile list remains empty.
* The explicit `VMT-EMULATED-DEMO-v1` profile authorizes only the four configured
  `VMT-EMULATED` sources to create `EMULATED_ACCEPTED` alerts. Notifications
  are labeled as simulated and never become field-acceptance evidence.
* The four-source CPU demo uses `operator/config.temporal-emulated.json`
  (6 s window / 4 s hop) so the serialized PANNs scorer remains inside measured
  capacity; this profile is not scientific or field calibration.
* Lab push remains a separate authenticated test route, optional, disabled by
  default and always disabled in production. It tests delivery only.
* Three active classes only: GLASS_SHATTER, SIREN, VEHICLE_HORN. A high score does
  not prove an incident, and temporal CONFIRMED does not mean field acceptance.

See [Docker runbook](RUNBOOK.md), [API contract](API.md),
[validation matrix](../MK1/test/operator/ACCEPTANCE.md),
[architecture ADR](../MK1/arch/operator/ADR-001-OPERATOR.md) and
[design specification](../MK1/design/operator/DESIGN.md).

The RTSP supervision hotfix adds independent bounded PCM/stderr draining,
per-source watchdog/backoff, process cleanup, FIFO scorer access and monitor
diagnostics. See [local RTSP validation](RTSP-VALIDATION.md). Runtime remains
unverified; the reported CAM-003 exit-1 root cause is still unknown.

## Components

| Component | Responsibility |
|---|---|
| gateway/src/mqtt.ts | QoS1 transaction-before-ack, source telemetry, emulator control |
| gateway/src/ingest.ts | Versioned event validation, immutable identity, monotonic lifecycle, routing |
| gateway/src/live.ts | Bounded read-only diagnostics adapter, no RTSP credentials in API |
| gateway/src/server.ts | Session/site authorization, REST/SSE, authenticated HLS proxy |
| gateway/src/push.ts | VAPID, transactional outbox, TTL, retries, provider result |
| db/migrations | Hashed, locked, transactional schema migrations |
| web/src | Desktop command center plus alert-first mobile PWA (Alertas / Historial / Ajustes) |
| web/public | Installable manifest, icons, safe offline surface, push/deep links |
| docker | Local reverse proxy, optional HTTPS VPS proxy, bounded private broker |

No map, VIGIA, identity recognition, speech transcription, new model training or
Android native application. No mandatory paid service. No capacity certification.

Source registration does not dynamically configure the inherited RTSP worker.
Adding ingestion beyond the four lab cameras requires an explicit camera config,
credentials review and per-source acceptance/measurement work.


## Mobile / HTTPS follow-up

A real Android/Chrome handset received ECHO Web Push notifications over trusted
HTTPS on 2026-12-05. The same test exposed an emulator-driven notification storm,
which is now contained by negative defaults, 20-second target pulses and a
120-second same-source/type incident cooldown.

For a stable public origin, use the named-tunnel overlay:

```text
compose.operator.https.yaml
```

and follow:

```text
operator/HTTPS-MOBILE-RUNBOOK.md
```

Temporary `trycloudflare.com` Quick Tunnel URLs are development-only and are
not persisted as the product URL.
