FROM node:20-alpine AS base

# 1. Install dependencies
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# 2. Build the app
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Build Next.js app
RUN npm run build

# 3. Production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy built assets and dependencies (chown during copy, not via a separate
# recursive chown -R, which is extremely slow over node_modules on Docker
# Desktop's macOS virtiofs mount)
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/worker ./worker
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib
COPY --from=builder --chown=nextjs:nodejs /app/server ./server

# tsconfig.json is always present. The Google service-account key is read at
# runtime by server/actions/sheets.ts (path.join(process.cwd(),
# "linov-ai-5d4daf0d6ab6.json")) but is gitignored and therefore absent on
# fresh clones. Matching it with a glob ("...jso[n]") copies it when present
# and skips it when absent, so the image builds either way. When the key is
# missing, only the Google Sheets/Drive export degrades (handled gracefully).
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json /app/linov-ai-5d4daf0d6ab6.jso[n] ./

USER nextjs

EXPOSE 3000

ENV PORT=3000

CMD ["npm", "run", "start"]
