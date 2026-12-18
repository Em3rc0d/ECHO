# Estado actual de ECHO

**Fecha de corte:** 2026-12-18
**Status:** `POST_UNIVERSITY_FREEZE / MVP_EVIDENCE_PRESERVED`
**Academic lifecycle:** `COMPLETED` — la obligación universitaria terminó el 2026-12-18; el professor demo queda como evidencia histórica, no como backlog activo.
**Execution invariant:** `DOCKER_ONLY_RUNTIME`  
**Frozen MVP profile:** `ECHO-MVP-001`

**Post-university decision:** no ampliar clases, UI ni arquitectura por inercia. El MVP de tres clases se conserva como evidencia reproducible de Applied AI. Una reactivación técnica requiere nueva evidencia para el gate de robustez ambiental/field (#53); hasta entonces no se hacen claims de field readiness ni producción.

## 1. Promise

> **Sistema inteligente para la detección y clasificación de eventos acústicos en ambientes mediante inteligencia artificial.**

La promesa permanece inmutable. Cámara/NVR, RTSP/ONVIF, MQTT, UI, almacenamiento y alertas son infraestructura de soporte y no redefinen el core acústico.

## 2. Dos workstreams que no deben confundirse

ECHO mantiene simultáneamente:

### A. Full release corpus

La taxonomía mayor conserva trabajo abierto para clases como `FIRE_ALARM` y `TIRE_SQUEAL`. Sus gaps históricos de cobertura/licencia/diversidad no se consideran resueltos por el MVP reducido.

### B. ECHO-MVP-001

Para obtener evidencia end-to-end sin falsear el gate del corpus mayor, se congeló un MVP de tres clases:

```text
GLASS_SHATTER
SIREN
VEHICLE_HORN
```

`FIRE_ALARM` y `TIRE_SQUEAL` no fueron relabelados como background; simplemente quedaron fuera del benchmark MVP-001.

## 3. Frozen MVP dataset identity

```text
benchmark manifest rows       1027
development assets upstream   1061
SONYC required                 599
direct non-SONYC media         428 / 428
split quarantine               0
```

Positive counts:

| split | GLASS_SHATTER | SIREN | VEHICLE_HORN |
|---|---:|---:|---:|
| train | 84 | 75 | 81 |
| validation | 14 | 70 | 60 |
| test | 17 | 76 | 149 |

The complete 1,027-asset media cache was rehydrated before the real A/B/C benchmark.

## 4. Empirical model benchmark

The three declared arms were executed:

| Benchmark | Test macro F1 | Precision | Recall | Macro FPR |
|---|---:|---:|---:|---:|
| YAMNET_EMBEDDINGS_HEAD | 0.6675689376 | 0.7250183747 | 0.6271202582 | 0.1088042898 |
| PANNS_CNN14_HEAD | 0.7660443723 | 0.9170177762 | 0.6868597669 | 0.0147220036 |
| COMPACT_LOGMEL_CNN | 0.6977375998 | 0.6717409690 | 0.7950370894 | 0.2655885904 |

Model selection used validation evidence only. The test split did not select the winner.

Current selected candidate:

```text
PANNS_CNN14_HEAD
status = PROVISIONAL_MVP_WINNER
```

PANNs per-class clip-level test F1:

```text
GLASS_SHATTER   0.9714285714
SIREN           0.78125
VEHICLE_HORN    0.5454545455
```

Known weakness: VEHICLE_HORN sensitivity remains materially weaker than the other two targets.

## 5. Runtime vertical

The first vertical is operational in Docker:

```text
audio/replay
→ FFmpeg decode
→ selected model
→ per-window scores
→ Temporal Event Engine
→ echo.event.v1
→ MQTT QoS 1
→ consumer
```

Docker-only MQTT gate evidence:

```text
sent messages                  46
received messages              46
sent logical event_ids         23
received logical event_ids     23
missing_event_ids              []
missing_messages               []
unexpected_messages            []
exact_qos_duplicate_deliveries []
status                          PASS
```

A logical event intentionally reuses its deterministic `event_id` for `CONFIRMED` and `CLOSED` lifecycle messages.

## 6. Controlled temporal calibration

Controlled validation temporal calibration has been executed using:

```text
window = 6 s
hop    = 1 s
selection partition = temporal_tune
evaluation partition = temporal_holdout
test split used = false
```

Aggregate temporal holdout:

```text
macro F1              0.7261904762
macro recall          0.5833333333
false alarms/hour     0.0
```

The zero false-alarm observation applies only to the limited controlled holdout and is **not** a field false-alarm claim.

Selected controlled policies:

| class | on | off | confirm | release | holdout recall | holdout F1 |
|---|---:|---:|---:|---:|---:|---:|
| GLASS_SHATTER | 0.35 | 0.15 | 3 | 1 | 0.75 | 0.8571 |
| SIREN | 0.60 | 0.40 | 1 | 1 | 0.60 | 0.75 |
| VEHICLE_HORN | 0.75 | 0.55 | 1 | 1 | 0.40 | 0.5714 |

Current boundary:

```text
ECHO-MVP-001-TEMPORAL-CONTROLLED-v1
CONTROLLED_VALIDATION_CALIBRATED_NOT_FIELD_CALIBRATED
```

This configuration is suitable for controlled demo/replay work, not for production or field-performance claims.

## 7. Professor demo

A Docker-only presentation surface exists on:

```text
http://localhost:8088
```

It uses the real selected scorer and Temporal Event Engine; detections are not hardcoded.

Included:

- four governed controlled-validation scenarios;
- blind WAV upload;
- ephemeral browser microphone capture;
- score diagnostics for external audio;
- `NO_TARGET` and conservative `UNKNOWN / ABSTAIN`;
- MQTT for governed accepted events.

The demo scope is frozen in:

```text
demo/DEMO-SCOPE-FREEZE.md
```

Reproducible operator steps are in:

```text
demo/docker-runbook/
```

## 8. False-positive evidence from external audio

Ad hoc target-free testing exposed failures outside controlled validation:

### Ambient-only

Approximately 51 s of ordinary ambient sound produced:

```text
GLASS_SHATTER ~55% peak
SIREN         ~70% peak
2 logical target events
```

This remains an unresolved environmental-domain false-positive signal.

### Voice-only

Approximately 4.1 s of normal voice produced:

```text
GLASS_SHATTER ~56% peak
1 logical event
5 analyzed windows
```

The five-window behavior exposed a real demo/replay artifact: external clips shorter than the 6 s analysis window were processed with repeated zero-padded tail windows.

Containment merged:

- external audio now uses `pad_final=False`;
- at least one complete analysis window is required;
- short microphone captures are rejected;
- per-class score traces are exposed;
- external candidates are subject to `ECHO-DEMO-ABSTENTION-v1`;
- uncalibrated external target candidates are not published as accepted MQTT target events.

The padding defect is contained. The broader model/domain-confuser problem remains open.

Canonical analysis:

```text
MK1/test/FALSE-POSITIVE-ANALYSIS-2026-10-08.md
```

Active robustness gate:

```text
MK1/test/FIELD-AUDIO-ROBUSTNESS-GATE.md
issue #53
```

## 9. Current decision-layer semantics for external demo audio

```text
external mic/WAV
      ↓
real 3-class scorer
      ↓
Temporal Event Engine
      ↓
no target candidate ──────→ NO_TARGET
target candidate(s) ──────→ UNKNOWN / ABSTAIN
                                  ↓
                         no accepted target MQTT event
```

This is a conservative demo boundary, not a learned/calibrated OOD detector.

A true OOD/target-rejection solution remains future MVP work.

## 10. MVP-002

The proposed future class expansion is:

```text
SCREAM
GUNSHOT
FIRE_ALARM
COLLISION_IMPACT
```

Status:

```text
DESIGN_ONLY / BUILD_BLOCKED
```

Current three classes + those four would produce a seven-target proposal, but no new target has been added to the active checkpoint.

MVP-002 remains blocked until the three-class environmental false-positive/robustness gate is understood and closed.

See issue #54 and:

```text
MK1/design/ECHO-MVP-002-CLASS-EXPANSION.md
```

## 11. Current critical path

```text
three-class controlled MVP vertical       PASS
Docker image/runtime                      PASS
real A/B/C benchmark                      PASS
PANNS_CNN14_HEAD provisional selection    PASS
real-audio replay/Event Engine smoke      PASS
MQTT QoS1 roundtrip                       PASS
controlled temporal calibration           EXECUTED
professor demo                            IMPLEMENTED / SCOPE FROZEN
short external padding defect             CONTAINED

environmental false-positive profile      OPEN
hard-negative mining iteration            OPEN
field/OOD acceptance policy               OPEN
operating-envelope freeze                 OPEN
VMT camera lab emulator                   RUNTIME ACCEPTED / 4-SOURCE CPU PROFILE
real VMT camera access                     EXTERNAL / NOT PROVIDED
Operator PWA + simulated alerts            RUNTIME ACCEPTED / PHYSICAL WEB PUSH OBSERVED
MVP-002 build                              BLOCKED
MK2                                       GATED
```

## 12. Immediate engineering priority after the demo

Do not expand presentation scope.

The real MVP should now focus on:

```text
target-free environmental capture
→ score/candidate localization
→ confuser taxonomy
→ hard-negative mining
→ validation-side retraining/recalibration
→ frozen candidate
→ untouched environmental/field holdout
→ false alarms per source-hour
→ operating envelope
```

No arbitrary threshold should be tuned from one demo screenshot or one ad hoc recording.

## 13. Execution law

ECHO runtime/integration is Docker-only.

The host is limited to:

- Docker engine / Docker Desktop;
- source repository;
- artifact storage;
- browser/operator tooling.

Do not require host-installed Python, FFmpeg, Mosquitto, TensorFlow, PyTorch or PANNs for the MVP runtime.

## 14. Evidence boundary

A successful professor demo is useful engineering evidence, but it does not establish:

- zero false positives;
- field calibration;
- production readiness;
- camera distance/SNR envelope;
- a learned OOD detector;
- support for untrained classes.

The correct status is a functioning three-class Docker MVP vertical with controlled-validation evidence and an open environmental robustness gate.


## 15. VMT camera-edge emulator

A Docker-only lab emulator has been added to exercise the camera path before authorized VMT hardware/network access is available.

~~~text
governed fixture / digital silence
        ↓
FFmpeg H.264 + AAC publisher
        ↓
MediaMTX RTSP/TCP
        ↓
future RTSPSourceAdapter
        ↓
ECHO

camera state / telemetry / control
        ↓
MQTT
~~~

Configured lab sources:

~~~text
VMT-CAM-001  negative/background
VMT-CAM-002  GLASS_SHATTER fixture
VMT-CAM-003  SIREN fixture
VMT-CAM-004  VEHICLE_HORN fixture
~~~

The operator can switch any camera to `negative`, `glass_shatter`, `siren`, `vehicle_horn` or `silence` through MQTT. Camera restart/offline/online state is also controllable and every reconnect increments `stream_generation`.

This emulator does not claim the real VMT camera model, network, RTSP URI, ONVIF profile, codec, microphone behavior or MQTT conventions. Those remain external gates.

Source is implemented on `main`; Docker RTSP+MQTT runtime verification passed on the user host with the four-source 6 s / 4 s-hop emulated profile. See `operator/RUNTIME-ACCEPTANCE-2026-12-04.md`, `emulator/README.md` and `MK1/test/VMT-CAMERA-EMULATOR.md`.


## 16. ECHO Operator experimental support increment

Dedicated branch `feat/echo-operator-platform-20261026`, based on PR #56 (`1ee59f1`). Status: **IMPLEMENTED / NOT_EXECUTED / AWAITING_HUMAN_VALIDATION**. See `operator/README.md` and `MK1/test/operator/ACCEPTANCE.md`. Includes gateway, PostgreSQL/migrations, REST/SSE/site roles, PWA command center, selected HLS, emulator controls, diagnostic history and Web Push outbox. Source-level static analysis does not establish runtime or visual acceptance. Shipped upstream operational acceptance profiles are empty; field robustness #53, MK2 and the professor demo freeze remain unchanged. No deployment, test execution or certificate was performed.

RTSP stability follow-up: the human team reports three sources progressing and
CAM-003 at generation 109, zero windows, FFmpeg exit 1; a separate 12s decoder
probe succeeded. Root cause is unconfirmed. A diagnostic-worker hotfix adds
bounded independent PCM/stderr draining, watchdog/backoff, process cleanup,
per-source isolation and Operator diagnostics. Implementation agent ran no
runtime/test/build/Docker/CI. See `MK1/build/operator/RTSP-STABILITY-HOTFIX.md`
and `operator/RTSP-VALIDATION.md`. No stability/capacity PASS, acceptance change
or enabled operational alert follows from this code delivery.


## 17. Integrated VMT-emulated alert vertical — 2026-12-04

All surviving repository work has been consolidated into `main`. The current
product demonstration treats lack of authorized real VMT camera access as an
external dependency, not as a missing software component.

The official integrated path is now:

```text
VMT camera emulator
  -> MediaMTX RTSP
  -> ECHO real scorer
  -> Temporal Event Engine
  -> echo/events MQTT QoS 1
  -> Operator gateway
  -> PostgreSQL occurrence + alert
  -> SSE to open PWA
  -> Web Push to subscribed mobile/desktop PWA
```

The routing profile `VMT-EMULATED-DEMO-v1` is restricted to the four configured
`VMT-EMULATED` sources and produces `EMULATED_ACCEPTED`, not
`ACCEPTED_OPERATIONAL`. This enables a complete alert demonstration while
preserving the statement that no field-camera acceptance has been established.

The CPU-only four-source integration uses an explicit emulated runtime profile:
6 s windows with a 4 s hop. The scientific controlled profile remains unchanged
at its original 1 s hop; the 4 s profile is an integration/capacity choice and is
not presented as field calibration.

Source-level validation performed on the Windows checkout:

```text
Python worker syntax compile                      PASS
Gateway contract/HLS/diagnostic unit tests       14 / 14 PASS
Gateway TypeScript noEmit                         PASS
Operator PWA TypeScript + Vite production build  PASS
Bundled PANNs AudioSet labels offline test        PASS
Docker DB/migration/bootstrap/gateway/proxy       PASS
```

The first four-source 1 s-hop runtime correctly exposed scorer saturation and
bounded `PCM_QUEUE_OVERFLOW` recovery; that profile is not used for the final
emulated integration topology. Physical mobile Web Push still requires a
subscribed browser on a trusted HTTPS origin matching `PUBLIC_ORIGIN`.


## 18. Runtime acceptance — VMT-emulated vertical

Runtime acceptance was executed on 2026-12-04 PET against commit
`5b931179858b0638a0f504786da6777475d08fb8`.

Result:

```text
Docker stack startup / migrations / bootstrap       PASS
Operator gateway + PostgreSQL health                PASS
PWA root / manifest / service worker                PASS
DB/API authorization integration test               PASS
authenticated SSE snapshot                          PASS
4-source RTSP + PANNs soak (90 s)                   PASS
worker/emulator/gateway restart count               0
PCM_QUEUE_OVERFLOW during accepted soak             0
GLASS_SHATTER / SIREN / VEHICLE_HORN events         PASS
MQTT -> EMULATED_ACCEPTED persistence               PASS
operational alert creation                          PASS
physical mobile Web Push                            PENDING_EXTERNAL
real VMT camera access                              NOT_PROVIDED
```

All four sources remained `ONLINE` with `stream_generation=1` and 21 analyzed
windows each during the accepted soak. Final PCM queue depths were 0/94, 0/94,
0/94 and 24/94 respectively, with no transport stop and no worker restart.

The test host's WSL instance was observed shutting Docker down when no Windows-side
WSL client remained active. Holding one temporary WSL session open removed that
host-lifecycle interference; after that, the 90 s acceptance interval completed
without a Docker stop. This is a host execution condition, not an ECHO event-path
failure.

Physical Web Push is intentionally not marked PASS because the database had zero
enabled push subscriptions. A phone/browser on a trusted HTTPS origin must subscribe
before provider/device delivery can be truthfully certified.

Canonical evidence: `operator/RUNTIME-ACCEPTANCE-2026-12-04.md`.


## 19. Physical mobile Web Push follow-up — 2026-12-05

A real Android/Chrome handset subscribed to the ECHO PWA over a trusted HTTPS
Cloudflare Tunnel origin.

Observed path:

```text
VMT-emulated camera
-> RTSP
-> real PANNs inference
-> Temporal Event Engine
-> MQTT QoS 1
-> PostgreSQL / EMULATED_ACCEPTED
-> operational alert
-> Web Push provider
-> Android/Chrome system notification
```

Provider delivery rows reached `PROVIDER_ACCEPTED` with HTTP `201`, and the
user physically observed repeated ECHO notifications on the phone. That means the
previously external device-receipt gate was crossed.

The test also exposed an alert-fatigue defect: emulated target fixtures were
looping indefinitely, creating distinct confirmed event IDs that each generated a
new operational alert and Push. This was a product bug, not a phone issue.

Containment merged to `main`:

```text
all emulator defaults            negative
target test scenario             20 s pulse -> automatic negative
incident alert cooldown          120 s / same site + source + event type
raw acoustic event history       preserved
operator alert/push storm        suppressed
```

The phone subscription was disabled after the test while the behavior was being
corrected. Physical receipt was observed; Push is not claimed as continuously
enabled or production-certified.

## 20. Mobile product split

The PWA now has two information architectures from the same backend.

Desktop Operator:

```text
Operaciones · Fuentes · Eventos · Alertas · Ajustes
```

Phone / compact installed PWA:

```text
Alertas · Historial · Ajustes
```

Mobile opens on active alerts and intentionally hides camera grids, score
thresholds, MQTT/RTSP diagnostics and worker telemetry. Alert cards prioritize:

```text
what happened
camera/source
time
alert state
Details / Recognize / Resolve
```

Resolved items move to mobile history. Detailed model/session/receipt diagnostics
remain a desktop concern.

## 21. Canonical HTTPS deployment

Temporary `trycloudflare.com` Quick Tunnel hostnames are explicitly
non-canonical and may expire.

The repository now includes:

```text
compose.operator.https.yaml
operator/HTTPS-MOBILE-RUNBOOK.md
```

for a remotely managed named Cloudflare Tunnel with a fixed hostname. The tunnel
token remains a secret and is never committed. Only the Operator HTTP gateway is
exposed; PostgreSQL, MQTT and RTSP remain private.

The fixed public hostname is deployment-specific and must exactly match
`PUBLIC_ORIGIN`.
