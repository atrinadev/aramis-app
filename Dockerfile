# syntax=docker/dockerfile:1

############################
# Base
############################
FROM node:22-alpine AS base

RUN apk add --no-cache libc6-compat openssl

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

############################
# Dependencies
############################
FROM base AS deps

# schema + config must exist before npm install (postinstall → prisma generate)
COPY package*.json ./

RUN npm install

############################
# Builder
############################
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

############################
# Runner
############################
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=5011
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache libc6-compat

RUN addgroup -S nodejs \
 && adduser -S nextjs -G nodejs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

RUN mkdir -p /app/storage/uploads \
 && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 5011

CMD ["node", "server.js"]
