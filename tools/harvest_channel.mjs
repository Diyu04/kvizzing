#!/usr/bin/env node
/**
 * Full-Channel Video, Playlist & Transcript Harvester for @KumarVarunOfficial
 * Uses pure Node 22+ built-in `fetch` + `node:sqlite` (zero external npm dependencies).
 *
 * 1. Crawls /playlists, /videos, /streams, and /shorts with continuation tokens
 * 2. Maps every video to its show series / playlist
 * 3. Downloads English ('en*') or Hindi ('hi*') timedtext transcripts in parallel
 *    into `backend/channel_corpus.db` (resumable & idempotent!)
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.CORPUS_DB || join(__dirname, "..", "backend", "channel_corpus.db");
const CONCURRENCY = Number(process.env.CONCURRENCY || 10);
const CHANNEL_HANDLE = "https://www.youtube.com/@KumarVarunOfficial";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS playlists (
    playlist_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    video_count INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS videos (
    video_id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT '',
    playlist_id TEXT,
    playlist_title TEXT,
    tab_source TEXT,
    duration_sec INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    publish_date TEXT,
    description TEXT DEFAULT '',
    caption_lang TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    segment_count INTEGER DEFAULT 0,
    transcript_text TEXT DEFAULT '',
    timed_segments_json TEXT DEFAULT '[]',
    harvested_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(status);
  CREATE INDEX IF NOT EXISTS idx_videos_playlist ON videos(playlist_title);
`);

function decodeXmlEntities(s) {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchHtmlAndContext(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
  });
  const html = await res.text();
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || "";
  const clientVer = html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || "2.20250201.00.00";
  const initJsonStr = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1] || "{}";
  return { apiKey, clientVer, initJsonStr };
}

async function crawlVideoIdsFromTab(tabUrl) {
  const { apiKey, clientVer, initJsonStr } = await fetchHtmlAndContext(tabUrl);
  const ids = new Set([...initJsonStr.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]));
  const findTokens = (s) => [...s.matchAll(/"continuationCommand":\{"token":"([^"]+)"/g)].map((m) => m[1]);

  const seenTokens = new Set();
  const queue = findTokens(initJsonStr);
  let pages = 1;

  while (queue.length > 0 && pages < 80) {
    const token = queue.shift();
    if (!token || seenTokens.has(token)) continue;
    seenTokens.add(token);

    try {
      const r = await fetch(
        `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}&prettyPrint=false`,
        {
          method: "POST",
          headers: { "User-Agent": UA, "Content-Type": "application/json" },
          body: JSON.stringify({
            context: { client: { clientName: "WEB", clientVersion: clientVer, hl: "en", gl: "IN" } },
            continuation: token,
          }),
        }
      );
      const txt = await r.text();
      let added = 0;
      for (const m of txt.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)) {
        if (!ids.has(m[1])) {
          ids.add(m[1]);
          added++;
        }
      }
      pages++;
      if (added > 0) {
        for (const nt of findTokens(txt)) {
          if (!seenTokens.has(nt)) queue.push(nt);
        }
      }
    } catch {
      break;
    }
  }
  return [...ids];
}

async function crawlAllPlaylists() {
  const { apiKey, clientVer, initJsonStr } = await fetchHtmlAndContext(`${CHANNEL_HANDLE}/playlists`);
  const playlists = new Map();

  function extractPls(jsonStr) {
    try {
      const obj = JSON.parse(jsonStr);
      function walk(n) {
        if (!n || typeof n !== "object") return;
        if (n.lockupViewModel && n.lockupViewModel.contentId?.startsWith("PL")) {
          const pid = n.lockupViewModel.contentId;
          const title = n.lockupViewModel.metadata?.lockupMetadataViewModel?.title?.content || pid;
          playlists.set(pid, title);
        } else if (n.gridPlaylistRenderer?.playlistId) {
          const pid = n.gridPlaylistRenderer.playlistId;
          const title =
            n.gridPlaylistRenderer.title?.runs?.[0]?.text ||
            n.gridPlaylistRenderer.title?.simpleText ||
            pid;
          playlists.set(pid, title);
        }
        for (const v of Object.values(n)) walk(v);
      }
      walk(obj);
    } catch {}
  }

  extractPls(initJsonStr);
  const tokens = [...initJsonStr.matchAll(/"continuationCommand":\{"token":"([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  while (tokens.length > 0) {
    const tok = tokens.shift();
    if (!tok || seen.has(tok)) continue;
    seen.add(tok);
    try {
      const r = await fetch(
        `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}&prettyPrint=false`,
        {
          method: "POST",
          headers: { "User-Agent": UA, "Content-Type": "application/json" },
          body: JSON.stringify({
            context: { client: { clientName: "WEB", clientVersion: clientVer, hl: "en", gl: "IN" } },
            continuation: tok,
          }),
        }
      );
      const txt = await r.text();
      const before = playlists.size;
      extractPls(txt);
      if (playlists.size > before) {
        for (const m of txt.matchAll(/"continuationCommand":\{"token":"([^"]+)"/g)) {
          if (!seen.has(m[1])) tokens.push(m[1]);
        }
      }
    } catch {}
  }

  const videoToPlaylist = new Map();
  const upsertPl = db.prepare(
    "INSERT OR REPLACE INTO playlists (playlist_id, title, video_count) VALUES (?, ?, ?)"
  );

  for (const [pid, title] of playlists.entries()) {
    const vids = await crawlVideoIdsFromTab(`https://www.youtube.com/playlist?list=${pid}`);
    upsertPl.run(pid, title, vids.length);
    for (const vid of vids) {
      // Prefer specific quiz show playlist over generic 'Live KVizzing Streams' if already tagged
      if (!videoToPlaylist.has(vid) || videoToPlaylist.get(vid).title.includes("Streams")) {
        videoToPlaylist.set(vid, { pid, title });
      }
    }
    console.log(`  Playlist "${title}" (${pid}): ${vids.length} videos`);
  }
  return videoToPlaylist;
}

async function harvestSingleVideo(vid, plInfo, tabSource) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const pRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": UA },
        body: JSON.stringify({
          context: {
            client: { clientName: "ANDROID", clientVersion: "20.10.38", hl: "en", gl: "IN" },
          },
          videoId: vid,
        }),
      });

      if (pRes.status === 429) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }

      const pJson = await pRes.json();
      const playStatus = pJson?.playabilityStatus?.status || "";
      const reason = pJson?.playabilityStatus?.reason || "";
      const vd = pJson?.videoDetails || {};
      const title = vd.title || "";
      const durationSec = Number(vd.lengthSeconds || 0);
      const viewCount = Number(vd.viewCount || 0);
      const description = vd.shortDescription || "";
      const publishDate =
        pJson?.microformat?.playerMicroformatRenderer?.publishDate || "";

      const tracks = pJson?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (tracks.length === 0) {
        const status =
          reason.toLowerCase().includes("member") || playStatus === "LOGIN_REQUIRED"
            ? "members_only"
            : "no_captions";
        return {
          vid,
          title,
          plId: plInfo?.pid || null,
          plTitle: plInfo?.title || tabSource,
          tabSource,
          durationSec,
          viewCount,
          publishDate,
          description,
          lang: null,
          status,
          segCount: 0,
          fullText: "",
          segmentsJson: "[]",
        };
      }

      // Prefer manual English -> auto English -> Hindi -> first available track
      const chosen =
        tracks.find((t) => t.languageCode.startsWith("en") && !t.kind) ||
        tracks.find((t) => t.languageCode === "en") ||
        tracks.find((t) => t.languageCode.startsWith("en")) ||
        tracks.find((t) => t.languageCode.startsWith("hi")) ||
        tracks[0];

      const xmlRes = await fetch(chosen.baseUrl, { headers: { "User-Agent": UA } });
      const xml = await xmlRes.text();

      const segments = [];
      for (const m of xml.matchAll(/<p t="(\d+)"(?:\s+d="(\d+)")?[^>]*>(.*?)<\/p>/gs)) {
        const sec = Math.floor(Number(m[1]) / 1000);
        const text = decodeXmlEntities(m[3]);
        if (!text || /^\[(music|applause|laughter)\]$/i.test(text)) continue;
        // Deduplicate rolling identical lines
        if (segments.length > 0 && segments[segments.length - 1].text === text) continue;
        segments.push({ t: sec, text });
      }

      // Fallback for <text start="1.23"> XML format if <p> wasn't used
      if (segments.length === 0) {
        for (const m of xml.matchAll(/<text start="([\d.]+)"[^>]*>(.*?)<\/text>/gs)) {
          const sec = Math.floor(Number(m[1]));
          const text = decodeXmlEntities(m[2]);
          if (text) segments.push({ t: sec, text });
        }
      }

      const fullText = segments.map((s) => s.text).join(" ");
      return {
        vid,
        title,
        plId: plInfo?.pid || null,
        plTitle: plInfo?.title || tabSource,
        tabSource,
        durationSec,
        viewCount,
        publishDate,
        description,
        lang: chosen.languageCode,
        status: segments.length > 0 ? "ok" : "empty_xml",
        segCount: segments.length,
        fullText,
        segmentsJson: JSON.stringify(segments),
      };
    } catch (err) {
      if (attempt === 2) {
        return {
          vid,
          title: "",
          plId: plInfo?.pid || null,
          plTitle: plInfo?.title || tabSource,
          tabSource,
          durationSec: 0,
          viewCount: 0,
          publishDate: "",
          description: "",
          lang: null,
          status: "error",
          segCount: 0,
          fullText: "",
          segmentsJson: "[]",
        };
      }
      await new Promise((r) => setTimeout(r, 800));
    }
  }
}

async function main() {
  console.log("Step 1/3: Indexing all playlists on @KumarVarunOfficial...");
  const videoToPlaylist = await crawlAllPlaylists();

  console.log("\nStep 2/3: Indexing /videos, /streams, and /shorts tabs...");
  const [uploadVids, streamVids, shortVids] = await Promise.all([
    crawlVideoIdsFromTab(`${CHANNEL_HANDLE}/videos`),
    crawlVideoIdsFromTab(`${CHANNEL_HANDLE}/streams`),
    crawlVideoIdsFromTab(`${CHANNEL_HANDLE}/shorts`),
  ]);

  const masterMap = new Map(); // vid -> tabSource
  for (const v of shortVids) masterMap.set(v, "Shorts");
  for (const v of streamVids) masterMap.set(v, "Live Streams");
  for (const v of uploadVids) masterMap.set(v, "Main Uploads");
  for (const [v, pl] of videoToPlaylist.entries()) {
    if (!masterMap.has(v)) masterMap.set(v, pl.title);
  }

  console.log(
    `Discovered ${masterMap.size} unique videos across @KumarVarunOfficial ` +
      `(Uploads: ${uploadVids.length}, Streams: ${streamVids.length}, Shorts: ${shortVids.length}, Playlist-mapped: ${videoToPlaylist.size})`
  );

  // Check already harvested videos for clean resume
  const doneRows = db
    .prepare("SELECT video_id FROM videos WHERE status IN ('ok', 'members_only', 'no_captions')")
    .all();
  const doneSet = new Set(doneRows.map((r) => r.video_id));

  // Prioritize full-length uploads & playlist episodes before Shorts!
  const pending = [...masterMap.entries()]
    .filter(([vid]) => !doneSet.has(vid))
    .sort((a, b) => {
      const aShort = a[1] === "Shorts" ? 1 : 0;
      const bShort = b[1] === "Shorts" ? 1 : 0;
      return aShort - bShort;
    });

  console.log(`\nStep 3/3: Downloading transcripts for ${pending.length} pending videos (concurrency=${CONCURRENCY})...`);

  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO videos (
      video_id, title, playlist_id, playlist_title, tab_source,
      duration_sec, view_count, publish_date, description,
      caption_lang, status, segment_count, transcript_text, timed_segments_json, harvested_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let completed = 0;
  let okCount = 0;
  let idx = 0;

  async function worker() {
    while (idx < pending.length) {
      const current = pending[idx++];
      if (!current) break;
      const [vid, tabSource] = current;
      const plInfo = videoToPlaylist.get(vid);
      const res = await harvestSingleVideo(vid, plInfo, tabSource);

      insertStmt.run(
        res.vid,
        res.title,
        res.plId,
        res.plTitle,
        res.tabSource,
        res.durationSec,
        res.viewCount,
        res.publishDate,
        res.description,
        res.lang,
        res.status,
        res.segCount,
        res.fullText,
        res.segmentsJson,
        new Date().toISOString()
      );

      completed++;
      if (res.status === "ok") okCount++;
      if (completed % 50 === 0 || completed === pending.length) {
        console.log(
          `  Progress: ${completed}/${pending.length} processed (${okCount} full transcripts saved)`
        );
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const summary = db
    .prepare("SELECT status, COUNT(*) AS cnt, SUM(segment_count) AS segs FROM videos GROUP BY status")
    .all();
  console.log("\n=== FULL CHANNEL HARVEST COMPLETE ===");
  console.table(summary);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
