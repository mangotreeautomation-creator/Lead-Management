# LeadPulse Enterprise — Production Deployment & DevOps Guide

## 1. Production Architecture Overview
In commercial production, LeadPulse Enterprise is deployed in a modern containerized or managed Node.js environment:
- **Frontend:** Next.js deployed on Vercel, AWS ECS, or Docker behind Cloudflare CDN.
- **Backend:** Fastify API server running in Node.js 20 LTS clustering or Docker container behind NGINX / AWS Application Load Balancer.
- **Database:** Managed PostgreSQL 16 (AWS RDS, Supabase, Neon, or GCP Cloud SQL) with high availability and automated snapshots.

---

## 2. Docker Containerization Setup

### Backend Dockerfile (`server/Dockerfile`)
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist
EXPOSE 4000
CMD ["node", "dist/server.js"]
```

### Frontend Dockerfile (`leadpulse-theme-lab/Dockerfile`)
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["npm", "start"]
```

---

## 3. Reverse Proxy & SSL Termination (NGINX Example)
```nginx
server {
    listen 443 ssl http2;
    server_name app.leadpulse.io;

    ssl_certificate /etc/letsencrypt/live/app.leadpulse.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.leadpulse.io/privkey.pem;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## 4. Production Health Checks & Monitoring
- **Liveness Probe:** `GET /health` (expects status `HEALTHY` and database `ok: true`).
- **Log Aggregation:** Fastify Pino JSON logs piped to Datadog, Grafana Loki, or AWS CloudWatch.
- **Alerting:** PagerDuty / Slack integration for 5xx error spikes or database connection pool exhaustion.
