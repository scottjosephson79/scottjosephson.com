import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const user = process.env.LASTFM_USER;
const apiKey = process.env.LASTFM_API_KEY;
const period = process.env.LASTFM_PERIOD || "3month"; // 7day, 1month, 3month, 6month, 12month, overall
const limit = Number(process.env.LASTFM_LIMIT || 6);

if (!user || !apiKey) {
  console.log("LASTFM_USER or LASTFM_API_KEY not set — skipping Last.fm refresh.");
  process.exit(0);
}

const url = new URL("https://ws.audioscrobbler.com/2.0/");
url.searchParams.set("method", "user.gettopalbums");
url.searchParams.set("user", user);
url.searchParams.set("api_key", apiKey);
url.searchParams.set("period", period);
url.searchParams.set("limit", String(limit));
url.searchParams.set("format", "json");

const res = await fetch(url);
if (!res.ok) {
  throw new Error(`Last.fm request failed: ${res.status} ${res.statusText}`);
}

const payload = await res.json();
const albums = payload?.topalbums?.album || [];

if (!albums.length) {
  console.log("No Last.fm albums returned yet — keeping existing listening list.");
  process.exit(0);
}

async function lookupItunesCover(title, artist) {
  try {
    const q = encodeURIComponent(`${title} ${artist}`);
    const r = await fetch(`https://itunes.apple.com/search?term=${q}&entity=album&limit=1`);
    if (!r.ok) return "";
    const j = await r.json();
    const art = j.results?.[0]?.artworkUrl100 || "";
    return art ? art.replace("100x100bb", "600x600bb") : "";
  } catch {
    return "";
  }
}

const periodNotes = {
  "7day": "past 7 days",
  "1month": "past 30 days",
  "3month": "past 90 days",
  "6month": "past 6 months",
  "12month": "past year",
  overall: "all time",
};

const items = [];
for (const album of albums) {
  const title = album.name;
  const artist = album.artist?.name || "";
  const lfmImg = (album.image || []).find((i) => i.size === "extralarge")?.["#text"] || "";
  const cover = (await lookupItunesCover(title, artist)) || lfmImg;
  items.push({ title, artist, cover });
}

const dataPath = resolve(root, "data.json");
const data = JSON.parse(readFileSync(dataPath, "utf8"));

data.listening = {
  label: "Listening",
  note: periodNotes[period] || "",
  items,
};

data.updated = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
}).format(new Date());

writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");
console.log(`Updated listening with ${items.length} albums from Last.fm (${period}).`);
