# client

server の設定と、エアコンの状態を一定の間隔で合わせるプログラム。MicroPython が動くネットワーク接続付きのボード（Raspberry Pi Pico 2 W）で使う。

## 準備

1. `ac_http_client.py` を実装する（雛形のままでは動かない。各メソッドの説明はファイル内）。
2. `cp settings.example.py settings.py` で設定ファイルを作り、値を入れる。`CLIENT_LOG_KEY` は server の `ACCESS_SECRET` と同じ値にする。
3. `.py` ファイルをボードに書き込む（VS Code の MicroPico など）。

電源の操作は ECHONET Lite（UDP 3610）で行う。

## テスト

```bash
pip install pytest
pytest -q
```
