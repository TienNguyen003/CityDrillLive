# ---------- Giai đoạn 1: cài đặt phụ thuộc ----------
FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/tiktok-bridge/package.json apps/tiktok-bridge/
COPY packages/shared/package.json packages/shared/
COPY packages/province-data/package.json packages/province-data/
COPY packages/territory-data/package.json packages/territory-data/
RUN npm ci --no-audit --no-fund

# ---------- Giai đoạn 2: build ----------
FROM deps AS build
WORKDIR /app
COPY . .
RUN npm run build

# ---------- Giai đoạn 3: runtime ----------
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/server/package.json ./apps/server/
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/
COPY --from=build /app/packages/province-data/dist ./packages/province-data/dist
COPY --from=build /app/packages/province-data/package.json ./packages/province-data/
COPY --from=build /app/packages/territory-data/dist ./packages/territory-data/dist
COPY --from=build /app/packages/territory-data/package.json ./packages/territory-data/

RUN mkdir -p /app/apps/server/data
VOLUME ["/app/apps/server/data"]
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/server/dist/index.js"]
