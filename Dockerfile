# 📦 logbot のコンテナイメージ（マルチステージ、非root実行）
# 🔐 秘密値はイメージへ焼かない。トークン等は実行時に env_file / 環境変数で渡す
# 📌 ベースは node:24-slim を digest 固定する。更新時は digest を上げて再ビルドする
# 💡 DB は Node 標準の node:sqlite を使うため Node 24 が必須

# 🔨 ビルドステージ（TypeScript コンパイル）
FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
COPY tests ./tests
RUN npm run build

# 📚 本番依存ステージ（dev 依存を含めない）
FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# 🚀 実行ステージ（dist と本番依存だけ。tzdata はベースイメージ同梱分を使う）
FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS runtime
ENV NODE_ENV=production TZ=Asia/Tokyo
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist/src ./dist/src
COPY package.json ./
# 📁 データ置き場。実運用ではホストのデータディレクトリをここへ
# バインドマウントする（compose.example.yaml 参照）
RUN mkdir -p /app/data && chown node:node /app/data
USER node
CMD ["node", "dist/src/index.js"]
