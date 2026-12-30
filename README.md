# 奪格十六

2 到 4 人的線上暗標搶格小遊戲，純靜態網頁，用 GitHub Pages 開啟即可。

- `index.html`、`game.js`：畫面、房間與連線
- `table.js`：場上的牌與開牌動畫
- `bots.js`：排位電腦與它們的積分
- `board.js`：共用排行榜（積分由每局紀錄算出）
- `social.js`：聊天、表情、音效
- `coach.js`、`worker.js`：即時勝率、建議與復盤
- `engine.js`：規則、計分與一般電腦
- `brain.js`、`net.js`：最強電腦（自我對弈訓練）
- `mqtt.min.js`：[MQTT.js](https://github.com/mqttjs/MQTT.js)，MIT 授權

連線經由公開的 MQTT 轉送服務，訊息以邀請連結裡的金鑰加密。
