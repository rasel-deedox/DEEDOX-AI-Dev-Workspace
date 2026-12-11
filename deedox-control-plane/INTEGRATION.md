# DEEDOX Control Plane Integration Reference (Internal)

This document describes the REST API contract exposed by the standalone DEEDOX Control Plane (`deedox-control-plane`) for the Electron Desktop Workspace and the public marketing website.

## Public Client Endpoints (CORS Enabled, Secret-Redacted)

### 1. `GET /api/v1/client-config`
Returns sanitized global flags, quota rules, and `/docs` configuration (when `docsPublicVisible` is true and within the optional judging schedule window).
- **Never exposes:** API keys, Admin PINs, Judge Demo credentials, or internal service secrets.

### 2. `GET /api/v1/ads?zone=sidebar|marketplace|roundtable`
Returns active sponsor campaigns sorted by `priority` ascending.

### 3. `GET /api/v1/marketplace/catalog`
Returns normalized Skills, MCP tools, and Specialist Agents with their `free` / `pro` tier assignments.

## Desktop Runtime Endpoints

### 4. `POST /api/v1/ai/chat`
Body: `{ "messages": [{ "role": "user", "content": "..." }], "simulatePrimaryFailure": false }`
Routes through priority-ranked providers with automatic sequential failover on `429`, `401/402/403`, or `5xx`. Returns `X-Active-Provider` and `X-Fallback-Attempts` headers.

### 5. `POST /api/v1/quota/heartbeat`
Body: `{ "uid": "...", "plan": "free|pro|team", "activeSecondsDelta": 60 }`
Tracks daily active seconds and returns `{ status: "ACTIVE" | "COOLDOWN_LOCKED" | "BONUS_ACTIVE" | "DAILY_EXHAUSTED" | "BANNED", allowed, remainingSeconds, cooldownRemainingSeconds }`.

## Admin-Only Endpoints
- `PATCH /api/v1/client-config`
- `GET/POST/PATCH/DELETE /api/admin/api-keys`
- `GET/PUT /api/admin/quotas`
- `GET/PATCH /api/admin/users`
- `POST/PATCH/DELETE /api/v1/ads`
- `POST/PATCH /api/v1/marketplace/sync`
- `GET/PUT /api/admin/docs-control`
