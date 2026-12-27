export const FREE_SHIPPING_FROM_CENTS = 9000;

export const SHIPPING = {
  STANDARD: { label: "Standard", detail: "3 to 5 working days", cents: 700 },
  EXPRESS: { label: "Express", detail: "1 to 2 working days", cents: 1900 },
} as const;

export type ShippingKey = keyof typeof SHIPPING;

export function shippingCost(method: ShippingKey, discountedSubtotal: number, freeByPromo = false) {
  if (method === "STANDARD" && (freeByPromo || discountedSubtotal >= FREE_SHIPPING_FROM_CENTS)) return 0;
  return SHIPPING[method].cents;
}

/** Where the store ships. Add ISO country codes here to open new markets. */
export const COUNTRIES = {
  US: "United States", CA: "Canada", GB: "United Kingdom", IE: "Ireland", DE: "Germany", FR: "France", NL: "Netherlands",
  BE: "Belgium", ES: "Spain", IT: "Italy", AT: "Austria", SE: "Sweden", DK: "Denmark", EG: "Egypt", AE: "United Arab Emirates",
  SA: "Saudi Arabia", AU: "Australia",
} as const;
export type CountryCode = keyof typeof COUNTRIES;
export const countryName = (code: string) => COUNTRIES[code as CountryCode] ?? code;
