import {createHash} from 'node:crypto';
export const copy={
 palmhelm:['Follow Mac coding sessions and review requests from your iPhone.','Requires macOS 15 or newer on Apple silicon. Install both apps, pair by scanning the code and compare the fingerprints. Start with read-only access. Enable control and the appropriate engine hooks only when needed.'],
 nakama:['Coordinate an Owner, Workers and Advisors across a coding project.','Extract the archive for your Mac. Herdr 0.9.3+: run herdr plugin link "/path/to/plugin" --enabled. Rex: put bin/nakama on your PATH and load rex/nakama.lua from ~/.config/rex/init.lua. Orca preview: run nakama up in an Orca terminal; Claude Code and Codex only, without restart recovery.'],
 routecheck:['Compare app routing rules, DNS choices and the observed network exit.','Requires macOS 13 or later. Open the disk image and drag the app to Applications. Compare the same destination for each process before authorizing a network check.'],
 probelet:['Track a watchlist, holdings and price alerts from the menu bar or system tray, and keep a daily review as local Markdown files. Sign in if you want to sync the watchlist between computers by hand.','Requires macOS 13+ or Windows 10/11 x64. Drag Pulse.app to Applications or extract the ZIP and run Pulse.exe. The app displays as Probelet. Use Ctrl+Option+M on Mac or Ctrl+Alt+M on Windows to switch to a service monitor.'],
 skills:['Find reusable skills for Claude Code and Codex.','Check the source, licence and permissions before installing. The installer requires Git, Node.js and access to GitHub.']
};
// For the cards on the home page: label, platform, picture.
export const cards={
 palmhelm:['Remote approvals','macOS 15+ · Apple silicon · iPhone','One approval request in a Mac terminal and on an iPhone, interface in Chinese'],
 nakama:['Agent teams','Herdr · Rex · Orca preview','Nakama roles: O1 plans at a whiteboard, W1 and W2 code separately, A1 checks with a magnifying glass'],
 routecheck:['Network diagnostics','macOS','RouteCheck with its list of apps, route map and check results, interface in Chinese'],
 probelet:['Market watch','macOS · Windows','Probelet with a watchlist, an intraday chart and holdings, interface in Chinese'],
 skills:['Toolkit','Codex · Claude Code','A toolbox, a film reel and a magnifying glass on a sea chart']
};
// Both home pages use the same names, so switching the language keeps the place.
export const homeSections=['products','workflow','latest'].map(id=>[id,id]);

// Names the Chinese text a translation was made from. Being featured or getting a cover does not make it outdated.
export const fingerprint=({title,tag,description},markdown)=>createHash('sha256')
 .update(JSON.stringify([title,tag,description,markdown.replace(/^---\r?\n[\s\S]*?\n---\r?\n/,'').replaceAll('\r\n','\n').trim()])).digest('hex');
// Pairs each English heading with the Chinese one it was written for. One that is gone or ambiguous has no partner.
export function pair(chinese,english,titles){
 const deep=h=>h.depth===2||h.depth===3;
 const from=chinese.filter(deep),to=english.filter(deep);
 if(!Array.isArray(titles)||titles.length!==to.length)return [];
 return to.flatMap((h,i)=>{
  const same=from.filter(x=>x.text===titles[i]);
  return same.length===1&&same[0].depth===h.depth?[[same[0].slug,h.slug]]:[];
 });
}
