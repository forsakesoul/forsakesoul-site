// English for the product pages. Lists run parallel to the Chinese ones in products.js, Trial.astro and Showcase.astro.
// guides: label, address, and whether the page is in Chinese.
export const english={
 palmhelm:{
  heading:'The job keeps running while you step away',
  steps:[
   ['Connect your own Mac','Put the Mac and the iPhone on the same Wi-Fi or Tailscale network. Open the pairing window on the Mac, scan the code and compare the short certificate fingerprints on both devices.'],
   ['Start read-only','New devices are read-only. Open a Herdr session, or a Claude Code or Codex session in Rex, and make sure the phone shows the latest message before you grant control.'],
   ['Approve when you need to','To act from the phone, set the device to "Can control" and turn on the approval hook for the engine you use. Read the full scope first when a request deletes files or publishes something.']
  ],
  trial:['Would you approve this request?',['Check the scope','Allow once','Deny'],[
   'It only asks to run npm test. Look at the project path and the script, and confirm where the request came from before you decide.',
   'This one test run is allowed. The next request needs its own approval.',
   'The task pauses. You can ask the assistant which files the test would change.'
  ]],
  gallery:[
   ['Read on the go','Open a session in Herdr, or run Claude Code or Codex in Rex. Read the conversation on your iPhone and long press to copy a passage.'],
   ['Choose when to send','Send after the current task finishes, or insert an extra request right away. The message ledger on the Mac records queued and delivered messages.'],
   ['See approvals on the lock screen','Open a request and check its scope. The status updates when it is approved elsewhere. The optional Feishu channel passes through Feishu, and iPhone notifications are delivered by Apple.']
  ],
  start:[
   '1. On your Mac, install Herdr and start Claude Code, Codex or another agent in one of its panes. With Rex, start Claude Code or Codex in Rex itself.',
   '2. Download, install and open the Mac app. With Rex, also turn on your agent in Settings › Engine › Approval hook. For Codex, run /hooks inside it and trust Palmhelm\'s hook. Then send a message in the session so that it shows up in Palmhelm.',
   '3. In Settings › Connection and devices, turn on "Direct https", tick the local network or Tailscale address, then click "Restart now".',
   '4. Open "Pair new device" from the main window or the menu bar. On the iPhone, open Palmhelm → Settings → Scan to add a Mac, scan the code, check that the short certificate fingerprints match, then tap "Pair this Mac". Both devices must be on the same Wi-Fi or the same Tailscale network.',
   '5. Your first session appears on the Helm tab of the iPhone.',
   '6. To send messages or approve, change this phone from "Read-only" to "Can control" in the device table of the "Pair new device" window.',
   '7. To approve from the phone, also turn on your agent in Settings › Engine › Approval hook. For Codex, run /hooks inside it and trust Palmhelm\'s hook.'
  ],
  guides:[['README and quick start','https://github.com/forsakesoul/palmhelm/blob/main/README.md'],['Handoff skill','/docs/palmhelm/handoff/'],['Privacy policy','/docs/palmhelm/privacy/']]
 },
 nakama:{
  heading:'One project, three clear roles',
  steps:[
   ['The Owner sets the goal','Start from a result you can check. If you add an RSS feed, for example, readers should find its address on the home page and get from each entry back to the article.'],
   ['Workers implement it','Let one Worker finish a small task from start to end. Add members when there is separate work for them, and agree beforehand on the files each one handles.'],
   ['An Advisor reviews independently','Have the Advisor check the changes and the test results and point out what is missing. The Owner weighs the risks and decides whether to deliver.']
  ],
  trial:['Deliver an RSS feed',['Owner · Plan','Worker · Build','Advisor · Review'],[
   'Goal: include published articles only, and let feed readers discover the feed from the home page.',
   'Generate the XML from published articles, escape the titles, sort by date and add the feed link.',
   'Compare the feed with the article list, parse the XML, check every link and confirm that no draft appears.'
  ]],
  gallery:[
   ['Create the team','Herdr 0.9.3+: install the plugin and press prefix+u. Rex: unpack the release, load nakama.lua and bind shift+cmd+u as the README shows. Orca preview: run nakama up; Codex and Claude Code only, without restart recovery.'],
   ['Hand off to the Owner','Write the RSS request in task.md, configure an engine for each role, then run nakama up --roles oaw --handoff ./task.md. A Worker builds the feed and an Advisor checks the links independently.'],
   ['Pick up after a restart','Run the read-only preflight, check the project and the sessions, then rebind. On Rex, nakama rebind --all restores teams one by one. The Owner checks the article count, dates and links at the end.']
  ],
  start:[
   '1. Create the team. In a Herdr pane, go to your project folder, press prefix+u to open the team panel, then press m. Choose an engine for each role and the number of Workers and Advisors. Press Return to accept the defaults, or choose none if you do not need an Advisor.',
   '2. Initialize it. The plugin opens a pane for every member in the current tab and starts its agent. Wait until all agents are up, deal with any permission prompts, then press prefix+i. Each member receives its role and the rules for working together.',
   '3. Hand over the task. Tell the Owner what you need and how you will accept it. The Owner assigns the work, checks what comes back and asks an Advisor for a review when needed.',
   'Pane labels show member numbers such as O1, W1 and A1. Use them to say who should be replaced. To see the state of the team, run herdr plugin action invoke status --plugin forsakesoul.nakama.',
   'Run nakama in a terminal to open the team panel, or use "Nakama: teams" in the Rex command palette. It groups all teams on this machine by state. Press Return to jump to a terminal in Rex or Herdr, and n to rename the tab of the selected team\'s Owner.'
  ],
  guides:[['Guide','https://github.com/forsakesoul/nakama/blob/main/docs/guide.md'],['Running on Herdr','https://github.com/forsakesoul/nakama/blob/main/docs/guide.md#running-on-herdr'],['Running on Rex','https://github.com/forsakesoul/nakama/blob/main/docs/guide.md#running-on-rex'],['Running on Orca (preview)','https://github.com/forsakesoul/nakama/blob/main/docs/guide.md#running-on-orca-preview'],['Commands and configuration','https://github.com/forsakesoul/nakama/blob/main/docs/reference.md']]
 },
 routecheck:{
  heading:'Same Mac, two apps: which way does each one go?',
  steps:[
   ['Pick the apps and a domain','Select each app in turn and enter the same domain. Compare the rule it matches, the DNS policy and the process that actually connects.'],
   ['Check the exit','The map places nodes by their names. Authorize a Check separately, then read the public exit and the timing reported by the test site under the basic checks.'],
   ['Reuse it on another Mac','Carry the route conditions over by hand as YAML. Subscriptions and credentials stay on this Mac. After importing, check the exit again, because groups with the same name can select different nodes.']
  ],
  trial:['Same domain, same exit?',['Terminal','Desktop app','Compare'],[
   'Terminal · matches the developer tools rule, relays through Seoul and exits in the US.',
   'Desktop app · its helper process matches the default rule and exits in Singapore.',
   'Use the same destination to compare process, routing and DNS. An IP address looked up in the browser only describes that visit by the browser.'
  ]],
  start:[
   '1. Open RouteCheck, click 允许本次只读导入 to allow read-only access for this session, then select Claude. Compare the current route with the candidates on the map.',
   '2. Pick a candidate node and click 预览并检查. Review the test addresses, then click 允许本次 Check.',
   '3. Expand 基础检查 to see the exit region and IP. If only the timing fails, compare the measured duration with your own limit first.',
   'Once everything passes, click 应用到副本 within two minutes and confirm the recheck to save a copy on this Mac.'
  ],
  guides:[['README and quick start','https://github.com/forsakesoul/RouteCheck/blob/main/README.en.md'],['Guide','/docs/routecheck/guide/',true],['Example configuration','/docs/routecheck/example/',true]]
 },
 probelet:{
  heading:'From a watchlist to price alerts',
  steps:[
   ['Build a watchlist','Search by code or name, then open an entry for its intraday, daily and weekly charts. Enter how many you hold and what you paid to see today\'s and total profit or loss. If you use more than one computer, you can sign in and turn on sync, then click the sync button to upload or fetch the watchlist, up to five times a day on each computer. Holdings and reviews are never uploaded, and everything else works without signing in.'],
   ['Keep a few on the desktop','Click the menu bar or tray icon to open the small panel. The pin in its top right corner turns it into a floating window that stays on top, with adjustable opacity.'],
   ['Set price alerts','Set a condition on the price or the daily change and get a system notification when it is met. In disguise, notifications leave out names, codes and numbers.'],
   ['Write a daily review','Click the review button to write down the day\'s thoughts in your own editor, and attach entries from the watchlist if you like. Probelet keeps reviews on your computer and never uploads them. You can find them later by date or stock, and a dot on a daily chart marks a day whose review mentions that stock.']
  ],
  preview:['Disguise it as a service monitor','Press ⌃⌥M (Ctrl+Alt+M on Windows). Names turn into aliases, prices read as milliseconds and holdings disappear. On a Mac, hold ⌥ to see the real quotes for a moment.','The same watchlist twice, with market quotes above and as a service monitor below, interface in Chinese'],
  trial:['Try hiding the watchlist',['Watchlist','Floating window','Service monitor'],[
   'Watchlist · Starport 15.40  +1.23% | Far Ocean 26.80  −0.85%',
   '📌 Starport 15.40  +1.23%',
   'API Gateway   154 ms   ● OK | Database   268 ms   ● OK'
  ]],
  gallery:[
   ['Small panel in the menu bar','Click the icon for a glance at trends, daily changes and today\'s profit or loss.'],
   ['Floating window on top','Click the pin to keep the panel on the desktop. Lower its opacity or switch to the service monitor look.'],
   ['Holdings, profit and loss','Enter quantity and cost, and read today\'s and total profit or loss next to the intraday chart.'],
   ['Daily and weekly charts','Compare candlesticks, moving averages and volume, and see where your cost and alerts sit.'],
   ['Price alerts','Choose price or daily change, then enter a threshold and a direction. In disguise, notifications hide the market details.']
  ],
  start:[
   '1. Open the app. The main window shows market quotes, with a hint at the top on how to switch the look. Clicking the app icon later opens this window again.',
   '2. Type a code or a name in the search box to add it to your watchlist.',
   '3. Close the main window. From then on, use the icon in the menu bar, or in the tray on Windows.',
   'The system asks for permission to show notifications when the first alert goes off.'
  ],
  guides:[['Installation','/docs/probelet/#安装',true],['First steps','/docs/probelet/#第一次使用',true],['Guide','/docs/probelet/guide/',true]]
 },
 skills:{
  heading:'Start from the task in front of you',
  steps:[
   ['Review a fix','Use review-changes to check the fix and anything new against the original problem. Say whether it should cover a pull request, a branch or the working tree.'],
   ['Keep videos small','Use video-compress to set a target size or quality. Keep the original, verify the result with ffprobe, then look at the subtitles and the picture.'],
   ['Install only what you need','Read the description, dependencies and scripts of a skill first, then choose where to install it for your client. For a single project, prefer an installation inside that project.']
  ],
  trial:['Pick a skill for the task',['Compress a demo video','Review changes','Sync the docs'],null],
  start:[],
  guides:[['Skill directory','https://github.com/forsakesoul/awesome-skills/blob/main/README.md'],['Install a single skill','https://github.com/forsakesoul/awesome-skills/blob/main/docs/install.md']]
 }
};
