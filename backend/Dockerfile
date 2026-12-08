FROM node:26-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci

FROM base AS prod-deps
RUN --mount=type=cache,target=/root/.npm \
    npm ci --omit=dev

FROM deps AS build
COPY prisma.config.ts ./
COPY prisma ./prisma
RUN ./node_modules/.bin/prisma generate
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN ./node_modules/.bin/tsc -p tsconfig.build.json

FROM deps AS dev
CMD ["npm", "run", "dev"]

FROM gcr.io/distroless/nodejs26-debian13:nonroot AS prod
WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps --chown=nonroot:nonroot /app/node_modules ./node_modules
COPY --from=prod-deps --chown=nonroot:nonroot /app/package.json ./
COPY --from=build --chown=nonroot:nonroot /app/dist ./dist

EXPOSE 8080
CMD ["dist/main.js"]