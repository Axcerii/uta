# syntax=docker/dockerfile:1
FROM node:22-trixie-slim AS base
WORKDIR /app

# --- Build : toutes les dépendances, puis le site ---
FROM base AS build
# better-sqlite3 se compile quand aucun binaire précompilé ne correspond : il lui faut ces outils
# (seulement dans l'étape de build, l'image finale ne les contient pas).
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# --- Exécution : le site, ses dépendances de production et rien d'autre ---
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/uta.db \
    BODY_SIZE_LIMIT=1M
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/package.json ./
# npm, npx et corepack ne servent qu'à installer : absents de l'image, ils ne peuvent pas être détournés.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
        /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* \
    && mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/sante').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "build"]
