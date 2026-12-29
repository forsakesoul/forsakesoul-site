import { robots } from "../../ops/discovery.mjs";
export function GET({ site }) {
  return new Response(robots(site), {
    headers: { "Content-Type": "text/plain" },
  });
}
