# KVizzing Arena

> **Unofficial fan-built multiplayer quiz studio, Community Adda & Hall of Fame** celebrating *KVizzing with Kumar Varun* — powered by **Hono + Zod + SQLite / Cloudflare D1**.

- **Live App:** [**https://kvizzing.pages.dev/**](https://kvizzing.pages.dev/)
- **Backend Architecture Walkthrough:** [`BACKEND_ARCHITECTURE.md`](./BACKEND_ARCHITECTURE.md)

---

## Highlights & Playable KV Formats

1. **⚡ Buzzing with KVizzing (`5×5 Buzzer Grid`):**
   - 5×5 buzzer boards (*Quiz Down*, *Name is the Same*, *Flagging Off*, *Anagrammed Indian States*, *River Borders*, *Taking Off*, *Retired Jerseys*, and verified YouTube episode highlights with direct timestamp clip links).
   - Fastest buzzer (`Spacebar` or mobile red Buzzer) locks the floor; `+Points` if right, `-Half Points` if wrong and floor re-opens for steals.
2. **🎙️ KVizzing with the Comedians (`Pounce & Bounce` / `Infibounce`):**
   - Workable lateral "funda" story clues! Non-active players can secretly **Pounce (`+10` / `-5`)** before the question goes to **Direct & Clockwise Bounce (`+10`, `0` penalty)**, plus `"KV: I'll Give It To You!"` host override.
3. **🔥 Quick Buzzer Sprints (`+10` / `-5`):**
   - Fastest-finger open buzzer rounds inspired by KVizzing Season finales.
4. **🧩 The KViz Show (`4-Clue Progressive Connect`):**
   - Crack the hidden connection on Clue 1 for **`+40`**, Clue 2 for **`+30`**, Clue 3 for **`+20`**, or Clue 4 for **`+10`** (`-10` wrong buzz).
5. **💬 KVizzers Community Adda & 🏆 Hall of Fame:**
   - Live open-room lobby browser, fan Funda Clue composer (auto-compiled into a playable community pack), 24-Comedian stats leaderboard, all 21 KVizzing tournament editions, 6 panelist rank tiers, and a 520-episode `@KumarVarunOfficial` search archive.

---

## Offline YouTube Transcript → SQLite Pack Pipeline (`tools/transcript_cli.py`)

```bash
# 1. Download captions from any KVizzing episode using yt-dlp
yt-dlp --write-auto-sub --sub-lang en --skip-download -o "ep.%(ext)s" "<youtube-url>"

# 2. Clean captions, auto-detect KV format, and extract a structured JSON pack
python3 tools/transcript_cli.py parse ep.en.vtt --title "KVizzing Ep 28" --out my_pack.json

# 3. Validate & insert directly into the local SQLite database (or upload via the Web UI!)
python3 tools/transcript_cli.py import-db my_pack.json --db backend/kvizzing.db

# Or scaffold a blank template for any format:
python3 tools/transcript_cli.py scaffold --format pounce_bounce --title "IPL Special" --out ipl.json
```

---

## Run Full-Stack Locally (Hono + Node `node:sqlite`)

```bash
npm install
npm run typecheck
npm run dev
# Opens full-stack server + SQLite DB at http://127.0.0.1:8777
```
