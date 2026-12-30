# server

エアコンの現在の設定と予約を管理する Web アプリ。Cloudflare Workers で動き、状態は Durable Object（SQLite）に持つ。

## 開発

Node.js 26 を使う。

```bash
npm ci
echo "ACCESS_SECRET=your-secret" > .env.local
npm run dev          # http://localhost:3000/?key=your-secret
npm run test:unit
npm run test:e2e     # 初回は npx playwright install chromium
```

## デプロイ

`wrangler.jsonc` の Worker 名を自分のものに変えてから実行する。

```bash
npx wrangler login
npx wrangler secret put ACCESS_SECRET --env prod
npm run cf:deploy:prod
```

## API

`Authorization: Bearer <ACCESS_SECRET>` ヘッダで認証する。

- `GET /api/state`：現在の設定（`mode`、`baseTemperature`、`roomOffsets`、`updatedAt`）。
- `PUT /api/state`：現在の設定を保存する。`expectedUpdatedAt` を指定すると、その後に変更があった場合は保存せず 409 を返す。

`POST /api/client-logs?key=<ACCESS_SECRET>` は、client のログを Workers のログに残す。
