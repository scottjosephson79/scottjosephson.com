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
      --bg: #e9edf2;
      --surface: #dde3eb;
      --card-bg: #f5f7fa;
      --fg: #141820;
      --muted: #5a6473;
      --rule: #d3dbe6;
      --ring: rgba(20, 24, 32, 0.09);
      --pill-bg: rgba(20, 24, 32, 0.05);
      --pill-hover: rgba(20, 24, 32, 0.1);
      --shadow: 0 10px 28px -12px rgba(15, 23, 42, 0.24), 0 2px 6px rgba(15, 23, 42, 0.07);
      --shadow-hover: 0 18px 38px -12px rgba(15, 23, 42, 0.32), 0 4px 12px rgba(15, 23, 42, 0.09);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #121316;
        --surface: #1b1d22;
        --card-bg: #17191e;
        --fg: #f0f1f4;
        --muted: #8d94a3;
        --rule: #262930;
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
  const dmbHref = "/dmb";
  return `      <nav aria-label="Sections">
        <a href="${listeningHref}">Listening</a>
        <a href="${readingHref}">Reading</a>
        <a href="${dmbHref}"${active === "dmb" ? ' aria-current="page"' : ""}>DMB</a>
      </nav>`;
};

const renderPage = ({ title, description, path = "/", active, extraStyles, body }) => {
  const canonicalUrl = `https://${data.domain}${path}`;
  const ogImage = `https://${data.domain}/og-image.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <meta name="theme-color" content="#e9edf2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121316" media="(prefers-color-scheme: dark)">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="shortcut icon" href="/favicon.ico">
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
};

// ---------- HOME PAGE ----------
const renderCard = ({ title, subtitle, series, cover, url }, kind, eager = false) => {
  const displayTitle = kind === "book" && title.includes(":") ? title.split(":")[0].trim() : title;
  const alt = subtitle ? `${displayTitle} by ${subtitle}` : displayTitle;
  const loadAttr = eager ? 'fetchpriority="high"' : 'loading="lazy"';
  const media = cover
    ? `<img src="${esc(cover)}" alt="${esc(alt)}" ${loadAttr} decoding="async">`
    : `<div class="cover-fallback"><span>${esc(displayTitle)}</span></div>`;

  let seriesHtml = "";
  if (series) {
    const parts = series.split(/\s*·\s*/).filter(Boolean);
    seriesHtml =
      parts.length > 1
        ? `<div class="series">${parts.map((p) => `<span>${esc(p)}</span>`).join("")}</div>`
        : `<div class="series">${esc(series)}</div>`;
  }

  const titleAttr = displayTitle !== title ? ` title="${esc(title)}"` : "";

  const inner = `
          <div class="cover ${kind}">
            ${media}
          </div>
          <div class="meta">
            ${seriesHtml}
            <div class="title"${titleAttr}>${esc(displayTitle)}</div>
            ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ""}
          </div>`;

  if (url) {
    const isSpotify = url.includes("open.spotify.com");
    const targetAttrs = isSpotify ? "" : ' target="_blank" rel="noopener noreferrer"';
    return `        <article class="card">
          <a class="card-link" href="${esc(url)}"${targetAttrs}>${inner}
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
      "album",
      true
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
      "book",
      true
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
      grid-template-columns: repeat(4, minmax(0, 1fr));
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
      display: flex;
      flex-direction: column;
      gap: 0.05rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10px;
      letter-spacing: 0.02em;
      line-height: 1.35;
      color: var(--muted);
      margin-bottom: 0.25rem;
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

