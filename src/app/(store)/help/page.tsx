import type { Metadata } from "next";
import { TextPage } from "@/components/store/text-page";
import { SUPPORT_EMAIL } from "@/lib/site";
import { formatMoney } from "@/lib/format";
import { COUNTRIES, FREE_SHIPPING_FROM_CENTS, SHIPPING } from "@/lib/shipping";

export const metadata: Metadata = { title: "Shipping and returns", description: "Delivery times and costs, how returns work, and how to reach us.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <TextPage title="Shipping and returns" sections={[
      { id: "shipping", title: "Shipping", body: <>
        <p>Standard delivery takes {SHIPPING.STANDARD.detail} and costs {formatMoney(SHIPPING.STANDARD.cents)}. It’s free when your order comes to {formatMoney(FREE_SHIPPING_FROM_CENTS)} or more after discounts.</p>
        <p>Express delivery takes {SHIPPING.EXPRESS.detail} and costs {formatMoney(SHIPPING.EXPRESS.cents)}.</p>
        <p>We ship to {Object.values(COUNTRIES).join(", ")}.</p></> },
      { id: "returns", title: "Returns", body: <><p>You have 30 days from delivery to send something back, unused and in its original packaging. Email us your order number and we’ll reply with instructions.</p><p>Refunds go to the card you paid with. Banks usually take 5 to 10 days to show them.</p></> },
      { id: "damaged", title: "Damaged items", body: <p>If something arrives broken, email us a photo within 7 days. We’ll replace it or refund you, whichever you prefer.</p> },
      { id: "contact", title: "Contact", body: <p>Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline underline-offset-4">{SUPPORT_EMAIL}</a>. We answer on weekdays, usually within a day.</p> },
    ]} />
  );
}
