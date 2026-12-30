# air-lohas-controller

パナソニックホームズの全館空調システム「エアロハス」の温度と運転モードを、スマホから操作し、時刻を決めて自動で切り替えるアプリケーション。

| ディレクトリ | 内容 |
| --- | --- |
| [`server/`](server/) | 設定と予約を管理する Web アプリ（Next.js、Cloudflare Workers） |
| [`client/`](client/) | 設定をエアコンに反映するプログラム（MicroPython、Raspberry Pi Pico 2 W） |

## 注意事項

- エアロハスは、このような使い方を正式にサポートしていない。試す場合は自己責任で行うこと。
- 本体との通信方式は公開されていないため、`client/ac_http_client.py` は雛形になっている。使うには実装が必要。
- 部屋名は例（`部屋1`〜`部屋8`）。`server/src/lib/rooms.ts` を自分の家の部屋名に書き換える。
