import { env } from "@/lib/env";
import { UserError } from "@/server/action";
import { getUser } from "@/server/auth";
import { MAX_UPLOAD_BYTES, saveImage } from "@/server/uploads";

export async function POST(request: Request) {
  // Server Actions check the origin for us; a plain route has to do it itself.
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return Response.json({ error: "Wrong origin." }, { status: 403 });
  const user = await getUser();
  if (user?.role !== "ADMIN") return Response.json({ error: "You need to be signed in as an administrator." }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 100_000) return Response.json({ error: "Images can be up to 10 MB." }, { status: 413 });
  try {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose an image." }, { status: 400 });
    return Response.json({ url: await saveImage(file) });
  } catch (error) {
    if (error instanceof UserError) return Response.json({ error: error.message }, { status: 400 });
    console.error("[upload]", error);
    return Response.json({ error: "The upload failed. Try again." }, { status: 500 });
  }
}
