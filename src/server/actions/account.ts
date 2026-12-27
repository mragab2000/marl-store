"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { addressSchema, email, invalid, loginSchema, newPassword, profileSchema, registerSchema, type ActionResult } from "@/lib/validation";
import { guard, isUniqueError } from "../action";
import { clientIp, endSession, getUser, hashToken, newToken, requireUser, safeNext, startSession, underLimit } from "../auth";
import { sendPasswordReset } from "../email";
import { hashPassword, verifyPassword } from "../password";

type State = ActionResult | null;
const TOO_MANY = { ok: false as const, error: "Too many attempts. Wait 15 minutes and try again." };
const values = (form: FormData) => Object.fromEntries([...form].filter(([, v]) => typeof v === "string"));

export async function register(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const parsed = registerSchema.safeParse(values(form));
    if (!parsed.success) return invalid(parsed.error);
    if (!(await underLimit("register", await clientIp(), 10, 60))) return TOO_MANY;
    const { password, ...data } = parsed.data;
    try {
      const user = await db.user.create({ data: { ...data, passwordHash: await hashPassword(password) } });
      await startSession(user.id);
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, error: "There’s already an account with that email. Sign in instead.", fields: { email: "Already registered." } };
      throw error;
    }
    redirect(safeNext(form.get("next")));
  });
}

// Checked when no account matches, so response time doesn't reveal which emails are registered.
let decoy: Promise<string> | undefined;

export async function login(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const parsed = loginSchema.safeParse(values(form));
    if (!parsed.success) return invalid(parsed.error);
    const ip = await clientIp();
    const allowed = [await underLimit("login", `${parsed.data.email}|${ip}`, 10, 15), await underLimit("login-ip", ip, 60, 15), await underLimit("login-email", parsed.data.email, 50, 15)];
    if (allowed.includes(false)) return TOO_MANY;
    const user = await db.user.findUnique({ where: { email: parsed.data.email } });
    const correct = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await (decoy ??= hashPassword(newToken()))));
    if (!user || !correct) return { ok: false, error: "That email and password don’t match an account." };
    if (!user.isActive) return { ok: false, error: "This account has been suspended. Contact us if you think that’s a mistake." };
    await startSession(user.id);
    redirect(safeNext(form.get("next"), user.role === "ADMIN" ? "/admin" : "/account"));
  });
}

export async function logout() {
  await endSession();
  redirect("/?signedout=1");
}

export async function requestPasswordReset(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const parsed = email.safeParse(form.get("email"));
    if (!parsed.success) return { ok: false, error: "Enter a valid email address.", fields: { email: "Enter a valid email address." } };
    if (!(await underLimit("reset", `${parsed.data}|${await clientIp()}`, 5, 60))) return TOO_MANY;
    const user = await db.user.findUnique({ where: { email: parsed.data } });
    if (user?.isActive) {
      const token = newToken();
      await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await db.passwordResetToken.create({ data: { id: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) } });
      await sendPasswordReset(user.email, token);
    }
    return { ok: true, data: undefined, message: "If there’s an account for that email, a reset link is on its way." };
  });
}

export async function resetPassword(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const password = newPassword.safeParse(form.get("password"));
    if (!password.success) return { ok: false, error: password.error.issues[0]!.message, fields: { password: password.error.issues[0]!.message } };
    const id = hashToken(String(form.get("token") ?? ""));
    const passwordHash = await hashPassword(password.data);
    const done = await db.$transaction(async (tx) => {
      const token = await tx.passwordResetToken.findUnique({ where: { id } });
      // Deleting first makes the link single-use even if it is opened twice at once.
      const { count } = await tx.passwordResetToken.deleteMany({ where: { id, expiresAt: { gt: new Date() } } });
      if (!token || count === 0) return false;
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: token.userId } });
      return true;
    });
    if (!done) return { ok: false, error: "This link has expired or was already used. Request a new one." };
    redirect("/login?reset=1");
  });
}

export async function updateProfile(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const user = await requireUser();
    const parsed = profileSchema.safeParse(values(form));
    if (!parsed.success) return invalid(parsed.error);
    if (parsed.data.email !== user.email) {
      // Email controls password resets, so changing it needs the password.
      const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
      if (!(await underLimit("password-check", user.id, 10, 15))) return TOO_MANY;
      if (!(await verifyPassword(String(form.get("currentPassword") ?? ""), row.passwordHash))) return { ok: false, error: "Enter your current password to change your email.", fields: { currentPassword: "Needed to change your email." } };
    }
    try {
      await db.user.update({ where: { id: user.id }, data: parsed.data });
    } catch (error) {
      if (isUniqueError(error)) return { ok: false, error: "Another account uses that email.", fields: { email: "Already in use." } };
      throw error;
    }
    revalidatePath("/account", "layout");
    return { ok: true, data: undefined, message: "Details saved." };
  });
}

export async function changePassword(_: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const user = await requireUser();
    const next = newPassword.safeParse(form.get("password"));
    if (!next.success) return { ok: false, error: next.error.issues[0]!.message, fields: { password: next.error.issues[0]!.message } };
    if (!(await underLimit("password-check", user.id, 10, 15))) return TOO_MANY;
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(String(form.get("current") ?? ""), row.passwordHash))) return { ok: false, error: "Your current password isn’t right.", fields: { current: "Doesn’t match." } };
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next.data) } });
    await db.session.deleteMany({ where: { userId: user.id, id: { not: user.sessionId } } });
    return { ok: true, data: undefined, message: "Password changed. Other devices have been signed out." };
  });
}

export async function saveAddress(id: string | null, _: State, form: FormData): Promise<State> {
  return guard(async (): Promise<ActionResult> => {
    const user = await requireUser("/account/addresses");
    const parsed = addressSchema.safeParse(values(form));
    if (!parsed.success) return invalid(parsed.error);
    const isDefault = form.get("isDefault") === "on" || (await db.address.count({ where: { userId: user.id, NOT: { id: id ?? "" } } })) === 0;
    if (!id && (await db.address.count({ where: { userId: user.id } })) >= 20) return { ok: false, error: "You can save up to 20 addresses." };
    await db.$transaction(async (tx) => {
      if (isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      // userId in the filter stops anyone editing an address that isn't theirs.
      if (id) await tx.address.updateMany({ where: { id, userId: user.id }, data: { ...parsed.data, isDefault } });
      else await tx.address.create({ data: { ...parsed.data, userId: user.id, isDefault } });
    });
    revalidatePath("/account/addresses");
    return { ok: true, data: undefined, message: "Address saved." };
  });
}

export async function deleteAddress(id: string): Promise<ActionResult> {
  return guard(async (): Promise<ActionResult> => {
    const user = await getUser();
    if (!user) return { ok: false, error: "Sign in again to do that." };
    await db.address.deleteMany({ where: { id: z.string().parse(id), userId: user.id } });
    revalidatePath("/account/addresses");
    return { ok: true, data: undefined, message: "Address deleted." };
  });
}
