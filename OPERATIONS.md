# DineQbit: running it

## After every deploy
1. `node scripts/smoke.mjs <backend-url> <restaurant-code>`
2. On a phone: scan a table QR, place a test order, see it in kitchen and admin.

## Roll back a bad deploy
- Render: backend service > Events > choose the last good deploy > Rollback.
- Vercel: project > Deployments > last good one > Instant Rollback / Promote.
- Then fix the code: `git revert <commit>` and `git push`.
- New database columns stay after a rollback; older code ignores them.

## Settings to check
- [ ] Render `APP_ENV=production`, strong `JWT_SECRET`, `CORS_ORIGINS` = your app addresses only
- [ ] GitHub repository is private
- [ ] Backups are stored off the Render server, and one restore has been tried (use a test database)
- [ ] Uptime monitor on `/api/health`
- [ ] Spending limits and alerts on Render, Vercel and Neon

## Test by hand before a new restaurant
- [ ] Log in as restaurant A: no orders, menu, customers or staff of restaurant B are visible
- [ ] Several phones order at the same time
- [ ] Android Chrome and iPhone Safari: scan, order, games
- [ ] Menu photo upload: large file and non-image file are refused

## Still to do
- Online payment and the refund flow (planned last)
