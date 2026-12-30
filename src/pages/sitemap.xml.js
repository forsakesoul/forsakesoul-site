import { posts } from "../data.js";
import { sitemap } from "../../ops/discovery.mjs";
export function GET({ site }) {
  const paths = [
    "/",
    "/projects/",
    "/docs/",
    "/downloads/",
    "/blog/",
    "/about/", "/now/", "/uses/", "/changelog/",
    "/privacy/",
    ...posts.map((p) => "/blog/" + p.slug + "/"),
  ];
  return new Response(sitemap(site, paths), {
    headers: { "Content-Type": "application/xml" },
  });
}
