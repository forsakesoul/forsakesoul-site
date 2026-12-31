import { products } from '../products.js';

export function GET() {
  return Response.json(Object.fromEntries(products.map(
    ({slug,version,published,updates,skills,updated}) =>
      [slug,{version,published,updates:updates.map(({body,...rest})=>rest),skills,updated}]
  )));
}