// ---------- DMB PAGE ----------
const dmbShows = [...(data.shows?.dmb || [])].sort((a, b) =>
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

  const listenBtn = show.audioEmbed
    ? `<button type="button" class="tear-link tear-listen" data-embed="${esc(show.audioEmbed)}" aria-expanded="false">Listen <span aria-hidden="true">&#9834;</span></button>`
    : "";

  const audioDrawer = show.audioEmbed
    ? `          <div class="audio-drawer" hidden>
            <div class="audio-drawer-head">
              <span>Fan-taped audience recording &middot; ${
                show.audioUrl
                  ? `<a href="${esc(show.audioUrl)}" target="_blank" rel="noopener noreferrer">Internet Archive &#8599;</a>`
                  : "Internet Archive"
              }</span>
              <button type="button" class="audio-close">Close &times;</button>
            </div>
            <div class="audio-frame-slot"></div>
          </div>`
    : "";

  return `        <div class="stub-item" data-venue="${esc(show.canonicalVenue || show.venue)}">
          <article class="${classes}">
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
              <div class="tear-links">
                ${
                  show.setlist
                    ? `<a class="tear-link" href="${esc(show.setlist)}" target="_blank" rel="noopener noreferrer">Setlist <span aria-hidden="true">&#8599;</span></a>`
                    : ""
                }
                ${
                  show.daveAndTimSet?.setlist
                    ? `<a class="tear-link tear-link-sub" href="${esc(show.daveAndTimSet.setlist)}" target="_blank" rel="noopener noreferrer">Dave &amp; Tim <span aria-hidden="true">&#8599;</span></a>`
                    : ""
                }
                ${listenBtn}
              </div>
            </div>
          </article>
