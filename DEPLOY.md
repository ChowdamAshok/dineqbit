# Deploy DineQbit

## 0. Before you start
Push each folder to a private GitHub repo. Never commit local.properties.

## 1. Backend on Render (folder: dineqbit-admin-panel/admin-panel/backend)
Create backend/Dockerfile (already included), then: New > Web Service > repo > Root Directory `backend` > Runtime Docker > Health Check Path `/api/health`.

Environment variables:
    SPRING_DATASOURCE_URL=jdbc:postgresql://HOST/DB?sslmode=require
    SPRING_DATASOURCE_USERNAME=...
    SPRING_DATASOURCE_PASSWORD=...
    JWT_SECRET=<random, 32+ characters>
    SUPER_EMAIL=...
    SUPER_PASSWORD=...
    APP_ENV=production
    TZ=Asia/Kolkata
    CORS_ORIGINS=https://admin...,https://kitchen...,https://owner...,https://order...
    SPRING_MAIL_HOST=smtp.gmail.com
    SPRING_MAIL_PORT=587
    SPRING_MAIL_USERNAME=...
    SPRING_MAIL_PASSWORD=<Gmail app password>
    SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH=true
    SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE=true
    APP_MAIL_FROM=...

Render blocks SMTP ports on free web services, so use a paid instance for reset emails.
Render's disk is wiped on redeploy: attach a persistent disk and set BACKUP_DIR and LOG_DIR to it.

## 2. Four frontends on Vercel
For each: Add Project > repo > Framework Vite > Build `npm run build` > Output `dist` >
Environment variable `VITE_API=https://your-backend.onrender.com` (no trailing slash).

## 3. After deploying
Put the four Vercel URLs in CORS_ORIGINS and redeploy the backend.
In Admin > Tables, set the customer app address to the customer Vercel URL, then print QR codes.
Test: scan, order, kitchen, serve, mark paid.
