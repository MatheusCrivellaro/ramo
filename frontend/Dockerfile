# Site, painel e páginas públicas, servidos pelo Caddy (que também cuida do HTTPS).
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_PUBLIC_HOST VITE_SUPPORT_EMAIL VITE_LEGAL_NAME VITE_LEGAL_ID VITE_LEGAL_ADDRESS
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv/site
