FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG PLANCRAFT_BUILD_REVISION
RUN npm run build && npm run build:server

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production PLANCRAFT_CONTAINER=1 PLANCRAFT_DB=/data/plancraft.sqlite PLANCRAFT_KEY_FILE=/run/secrets/sync_key
RUN mkdir /data && chown node:node /data && chmod 700 /data
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/server-dist/start.js ./server-dist/start.js
USER node
EXPOSE 8080
CMD ["node", "server-dist/start.js"]
