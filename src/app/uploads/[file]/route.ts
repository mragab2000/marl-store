import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadDir } from "@/server/uploads";

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  // Only names we generate ourselves, so a path can never escape the folder.
  if (!/^[0-9a-f-]{36}\.webp$/.test(file)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path.join(uploadDir(), file));
    return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
