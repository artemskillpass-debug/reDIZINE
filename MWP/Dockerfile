# ─── Stage 1: Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Копируем только манифесты для кеша слоёв
COPY package.json package-lock.json ./

RUN npm ci --frozen-lockfile

# Копируем весь исходник (кроме исключённого .dockerignore)
COPY . .

# VITE_* переменные инжектируются на этапе сборки через ARG → ENV
ARG VITE_API_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_APP_NAME
ARG VITE_APP_ENV

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_APP_ENV=$VITE_APP_ENV

RUN npm run build

# ─── Stage 2: Serve ───────────────────────────────────────────────────────────
FROM nginx:alpine AS runner

# Кастомный конфиг nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Копируем собранные ассеты из builder-стадии
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
