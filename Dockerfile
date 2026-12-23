# syntax=docker/dockerfile:1

# Build: the app, with every dependency.
FROM node:24-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# A modified copy offers its own source: docker build --build-arg SOURCE_URL=https://example.org/your/fork .
ARG SOURCE_URL=https://github.com/WimSuenens/blazonry
ENV NUXT_PUBLIC_SOURCE_URL=$SOURCE_URL
RUN pnpm build

# Run: the built server and the production packages. The server loads its packages from node_modules (see nuxt.config.ts),
# so they are installed here, not copied from the build.
FROM node:24-slim
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
ARG SOURCE_URL=https://github.com/WimSuenens/blazonry
ENV NODE_ENV=production \
    NUXT_PUBLIC_SOURCE_URL=$SOURCE_URL \
    NITRO_HOST=0.0.0.0 \
    PORT=3000 \
    BLAZONRY_DATA_DIR=/data
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts
COPY --from=build /app/.output ./.output
# The one volume: the database and the secret.
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
