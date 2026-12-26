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

const renderItem = (primary, secondary, url) => {
  const titleHtml = url
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(primary)}</a>`
    : `<span class="primary">${esc(primary)}</span>`;
  const secondaryHtml = secondary
    ? ` <span class="sep">&mdash;</span> <span class="secondary">${esc(secondary)}</span>`
    : "";
  return `        <li>${titleHtml}${secondaryHtml}</li>`;
};

const listeningItems = (data.listening?.items || [])
  .map((item) => renderItem(item.title, item.artist, item.url))
  .join("\n");

const listeningNote = data.listening?.note
  ? ` <span class="note">&middot; ${esc(data.listening.note)}</span>`
  : "";

const currentBooks = (data.reading?.current || [])
  .map((book) => renderItem(book.title, book.author, book.url))
  .join("\n");

const recentBooks = (data.reading?.recent || [])
  .map((book) => renderItem(book.title, book.author, book.url))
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
      --bg: #fafaf8;
      --fg: #181816;
      --muted: #767670;
      --rule: #e4e4de;
      --link-underline: #c6c6be;
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #111110;
        --fg: #ecece8;
        --muted: #84847c;
        --rule: #262623;
        --link-underline: #45453f;
      }
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
    }

    body {
      background: var(--bg);
      color: var(--fg);
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: 14.5px;
      line-height: 1.75;
      -webkit-font-smoothing: antialiased;
      padding: 4.5rem 1.5rem 5rem;
    }

    main {
      width: 100%;
      max-width: 36rem;
      margin: 0 auto;
    }

    header {
      margin-bottom: 3rem;
    }

    h1 {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.02em;
      margin: 0;
    }

    section {
      margin-bottom: 2.5rem;
    }

    h2 {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--muted);
      margin: 0 0 0.85rem;
    }

    h2 .note {
      font-weight: 400;
      text-transform: none;
      letter-spacing: 0;
      opacity: 0.85;
    }

    h3 {
      font-size: 12.5px;
      font-weight: 400;
      color: var(--muted);
      margin: 1.25rem 0 0.45rem;
    }

    section > h3:first-of-type {
      margin-top: 0;
    }

    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }

    li {
      margin: 0 0 0.45rem;
    }

    .sep,
    .secondary {
      color: var(--muted);
    }

    a {
      color: var(--fg);
      text-decoration: underline;
      text-decoration-color: var(--link-underline);
      text-underline-offset: 3px;
    }

    a:hover {
      text-decoration-color: var(--fg);
    }

    hr {
      border: 0;
      border-top: 1px solid var(--rule);
      margin: 3rem 0 1.25rem;
      width: 2.5rem;
    }

    footer {
      font-size: 12.5px;
      color: var(--muted);
      opacity: 0.8;
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${esc(data.name)}</h1>
    </header>

    <section aria-labelledby="listening">
      <h2 id="listening">${esc(data.listening?.label || "Listening")}${listeningNote}</h2>
      <ul>
${listeningItems}
      </ul>
    </section>

    <section aria-labelledby="reading">
      <h2 id="reading">Reading</h2>
      <h3>Currently reading</h3>
      <ul>
${currentBooks}
      </ul>
      <h3>Recently finished</h3>
      <ul>
${recentBooks}
      </ul>
    </section>

    <hr>
    <footer>${esc(data.domain)}${data.updated ? ` &middot; updated ${esc(data.updated)}` : ""}</footer>
  </main>
</body>
</html>
`;

writeFileSync(resolve(root, "index.html"), html, "utf8");
console.log("Built index.html from data.json");
