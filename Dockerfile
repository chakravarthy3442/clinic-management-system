# Multi-stage production build for Sree Priya Clinic
FROM node:22-alpine AS builder
WORKDIR /app

# Install root, server, and client dependencies
COPY package.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm --prefix server install && npm --prefix client install

# Copy source and build Prisma client, Express backend, and React Vite bundle
COPY server ./server
COPY client ./client
RUN npx --prefix server prisma generate --schema server/prisma/schema.prisma
RUN npm --prefix server run build && npm --prefix client run build

# Production runtime stage
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY server/package.json ./server/
RUN npm --prefix server install --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/server/node_modules/.prisma ./server/node_modules/.prisma
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["sh", "-c", "npx --prefix server prisma migrate deploy --schema server/prisma/schema.prisma && node server/dist/index.js"]
