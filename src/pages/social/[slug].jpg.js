import sharp from 'sharp';
import {posts} from '../../data.js';
import {products} from '../../products.js';
import {join} from 'node:path';
export function getStaticPaths(){
 return posts.map(({slug,date,cover})=>({params:{slug},props:{date,cover}}));
}
export async function GET({params:{slug},props:{date,cover}}){
 const product=products.find(p=>p.article===slug);
 const media={palmhelm:'palmhelm.jpg',skills:'skills-noflag.jpg',nakama:'feature-roles.jpg',routecheck:'routecheck.png'};
 const source=cover&&/^\/post-images\/[a-z0-9-]+\.webp$/.test(cover)?join('public',cover):media[slug]?join('src/media',media[slug]):'public/stack.svg';
 const image=await sharp(source).resize(540,450,{fit:'contain',background:'#ffffff'}).png().toBuffer();
 const words=(product?.name||slug.replaceAll('-',' ')).slice(0,34);
 const label=words.match(/.{1,12}/g).slice(0,3).map((line,i)=>`<text x="78" y="${254+i*68}" font-size="60" font-weight="bold">${line}</text>`).join('');
 const bg=Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
 <rect width="1200" height="630" fill="#f2f0e9"/><rect x="32" y="32" width="1136" height="566" rx="32" fill="white"/>
 <g font-family="sans-serif" fill="#202936"><circle cx="90" cy="115" r="13" fill="#b04434"/><text x="120" y="125" font-size="30">Forsakesoul</text>
 ${label}<text x="78" y="499" fill="#b04434" font-size="25">FIELD NOTES  /  ${date}</text>
 <text x="78" y="545" font-size="20">forsakesoul.cc/blog/${slug.slice(0,22)}</text></g></svg>`);
 const bytes=await sharp(bg).composite([{input:image,left:590,top:90}]).jpeg({quality:88}).toBuffer();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/jpeg'}});
}
