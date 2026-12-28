import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const user = process.env.LISTENBRAINZ_USER || "scottjosephson";
const days = Number(process.env.LISTENBRAINZ_DAYS || 90);
const limit = Number(process.env.LISTENBRAINZ_LIMIT || 8);

const nowSec = Math.floor(Date.now() / 1000);
const cutoffSec = nowSec - days * 24 * 60 * 60;
const maxPages = 60;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchRecentListens() {
  const listens = [];
  let maxTs = null;

  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`https://api.listenbrainz.org/1/user/${encodeURIComponent(user)}/listens`);
    url.searchParams.set("count", "100");
    if (maxTs !== null) {
      url.searchParams.set("max_ts", String(maxTs));
    }

    const res = await fetch(url, {
      headers: { "User-Agent": "scottjosephson.com/1.0" },
    });

    if (!res.ok) {
      throw new Error(`ListenBrainz request failed: ${res.status} ${res.statusText}`);
    }

    const payload = await res.json();
    const batch = payload?.payload?.listens || [];
    if (!batch.length) break;

    let hitCutoff = false;
    for (const item of batch) {
      if (item.listened_at < cutoffSec) {
        hitCutoff = true;
        break;
      }
      listens.push(item);
    }

    if (hitCutoff || batch.length < 100) break;

    const oldest = batch[batch.length - 1]?.listened_at;
    if (!oldest || (maxTs !== null && oldest >= maxTs)) break;
    maxTs = oldest;
    await sleep(150);
  }

  return listens;
}

async function lookupSpotifyCover(spotifyUrl) {
  if (!spotifyUrl) return "";
  try {
    const res = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`
    );
    if (!res.ok) return "";
    const json = await res.json();
    return json.thumbnail_url || "";
  } catch {
    return "";
  }
}

async function lookupItunesCover(title, artist) {
  try {
    const q = encodeURIComponent(`${title} ${artist}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${q}&entity=album&limit=1`);
    if (!res.ok) return "";
    const json = await res.json();
    const art = json.results?.[0]?.artworkUrl100 || "";
    return art ? art.replace("100x100bb", "600x600bb") : "";
  } catch {
    return "";
  }
}

const listens = await fetchRecentListens();
if (!listens.length) {
  console.log("No ListenBrainz listens found in window — keeping existing listening list.");
  process.exit(0);
}

const albums = new Map();
for (const listen of listens) {
  const meta = listen.track_metadata || {};
  const info = meta.additional_info || {};
  const title = (meta.release_name || "").trim();
  const artist = (info.release_artist_name || meta.artist_name || "").trim();
  if (!title) continue;

  const spotifyUrl =
    typeof info.spotify_album_id === "string" && info.spotify_album_id.startsWith("http")
      ? info.spotify_album_id
      : "";

  const key = spotifyUrl || `${title.toLowerCase()}::${artist.toLowerCase()}`;
  const existing = albums.get(key);
  if (existing) {
    existing.count += 1;
    if (listen.listened_at > existing.latestTs) {
      existing.latestTs = listen.listened_at;
    }
    if (!existing.url && spotifyUrl) {
      existing.url = spotifyUrl;
    }
  } else {
    albums.set(key, {
      title,
      artist,
      count: 1,
      latestTs: listen.listened_at || 0,
      url: spotifyUrl,
    });
  }
}

const ranked = [...albums.values()]
  .sort((a, b) => b.count - a.count || b.latestTs - a.latestTs)
  .slice(0, limit);

if (!ranked.length) {
  console.log("No albums aggregated from listens — keeping existing listening list.");
  process.exit(0);
}

const dataPath = resolve(root, "data.json");
const data = JSON.parse(readFileSync(dataPath, "utf8"));

const existingCovers = new Map();
for (const prev of data.listening?.items || []) {
  if (!prev.cover) continue;
  if (prev.url) existingCovers.set(prev.url, prev.cover);
  existingCovers.set(`${(prev.title || "").toLowerCase()}::${(prev.artist || "").toLowerCase()}`, prev.cover);
}

const items = [];
for (const album of ranked) {
  const cachedCover =
    (album.url && existingCovers.get(album.url)) ||
    existingCovers.get(`${album.title.toLowerCase()}::${album.artist.toLowerCase()}`);
  const cover =
    cachedCover ||
    (await lookupSpotifyCover(album.url)) ||
    (await lookupItunesCover(album.title, album.artist));
  const entry = {
    title: album.title,
    artist: album.artist,
    cover,
  };
  if (album.url) entry.url = album.url;
  items.push(entry);
}

const nextListening = {
  label: "Listening",
  note: `past ${days} days`,
  items,
};

if (JSON.stringify(data.listening) === JSON.stringify(nextListening)) {
  console.log("Listening list unchanged — skipping write.");
  process.exit(0);
}

data.listening = nextListening;

data.updated = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
}).format(new Date());

writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");
console.log(
  `Updated listening with top ${items.length} albums from ${listens.length} ListenBrainz listens (past ${days} days).`
);
