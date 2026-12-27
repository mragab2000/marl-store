"use client";
import { Heart } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { cx } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { toggleWishlist } from "@/server/actions/shop";

export function WishlistButton({ productId, name, saved: initial, className, label }: { productId: string; name: string; saved: boolean; className?: string; label?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [shown, setShown] = useOptimistic(saved);
  const [, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button" aria-pressed={shown} aria-label={shown ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className={cx("inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full", className)}
      onClick={() => start(async () => {
        setShown(!shown);
        const result = await toggleWishlist(productId);
        if (result.ok) {
          setSaved(result.data.saved);
          toast(result.data.saved ? "Saved to your wishlist" : "Removed from your wishlist");
        } else if (result.error.startsWith("Sign in")) router.push(`/login?next=${encodeURIComponent(pathname)}`);
        else toast(result.error, "bad");
      })}
    >
      <Heart size={19} className={cx("transition-colors", shown && "fill-wine text-wine")} />
      {label && (shown ? "Saved" : "Save for later")}
    </button>
  );
}
