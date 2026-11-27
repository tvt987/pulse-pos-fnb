# syntax=docker/dockerfile:1.7
# Multi-stage production build for PulsePOS F&B v3.0 React 19 / Vite 6 SPA

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts vitest.config.ts ./
COPY public ./public
COPY src ./src

RUN npm test && npm run build

FROM nginx:1.27-alpine AS runtime
LABEL org.opencontainers.image.title="PulsePOS F&B Web Terminal"
LABEL org.opencontainers.image.version="3.0.0"

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1
