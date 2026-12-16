# ECHO Operator — Persistent HTTPS / Mobile Runbook

This is the canonical HTTPS deployment path for the mobile PWA.

## Why this exists

Quick Tunnels on `trycloudflare.com` were useful for the physical-phone
acceptance test, but their hostnames are temporary and have no uptime guarantee.
They are not part of ECHO's persisted deployment identity.

For a stable mobile URL, use a remotely managed **named Cloudflare Tunnel** with
a fixed hostname and keep its token outside Git.

## Repository configuration

Use:

```text
compose.operator.yaml
compose.operator.https.yaml
```

The HTTPS overlay adds only `cloudflared`. Database, MQTT and RTSP stay private.
The tunnel origin must target:

```text
http://gateway:3000
```

Only the Operator HTTP surface is exposed.

## Required secret

Create a remotely managed Cloudflare Tunnel and place its token in:

```text
operator/secrets/cloudflare_tunnel_token
```

That path is ignored by Git.

You may override it with:

```text
CLOUDFLARE_TUNNEL_TOKEN_PATH=/absolute/path/to/token
```

Never commit the token.

## Cloudflare-side route

Configure one fixed public hostname, for example:

```text
echo.example.com -> http://gateway:3000
```

The actual hostname is deployment-specific and is intentionally not hardcoded in
the repository.

## Start

Set the exact public HTTPS origin and run both compose files:

```bash
export PUBLIC_ORIGIN='https://echo.example.com'
export OPERATOR_MODE='production'

docker compose \
  --env-file operator/.env \
  -f compose.operator.yaml \
  -f compose.operator.https.yaml \
  up -d --build
```

Production startup fails if `PUBLIC_ORIGIN` is not HTTPS.

## Verify

```bash
docker compose \
  -f compose.operator.yaml \
  -f compose.operator.https.yaml \
  ps

curl -I "$PUBLIC_ORIGIN/"
```

Expected:

```text
gateway      healthy
cloudflared  running
HTTPS        200/3xx
```

Then open the fixed hostname on the phone, install/open the PWA and enable
notifications from **Ajustes**.

## Mobile product boundary

Phone-sized / installed PWA sessions use the alert-first surface:

```text
Alertas · Historial · Ajustes
```

The desktop Operator keeps the full:

```text
Operaciones · Fuentes · Eventos · Alertas · Ajustes
```

## Push safety

The real-phone acceptance test exposed an alert storm caused by emulated target
fixtures being looped indefinitely. The repository now contains three controls:

1. all emulated cameras start in `negative`;
2. target scenarios are 20 s pulses that automatically return to `negative`;
3. Operator suppresses a second operational alert for the same site/source/type
   for 120 s by default.

The cooldown is configurable with:

```text
ALERT_INCIDENT_COOLDOWN_SECONDS
```

Default:

```text
120
```

Do not enable mobile Push against continuously-looped target fixtures.

## Acceptance boundary

A real Android/Chrome phone received ECHO Web Push notifications over trusted
HTTPS during the 2026-12-05 follow-up. This proves end-device delivery was
observed. It does not establish SLA, long-term reliability, field-camera
acceptance or production readiness.
