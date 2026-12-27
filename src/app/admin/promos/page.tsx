import { EmptyRow, PageHead, Table, Td, Th } from "@/components/admin/kit";
import { DeletePromo, PromoDialog } from "@/components/admin/promo-dialog";
import { Badge } from "@/components/ui";
import { db } from "@/lib/db";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "Promo codes" };
const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? "";

export default async function PromosPage() {
  await requireAdmin();
  const rows = await db.promoCode.findMany({ orderBy: { createdAt: "desc" } });
  const now = new Date();
  return (
    <>
      <PageHead title="Promo codes"><PromoDialog /></PageHead>
      <Table label="Promo codes" head={<><Th>Code</Th><Th>Discount</Th><Th>Dates</Th><Th className="text-right">Used</Th><Th>Status</Th><Th /></>}>
        {rows.length === 0 && <EmptyRow span={6}>No promo codes yet.</EmptyRow>}
        {rows.map((p) => {
          const usedUp = p.maxRedemptions !== null && p.redemptions >= p.maxRedemptions;
          const [label, look] = !p.isActive ? ["Off", "bg-mist text-soft"] : p.endsAt && p.endsAt < now ? ["Expired", "bg-mist text-soft"] : usedUp ? ["Used up", "bg-mist text-soft"] : p.startsAt && p.startsAt > now ? ["Scheduled", "bg-[#fdf3dc] text-warn"] : ["Active", "bg-[#e8f3e9] text-good"];
          return (
            <tr key={p.id}>
              <Td><strong className="font-semibold">{p.code}</strong>{p.showInBanner && <Badge className="ml-2 bg-butter">In banner</Badge>}<span className="block text-sm text-soft">{p.description}</span></Td>
              <Td className="whitespace-nowrap">{p.type === "PERCENT" ? `${p.value}% off` : p.type === "FIXED" ? `${formatMoney(p.value)} off` : "Free shipping"}{p.minSubtotalCents > 0 && <span className="block text-sm text-soft">over {formatMoney(p.minSubtotalCents)}</span>}</Td>
              <Td className="text-sm whitespace-nowrap text-soft">{p.startsAt && `From ${formatDate(p.startsAt)}`}{p.startsAt && p.endsAt && <br />}{p.endsAt ? `Until ${formatDate(p.endsAt)}` : !p.startsAt && "Always"}</Td>
              <Td className="text-right tabular-nums">{formatNumber(p.redemptions)}{p.maxRedemptions !== null && ` of ${formatNumber(p.maxRedemptions)}`}</Td><Td><Badge className={look}>{label}</Badge></Td>
              <Td className="text-right whitespace-nowrap"><PromoDialog id={p.id} initial={{ code: p.code, description: p.description, type: p.type, value: p.type === "FIXED" ? String(p.value / 100) : String(p.value), minSubtotal: p.minSubtotalCents ? String(p.minSubtotalCents / 100) : "", maxRedemptions: p.maxRedemptions?.toString() ?? "", startsAt: day(p.startsAt), endsAt: day(p.endsAt), ...(p.isActive && { isActive: "on" }), ...(p.showInBanner && { showInBanner: "on" }) }} /> <DeletePromo id={p.id} code={p.code} /></Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
