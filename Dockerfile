FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" npm run build
RUN npm prune --omit=dev

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S academia && adduser -S academia -G academia
COPY --from=builder --chown=academia:academia /app/package.json ./package.json
COPY --from=builder --chown=academia:academia /app/node_modules ./node_modules
COPY --from=builder --chown=academia:academia /app/.next ./.next
COPY --from=builder --chown=academia:academia /app/public ./public
COPY --from=builder --chown=academia:academia /app/prisma ./prisma
COPY --from=builder --chown=academia:academia /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=academia:academia /app/scripts/create-admin.ts ./scripts/create-admin.ts
RUN mkdir -p /app/private-uploads && chown academia:academia /app/private-uploads
USER academia
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh","-c","npx prisma migrate deploy && npm run start"]
