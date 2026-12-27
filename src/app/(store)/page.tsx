import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { ProductGrid } from "@/components/store/product-card";
import { getUser } from "@/server/auth";
import { getCategories, getColors, getFeatured, getNewest, getWishlistIds } from "@/server/catalog";

export const metadata = { alternates: { canonical: "/" } };

/** Black or white text, whichever is easier to read on a colour. */
function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "text-ink" : "text-white";
}

export default async function HomePage() {
  const user = await getUser();
  const [featured, newest, categories, colors, savedIds] = await Promise.all([getFeatured(8), getNewest(4), getCategories(), getColors(), getWishlistIds(user?.id)]);
  return (
    <>
      <section className="relative overflow-hidden bg-butter">
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/scenes/hero-mobile.webp" width={1000} height={1250} />
          {/* A plain picture element: next/image can't switch between two crops. */}
          <img src="/images/scenes/hero.webp" alt="Lamps, vases, a planter, a stool and mugs in wine red, cobalt, sky blue, pink and moss green" width={2400} height={1200} fetchPriority="high" className="h-[86svh] max-h-[760px] w-full object-cover object-bottom md:h-auto md:max-h-none md:min-h-[460px]" />
        </picture>
        <div className="wrap absolute inset-x-0 top-0 pt-8 md:pt-[3.5vw]">
          <h1 className="max-w-[11ch] text-[clamp(2.9rem,6.4vw,6.2rem)] leading-[0.92] font-bold tracking-[-0.045em] text-wine md:max-w-none">Colour you can live with</h1>
          <div className="mt-4 flex flex-col items-start gap-4 md:mt-5 md:flex-row md:items-center md:gap-7">
            <ButtonLink href="/shop" size="lg">Shop everything</ButtonLink>
            <p className="max-w-[34ch] text-[17px] leading-snug font-medium">Lamps, vases, tableware and furniture, each made in a few good colours.</p>
          </div>
        </div>
      </section>

      {colors.length > 0 && (
        <section aria-labelledby="by-colour">
          <h2 id="by-colour" className="sr-only">Shop by colour</h2>
          <ul className="grid grid-cols-4 md:flex">
            {colors.map((c) => (
              <li key={c.name} className="md:flex-1 md:transition-[flex-grow] md:duration-300 md:hover:grow-[1.7]">
                <Link href={`/shop?color=${encodeURIComponent(c.name)}`} style={{ background: c.hex }} className={`flex h-24 items-end p-3 font-display text-lg font-semibold -outline-offset-4 md:h-36 md:p-4 md:text-xl ${textOn(c.hex)}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap pt-16 lg:pt-24">
        <div className="mb-7 flex items-end justify-between gap-4"><h2 className="text-3xl lg:text-4xl">What people buy most</h2><Link href="/shop?sort=popular" className="font-semibold whitespace-nowrap underline underline-offset-4 hover:text-wine">See all</Link></div>
        <ProductGrid products={featured} savedIds={savedIds} />
      </section>

      <section aria-label="Offers" className="wrap grid gap-3 pt-16 sm:gap-5 md:grid-cols-2 lg:pt-24">
        <Banner href="/category/lighting" image="/images/scenes/promo-lighting.webp" title="Lamps for darker evenings" text="Warm, low light in all eight colours." action="Shop lighting" dark />
        <Banner href="/category/tableware" image="/images/scenes/promo-table.webp" title="Set the table, mix the colours" text="Plates, bowls and mugs that all sit well together." action="Shop tableware" />
      </section>

      <section className="wrap pt-16 lg:pt-24">
        <h2 className="mb-7 text-3xl lg:text-4xl">Shop by category</h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
          {categories.map((c) => (
            <li key={c.id}>
              <Link href={`/category/${c.slug}`} className="group block">
                <span className="relative block aspect-4/3 overflow-hidden bg-mist">{c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="(min-width: 768px) 32vw, 48vw" className="object-cover" />}</span>
                <span className="mt-3 block font-display text-xl font-semibold group-hover:underline">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-16 lg:pt-24">
        <div className="mb-7 flex items-end justify-between gap-4"><h2 className="text-3xl lg:text-4xl">Just arrived</h2><Link href="/shop?sort=newest" className="font-semibold whitespace-nowrap underline underline-offset-4 hover:text-wine">See all</Link></div>
        <ProductGrid products={newest} savedIds={savedIds} />
      </section>
    </>
  );
}

function Banner({ href, image, title, text, action, dark }: { href: string; image: string; title: string; text: string; action: string; dark?: boolean }) {
  return (
    <div className={`relative isolate min-h-[480px] overflow-hidden lg:min-h-[620px] ${dark ? "bg-wine text-white" : "bg-sky text-ink"}`}>
      <Image src={image} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="-z-10 object-cover object-bottom" />
      <div className="p-6 sm:p-9">
        <h2 className="max-w-[14ch] text-3xl leading-none lg:text-[2.9rem]">{title}</h2>
        <p className="mt-3 max-w-[11.5rem] font-medium sm:max-w-xs">{text}</p>
        <ButtonLink href={href} variant={dark ? "light" : "primary"} className="mt-5">{action}</ButtonLink>
      </div>
    </div>
  );
}
