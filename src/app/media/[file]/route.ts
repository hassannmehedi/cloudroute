import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";

const files: Record<string, string> = {
  "tutorial.mp4": "tutorial_full_website_walkthrough.mp4",
  "tutorial-short.mp4": "tutorial_video.mp4",
  "advertisement.mp4": "advertisement_video.mp4",
  "advertisement-story.mp4": "advertisement_story.mp4",
  "tutorial-voiceover.mp4": "CloudRoute_Full_Website_Tutorial_Professional_Voiceover.mp4",
  "advertisement-voiceover.mp4": "CloudRoute_Animated_Story_Advertisement_Voiceover.mp4"
};

export async function GET(request: NextRequest, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const source = files[file];
  if (!source) return new NextResponse("Not found", { status: 404 });
  const target = path.join(process.cwd(), "videos", source);
  let size: number;
  try { size = statSync(target).size; } catch { return new NextResponse("Not found", { status: 404 }); }
  const range = request.headers.get("range");
  const match = range?.match(/bytes=(\d*)-(\d*)/);
  if (match) {
    const start = Number(match[1] || 0);
    const end = Math.min(Number(match[2] || size - 1), size - 1);
    if (start >= size || start > end) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new NextResponse(Readable.toWeb(createReadStream(target, { start, end })) as ReadableStream, {
      status: 206,
      headers: { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}`, "Cache-Control": "public, max-age=3600" }
    });
  }
  return new NextResponse(Readable.toWeb(createReadStream(target)) as ReadableStream, { headers: { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Length": String(size), "Cache-Control": "public, max-age=3600" } });
}
