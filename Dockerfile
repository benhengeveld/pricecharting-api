FROM node:26-slim AS builder

WORKDIR /app

RUN npm install -g corepack && corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:26-slim

WORKDIR /app

ENV NODE_ENV=production

RUN npm install -g corepack && corepack enable && chown node:node /app

USER node

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile

COPY --from=builder --chown=node:node /app/dist ./dist

CMD ["node", "dist/index.js"]