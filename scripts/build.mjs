import { readFileSync, writeFileSync } from "node:fs";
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

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Scott Josephson</title>
  <meta name="description" content="Scott Josephson — listening and reading.">
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f7f6f2;
      --surface: #efede6;
      --fg: #151513;
      --muted: #6c6b65;
      --rule: #e4e2da;
      --ring: rgba(0, 0, 0, 0.08);
      --shadow: 0 10px 28px -12px rgba(0, 0, 0, 0.22), 0 2px 6px rgba(0, 0, 0, 0.06);
      --shadow-hover: 0 18px 38px -12px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.08);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f0f0e;
        --surface: #1b1b19;
        --fg: #f1f0ea;
        --muted: #8e8d84;
        --rule: #242420;
        --ring: rgba(255, 255, 255, 0.1);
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
      max-width: 54rem;
      margin: 0 auto;
    }

    header {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.75rem 1.5rem;
      padding-bottom: 1.75rem;
      margin-bottom: 3rem;
      border-bottom: 1px solid var(--rule);
    }

    h1 {
      font-size: 1.5rem;
      font-weight: 650;
      letter-spacing: -0.025em;
      margin: 0;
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

    nav a:hover {
      color: var(--fg);
    }

    section {
      margin-bottom: 4rem;
    }

    .section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 1.5rem;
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
      font-size: 0.9rem;
      font-weight: 500;
      color: var(--muted);
      margin: 2.5rem 0 1.15rem;
    }

    section > h3:first-of-type {
      margin-top: 0;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 2rem 1.75rem;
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
      transform: translateY(-4px);
      box-shadow: var(--shadow-hover);
    }

    .cover.album {
      aspect-ratio: 1 / 1;
      border-radius: 10px;
    }

    .cover.book {
      aspect-ratio: 2 / 3;
      border-radius: 4px 8px 8px 4px;
    }

    /* Subtle physical book spine highlight */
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
      padding: 1.25rem;
      display: flex;
      align-items: flex-end;
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--muted);
    }

    .meta {
      margin-top: 0.85rem;
    }

    .series {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      letter-spacing: 0.03em;
      color: var(--muted);
      margin-bottom: 0.2rem;
    }

    .title {
      font-size: 0.95rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.35;
      color: var(--fg);
    }

    .subtitle {
      font-size: 0.85rem;
      color: var(--muted);
      margin-top: 0.2rem;
    }

    footer {
      margin-top: 4.5rem;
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

    @media (max-width: 700px) {
      body {
        padding: 2.5rem 1.25rem 3.5rem;
      }

      .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.5rem 1.15rem;
      }
    }

    @media (max-width: 420px) {
      .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.25rem 0.9rem;
      }

      .title {
        font-size: 0.88rem;
      }

      .subtitle {
        font-size: 0.8rem;
      }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${esc(data.name)}</h1>
      <nav aria-label="Sections">
        <a href="#listening">Listening</a>
        <a href="#reading">Reading</a>
      </nav>
    </header>

    <section id="listening" aria-labelledby="listening-heading">
      <div class="section-head">
        <h2 id="listening-heading">${esc(data.listening?.label || "Listening")}${listeningNote}</h2>
      </div>
      <div class="grid">
${listeningCards}
      </div>
    </section>

    <section id="reading" aria-labelledby="reading-heading">
      <div class="section-head">
        <h2 id="reading-heading">Reading</h2>
      </div>

      <h3>Currently reading</h3>
      <div class="grid">
${currentBookCards}
      </div>

      <h3>Recently finished</h3>
      <div class="grid">
${recentBookCards}
      </div>
    </section>

    <footer>
      <span>${esc(data.domain)}</span>
      ${data.updated ? `<span>updated ${esc(data.updated)}</span>` : ""}
    </footer>
  </main>
</body>
</html>
`;

writeFileSync(resolve(root, "index.html"), html, "utf8");
console.log("Built visual index.html from data.json");
