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
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const parseDateParts = (isoDate = "") => {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return { month: "", day: "", year: "", dow: "", monthDay: isoDate };
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    month: MONTHS[m - 1].toUpperCase(),
    day: String(d).padStart(2, "0"),
    year: String(y),
    dow: DAYS[dt.getUTCDay()],
    monthDay: `${MONTHS[m - 1]} ${String(d).padStart(2, "0")}`,
  };
};

// Deterministic pseudo-barcode gradient per show date so every stub has unique bars
const makeBarcodeGradient = (seedStr = "") => {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const stops = [];
  let pos = 0;
  let dark = true;
  while (pos < 100) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const width = dark ? 1.6 + ((h >>> 0) % 3) * 1.1 : 1.3 + ((h >>> 0) % 3) * 0.9;
    const next = Math.min(100, +(pos + width).toFixed(1));
    stops.push(`${dark ? "currentColor" : "transparent"} ${pos}% ${next}%`);
    pos = next;
    dark = !dark;
  }
  return `linear-gradient(180deg, ${stops.join(", ")})`;
};

// Venue + era styling map for authentic physical stubs & modern digital passes
const getTicketTheme = (show) => {
  const venue = (show.venue || "").toLowerCase();
  const year = Number((show.date || "").slice(0, 4)) || 2000;
  const note = (show.note || "").toLowerCase();

  if (venue.includes("madison square garden")) {
    return {
      key: "msg-digital",
      isDigital: true,
      banner: "MADISON SQUARE GARDEN · DIGITAL PASS",
      issuer: "MSG · MOBILE ENTRY",
      serial: `MSG-${year}-${(show.date || "").slice(5).replace("-", "")}`,
    };
  }
  if (venue.includes("giants stadium")) {
    return {
      key: "giants-1998",
      isDigital: false,
      banner: "MEADOWLANDS SPORTS COMPLEX · TICKETMASTER",
      issuer: "ADMIT ONE · EST. 1998",
      serial: "NJ-060798-GS",
    };
  }
  if (venue.includes("tweeter center") && venue.includes("waterfront")) {
    return {
      key: "tweeter-camden",
      isDigital: false,
      banner: "CLEAR CHANNEL ENTERTAINMENT · TICKETMASTER",
      issuer: "CAMDEN WATERFRONT",
      serial: `NJ-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("tweeter center")) {
    return {
      key: "tweeter-mansfield",
      isDigital: false,
      banner: "CLEAR CHANNEL ENTERTAINMENT · TICKETMASTER",
      issuer: "GREAT WOODS · MANSFIELD",
      serial: `MA-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("meadows")) {
    return {
      key: "hartford-meadows",
      isDigital: false,
      banner: "CTNOW.COM MEADOWS · TICKETMASTER",
      issuer: "HARTFORD, CT · RAIN OR SHINE",
      serial: `CT-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("dodge")) {
    return {
      key: "hartford-dodge",
      isDigital: false,
      banner: "LIVE NATION · NEW ENGLAND DODGE",
      issuer: "HARTFORD, CT · ADMIT ONE",
      serial: `CT-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("cricket")) {
    return {
      key: "phoenix-cricket",
      isDigital: false,
      banner: "LIVE NATION SOUTHWEST · TICKETMASTER",
      issuer: "PHOENIX, AZ · PAVILION",
      serial: `AZ-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("comcast")) {
    return {
      key: "hartford-comcast",
      isDigital: false,
      banner: "LIVE NATION · COMCAST THEATRE",
      issuer: "HARTFORD, CT · ADMIT ONE",
      serial: `CT-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("randall") || venue.includes("caravan")) {
    return {
      key: "caravan-2011",
      isDigital: false,
      banner: "DMB CARAVAN FESTIVAL · NEW YORK CITY",
      issuer: "RANDALL'S ISLAND · PASS",
      serial: "NYC-CARAVAN-11",
    };
  }
  if (venue.includes("saratoga")) {
    return {
      key: "spac-2013",
      isDigital: false,
      banner: "SARATOGA SPA STATE PARK · LIVE NATION",
      issuer: "SPAC · ADMIT ONE",
      serial: `SPAC-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("susquehanna")) {
    return {
      key: "camden-susquehanna",
      isDigital: false,
      banner: "LIVE NATION · WATERFRONT PAVILION",
      issuer: "CAMDEN, NJ · ADMIT ONE",
      serial: `NJ-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("jones beach") && note.includes("tim reynolds")) {
    return {
      key: "jones-beach-acoustic",
      isDigital: false,
      banner: "LIVE NATION · AN EVENING WITH DAVE & TIM",
      issuer: "JONES BEACH · ACOUSTIC",
      serial: `JB-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  if (venue.includes("jones beach")) {
    return {
      key: "jones-beach",
      isDigital: false,
      banner: year <= 2016 ? "LIVE NATION · NIKON AT JONES BEACH" : "LIVE NATION · NORTHWELL AT JONES BEACH",
      issuer: "JONES BEACH STATE PARK",
      serial: `JB-${(show.date || "").replaceAll("-", "")}`,
    };
  }
  return {
    key: "classic-paper",
    isDigital: false,
    banner: "ADMIT ONE · CONCERT TICKET",
    issuer: (show.location || "LIVE").toUpperCase(),
    serial: (show.date || "000000").replaceAll("-", ""),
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

const renderTicketStub = (show, defaultArtist = "Dave Matthews Band") => {
  const { month, day, year, dow } = parseDateParts(show.date);
  const theme = getTicketTheme(show);
  const isDaveAndTim = (show.note || "").toLowerCase().includes("tim reynolds");
  const headliner = show.artist || (isDaveAndTim ? "Dave Matthews & Tim Reynolds" : defaultArtist);
  const isWarehouse = Boolean(show.warehouse);
  const barcode = makeBarcodeGradient(`${show.date}-${show.venue}`);

  const classes = [
    "ticket",
    `theme-${theme.key}`,
    theme.isDigital ? "ticket-digital" : "ticket-paper",
    isWarehouse ? "ticket-warehouse" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const leftStrip = theme.isDigital
    ? `<div class="ticket-nfc" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M6.5 8.5a6.5 6.5 0 0 1 0 7" />
              <path d="M10 6a10 10 0 0 1 0 12" />
              <path d="M13.5 3.5a13.5 13.5 0 0 1 0 17" />
            </svg>
            <span>PASS</span>
          </div>`
    : `<div class="ticket-barcode" aria-hidden="true">
            <div class="bars" style="background-image: ${barcode};"></div>
            <span class="serial">${esc(theme.serial)}</span>
          </div>`;

  const bannerText = isWarehouse ? `WAREHOUSE FAN ASSOCIATION · ${theme.issuer}` : theme.banner;

  return `        <article class="${classes}">
          ${leftStrip}
          <div class="ticket-main">
            <div class="ticket-banner">
              <span>${esc(bannerText)}</span>
              ${isWarehouse ? `<span class="wh-badge">WAREHOUSE</span>` : ""}
            </div>
            <div class="ticket-content">
              <div class="ticket-act">${esc(headliner)}</div>
              <div class="ticket-venue">${esc(show.venue)}</div>
              <div class="ticket-details">
                <span>${esc(show.location || "")}</span>
                ${show.opener ? `<span class="dot">&middot;</span><span>w/ ${esc(show.opener)}</span>` : ""}
              </div>
              ${show.note ? `<div class="ticket-note">${esc(show.note)}</div>` : ""}
            </div>
          </div>
          <div class="ticket-tear">
            <div class="tear-date">
              <span class="tear-dow">${esc(dow)}</span>
              <span class="tear-md">${esc(month)} ${esc(day)}</span>
              <span class="tear-yr">${esc(year)}</span>
            </div>
            ${
              show.setlist
                ? `<a class="tear-link" href="${esc(show.setlist)}" target="_blank" rel="noopener noreferrer">Setlist <span aria-hidden="true">&#8599;</span></a>`
                : ""
            }
          </div>
        </article>`;
};

const showsStyles = `
    .page-intro {
      color: var(--muted);
      font-size: 0.92rem;
      margin: -1.25rem 0 2.25rem;
    }

    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem 2rem;
      padding: 0.95rem 1.25rem;
      margin-bottom: 1.75rem;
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
      gap: 1.05rem;
    }

    /* ---------- BASE TICKET ---------- */
    .ticket {
      --paper: #f6f2e9;
      --paper-tear: #efe9dc;
      --ink: #191816;
      --ink-muted: #5a574f;
      --accent: #1d4ed8;
      --accent-2: #1e3a8a;
      --accent-fg: #ffffff;
      --perf: rgba(25, 24, 22, 0.22);
      --border: rgba(25, 24, 22, 0.14);

      position: relative;
      display: grid;
      grid-template-columns: 2.8rem minmax(0, 1fr) 8.4rem;
      background: var(--paper);
      color: var(--ink);
      border-radius: 6px;
      box-shadow: 0 6px 18px -10px rgba(0, 0, 0, 0.28), 0 1px 3px rgba(0, 0, 0, 0.09);
      outline: 1px solid var(--border);
      outline-offset: -1px;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }

    @media (prefers-color-scheme: dark) {
      .ticket-paper {
        filter: brightness(0.92) contrast(1.02);
        box-shadow: 0 10px 26px -10px rgba(0, 0, 0, 0.78);
      }
    }

    .ticket:hover {
      transform: translateY(-2px);
      box-shadow: 0 14px 28px -12px rgba(0, 0, 0, 0.36), 0 3px 8px rgba(0, 0, 0, 0.12);
    }

    /* Paper grain sheen */
    .ticket-paper::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 6px;
      background: linear-gradient(125deg, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 45%, rgba(0, 0, 0, 0.03) 100%);
      pointer-events: none;
    }

    /* Semicircular ticket-punch cutouts along the tear line */
    .ticket-paper .ticket-tear {
      position: relative;
    }

    .ticket-paper .ticket-tear::before,
    .ticket-paper .ticket-tear::after {
      content: "";
      position: absolute;
      left: -8px;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      background: var(--bg);
      box-shadow: inset 0 0 0 1px var(--border);
      z-index: 2;
    }

    .ticket-paper .ticket-tear::before {
      top: -8px;
    }

    .ticket-paper .ticket-tear::after {
      bottom: -8px;
    }

    /* Left barcode strip (paper tickets) */
    .ticket-barcode {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 0.65rem 0.35rem;
      border-right: 1px solid var(--perf);
      background: rgba(0, 0, 0, 0.025);
      border-radius: 6px 0 0 6px;
      color: var(--ink);
    }

    .ticket-barcode .bars {
      width: 1.35rem;
      flex: 1;
      min-height: 3.6rem;
      opacity: 0.72;
    }

    .ticket-barcode .serial {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 7.5px;
      letter-spacing: 0.09em;
      color: var(--ink-muted);
      margin-top: 0.35rem;
      display: none;
    }

    /* Main ticket face */
    .ticket-main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .ticket-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      background: linear-gradient(90deg, var(--accent), var(--accent-2));
      color: var(--accent-fg);
      padding: 0.3rem 0.9rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px;
      font-weight: 650;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .wh-badge {
      background: rgba(255, 255, 255, 0.22);
      padding: 0.08rem 0.4rem;
      border-radius: 3px;
      font-size: 8.5px;
      letter-spacing: 0.12em;
    }

    .ticket-content {
      padding: 0.7rem 0.95rem 0.8rem;
    }

    .ticket-act {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 0.12rem;
    }

    .ticket-venue {
      font-size: 1.02rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      line-height: 1.25;
      color: var(--ink);
    }

    .ticket-details {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.15rem 0.4rem;
      font-size: 0.8rem;
      color: var(--ink-muted);
      margin-top: 0.25rem;
    }

    .ticket-details .dot {
      opacity: 0.55;
    }

    .ticket-note {
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 11px;
      color: var(--ink-muted);
      margin-top: 0.35rem;
    }

    /* Right tear-off stub */
    .ticket-tear {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.55rem;
      padding: 0.75rem 0.75rem;
      background: var(--paper-tear);
      border-left: 1.5px dashed var(--perf);
      border-radius: 0 6px 6px 0;
      text-align: center;
    }

    .tear-date {
      display: flex;
      flex-direction: column;
      align-items: center;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      line-height: 1.15;
    }

    .tear-dow {
      font-size: 9.5px;
      letter-spacing: 0.12em;
      color: var(--ink-muted);
    }

    .tear-md {
      font-size: 0.86rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--ink);
      margin-top: 0.1rem;
    }

    .tear-yr {
      font-size: 1.15rem;
      font-weight: 750;
      letter-spacing: -0.02em;
      color: var(--accent);
      margin-top: 0.05rem;
    }

    .tear-link {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: var(--ink);
      text-decoration: none;
      padding: 0.32rem 0.62rem;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.06);
      border: 1px solid rgba(0, 0, 0, 0.1);
      white-space: nowrap;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .tear-link:hover {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
    }

    /* ---------- DIGITAL PASS (2023-2024 MSG) ---------- */
    .ticket-digital {
      border-radius: 14px;
      overflow: hidden;
      grid-template-columns: 3.1rem minmax(0, 1fr) 8.4rem;
      box-shadow: 0 12px 28px -12px rgba(0, 0, 0, 0.45);
    }

    .ticket-digital .ticket-nfc {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      background: rgba(255, 255, 255, 0.04);
      border-right: 1px solid var(--perf);
      color: var(--ink-muted);
      font-family: ui-monospace, "SF Mono", Menlo, monospace;
      font-size: 8.5px;
      letter-spacing: 0.12em;
    }

    .ticket-digital .ticket-tear {
      border-radius: 0;
      border-left: 1px solid var(--perf);
    }

    .ticket-digital .tear-link {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.18);
    }

    .ticket-digital .tear-link:hover {
      background: var(--accent);
      border-color: transparent;
    }

    /* ---------- WAREHOUSE FAN CLUB MODIFIER ---------- */
    .ticket-warehouse {
      outline: 2px solid #c59b27;
    }

    /* ---------- VENUE & ERA COLOR THEMES ---------- */

    /* 1998 Giants Stadium — vintage cream + Meadowlands royal blue & crimson */
    .theme-giants-1998 {
      --paper: #f6efe0;
      --paper-tear: #ede3cd;
      --accent: #183d7a;
      --accent-2: #a5242e;
    }

    /* 2003 Tweeter Center Camden — classic Ticketmaster pale ice-blue + waterfront navy */
    .theme-tweeter-camden {
      --paper: #eaf2f8;
      --paper-tear: #dde9f3;
      --accent: #0f4c81;
      --accent-2: #0077b6;
    }

    /* 2005 Tweeter Center Mansfield — Ticketmaster sky-blue + deep New England slate */
    .theme-tweeter-mansfield {
      --paper: #ecf3f7;
      --paper-tear: #dfe9f0;
      --accent: #1d3557;
      --accent-2: #3b6e8c;
    }

    /* 2004 ctnow.com Meadows (Hartford) — classic sage/cream + forest green */
    .theme-hartford-meadows {
      --paper: #eef3ec;
      --paper-tear: #e1eadf;
      --accent: #1f5137;
      --accent-2: #3b7a57;
    }

    /* 2006 & 2008 NE Dodge Music Center (Hartford) — crisp silver-cream + Dodge crimson */
    .theme-hartford-dodge {
      --paper: #f3f1ed;
      --paper-tear: #e7e3dc;
      --accent: #9e1b24;
      --accent-2: #3b1c20;
    }

    /* 2007 Cricket Pavilion (Phoenix) — warm desert sand + terracotta */
    .theme-phoenix-cricket {
      --paper: #f8efe4;
      --paper-tear: #efe1d0;
      --accent: #b84723;
      --accent-2: #d97724;
    }

    /* 2009, 2010, 2012 Comcast Theatre (Hartford) — cool light stock + Live Nation red/charcoal */
    .theme-hartford-comcast {
      --paper: #f1f2f5;
      --paper-tear: #e5e7ec;
      --accent: #c81e2b;
      --accent-2: #242936;
    }

    /* 2011 DMB Caravan (Randall's Island) — warm festival parchment + ochre/pine */
    .theme-caravan-2011 {
      --paper: #f6eedb;
      --paper-tear: #ebe0c4;
      --accent: #a65d1a;
      --accent-2: #2f5a40;
    }

    /* 2013 SPAC (Saratoga Springs) — spa cream + Saratoga forest green & brass */
    .theme-spac-2013 {
      --paper: #f2f4ec;
      --paper-tear: #e5e9dc;
      --accent: #1b4332;
      --accent-2: #8a6d29;
    }

    /* 2014 Susquehanna Bank Center (Camden) — river mist + deep teal */
    .theme-camden-susquehanna {
      --paper: #ecf4f4;
      --paper-tear: #ddeae9;
      --accent: #0f5257;
      --accent-2: #1c7278;
    }

    /* 2015, 2016, 2018, 2019 Jones Beach — sea-salt stock + Atlantic blue & boardwalk gold */
    .theme-jones-beach {
      --paper: #edf4f8;
      --paper-tear: #dfebf3;
      --accent: #0b4f71;
      --accent-2: #2a7ca3;
    }

    /* 2017 Jones Beach (Dave & Tim Acoustic) — warm sepia cream + acoustic bronze */
    .theme-jones-beach-acoustic {
      --paper: #f5efe6;
      --paper-tear: #eae0d2;
      --accent: #7c4a1d;
      --accent-2: #a86b2d;
    }

    /* 2023 & 2024 Madison Square Garden — modern dark digital pass + MSG blue/orange */
    .theme-msg-digital {
      --paper: #141a2b;
      --paper-tear: #101524;
      --ink: #f5f7fb;
      --ink-muted: #9aa7c2;
      --accent: #2563eb;
      --accent-2: #ea580c;
      --accent-fg: #ffffff;
      --perf: rgba(255, 255, 255, 0.12);
      --border: rgba(255, 255, 255, 0.14);
    }

    .theme-msg-digital .ticket-act {
      color: #93c5fd;
    }

    .theme-msg-digital .tear-yr {
      color: #fb923c;
    }

    /* ---------- MOBILE ---------- */
    @media (max-width: 620px) {
      .ticket,
      .ticket-digital {
        grid-template-columns: 1fr;
      }

      .ticket-barcode,
      .ticket-nfc {
        display: none;
      }

      .ticket-banner {
        border-radius: 6px 6px 0 0;
      }

      .ticket-digital .ticket-banner {
        border-radius: 0;
      }

      .ticket-tear {
        flex-direction: row;
        justify-content: space-between;
        border-left: 0;
        border-top: 1.5px dashed var(--perf);
        border-radius: 0 0 6px 6px;
        padding: 0.65rem 0.95rem;
      }

      .ticket-digital .ticket-tear {
        border-top: 1px solid var(--perf);
        border-radius: 0;
      }

      .ticket-paper .ticket-tear::before,
      .ticket-paper .ticket-tear::after {
        top: -8px;
        bottom: auto;
      }

      .ticket-paper .ticket-tear::before {
        left: -8px;
      }

      .ticket-paper .ticket-tear::after {
        left: auto;
        right: -8px;
      }

      .tear-date {
        flex-direction: row;
        align-items: baseline;
        gap: 0.45rem;
      }

      .tear-yr {
        font-size: 0.95rem;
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
${otherShows.map((s) => renderTicketStub(s, s.artist || "")).join("\n")}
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
${dmbShows.map((s) => renderTicketStub(s, "Dave Matthews Band")).join("\n")}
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
console.log(`Built index.html and shows/index.html (${dmbShows.length} DMB ticket stubs)`);
