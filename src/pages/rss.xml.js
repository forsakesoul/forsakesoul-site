import { posts } from "../data.js";
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function GET({ site }) {
  const items = posts.map((p) => {
    const url = new URL("/blog/" + p.slug + "/", site);
    return `<item><title>${escape(p.title)}</title><link>${url}</link><guid>${url}</guid><description>${escape(p.description)}</description><pubDate>${new Date(p.date).toUTCString()}</pubDate></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Forsakesoul</title><link>${site}</link><description>独立开发与技术写作</description>${items.join("")}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml" } },
  );
}
