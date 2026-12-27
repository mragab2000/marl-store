"use client";
import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { Field, Notice } from "@/components/ui";
import { Submit } from "@/components/ui/submit";
import type { ActionResult } from "@/lib/validation";
import { login, register, requestPasswordReset, resetPassword } from "@/server/actions/account";

const link = "font-semibold underline underline-offset-4 hover:text-wine";
const fieldErrors = (s: ActionResult | null) => (s && !s.ok ? (s.fields ?? {}) : {});

export function AuthShell({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return <div className="wrap flex justify-center pt-12 lg:pt-20"><div className="w-full max-w-md"><h1 className="mb-7 text-4xl lg:text-5xl">{title}</h1>{children}{footer && <p className="mt-7 border-t border-line pt-6">{footer}</p>}</div></div>;
}

/** React resets forms after an action, so keyed defaults put back what was typed. */
function useForm(action: (s: ActionResult | null, f: FormData) => Promise<ActionResult | null>) {
  const [result, run] = useActionState(async (prev: { state: ActionResult | null; typed: { email: string; name: string }; n: number }, form: FormData) => ({
    state: await action(prev.state, form), n: prev.n + 1, typed: { email: String(form.get("email") ?? ""), name: String(form.get("name") ?? "") },
  }), { state: null, typed: { email: "", name: "" }, n: 0 });
  return { ...result, run, errors: fieldErrors(result.state) };
}

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const { state, typed, n, run, errors } = useForm(login);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthShell title="Sign in" footer={<>New here? <Link href={`/register${q}`} className={link}>Create an account</Link></>}>
      <form action={run} className="grid gap-5" key={n}>
        {notice && !state && <Notice tone="good">{notice}</Notice>}
        {state && !state.ok && <Notice>{state.error}</Notice>}
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={typed.email} error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required error={errors.password} />
        <Submit size="lg" pending="Signing in…">Sign in</Submit>
        <Link href="/forgot-password" className={`${link} justify-self-start`}>Forgot your password?</Link>
      </form>
    </AuthShell>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const { state, typed, n, run, errors } = useForm(register);
  return (
    <AuthShell title="Create an account" footer={<>Already have one? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className={link}>Sign in</Link></>}>
      <form action={run} className="grid gap-5" key={n}>
        {state && !state.ok && <Notice>{state.error}</Notice>}
        <input type="hidden" name="next" value={next} />
        <Field label="Name" name="name" autoComplete="name" required maxLength={100} defaultValue={typed.name} error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={typed.email} error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} error={errors.password} hint="At least 10 characters. A few random words work well." />
        <Submit size="lg" pending="Creating your account…">Create account</Submit>
        <p className="text-sm text-soft">By creating an account you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>
      </form>
    </AuthShell>
  );
}

export function ForgotForm() {
  const { state, typed, n, run, errors } = useForm(requestPasswordReset);
  return (
    <AuthShell title="Reset your password" footer={<Link href="/login" className={link}>Back to sign in</Link>}>
      {state?.ok ? <Notice tone="good">{state.message}</Notice> : (
        <form action={run} className="grid gap-5" key={n}>
          <p>Enter your email and we’ll send you a link to choose a new password.</p>
          {state && <Notice>{state.error}</Notice>}
          <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={typed.email} error={errors.email} />
          <Submit size="lg" pending="Sending…">Send reset link</Submit>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { state, n, run, errors } = useForm(resetPassword);
  return (
    <AuthShell title="Choose a new password" footer={<Link href="/forgot-password" className={link}>Request a new link</Link>}>
      <form action={run} className="grid gap-5" key={n}>
        {state && !state.ok && <Notice>{state.error}</Notice>}
        <input type="hidden" name="token" value={token} />
        <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} error={errors.password} hint="At least 10 characters." />
        <Submit size="lg">Save new password</Submit>
      </form>
    </AuthShell>
  );
}
