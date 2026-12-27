import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().startsWith("mysql://", "must start with mysql://"),
  APP_URL: z.url().transform((url) => url.replace(/\/+$/, "")),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  SMTP_URL: z.string().default(""),
  EMAIL_FROM: z.string().default("Marl <orders@example.com>"),
  UPLOAD_DIR: z.string().default("./storage/uploads"),
});

let cached: z.infer<typeof schema> | undefined;

/** Read on first use, not at import, so `next build` works without secrets. */
export function env() {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Check your .env file (see .env.example):\n${problems}`);
  }
  return (cached = parsed.data);
}
