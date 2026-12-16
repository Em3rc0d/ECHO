# ECHO Runtime Acceptance — VMT Emulated Vertical

**Local acceptance date:** 2026-12-04 PET (UTC-5)  
**Commit under test:** `5b931179858b0638a0f504786da6777475d08fb8`  
**Runtime:** Windows host + Ubuntu-22.04 WSL2 + Docker 29.6.1  
**Profile:** `VMT-EMULATED-DEMO-v1` / `ECHO-VMT-EMULATED-TEMPORAL-v1`  
**Window / hop:** 6 s / 4 s

## Verdict

```text
VMT-EMULATED RUNTIME VERTICAL     PASS
PHYSICAL MOBILE WEB PUSH          PASS (FOLLOW-UP 2026-12-05)
REAL VMT CAMERA ACCESS            NOT_PROVIDED
```

The accepted runtime path is:

```text
4 VMT-emulated RTSP cameras
  -> MediaMTX
  -> real PANNs Cnn14 inference
  -> Temporal Event Engine
  -> echo/events MQTT QoS 1
  -> Operator gateway
  -> PostgreSQL
  -> EMULATED_ACCEPTED
  -> operational alert
  -> SSE to authenticated PWA
  -> Web Push when a real browser subscription exists
```

## Acceptance evidence

| Gate | Result | Evidence |
|---|---|---|
| Compose configuration/start | PASS | DB, broker, MediaMTX, emulator, worker, gateway and proxy started; migrate/bootstrap exited 0 |
| PostgreSQL | PASS | healthy |
| Gateway | PASS | healthy, restart count 0 |
| PWA static surface | PASS | `/`, `manifest.webmanifest`, `sw.js` returned HTTP 200 |
| API auth boundary | PASS | unauthenticated `/api/me` returned 401 |
| DB/API integration | PASS | repository integration test: 1 passed, 0 failed |
| SSE runtime | PASS | authenticated temporary user received `text/event-stream` with `event: snapshot` and VMT source data |
| Four-source inference soak | PASS | continuous 90 s accepted interval |
| Worker restarts | PASS | restart count 0 |
| Emulator restarts | PASS | restart count 0 |
| Queue protection | PASS | 0 `PCM_QUEUE_OVERFLOW` during accepted soak |
| Target classes | PASS | live GLASS_SHATTER, SIREN and VEHICLE_HORN events observed |
| MQTT ingest | PASS | new runtime events persisted as `EMULATED_ACCEPTED` |
| Alert creation | PASS | matching `operational_alerts` rows created in state `NEW` |
| Physical Web Push | PASS (FOLLOW-UP) | real Android/Chrome subscription; provider HTTP 201 and system notifications physically observed on 2026-12-05 |
| Real VMT cameras | NOT_PROVIDED | access was not supplied; emulator is the explicit integration substitute |

## Four-source soak

One worker instance remained active for the accepted interval:

```text
worker_instance_id = da093d7a0fa543cb8a728cc16d60a419
worker restart count = 0
PCM_QUEUE_OVERFLOW = 0
```

At approximately 90 s:

| Source | State | Generation | Windows | PCM queue | Capacity | Failures | Transport stop |
|---|---|---:|---:|---:|---:|---:|---|
| VMT-CAM-001 | ONLINE | 1 | 21 | 0 | 94 | 0 | null |
| VMT-CAM-002 | ONLINE | 1 | 21 | 0 | 94 | 0 | null |
| VMT-CAM-003 | ONLINE | 1 | 21 | 0 | 94 | 0 | null |
| VMT-CAM-004 | ONLINE | 1 | 21 | 24 | 94 | 0 | null |

The queue did not show unbounded growth: earlier in the same accepted run,
CAM-003/CAM-004 had nonzero depths that later reduced, while CAM-001/CAM-002
returned to zero.

## Live event evidence

The accepted interval produced real model/Temporal Engine detections, including:

- `GLASS_SHATTER` from `VMT-CAM-002`;
- `SIREN` from `VMT-CAM-003`;
- `VEHICLE_HORN` and `SIREN` from `VMT-CAM-004`.

The resulting database rows used:

```text
origin = EMULATED_ACCEPTED
threshold_version = ECHO-VMT-EMULATED-TEMPORAL-v1
operator_acceptance.environment = EMULATED
operator_acceptance.profile_id = VMT-EMULATED-DEMO-v1
```

Operational alerts were created for the corresponding confirmed events.

## Host-runtime note

During early attempts, the Ubuntu WSL instance repeatedly shut down Docker through
systemd; the Docker journal showed explicit `Stopping Docker Application Container
Engine` and SIGTERM processing. Those intervals were rejected as invalid soak
evidence.

Keeping one Windows-side WSL session open prevented the host lifecycle from stopping
the distro. The final 90 s interval was accepted only after confirming:

```text
worker restart count = 0
emulator restart count = 0
gateway restart count = 0
Docker stops during accepted interval = 0
```

This is a condition of this Windows/WSL test host. A normal long-running Linux
server deployment does not rely on WSL idle lifetime.

## Physical mobile Web Push follow-up — 2026-12-05

A real Android/Chrome phone was subsequently subscribed over a trusted HTTPS
Cloudflare Tunnel origin. ECHO delivery rows reached `PROVIDER_ACCEPTED` with
HTTP `201`, and the user observed ECHO notifications in the Android system UI.

This follow-up exposed an alert-storm defect in the emulator demo: target fixtures
were being looped indefinitely, so a closed acoustic occurrence could be followed
by a newly confirmed occurrence with a new event ID, producing another alert and
another Push.

The correction is now on `main`:

```text
emulated camera defaults          negative
target scenarios                  20 s pulse, then automatic negative
same source/type alert cooldown   120 s default
raw event evidence                retained
```

The user's Push subscription was disabled after the storm while the fix was
applied. Therefore the correct statement is:

```text
physical Android/Chrome Web Push receipt  OBSERVED / PASS
continuous production Push operation      NOT CERTIFIED
real VMT camera field acceptance           NOT PROVIDED
```

For stable HTTPS, do not use an account-less Quick Tunnel as deployment identity.
Use `compose.operator.https.yaml` and
`operator/HTTPS-MOBILE-RUNBOOK.md` with a named Cloudflare Tunnel and fixed
hostname.
