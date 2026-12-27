import type { Metadata } from "next";
import { TextPage } from "@/components/store/text-page";

export const metadata: Metadata = { title: "Terms", description: "The terms that apply when you buy from Marl.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <TextPage title="Terms" intro="What you can expect when you buy from us." sections={[
      { title: "Orders", body: <p>Your order is confirmed once payment goes through. If we can’t fulfil it, we’ll tell you and refund you in full.</p> },
      { title: "Prices", body: <p>Prices are in US dollars. Import duties outside the United States may be added by your local customs office.</p> },
      { title: "Promo codes", body: <p>One code per order. Codes can’t be exchanged for cash and may have a minimum spend or an end date.</p> },
      { title: "Returns", body: <p>You can return unused items within 30 days of delivery. This is on top of your legal rights.</p> },
    ]} />
  );
}
