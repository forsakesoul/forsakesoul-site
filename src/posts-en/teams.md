---
published: true
title: "Splitting work with Nakama? Write down what done means first"
slug: nakama
tag: Working with AI
description: "How an Owner, a Worker and an Advisor work together, using an RSS feed for a blog as the example."
source: 3b737822b9c8b7920d423387ff93c9380fd1940392e3e2f3ed47174112fa8e53
sections:
  - Owner 先确定文章从哪里来
  - Worker 负责一块完整的改动
  - Advisor 用读者的方式检查
---
Say you want to add RSS to a static blog. Send "build a subscription feature" to three coding agents at once and you may well get three implementations back. It works better to start by writing down one result that a reader can verify.

> Readers can find the feed address from the home page. A feed reader can load every public article, clicking a title leads back to the original, and private drafts never appear in the feed.

## The Owner first settles where the articles come from

Have the Owner find the collection of public articles that the blog list uses, then decide on the feed address, the order and the rules for links. When the list and the feed share the same data, there is only one place to maintain as you add articles.

## A Worker takes one complete change

One Worker can handle generating the XML, the feed link on the home page and the build checks together. They all depend on the same address, so they are easier to keep consistent in one pair of hands. If there is separate documentation work as well, bring in a second Worker for it.

## The Advisor checks it the way a reader would

Have the Advisor open the home page from the build output, look for the feed link, read the feed with an XML parser and then check the article addresses one by one. Putting an & in a title quickly reveals problems with XML escaping. Dating a draft later than every public article shows whether the filter for recent articles forgot to check if they are published.

Finally, the Owner sums up which checks passed and which still need to be verified online. A successful build only tells you that the static files were generated. How the domain, HTTPS and real feed readers behave has to wait until after the release.

[Read the Nakama guide](https://github.com/forsakesoul/nakama/blob/main/docs/guide.md)
