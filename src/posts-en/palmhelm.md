---
published: true
title: "Palmhelm shows the messages but not the approvals? Check these three things"
slug: palmhelm
tag: Working across devices
description: "From read-only pairing to the approval hook: test message sync, device permissions and request forwarding one at a time."
source: a55bca6ede9572db09227cabc4ff20f83dc8f597edc23cd5df9a6212b0afeaa4
sections:
  - 一、确认看到的是新消息
  - 二、查看这台设备的权限
  - 三、确认对应引擎启用了审批钩子
---
Your phone can already read the terminal sessions on your Mac, yet approval requests never leave the computer. To track this down, start by separating three actions: reading new messages, sending instructions and receiving approvals. Each needs its own permissions and settings.

## 1. Make sure you are seeing new messages

On the Mac, find a Herdr session that is running and have the agent reply with a short text you will recognize. Then see whether the same session updates on your phone. If it doesn't, first check that both devices are on the same Wi-Fi or the same Tailscale network, and that the service on the Mac is still running.

If you need to pair again, compare the short certificate fingerprints on both devices first. If they differ, stop pairing and check which Mac's code you scanned.

## 2. Check what this device is allowed to do

New devices are read-only by default. On the Mac, find your phone in the "Pair new device" window. If you only want to follow progress, read-only is enough. Change the device to "Can control" only when you need to send messages or approve requests.

Now try sending "Reply with the name of the current task only. Don't change any files." If the agent's answer appears on both devices, messages are getting through in both directions. Approval requests still need a check of their own.

## 3. Check that the approval hook is on for the engine you use

On the Mac, go to "Settings › Engine › Approval hook" and check the engine you actually use. Turning on the switch for Claude Code does not enable the hook for Codex as well. With Codex, you also need to run `/hooks` inside Codex and confirm that you trust Palmhelm's hook.

The next time a request needs your approval, check the session name, the exact action and the target path on your phone. If the phone shows only a truncated command, go back to the Mac and read it in full before you decide whether to approve it.

[See Palmhelm's pairing guide and privacy policy](/projects/palmhelm/#en)
