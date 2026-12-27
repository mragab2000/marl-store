import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/validation";
import { getUser } from "./auth";

type Admin = NonNullable<Awaited<ReturnType<typeof getUser>>>;

/** An error whose message is safe and useful to show to the person. */
export class UserError extends Error {}

/** Runs an action, turning unexpected failures into a generic message and logging the detail. */
export async function guard<T>(run: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error("[action]", error);
    return { ok: false, error: "Something went wrong on our side. Try again in a moment." };
  }
}

/** Every admin action goes through here: hiding the page is not enough, actions are public endpoints. */
export const adminAction = <T>(run: (admin: Admin) => Promise<ActionResult<T>>) =>
  guard<T>(async () => {
    const user = await getUser();
    if (user?.role !== "ADMIN") return { ok: false, error: "You need to be signed in as an administrator." };
    return run(user);
  });

export const isUniqueError = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
