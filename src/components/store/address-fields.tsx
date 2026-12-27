"use client";
import { Field } from "@/components/ui";
import { COUNTRIES } from "@/lib/shipping";

export type AddressValues = { fullName: string; line1: string; line2: string; city: string; region: string; postalCode: string; country: string; phone: string };

/** `errors` keys may be prefixed ("address.city") when the address is part of a larger form. */
export function AddressFields({ defaults, errors = {}, prefix = "" }: { defaults?: Partial<AddressValues>; errors?: Record<string, string>; prefix?: string }) {
  const err = (name: string) => errors[prefix + name];
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-5">
      <Field className="col-span-2" label="Full name" name="fullName" autoComplete="name" required maxLength={100} defaultValue={defaults?.fullName} error={err("fullName")} />
      <Field className="col-span-2" label="Country" name="country" error={err("country")}>
        <select id="country" name="country" autoComplete="country" required defaultValue={defaults?.country ?? "US"} className="field">{Object.entries(COUNTRIES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
      </Field>
      <Field className="col-span-2" label="Street address" name="line1" autoComplete="address-line1" required maxLength={150} defaultValue={defaults?.line1} error={err("line1")} />
      <Field className="col-span-2" label="Apartment, floor or company (optional)" name="line2" autoComplete="address-line2" maxLength={150} defaultValue={defaults?.line2} error={err("line2")} />
      <Field className="col-span-2 sm:col-span-1" label="City" name="city" autoComplete="address-level2" required maxLength={100} defaultValue={defaults?.city} error={err("city")} />
      <Field label="State or region" name="region" autoComplete="address-level1" maxLength={100} defaultValue={defaults?.region} error={err("region")} />
      <Field label="Postal code" name="postalCode" autoComplete="postal-code" required maxLength={20} defaultValue={defaults?.postalCode} error={err("postalCode")} />
      <Field className="col-span-2 sm:col-span-1" label="Phone (optional)" name="phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={defaults?.phone} error={err("phone")} />
    </div>
  );
}
