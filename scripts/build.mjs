import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(resolve(root, "data.json"), "utf8"));

const esc = (str = "") =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const parseDateParts = (isoDate = "") => {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return { monthDay: isoDate, year: "" };
  return {
    monthDay: `${MONTHS[m - 1]} ${String(d).padStart(2, "0")}`,
    year: String(y),
  };
};

const sharedStyles = `
    :root {
      color-scheme: light dark;
      --bg: #f7f6f2;
      --surface: #efede6;
      --card-bg: #ffffff;
      --fg: #151513;
      --muted: #6c6b65;
      --rule: #e4e2da;
      --ring: rgba(0, 0, 0, 0.08);
      --pill-bg: rgba(0, 0, 0, 0.04);
      --pill-hover: rgba(0, 0, 0, 0.09);
      --shadow: 0 10px 28px -12px rgba(0, 0, 0, 0.22), 0 2px 6px rgba(0, 0, 0, 0.06);
      --shadow-hover: 0 18px 38px -12px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.08);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f0f0e;
        --surface: #1b1b19;
        --card-bg: #161614;
        --fg: #f1f0ea;
        --muted: #8e8d84;
        --rule: #242420;
        --ring: rgba(255, 255, 255, 0.1);
        --pill-bg: rgba(255, 255, 255, 0.06);
        --pill-hover: rgba(255, 255, 255, 0.12);
        --shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.65);
        --shadow-hover: 0 20px 42px -10px rgba(0, 0, 0, 0.85);
      }
    }

    * {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif;
      font-size: 15px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      padding: 4rem 1.5rem 5rem;
    }

    main {
      width: 100%;
      max-width: 48rem;
      margin: 0 auto;
    }

    header {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.75rem 1.5rem;
      padding-bottom: 1.5rem;
      margin-bottom: 2.75rem;
      border-bottom: 1px solid var(--rule);
    }

    h1 {
      font-size: 1.4rem;
      font-weight: 650;
      letter-spacing: -0.025em;
      margin: 0;
    }

    h1 a {
      color: inherit;
      text-decoration: none;
    }

    nav {
      display: flex;
      gap: 1.25rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    nav a {
      color: var(--muted);
      text-decoration: none;
      transition: color 0.15s ease;
    }

    nav a:hover,
    nav a[aria-current="page"] {
      color: var(--fg);
    }

    nav a[aria-current="page"] {
      text-decoration: underline;
      text-underline-offset: 5px;
    }

    section {
      margin-bottom: 3.5rem;
    }

    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.5rem 1rem;
      margin-bottom: 1.25rem;
    }

    h2 {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--muted);
      margin: 0;
    }

    h2 .note {
      font-weight: 400;
      text-transform: none;
      letter-spacing: 0;
      opacity: 0.85;
    }

    h3 {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--muted);
      margin: 2rem 0 1rem;
    }

    section > h3:first-of-type {
      margin-top: 0;
    }

    footer {
      margin-top: 4rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--rule);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: var(--muted);
    }

    @media (max-width: 560px) {
      body {
        padding: 2.5rem 1.25rem 3.5rem;
      }
    }
`;

const renderNav = (active) => {
  const isHome = active === "home";
  const listeningHref = isHome ? "#listening" : "/#listening";
  const readingHref = isHome ? "#reading" : "/#reading";
  const showsHref = "/shows";
  return `      <nav aria-label="Sections">
        <a href="${listeningHref}">Listening</a>
        <a href="${readingHref}">Reading</a>
        <a href="${showsHref}"${active === "shows" ? ' aria-current="page"' : ""}>Shows</a>
      </nav>`;
};

