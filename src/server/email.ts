import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { formatExact } from "@/lib/format";
import { countryName } from "@/lib/shipping";

type Mail = { to: string; subject: string; text: string };

/** Never throws: a mail server hiccup must not undo an order. */
async function send(mail: Mail) {
  const { SMTP_URL, EMAIL_FROM } = env();
  if (!SMTP_URL) {
    if (process.env.NODE_ENV !== "production" || process.env.EMAIL_LOG === "1") {
      console.info(`\n[email, not sent: SMTP_URL is empty]\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    } else {
      console.warn(`[email] SMTP_URL is empty, so "${mail.subject}" was not sent.`);
    }
    return;
  }
  try {
    await nodemailer.createTransport(SMTP_URL).sendMail({ from: EMAIL_FROM, ...mail });
  } catch (error) {
    console.error(`[email] Could not send "${mail.subject}"`, error);
  }
}

type OrderMail = {
  number: string; email: string; accessToken: string; shipName: string; shipLine1: string; shipLine2: string; shipCity: string;
  shipRegion: string; shipPostalCode: string; shipCountry: string; subtotalCents: number; discountCents: number; shippingCents: number;
  totalCents: number; carrier: string; trackingNumber: string; items: { name: string; variantLabel: string; quantity: number; unitPriceCents: number }[];
};
const orderLink = (o: OrderMail) => `${env().APP_URL}/order/${o.accessToken}`;

export function sendOrderConfirmation(o: OrderMail) {
  const items = o.items.map((i) => `${i.quantity} x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}: ${formatExact(i.unitPriceCents * i.quantity)}`);
  const address = [o.shipName, o.shipLine1, o.shipLine2, `${o.shipCity} ${o.shipRegion} ${o.shipPostalCode}`.replace(/\s+/g, " "), countryName(o.shipCountry)].filter(Boolean);
  return send({
    to: o.email,
    subject: `Order ${o.number} confirmed`,
    text: [
      "Thanks for your order. We’ll email you again when it ships.", "", ...items, "",
      `Subtotal: ${formatExact(o.subtotalCents)}`,
      ...(o.discountCents ? [`Discount: -${formatExact(o.discountCents)}`] : []),
      `Shipping: ${o.shippingCents ? formatExact(o.shippingCents) : "Free"}`, `Total: ${formatExact(o.totalCents)}`, "",
      "Delivering to:", ...address, "", `View your order: ${orderLink(o)}`,
    ].join("\n"),
  });
}

export const sendShipped = (o: OrderMail) =>
  send({
    to: o.email,
    subject: `Order ${o.number} is on its way`,
    text: [`Your order has shipped${o.carrier ? ` with ${o.carrier}` : ""}.`, ...(o.trackingNumber ? [`Tracking number: ${o.trackingNumber}`] : []), "", `View your order: ${orderLink(o)}`].join("\n"),
  });

export const sendRefunded = (o: OrderMail) =>
  send({ to: o.email, subject: `Order ${o.number} refunded`, text: `We’ve refunded ${formatExact(o.totalCents)} to your original payment method. Banks usually take 5 to 10 days to show it.\n\nView your order: ${orderLink(o)}` });

export const sendPasswordReset = (to: string, token: string) =>
  send({ to, subject: "Reset your Marl password", text: `Use this link to choose a new password. It works once and expires in one hour.\n\n${env().APP_URL}/reset-password?token=${token}\n\nIf you didn’t ask for this, you can ignore this email.` });
