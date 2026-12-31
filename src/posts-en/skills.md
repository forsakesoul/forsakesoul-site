---
published: true
title: "Need a demo video under 5 MB? Work out the bitrate budget first"
slug: skills
tag: Media processing
description: "Estimate the video bitrate for a 30-second product demo, then check its size, its length and the text on screen."
source: 5ad974b014a0f9d5bee5aa0d62bd61c1119e51f721cc60efe713b7cb67d08455
sections:
  - 30 秒能分到多少？
  - 给助手一个可检查的任务
  - 如果字看不清
---
In a product demo, the first thing to turn blurry is usually those few lines of small text in the terminal. When you run into an upload limit, you don't have to keep lowering the resolution. Work out how much data you can spend on each second first.

## How much does each of 30 seconds get?

Suppose the platform counts in decimal, so 5 MB means 5,000,000 bytes. To leave room for the container and for swings in the encoding, aim for 4.7 MB to begin with.

- 4,700,000 bytes times 8, divided by 30 seconds, gives a total bitrate of about 1,253 kbps.
- If you keep one 96 kbps audio track, about 1,157 kbps is left for the video.
- For the first pass, set the video target to 1,100 kbps, write to a new file and keep the original.

This is only an average. In a screen recording, a still interface and fast scrolling make very different demands on the encoder, so you still have to measure the size of the finished file.

## Give the agent a task you can check

When you use video-compress from Awesome Skills, you can spell out the following requirements.

> Compress the 30-second screen recording to no more than 5,000,000 bytes. Keep the original audio content and the aspect ratio, and make readable terminal text the priority. Write to a new file, and report the size in bytes, the length and the resolution before and after.

You can check the finished file independently with the command below. size is in bytes and duration is in seconds.

```sh
ffprobe -v error -show_entries format=size,duration \
  -show_entries stream=codec_type,width,height \
  -of json demo-small.mp4
```

## If the text is hard to read

Start with three frames: one before the scrolling, one during a fast window switch and one after the command finishes. If only the switch is blurry, try cutting unneeded scrolling and waiting. At the same file size, cutting 30 seconds to 20 gives each second half as much total bitrate again. Finally, play the video through at the size you will publish it, and make sure viewers can read the key steps.

[See how to install a single skill from Awesome Skills](/projects/skills/#en)