const renderPage = ({ title, description, active, extraStyles, body }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <style>${sharedStyles}${extraStyles}
  </style>
</head>
<body>
  <main>
    <header>
      <h1><a href="/">${esc(data.name)}</a></h1>
${renderNav(active)}
    </header>
${body}
    <footer>
      <span>${esc(data.domain)}</span>
      ${data.updated ? `<span>updated ${esc(data.updated)}</span>` : ""}
    </footer>
  </main>
</body>
</html>
`;

// ---------- HOME PAGE ----------
const renderCard = ({ title, subtitle, series, cover, url }, kind) => {
  const alt = subtitle ? `${title} by ${subtitle}` : title;
  const media = cover
    ? `<img src="${esc(cover)}" alt="${esc(alt)}" loading="lazy" decoding="async">`
    : `<div class="cover-fallback"><span>${esc(title)}</span></div>`;

  const inner = `
          <div class="cover ${kind}">
            ${media}
          </div>
          <div class="meta">
            ${series ? `<div class="series">${esc(series)}</div>` : ""}
            <div class="title">${esc(title)}</div>
            ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ""}
          </div>`;

  if (url) {
    return `        <article class="card">
          <a class="card-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inner}
          </a>
        </article>`;
  }

  return `        <article class="card">${inner}
        </article>`;
};

const listeningCards = (data.listening?.items || [])
  .map((item) =>
    renderCard(
      {
        title: item.title,
        subtitle: item.artist,
        cover: item.cover,
        url: item.url,
      },
      "album"
    )
  )
  .join("\n");

const listeningNote = data.listening?.note
  ? ` <span class="note">&middot; ${esc(data.listening.note)}</span>`
  : "";

const currentBookCards = (data.reading?.current || [])
  .map((book) =>
    renderCard(
      {
        title: book.title,
        subtitle: book.author,
        series: book.series,
        cover: book.cover,
        url: book.url,
      },
      "book"
    )
  )
  .join("\n");

const recentBookCards = (data.reading?.recent || [])
  .map((book) =>
    renderCard(
      {
        title: book.title,
        subtitle: book.author,
        series: book.series,
        cover: book.cover,
        url: book.url,
      },
      "book"
    )
  )
  .join("\n");

const homeStyles = `
    .grid {
      display: grid;
      gap: 1.6rem 1.35rem;
    }

    .grid-albums {
      grid-template-columns: repeat(auto-fill, minmax(148px, 168px));
    }

    .grid-books {
      grid-template-columns: repeat(auto-fill, minmax(124px, 142px));
    }

    .card {
      display: flex;
      flex-direction: column;
    }

    .card-link {
      color: inherit;
      text-decoration: none;
      display: flex;
      flex-direction: column;
    }

    .cover {
      position: relative;
      width: 100%;
      overflow: hidden;
      background: var(--surface);
      box-shadow: var(--shadow);
      outline: 1px solid var(--ring);
      outline-offset: -1px;
      transition: transform 0.22s ease, box-shadow 0.22s ease;
    }

    .card:hover .cover {
      transform: translateY(-3px);
      box-shadow: var(--shadow-hover);
    }

    .cover.album {
      aspect-ratio: 1 / 1;
      border-radius: 8px;
    }

    .cover.book {
      aspect-ratio: 2 / 3;
      border-radius: 3px 7px 7px 3px;
    }

    .cover.book::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(
        90deg,
        rgba(255, 255, 255, 0.22) 0%,
        rgba(255, 255, 255, 0.04) 3.5%,
        rgba(0, 0, 0, 0.14) 5.5%,
        rgba(0, 0, 0, 0) 9%
      );
      pointer-events: none;
    }

    .cover img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-fallback {
      width: 100%;
      height: 100%;
      padding: 1rem;
      display: flex;
      align-items: flex-end;
      font-weight: 600;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .meta {
      margin-top: 0.7rem;
    }

    .series {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      letter-spacing: 0.02em;
      color: var(--muted);
      margin-bottom: 0.18rem;
    }

    .title {
      font-size: 0.86rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.35;
      color: var(--fg);
    }

    .subtitle {
      font-size: 0.79rem;
      color: var(--muted);
      margin-top: 0.15rem;
    }

    @media (max-width: 560px) {
      .grid-albums,
      .grid-books {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.35rem 1rem;
      }
    }
`;

const homeBody = `
    <section id="listening" aria-labelledby="listening-heading">
      <div class="section-head">
        <h2 id="listening-heading">${esc(data.listening?.label || "Listening")}${listeningNote}</h2>
      </div>
      <div class="grid grid-albums">
${listeningCards}
      </div>
    </section>

    <section id="reading" aria-labelledby="reading-heading">
      <div class="section-head">
        <h2 id="reading-heading">Reading</h2>
      </div>

      <h3>Currently reading</h3>
      <div class="grid grid-books">
${currentBookCards}
      </div>

      <h3>Recently finished</h3>
      <div class="grid grid-books">
${recentBookCards}
      </div>
    </section>
`;

const homeHtml = renderPage({
  title: data.name,
  description: `${data.name} — listening, reading, and live shows.`,
  active: "home",
  extraStyles: homeStyles,
  body: homeBody,
});

writeFileSync(resolve(root, "index.html"), homeHtml, "utf8");

// ---------- SHOWS PAGE ----------
const dmbShows = [...(data.shows?.dmb || [])].sort((a, b) =>
  (b.date || "").localeCompare(a.date || "")
);
const otherShows = [...(data.shows?.other || [])].sort((a, b) =>
  (b.date || "").localeCompare(a.date || "")
);

const dmbYears = dmbShows.map((s) => s.date?.slice(0, 4)).filter(Boolean);
const yearSpan =
  dmbYears.length >= 2
    ? `${dmbYears[dmbYears.length - 1]}–${dmbYears[0]}`
    : dmbYears[0] || "";
const dmbStates = new Set(
  dmbShows
    .map((s) => (s.location || "").split(",").pop()?.trim())
    .filter(Boolean)
);

const renderShowStub = (show, showArtist = false) => {
  const { monthDay, year } = parseDateParts(show.date);
  const metaBits = [show.location, show.opener ? `w/ ${show.opener}` : ""]
    .filter(Boolean)
    .join(" · ");

  return `        <article class="stub">
          <div class="stub-date">
            <span class="stub-md">${esc(monthDay)}</span>
            <span class="stub-year">${esc(year)}</span>
          </div>
          <div class="stub-body">
            ${showArtist && show.artist ? `<div class="stub-artist">${esc(show.artist)}</div>` : ""}
            <div class="stub-venue">${esc(show.venue)}</div>
            ${metaBits ? `<div class="stub-meta">${esc(metaBits)}</div>` : ""}
            ${show.note ? `<div class="stub-note">${esc(show.note)}</div>` : ""}
          </div>
          ${
            show.setlist
              ? `<a class="stub-link" href="${esc(show.setlist)}" target="_blank" rel="noopener noreferrer">Setlist <span aria-hidden="true">&#8599;</span></a>`
              : ""
          }
        </article>`;
};

const showsStyles = `
    .page-intro {
      color: var(--muted);
      font-size: 0.92rem;
      margin: -1.25rem 0 2.5rem;
    }

    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem 2rem;
      padding: 1rem 1.25rem;
      margin-bottom: 1.5rem;
      background: var(--surface);
      border-radius: 10px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
    }

    .stat {
      display: flex;
      align-items: baseline;
      gap: 0.45rem;
    }

    .stat-num {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 1.05rem;
      font-weight: 650;
      color: var(--fg);
    }

    .stat-label {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .stubs {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .stub {
      display: grid;
      grid-template-columns: 5.5rem minmax(0, 1fr) auto;
      align-items: center;
      gap: 0.5rem 1.25rem;
      padding: 0.95rem 1.15rem;
      background: var(--card-bg);
      border-radius: 10px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
      transition: transform 0.15s ease, outline-color 0.15s ease;
    }

    .stub:hover {
      transform: translateY(-1px);
    }

    .stub-date {
      display: flex;
      flex-direction: column;
      padding-right: 1rem;
      border-right: 1px dashed var(--rule);
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      line-height: 1.3;
    }

    .stub-md {
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }

    .stub-year {
      font-size: 1rem;
      font-weight: 650;
      color: var(--fg);
    }

    .stub-artist {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 0.1rem;
    }

    .stub-venue {
      font-size: 0.94rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: var(--fg);
    }

    .stub-meta {
      font-size: 0.82rem;
      color: var(--muted);
      margin-top: 0.15rem;
    }

    .stub-note {
      font-size: 0.78rem;
      color: var(--muted);
      font-style: italic;
      margin-top: 0.25rem;
    }

    .stub-link {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11.5px;
      letter-spacing: 0.03em;
      color: var(--fg);
      text-decoration: none;
      background: var(--pill-bg);
      padding: 0.4rem 0.7rem;
      border-radius: 999px;
      white-space: nowrap;
      transition: background 0.15s ease;
    }

    .stub-link:hover {
      background: var(--pill-hover);
    }

    @media (max-width: 600px) {
      .stub {
        grid-template-columns: 4.75rem minmax(0, 1fr);
        align-items: start;
        gap: 0.65rem 1rem;
      }

      .stub-link {
        grid-column: 2;
        justify-self: start;
      }
    }
`;

const otherSectionHtml = otherShows.length
  ? `
    <section id="other" aria-labelledby="other-heading">
      <div class="section-head">
        <h2 id="other-heading">Other Shows <span class="note">&middot; ${otherShows.length}</span></h2>
      </div>
      <div class="stubs">
${otherShows.map((s) => renderShowStub(s, true)).join("\n")}
      </div>
    </section>
`
  : "";

const showsBody = `
    <p class="page-intro">An inexhaustive log of concerts attended, pulled from overflowing ticket books and whatever stuck after tickets went digital.</p>

    <section id="dmb" aria-labelledby="dmb-heading">
      <div class="section-head">
        <h2 id="dmb-heading">Dave Matthews Band <span class="note">&middot; setlists via DMB Almanac</span></h2>
      </div>

      <div class="stats" aria-label="Dave Matthews Band summary">
        <div class="stat"><span class="stat-num">${dmbShows.length}</span><span class="stat-label">shows</span></div>
        ${yearSpan ? `<div class="stat"><span class="stat-num">${esc(yearSpan)}</span><span class="stat-label">span</span></div>` : ""}
        ${dmbStates.size ? `<div class="stat"><span class="stat-num">${dmbStates.size}</span><span class="stat-label">states</span></div>` : ""}
      </div>

      <div class="stubs">
${dmbShows.map((s) => renderShowStub(s, false)).join("\n")}
      </div>
    </section>
${otherSectionHtml}`;

const showsDir = resolve(root, "shows");
mkdirSync(showsDir, { recursive: true });
const showsHtml = renderPage({
  title: `Shows · ${data.name}`,
  description: `Concerts attended by ${data.name}, including Dave Matthews Band shows with DMB Almanac setlists.`,
  active: "shows",
  extraStyles: showsStyles,
  body: showsBody,
});

writeFileSync(resolve(showsDir, "index.html"), showsHtml, "utf8");
console.log(`Built index.html and shows/index.html (${dmbShows.length} DMB shows)`);
