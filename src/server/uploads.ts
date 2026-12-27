import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "@/lib/env";
import { UserError } from "./action";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const uploadDir = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), env().UPLOAD_DIR);

/** Decodes and re-encodes the picture, which rejects disguised files and strips location data. */
export async function saveImage(file: File) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UserError(`${file.name} is over 10 MB.`);
  let output: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp", "avif", "heif"].includes(format)) throw new Error(`Unsupported format: ${format}`);
    output = await image.rotate().resize(2000, 2500, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
  } catch {
    throw new UserError(`${file.name} isn’t an image we can read. Use JPG, PNG, WebP or AVIF.`);
  }
  const name = `${randomUUID()}.webp`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), output);
  return `/uploads/${name}`;
}
