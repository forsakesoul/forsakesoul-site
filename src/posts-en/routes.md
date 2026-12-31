---
published: true
title: "Do your terminal and desktop apps take the same route on one Mac?"
slug: routecheck
tag: Network diagnostics
description: "Use RouteCheck to compare app rules, DNS policies and the exit each route actually uses."
source: 7e6424192b8eebb8cf318224cf821cc90239e3d598a55464e00bd12f2a3fd5d3
sections:
  - 先看应用命中了哪条规则
  - 再验证线路出口
  - 怎样缩小排查范围
---
The terminal reaches a service, but a desktop app keeps timing out. Looking up your public IP in a browser at this point only tells you which route that one browser request took. To compare two apps, first have them access the same destination.

## Start with the rule each app matches

In RouteCheck, select the terminal and then the desktop app, entering the same destination domain for both. Note two things: the routing rule that matched, and the DNS policy in use. Then go back to the existing connections and check the process name. Some desktop apps hand their network requests to a helper process, so if you only look for the main app's name, you can easily miss the process that actually opens the connection.

## Then verify where the route exits

The node locations on the map come from the names in your configuration. To see the exit that a test site actually observes, select a candidate route and authorize Check for it separately. The basic check shows the public IP, its region, the time taken by the first TLS connection and the total time.

For example, a node may be named Seoul while the test site reports the United States. Both can be true: the name may describe a relay location, while the result reflects the exit used for this check. Nor does the result prove that every request from a given app takes this route.

## How to narrow it down

- If the rules differ, compare the app identifiers and the order of the rules first.
- If the rules match but the DNS results differ, check the DNS policy and the cache.
- If both match, compare the actual connections, the time of failure and the exact error. Two requests with the same exit can still fail at different stages.

Before sharing a screenshot of your diagnosis, remember to cover public addresses, subscription details and internal domain names.

[Read the RouteCheck guide](https://github.com/forsakesoul/RouteCheck/blob/main/docs/guide.md)