${audioDrawer}
        </div>`;
};

const showsStyles = `
    .page-intro {
      color: var(--muted);
      font-size: 0.92rem;
      margin: -1.25rem 0 2.25rem;
      line-height: 1.65;
    }

    .page-intro a {
      color: var(--fg);
      text-decoration: underline;
      text-decoration-color: var(--rule);
      text-underline-offset: 3px;
    }

    .page-intro a:hover {
      text-decoration-color: var(--fg);
    }

    .stub-item {
      display: flex;
      flex-direction: column;
    }

    .tear-listen {
      cursor: pointer;
    }

    .tear-listen[aria-expanded="true"] {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
    }

    .audio-drawer {
      margin-top: 0.45rem;
      padding: 0.7rem 0.85rem 0.8rem;
      background: var(--card-bg);
      border-radius: 10px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
    }

    .audio-drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.6rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: var(--muted);
    }

    .audio-drawer-head a {
      color: var(--fg);
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .audio-close {
      border: 0;
      background: var(--surface);
      color: var(--fg);
      font-family: inherit;
      font-size: 11px;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      cursor: pointer;
    }

    .audio-close:hover {
      background: var(--pill-hover);
    }

    .audio-frame-slot iframe {
      display: block;
      width: 100%;
      height: 240px;
      border: 0;
      border-radius: 6px;
      background: #111;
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
    .ticket-paper {
      overflow: hidden;
    }

    .ticket-paper::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 6px;
      background: linear-gradient(125deg, rgba(255, 255, 255, 0.35) 0%, rgba(255, 255, 255, 0) 45%, rgba(0, 0, 0, 0.03) 100%);
      pointer-events: none;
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

    .tear-links {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.35rem;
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

    .tear-link-sub {
      font-size: 9.5px;
      padding: 0.24rem 0.52rem;
      opacity: 0.88;
    }

    .tear-link:hover {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
      opacity: 1;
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

      .tear-date {
        flex-direction: row;
        align-items: baseline;
        gap: 0.45rem;
      }

      .tear-yr {
        font-size: 0.95rem;
      }

      .tear-links {
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
    }

    /* ---------- SUBNAV, FOOTNOTE, VENUES & SONGS ---------- */
    .subnav {
      display: flex;
      gap: 1rem;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .subnav a {
      color: var(--muted);
      text-decoration: none;
    }

    .subnav a:hover {
      color: var(--fg);
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .footnote {
      font-size: 0.82rem;
      color: var(--muted);
      margin: 1.25rem 0 0;
      padding-left: 0.25rem;
    }

    .venue-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .venue-row {
      width: 100%;
      text-align: left;
      font: inherit;
      color: inherit;
      border: 0;
      padding: 0.8rem 1rem;
      background: var(--card-bg);
      border-radius: 9px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
      cursor: pointer;
      transition: transform 0.15s ease, outline-color 0.15s ease, background 0.15s ease;
    }

    .venue-row:hover {
      transform: translateY(-1px);
      outline-color: var(--muted);
    }

    .venue-row[aria-pressed="true"] {
      outline: 2px solid var(--fg);
      outline-offset: -2px;
      background: var(--surface);
    }

    .nowrap {
      white-space: nowrap;
    }

    .venue-filter-bar {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.55rem 0.9rem;
      margin-bottom: 1rem;
      scroll-margin-top: 1.25rem;
      background: var(--surface);
      border-radius: 8px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11.5px;
      color: var(--fg);
    }

    .venue-filter-clear {
      border: 0;
      background: var(--card-bg);
      color: var(--fg);
      font-family: inherit;
      font-size: 11px;
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      outline: 1px solid var(--ring);
      cursor: pointer;
      white-space: nowrap;
    }

    .venue-filter-clear:hover {
      background: var(--pill-hover);
    }

    .venue-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .venue-name {
      font-size: 0.92rem;
      font-weight: 600;
      color: var(--fg);
    }

    .venue-count {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      font-weight: 650;
      color: var(--fg);
      white-space: nowrap;
    }

    .venue-sub {
      font-size: 0.78rem;
      color: var(--muted);
      margin-top: 0.15rem;
    }

    .venue-years {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: var(--muted);
      margin-top: 0.25rem;
    }

    .bar-track {
      height: 5px;
      background: var(--surface);
      border-radius: 999px;
      overflow: hidden;
      margin-top: 0.55rem;
    }

    .bar-fill {
      height: 100%;
      background: var(--fg);
      opacity: 0.65;
      border-radius: 999px;
    }

    .song-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1.1rem;
    }

    .song-search {
      flex: 1 1 13rem;
      max-width: 20rem;
      padding: 0.45rem 0.75rem;
      border-radius: 8px;
      border: 1px solid var(--ring);
      background: var(--card-bg);
      color: var(--fg);
      font-family: inherit;
      font-size: 0.85rem;
      outline: none;
    }

    .song-search:focus {
      border-color: var(--muted);
    }

    .sort-group {
      display: inline-flex;
      background: var(--surface);
      padding: 0.2rem;
      border-radius: 8px;
      outline: 1px solid var(--ring);
      outline-offset: -1px;
    }

    .sort-btn {
      border: 0;
      background: transparent;
      color: var(--muted);
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      letter-spacing: 0.04em;
      padding: 0.3rem 0.65rem;
      border-radius: 6px;
      cursor: pointer;
    }

    .sort-btn[aria-pressed="true"] {
      background: var(--card-bg);
      color: var(--fg);
      font-weight: 600;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    }

    .song-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.45rem 1.25rem;
    }

    .song-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0.65rem;
      border-bottom: 1px solid var(--rule);
    }

    .song-info {
      min-width: 0;
    }

    .song-title {
      font-size: 0.86rem;
      font-weight: 500;
      color: var(--fg);
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }

    .dt-tag {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px;
      letter-spacing: 0.04em;
      color: var(--muted);
      background: var(--surface);
      padding: 0.05rem 0.35rem;
      border-radius: 4px;
    }

    .song-years {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      line-height: 1.45;
      color: var(--muted);
      margin-top: 0.15rem;
    }

    .song-count {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      font-weight: 650;
      color: var(--fg);
      background: var(--surface);
      padding: 0.15rem 0.48rem;
      border-radius: 999px;
      min-width: 2.1rem;
      text-align: center;
    }

    .song-empty {
      grid-column: 1 / -1;
      color: var(--muted);
      font-size: 0.85rem;
      padding: 0.75rem 0;
      display: none;
    }

    .song-more-wrap {
      margin-top: 1.1rem;
      display: flex;
      justify-content: center;
    }

    .song-more-btn {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11.5px;
      letter-spacing: 0.04em;
      color: var(--fg);
      background: var(--surface);
      border: 1px solid var(--ring);
      padding: 0.48rem 1rem;
      border-radius: 999px;
      cursor: pointer;
      transition: background 0.15s ease;
    }

    .song-more-btn:hover {
      background: var(--pill-hover);
    }

    @media (max-width: 640px) {
      .song-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 560px) {
      .stats {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem 1rem;
      }
    }
`;

// Compute merged venue stats (combining renamed venues via canonicalVenue)
const venueMap = new Map();
for (const show of dmbShows) {
  const key = show.canonicalVenue || show.venue;
  const existing = venueMap.get(key);
  if (existing) {
    existing.count += 1;
    existing.names.add(show.venue);
    existing.years.push(show.date.slice(0, 4));
  } else {
    venueMap.set(key, {
      name: key,
      location: show.location || "",
      count: 1,
      names: new Set([show.venue]),
      years: [show.date.slice(0, 4)],
    });
  }
}
const venueStats = [...venueMap.values()].sort(
  (a, b) => b.count - a.count || a.name.localeCompare(b.name)
);
const maxVenueCount = venueStats[0]?.count || 1;

// Compute song frequency across all DMB + Dave & Tim sets
const songMap = new Map();
let totalPlays = 0;
let totalSets = 0;
let dtSets = 0;

for (const show of dmbShows) {
  const yr = (show.date || "").slice(0, 4);
  const isShowDT = (show.note || "").toLowerCase().includes("tim reynolds");

  if (show.songs?.length) {
    totalSets += 1;
    if (isShowDT) dtSets += 1;
    for (const title of show.songs) {
      totalPlays += 1;
      const entry = songMap.get(title) || { title, count: 0, years: [], hasDT: false };
      entry.count += 1;
      entry.years.push(isShowDT ? `${yr} (D&T)` : yr);
      if (isShowDT) entry.hasDT = true;
      songMap.set(title, entry);
    }
  }

  if (show.daveAndTimSet?.songs?.length) {
    totalSets += 1;
    dtSets += 1;
    for (const title of show.daveAndTimSet.songs) {
      totalPlays += 1;
      const entry = songMap.get(title) || { title, count: 0, years: [], hasDT: false };
      entry.count += 1;
      entry.years.push(`${yr} (D&T)`);
      entry.hasDT = true;
      songMap.set(title, entry);
    }
  }
}

const songStats = [...songMap.values()].sort(
  (a, b) => b.count - a.count || a.title.localeCompare(b.title)
);

const venueRowsHtml = venueStats
  .map((v) => {
    const pct = Math.round((v.count / maxVenueCount) * 100);
    const aliasList = [...v.names].filter((n) => n !== v.name);
    const subBits = [v.location];
    if (aliasList.length) {
      subBits.push(`also billed as ${aliasList.join(", ")}`);
    }
    const yearsStr = [...v.years].sort().join(", ");
    return `        <button type="button" class="venue-row" data-venue="${esc(v.name)}" aria-pressed="false">
          <div class="venue-top">
            <span class="venue-name">${esc(v.name)}</span>
            <span class="venue-count">${v.count} ${v.count === 1 ? "show" : "shows"}</span>
          </div>
          <div class="venue-sub">${esc(subBits.join(" · "))}</div>
          <div class="venue-years">${esc(yearsStr)}</div>
          <div class="bar-track"><div class="bar-fill" style="width: ${pct}%"></div></div>
        </button>`;
  })
  .join("\n");

const songRowsHtml = songStats
  .map((s) => {
    const yearsStr = [...s.years].reverse().join(", ");
    return `        <div class="song-row" data-title="${esc(s.title.toLowerCase())}" data-count="${s.count}" data-alpha="${esc(s.title.toLowerCase())}">
          <div class="song-info">
            <div class="song-title"><span>${esc(s.title)}</span>${s.hasDT ? '<span class="dt-tag" title="Includes Dave &amp; Tim performance">D&amp;T</span>' : ""}</div>
            <div class="song-years" title="${esc(yearsStr)}">${esc(yearsStr)}</div>
          </div>
          <span class="song-count">${s.count}&times;</span>
        </div>`;
  })
  .join("\n");

const dmbFootnoteHtml = data.shows?.dmbFootnote
  ? `      <p class="footnote">* ${esc(data.shows.dmbFootnote)}</p>`
  : "";

const dmbBody = `
    <p class="page-intro">Every Dave Matthews Band show I&rsquo;ve attended&mdash;pulled from overflowing ticket books and whatever stuck after tickets went digital. Setlists via <a href="https://dmbalmanac.com/" target="_blank" rel="noopener noreferrer">DMB Almanac</a> &middot; 24/7 fan-taped audio via <a href="https://antsmarching.org/radio/" target="_blank" rel="noopener noreferrer">Ants Radio &#8599;</a>.</p>

    <section id="dmb" aria-labelledby="dmb-heading">
      <div class="section-head">
        <h2 id="dmb-heading">Dave Matthews Band <span class="note">&middot; setlists via <span class="nowrap">DMB Almanac</span></span></h2>
        <div class="subnav">
          <a href="#stubs">Stubs</a>
          <a href="#venues">Venues</a>
          <a href="#songs">Songs</a>
        </div>
      </div>

      <div class="stats" aria-label="Dave Matthews Band summary">
        <div class="stat"><span class="stat-num">${dmbShows.length}</span><span class="stat-label">shows</span></div>
        ${yearSpan ? `<div class="stat"><span class="stat-num">${esc(yearSpan)}</span><span class="stat-label">span</span></div>` : ""}
        <div class="stat"><span class="stat-num">${venueStats.length}</span><span class="stat-label">venues</span></div>
        ${dmbStates.size ? `<div class="stat"><span class="stat-num">${dmbStates.size}</span><span class="stat-label">states</span></div>` : ""}
        ${songStats.length ? `<div class="stat"><span class="stat-num">${songStats.length}</span><span class="stat-label">unique songs</span></div>` : ""}
        ${totalPlays ? `<div class="stat"><span class="stat-num">${totalPlays}</span><span class="stat-label">total plays</span></div>` : ""}
      </div>

      <div id="venue-filter-bar" class="venue-filter-bar" role="status" aria-live="polite">
        <span id="venue-filter-label"></span>
        <button id="venue-filter-clear" type="button" class="venue-filter-clear">Show all ${dmbShows.length} &times;</button>
      </div>

      <div id="stubs" class="stubs">
${dmbShows.map((s) => renderTicketStub(s, "Dave Matthews Band")).join("\n")}
      </div>
${dmbFootnoteHtml}
    </section>

    <section id="venues" aria-labelledby="venues-heading">
      <div class="section-head">
        <h2 id="venues-heading">Venues <span class="note">&middot; ${venueStats.length} physical venues (click to filter)</span></h2>
      </div>
      <div class="venue-list">
${venueRowsHtml}
      </div>
    </section>

    <section id="songs" aria-labelledby="songs-heading">
      <div class="section-head">
        <h2 id="songs-heading">Songs Heard Live <span class="note">&middot; ${songStats.length} unique across ${totalSets} sets (${totalSets - dtSets} DMB + ${dtSets} Dave &amp; Tim)</span></h2>
      </div>
      <div class="song-controls">
        <input id="song-filter" class="song-search" type="search" placeholder="Filter ${songStats.length} songs..." aria-label="Filter songs">
        <div class="sort-group" role="group" aria-label="Sort songs">
          <button type="button" class="sort-btn" data-sort="count" aria-pressed="true">Most played</button>
          <button type="button" class="sort-btn" data-sort="alpha" aria-pressed="false">A&ndash;Z</button>
        </div>
      </div>
      <div id="song-grid" class="song-grid">
${songRowsHtml}
        <div id="song-empty" class="song-empty">No matching songs.</div>
      </div>
      <div id="song-more-wrap" class="song-more-wrap">
        <button id="song-more-btn" type="button" class="song-more-btn">Show all ${songStats.length} songs</button>
      </div>
    </section>

    <script>
      (() => {
        const grid = document.getElementById("song-grid");
        const input = document.getElementById("song-filter");
        const empty = document.getElementById("song-empty");
        const moreWrap = document.getElementById("song-more-wrap");
        const moreBtn = document.getElementById("song-more-btn");
        const buttons = document.querySelectorAll(".sort-btn");
        if (grid && input) {
          const rows = Array.from(grid.querySelectorAll(".song-row"));
          const INITIAL_LIMIT = 20;
          let expanded = false;

          const renderRows = () => {
            const q = input.value.trim().toLowerCase();
            const filtering = q.length > 0;
            let matched = 0;

            for (const row of rows) {
              const match = !filtering || row.dataset.title.includes(q);
              if (match) {
                matched++;
                const show = filtering || expanded || matched <= INITIAL_LIMIT;
                row.style.display = show ? "" : "none";
              } else {
                row.style.display = "none";
              }
            }

            empty.style.display = matched ? "none" : "block";
            if (moreWrap && moreBtn) {
              const needToggle = !filtering && rows.length > INITIAL_LIMIT;
              moreWrap.style.display = needToggle ? "flex" : "none";
              moreBtn.textContent = expanded
                ? "Show top " + INITIAL_LIMIT
                : "Show all " + rows.length + " songs";
            }
          };

          const applySort = (mode) => {
            rows.sort((a, b) => {
              if (mode === "alpha") {
                return a.dataset.alpha.localeCompare(b.dataset.alpha);
              }
              return Number(b.dataset.count) - Number(a.dataset.count) || a.dataset.alpha.localeCompare(b.dataset.alpha);
            });
            for (const row of rows) grid.insertBefore(row, empty);
            for (const btn of buttons) {
              btn.setAttribute("aria-pressed", String(btn.dataset.sort === mode));
            }
            if (mode === "alpha") expanded = true;
            renderRows();
          };

          input.addEventListener("input", renderRows);
          for (const btn of buttons) {
            btn.addEventListener("click", () => applySort(btn.dataset.sort));
          }
          if (moreBtn) {
            moreBtn.addEventListener("click", () => {
              expanded = !expanded;
              renderRows();
            });
          }

          renderRows();
        }

        // Venue tile filter
        const venueButtons = Array.from(document.querySelectorAll(".venue-row[data-venue]"));
        const stubsContainer = document.getElementById("stubs");
        const stubs = stubsContainer ? Array.from(stubsContainer.querySelectorAll(".stub-item[data-venue]")) : [];
        const filterBar = document.getElementById("venue-filter-bar");
        const filterLabel = document.getElementById("venue-filter-label");
        const clearBtn = document.getElementById("venue-filter-clear");
        let activeVenue = null;

        const applyVenueFilter = (venue, scrollToStubs = false) => {
          activeVenue = activeVenue === venue ? null : venue;
          let count = 0;
          for (const stub of stubs) {
            const match = !activeVenue || stub.dataset.venue === activeVenue;
            stub.style.display = match ? "" : "none";
            if (match) count++;
          }
          for (const btn of venueButtons) {
            btn.setAttribute("aria-pressed", String(btn.dataset.venue === activeVenue));
          }
          if (filterBar && filterLabel) {
            if (activeVenue) {
              filterLabel.textContent = "Showing " + count + (count === 1 ? " show" : " shows") + " at " + activeVenue;
              filterBar.style.display = "flex";
              if (scrollToStubs) {
                filterBar.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            } else {
              filterBar.style.display = "none";
            }
          }
        };

        for (const btn of venueButtons) {
          btn.addEventListener("click", () => applyVenueFilter(btn.dataset.venue, true));
        }
        if (clearBtn) {
          clearBtn.addEventListener("click", () => applyVenueFilter(null, false));
        }

        // Lazy-loaded Internet Archive audio player drawer
        for (const item of stubs) {
          const listenBtn = item.querySelector(".tear-listen");
          const drawer = item.querySelector(".audio-drawer");
          const slot = item.querySelector(".audio-frame-slot");
          const closeBtn = item.querySelector(".audio-close");
          if (!listenBtn || !drawer || !slot) continue;

          const setOpen = (open) => {
            listenBtn.setAttribute("aria-expanded", String(open));
            drawer.hidden = !open;
            if (open && !slot.firstChild) {
              const iframe = document.createElement("iframe");
              iframe.src = listenBtn.dataset.embed;
              iframe.title = "Internet Archive audio player";
              iframe.allow = "autoplay";
              iframe.allowFullscreen = true;
              slot.appendChild(iframe);
            } else if (!open) {
              slot.replaceChildren();
            }
          };

          listenBtn.addEventListener("click", () => setOpen(drawer.hidden));
          if (closeBtn) {
            closeBtn.addEventListener("click", () => setOpen(false));
          }
        }
      })();
    </script>`;

const dmbDir = resolve(root, "dmb");
mkdirSync(dmbDir, { recursive: true });
const dmbHtml = renderPage({
  title: `DMB · ${data.name}`,
  description: `${dmbShows.length} Dave Matthews Band shows (${yearSpan}) with setlists, venues, and ${songStats.length} unique songs heard live.`,
  path: "/dmb",
  active: "dmb",
  extraStyles: showsStyles,
  body: dmbBody,
});
writeFileSync(resolve(dmbDir, "index.html"), dmbHtml, "utf8");

// Keep /shows redirecting cleanly to /dmb so old links never 404
const showsDir = resolve(root, "shows");
mkdirSync(showsDir, { recursive: true });
const showsRedirectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Redirecting to DMB Shows…</title>
  <link rel="canonical" href="https://${esc(data.domain)}/dmb">
  <meta http-equiv="refresh" content="0; url=/dmb">
</head>
<body>
  <p>Moved to <a href="/dmb">/dmb</a>.</p>
</body>
</html>
`;
writeFileSync(resolve(showsDir, "index.html"), showsRedirectHtml, "utf8");

// ---------- 404 PAGE ----------
const notFoundStyles = `
    .nf {
      padding: 3rem 0 2rem;
    }

    .nf-code {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--muted);
      margin: 0 0 0.75rem;
    }

    .nf-msg {
      font-size: 1.05rem;
      color: var(--fg);
      margin: 0 0 1.5rem;
    }

    .nf-links {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .nf-btn {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: var(--fg);
      text-decoration: none;
      padding: 0.45rem 0.9rem;
      border-radius: 999px;
      background: var(--surface);
      outline: 1px solid var(--ring);
      transition: background 0.15s ease;
    }

    .nf-btn:hover {
      background: var(--pill-hover);
    }
`;

const notFoundHtml = renderPage({
  title: `404 · ${data.name}`,
  description: `Page not found on ${data.domain}.`,
  path: "/404.html",
  active: "none",
  extraStyles: notFoundStyles,
  body: `
    <section class="nf">
      <p class="nf-code">404</p>
      <p class="nf-msg">Nothing at this address.</p>
      <div class="nf-links">
        <a class="nf-btn" href="/">Back home</a>
        <a class="nf-btn" href="/dmb">View DMB shows</a>
      </div>
    </section>
`,
});

writeFileSync(resolve(root, "404.html"), notFoundHtml, "utf8");
console.log(`Built index.html, dmb/index.html (${dmbShows.length} DMB ticket stubs), shows/index.html (redirect), and 404.html`);
