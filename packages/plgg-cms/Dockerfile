FROM node:24.11.1-bookworm-slim AS build
WORKDIR /src
COPY . .
RUN npm ci && sh scripts/build.sh
RUN ./node_modules/.bin/esbuild packages/plgg-cms/dist/publicCli.es.js --bundle --platform=node --format=esm --outfile=/release/publicCli.mjs

FROM node:24.11.1-bookworm-slim
WORKDIR /app
COPY --from=build /release/publicCli.mjs ./
COPY --chmod=0444 public.sqlite public.sqlite
USER node
ENV HOST=0.0.0.0 PORT=8080
EXPOSE 8080
ENTRYPOINT ["node","publicCli.mjs","mcp","/app/public.sqlite"]
