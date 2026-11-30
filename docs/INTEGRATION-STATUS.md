# Integration status

What the frontend expects from the real backend (api.secrets) and where it stands. Each agent
keeps its own section; do not merge them.

## Notifications (notifications_builder)

Frontend is done and runs fully on the mock (`src/api/mock/router.ts`, `src/api/mock/socket.ts`).
The backend must match `src/api/contract.md` > Notifications:

| Need | Status |
| --- | --- |
| `GET /v1/notifications?before=&limit=` returning `NotificationItem[]` newest first, `before` = item id cursor | Required |
| `GET /v1/notifications/unread-count` returning `{ count, mentions? }` | Required (`mentions` optional; client falls back to counting loaded rows) |
| `POST /v1/notifications/read` with `{ ids? }` (omit = all) returning `{ ok, updated }` | Required |
| `DELETE /v1/notifications/:id` returning `{ ok }` | Required |
| WS server frame `{ t: "notification", notification: NotificationItem }` for every new row | Required for live badge and the ember glow |
| `actor` embedded as a full `User` (avatar, display name) | Required for row avatars |

Until the endpoints exist, the client treats a 404 as "not deployed": empty feed, one muted line
("Notifications aren't available on this server yet."), badge stays at zero, nothing crashes.
Quiet hours are client-side only (device setting); server push (Web Push) is out of scope here.
