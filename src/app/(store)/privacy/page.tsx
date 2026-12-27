import type { Metadata } from "next";
import { TextPage } from "@/components/store/text-page";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy", description: "What we collect, why, and how to have it removed.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <TextPage title="Privacy" intro="What this store keeps about you, and why." sections={[
      { title: "What we keep", body: <p>Your name, email, delivery address, order history, saved addresses, wishlist and bag. Passwords are stored as one-way hashes that we can’t read.</p> },
      { title: "Payments", body: <p>Stripe handles payments. Your card details go straight to them and never reach our servers.</p> },
      { title: "Cookies", body: <p>We set one cookie, to keep you signed in. Your bag is saved in your browser. We don’t use advertising or analytics cookies.</p> },
      { title: "Your choices", body: <p>You can change your details in your account at any time. To get a copy of your data or have it deleted, email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline underline-offset-4">{SUPPORT_EMAIL}</a>.</p> },
    ]} />
  );
}
