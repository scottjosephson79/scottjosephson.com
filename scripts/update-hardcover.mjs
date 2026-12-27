import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rawToken = (process.env.HARDCOVER_API_TOKEN || "").trim();
const recentLimit = Number(process.env.HARDCOVER_RECENT_LIMIT || 4);

if (!rawToken) {
  console.log("HARDCOVER_API_TOKEN not set — skipping Hardcover refresh.");
  process.exit(0);
}

// Hardcover's UI sometimes copies with a leading "Bearer " — normalize cleanly
const authHeader = rawToken.toLowerCase().startsWith("bearer ")
  ? rawToken
  : `Bearer ${rawToken}`;

const endpoint = "https://api.hardcover.app/v1/graphql";

async function runQuery(query) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
      "User-Agent": "scottjosephson.com/1.0",
    },
    body: JSON.stringify({ query }),
  });

  if (!res.ok) {
    throw new Error(`Hardcover HTTP error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    const msg = json.errors.map((e) => e.message).join("; ");
    throw new Error(`Hardcover GraphQL error: ${msg}`);
  }
  return json.data;
}

const primaryQuery = `
  query MyReadingShelf {
    me {
      username
      currentlyReading: user_books(
        where: { status_id: { _eq: 2 } }
        order_by: { updated_at: desc }
        limit: 8
      ) {
        updated_at
        book {
          title
          slug
          image { url width height }
          contributions {
            contribution
            author { name }
          }
          book_series {
            position
            series { name }
          }
        }
      }
      recentlyRead: user_books(
        where: { status_id: { _eq: 3 } }
        order_by: { last_read_date: desc_nulls_last, updated_at: desc }
        limit: 50
      ) {
        updated_at
        last_read_date
        user_book_reads(order_by: { finished_at: desc_nulls_last }, limit: 1) {
          finished_at
        }
        book {
          title
          slug
          image { url width height }
          contributions {
            contribution
            author { name }
          }
          book_series {
            position
            series { name }
          }
        }
      }
    }
  }
`;

const fallbackQuery = `
  query MyReadingShelfFallback {
    me {
      username
      currentlyReading: user_books(
        where: { status_id: { _eq: 2 } }
        order_by: { updated_at: desc }
        limit: 8
      ) {
        updated_at
        book {
          title
          slug
          image { url }
          contributions { author { name } }
          book_series {
            position
            series { name }
          }
        }
      }
      recentlyRead: user_books(
        where: { status_id: { _eq: 3 } }
        order_by: { updated_at: desc }
        limit: 250
      ) {
        updated_at
        user_book_reads(order_by: { finished_at: desc_nulls_last }, limit: 1) {
          finished_at
        }
        book {
          title
          slug
          image { url }
          contributions { author { name } }
          book_series {
            position
            series { name }
          }
        }
      }
    }
  }
`;

let data;
try {
  data = await runQuery(primaryQuery);
} catch (err) {
  console.warn("Primary Hardcover query failed, trying fallback:", err.message);
  data = await runQuery(fallbackQuery);
}

const me = Array.isArray(data?.me) ? data.me[0] : data?.me;
if (!me) {
  console.log("Hardcover returned empty user profile — keeping existing reading list.");
  process.exit(0);
}

const MIN_COVER_WIDTH = 280;
const MIN_COVER_HEIGHT = 400;
const MIN_COVER_BYTES = 18000;

async function isLowResCover(imgObj) {
  if (!imgObj?.url) return true;
  if (imgObj.width && imgObj.height) {
    return imgObj.width < MIN_COVER_WIDTH || imgObj.height < MIN_COVER_HEIGHT;
  }
  try {
    const r = await fetch(imgObj.url, { method: "HEAD" });
    const len = Number(r.headers.get("content-length") || 0);
    if (len > 0) return len < MIN_COVER_BYTES;
  } catch {}
  return false;
}

const norm = (s = "") => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function lookupAppleBookCover(title, author) {
  try {
    const shortTitle = title.split(":")[0].trim();
    const firstAuthor = (author || "").split(",")[0].trim();
    const authorLast = norm(firstAuthor).split(" ").pop() || "";
    const normShort = norm(shortTitle);
    const q = encodeURIComponent(`${shortTitle} ${firstAuthor}`);
    const r = await fetch(`https://itunes.apple.com/search?term=${q}&entity=ebook&limit=5`);
    if (!r.ok) return "";
    const j = await r.json();
    const hit = (j.results || []).find((res) => {
      const resTitle = norm(res.trackName || "");
      const resArtist = norm(res.artistName || "");
      const titleMatch =
        resTitle === normShort ||
        resTitle.includes(normShort) ||
        normShort.includes(resTitle);
      const authorMatch = !authorLast || resArtist.includes(authorLast);
      return titleMatch && authorMatch && res.artworkUrl100;
    });
    const art = hit?.artworkUrl100 || "";
    return art ? art.replace("100x100bb", "600x600bb") : "";
  } catch {
    return "";
  }
}

async function formatBook(ub) {
  const b = ub.book;
  if (!b?.title) return null;

  const contribs = b.contributions || [];
  const primaryAuthors = contribs.filter(
    (c) => !c.contribution || c.contribution.toLowerCase() === "author"
  );
  const authorList = (primaryAuthors.length ? primaryAuthors : contribs)
    .map((c) => c.author?.name)
    .filter(Boolean);
  const author = [...new Set(authorList)].slice(0, 2).join(", ");

  const firstSeries = (b.book_series || []).find((bs) => bs.series?.name);
  let series = "";
  if (firstSeries) {
    const pos = firstSeries.position;
    series =
      pos !== null && pos !== undefined && pos !== ""
        ? `${firstSeries.series.name} · Book ${pos}`
        : firstSeries.series.name;
  }

  let cover = b.image?.url || "";
  if (await isLowResCover(b.image)) {
    const sharper = await lookupAppleBookCover(b.title, author);
    if (sharper) cover = sharper;
  }
  const entry = { title: b.title };
  if (series) entry.series = series;
  if (author) entry.author = author;
  if (cover) entry.cover = cover;
  if (b.slug) entry.url = `https://hardcover.app/books/${b.slug}`;
  return entry;
}

const currentRaw = me.currentlyReading || [];
const recentRaw = [...(me.recentlyRead || [])].sort((a, b) => {
  const da = a.user_book_reads?.[0]?.finished_at || a.last_read_date || a.updated_at || "";
  const db = b.user_book_reads?.[0]?.finished_at || b.last_read_date || b.updated_at || "";
  return db.localeCompare(da);
});

const current = (await Promise.all(currentRaw.map(formatBook))).filter(Boolean);
const recent = (await Promise.all(recentRaw.slice(0, recentLimit).map(formatBook))).filter(Boolean);

if (!current.length && !recent.length) {
  console.log("No Hardcover books found yet — keeping existing reading list.");
  process.exit(0);
}

const dataPath = resolve(root, "data.json");
const siteData = JSON.parse(readFileSync(dataPath, "utf8"));

siteData.reading = {
  current: current.length ? current : siteData.reading.current,
  recent: recent.length ? recent : siteData.reading.recent,
};

siteData.updated = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
}).format(new Date());

writeFileSync(dataPath, JSON.stringify(siteData, null, 2) + "\n", "utf8");
console.log(
  `Updated reading from Hardcover (@${me.username || "me"}): ${current.length} current, ${recent.length} recent.`
);
