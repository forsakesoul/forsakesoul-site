import {products} from "../products.js";
import { posts, translations } from "../data.js";
import { sitemap } from "../../ops/discovery.mjs";
export function GET({ site }) {
  const paths = [
    "/",
    "/projects/",
    "/docs/",
    "/downloads/",
    "/blog/",
    "/about/", "/now/", "/uses/", "/changelog/",
    "/en/projects/", "/en/downloads/", "/en/docs/", "/en/about/",
    "/en/", ...products.map(p=>"/en/"+p.slug+"/"), "/privacy/", "/notes/", "/lab/", "/open/",
    ...products.flatMap(p=>p.documents.map(d=>d.url)),
    ...posts.map((p) => "/blog/" + p.slug + "/"),
    "/en/blog/", ...[...translations.keys()].map((slug) => "/en/blog/" + slug + "/"),
  ];
  return new Response(sitemap(site, paths), {
    headers: { "Content-Type": "application/xml" },
  });
}
