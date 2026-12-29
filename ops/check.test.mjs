import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const pages = readdirSync("dist", { recursive: true }).filter((f) =>
  f.endsWith(".html"),
);
const read = (name) => readFileSync(join("dist", name), "utf8");
const site = "https://forsakesoul.cc";
test("Public pages and local references", () => {
  for (const dir of ["", "projects/", "docs/", "blog/", "about/"])
    assert(pages.includes(dir + "index.html"));
  for (const file of pages) {
    const html = read(file);
    assert(html.includes(site + "/" + file.replace(/index.html$/, "")), file);
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      assert(
        existsSync(join("dist", url, url.endsWith("/") ? "index.html" : "")),
        file + " " + url,
      );
    }
  }
});
test("RSS is well formed and agrees with public articles", () => {
  const links = JSON.parse(
    execFileSync(
      "python3",
      [
        "-c",
        `import xml.etree.ElementTree as ET,json
print(json.dumps([item.findtext("link") for item in ET.parse("dist/rss.xml").findall("./channel/item")]))`,
      ],
      { encoding: "utf8" },
    ),
  );
  const published = readdirSync("src/posts")
    .filter((f) => f.endsWith(".md"))
    .map((f) => readFileSync("src/posts/" + f, "utf8").split("---")[1])
    .filter((meta) => /^published: true$/m.test(meta))
    .map((meta) => site + "/blog/" + meta.match(/^slug: (.+)$/m)[1] + "/");
  assert.deepEqual(links.sort(), published.sort());
  assert.deepEqual(
    pages
      .filter((f) => f.startsWith("blog/") && f !== "blog/index.html")
      .map((f) => site + "/" + f.replace(/index.html$/, ""))
      .sort(),
    published,
  );
});
