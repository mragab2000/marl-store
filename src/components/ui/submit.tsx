"use client";
import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from ".";

/** Submit button that disables itself and shows progress while its form is running. */
export function Submit({ children, pending: label = "Saving…", disabled, ...props }: ComponentProps<typeof Button> & { pending?: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending || disabled} {...props}>{pending ? label : children}</Button>;
}
