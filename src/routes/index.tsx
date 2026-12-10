import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpLeft, ArrowUpRight, Instagram, Phone, Send, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { contact } from "@/lib/contact";
import { useI18n } from "@/lib/i18n";

type Product = {
  id: string;
  title: string;
  titleFa?: string;
  category: string;
  categoryFa?: string;
  price: string | null;
  description: string;
  descriptionFa?: string;
  image: string;
  createdAt: string;
};

type CatalogPayload = { version: number; products: unknown[] };

const fallbackProducts: Product[] = [
  {
    id: "green-medallion",
    title: "Green medallion earrings",
    titleFa: "گوشواره ترنج سبز",
    category: "Earrings",
    categoryFa: "گوشواره",
    price: null,
    description: "A rich green tile-inspired pattern framed in warm gold.",
    descriptionFa: "نقش گل‌های کاشی ایرانی در قاب رزینی با رنگ سبز و طلایی.",
    image: "/artwork/green-medallion.jpg",
    createdAt: "",
  },
  {
    id: "garden-earrings",
    title: "Turquoise paisley earrings",
    titleFa: "گوشواره بته‌جقه فیروزه‌ای",
    category: "Earrings",
    categoryFa: "گوشواره",
    price: null,
    description: "Turquoise earrings with a Persian-inspired pattern.",
    descriptionFa: "گوشواره‌های فیروزه‌ای با نقشی الهام‌گرفته از هنر ایرانی.",
    image: "/artwork/garden-earrings.jpg",
    createdAt: "",
  },
  {
    id: "blue-tile",
    title: "Red medallion earrings",
    titleFa: "گوشواره مدالیون قرمز",
    category: "Earrings",
    categoryFa: "گوشواره",
    price: null,
    description: "Red patterned earrings with a gold-tone finish.",
    descriptionFa: "گوشواره‌های نقش‌دار قرمز با پرداختی طلایی.",
    image: "/artwork/blue-tile.jpg",
    createdAt: "",
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spring Rezin Art | Handmade Resin Jewelry" },
      { name: "description", content: "Handmade resin jewelry inspired by Persian color and pattern." },
      { property: "og:title", content: "Spring Rezin Art | Handmade Resin Jewelry" },
      { property: "og:description", content: "Small-batch resin jewelry shaped by hand in Tehran." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function parseProduct(value: unknown): Product | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const id = typeof candidate["id"] === "string" ? candidate["id"] : "";
  const title = typeof candidate["title"] === "string" ? candidate["title"].trim() : "";
  const image = typeof candidate["image"] === "string" ? candidate["image"] : "";

  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(id) || !title || !image.startsWith("/artwork/")) return null;

  return {
    id,
    title: title.slice(0, 120),
    ...(typeof candidate["titleFa"] === "string" ? { titleFa: candidate["titleFa"].trim().slice(0, 120) } : {}),
    category: typeof candidate["category"] === "string" ? candidate["category"].trim().slice(0, 60) : "",
    ...(typeof candidate["categoryFa"] === "string" ? { categoryFa: candidate["categoryFa"].trim().slice(0, 60) } : {}),
    price: typeof candidate["price"] === "string" && candidate["price"].trim() ? candidate["price"].trim().slice(0, 80) : null,
    description: typeof candidate["description"] === "string" ? candidate["description"].trim().slice(0, 260) : "",
    ...(typeof candidate["descriptionFa"] === "string" ? { descriptionFa: candidate["descriptionFa"].trim().slice(0, 260) } : {}),
    image,
    createdAt: typeof candidate["createdAt"] === "string" ? candidate["createdAt"] : "",
  };
}

function parseCatalog(value: unknown): Product[] {
  if (!value || typeof value !== "object") return [];
  const payload = value as Partial<CatalogPayload>;
  if (!Array.isArray(payload.products)) return [];
  return payload.products.map(parseProduct).filter((product): product is Product => product !== null);
}

function localizedProduct(product: Product, lang: "fa" | "en") {
  if (lang === "fa") {
    return {
      title: product.titleFa || product.title,
      category: product.categoryFa || product.category,
      description: product.descriptionFa || product.description,
    };
  }
  return { title: product.title, category: product.category, description: product.description };
}

function orderUrl(productId?: string) {
  const base = `https://t.me/${contact.telegramBot}`;
  return productId ? `${base}?start=order_${encodeURIComponent(productId)}` : base;
}

function Index() {
  const { t, lang, setLang } = useI18n();
  const reduceMotion = useReducedMotion();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const arrow = lang === "fa" ? ArrowUpLeft : ArrowUpRight;

  useEffect(() => {
    const controller = new AbortController();

    fetch("/catalog.json", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Catalog request failed");
        return response.json() as Promise<unknown>;
      })
      .then((payload) => {
        const nextProducts = parseCatalog(payload);
        setProducts(nextProducts.length ? nextProducts : fallbackProducts);
        setLoadFailed(nextProducts.length === 0);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setProducts(fallbackProducts);
        setLoadFailed(true);
      })
      .finally(() => setIsLoading(false));

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!activeProduct) return;

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLElement>("button, a[href]")?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveProduct(null);
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]"));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [activeProduct]);

  const categories = useMemo(() => {
    const labels = new Map<string, string>();
    products.forEach((product) => {
      if (product.category && !labels.has(product.category)) {
        labels.set(product.category, lang === "fa" ? product.categoryFa || product.category : product.category);
      }
    });
    return Array.from(labels, ([value, label]) => ({ value, label }));
  }, [products, lang]);
  const visibleProducts = category ? products.filter((product) => product.category === category) : products;
  const featured = products[0];
  const detail = products[2] ?? products[1] ?? featured;

  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-50px" },
    transition: { duration: reduceMotion ? 0.16 : 0.7, delay: reduceMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <div id="top" className="overflow-clip bg-background text-foreground">
      <header className="fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-border/70 bg-background/85 px-4 py-3 shadow-sm backdrop-blur-xl sm:px-6">
          <a href="#top" className="font-serif text-lg font-semibold tracking-wide text-primary sm:text-xl">{t.brand}</a>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#gallery" className="transition-colors hover:text-primary">{t.nav.gallery}</a>
            <a href="#craft" className="transition-colors hover:text-primary">{t.nav.craft}</a>
            <a href="#order" className="transition-colors hover:text-primary">{t.nav.order}</a>
          </nav>
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border border-border p-0.5 text-xs" role="group" aria-label={t.language}>
              {(["fa", "en"] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  onClick={() => setLang(language)}
                  aria-pressed={lang === language}
                  className={`rounded-full px-3 py-1.5 transition-colors ${lang === language ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"}`}
                >
                  {language === "fa" ? "فا" : "EN"}
                </button>
              ))}
            </div>
            <a href="#gallery" className="grid size-9 place-items-center rounded-full bg-secondary text-primary md:hidden" aria-label={t.ctaGallery}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="relative mx-auto grid min-h-[92svh] max-w-6xl items-center gap-8 px-5 pb-16 pt-32 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:gap-14 lg:pb-24 lg:pt-36">
          <div className="relative z-10 order-2 lg:order-1">
            <motion.p {...reveal()} className="mb-5 text-xs uppercase tracking-[0.24em] text-gold sm:text-sm">{t.kicker}</motion.p>
            <motion.h1 {...reveal(0.08)} className="font-serif text-[clamp(3.6rem,10vw,7.5rem)] font-medium leading-[1.02] tracking-[-0.035em] text-primary">
              <span className="block">{t.heroA}</span>
              <span className="mt-1 block italic text-gold">{t.heroB}</span>
            </motion.h1>
            <motion.p {...reveal(0.16)} className="mt-7 max-w-lg text-base leading-8 text-muted-foreground sm:text-lg sm:leading-9">{t.heroText}</motion.p>
            <motion.div {...reveal(0.24)} className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-full px-6 shadow-[var(--shadow-soft)]">
                <a href="#gallery">{t.ctaOrder}<ArrowDown className="rtl:-scale-x-100" aria-hidden="true" /></a>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-foreground/20 bg-transparent px-6 shadow-none hover:bg-secondary">
                <a href={orderUrl()} target="_blank" rel="noreferrer"><Send className="rtl:-scale-x-100" aria-hidden="true" />{t.telegram}</a>
              </Button>
            </motion.div>
            <motion.div {...reveal(0.3)} className="mt-8 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="grid size-9 place-items-center rounded-full bg-secondary text-primary"><Sparkles className="size-4" aria-hidden="true" /></span>
              <span>{t.heroNote}</span>
            </motion.div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[620px] lg:order-2">
            <div aria-hidden="true" className="absolute -inset-3 rounded-[14rem_14rem_2rem_2rem] border border-gold/35 sm:-inset-5" />
            <motion.div
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reduceMotion ? 0.15 : 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-[46svh] min-h-[330px] max-h-[650px] overflow-hidden rounded-[13rem_13rem_1.8rem_1.8rem] bg-secondary shadow-[var(--shadow-soft)] sm:h-[60svh] sm:min-h-[450px]"
            >
              {featured ? (
                <img src={featured.image} alt={localizedProduct(featured, lang).title} fetchPriority="high" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-primary/50"><Sparkles className="size-12" aria-hidden="true" /></div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-primary/35 via-transparent to-transparent" />
              <div className="absolute bottom-5 start-5 flex items-center gap-3 rounded-full border border-background/70 bg-background/90 py-2 pe-5 ps-2 shadow-lg backdrop-blur-md sm:bottom-7 sm:start-7">
                <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"><Sparkles className="size-4" aria-hidden="true" /></span>
                <span className="text-xs font-medium leading-5">{t.handmade}<br /><span className="text-muted-foreground">{t.heroNote}</span></span>
              </div>
            </motion.div>
            {detail && detail.id !== featured?.id && (
              <motion.div
                initial={{ opacity: 0, y: reduceMotion ? 0 : 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.15 : 0.8, delay: reduceMotion ? 0 : 0.2 }}
                className="absolute -bottom-8 end-3 hidden w-[30%] overflow-hidden rounded-[1.5rem] border-[6px] border-background shadow-xl sm:block lg:-end-6"
              >
                <img src={detail.image} alt={localizedProduct(detail, lang).title} className="aspect-[3/4] w-full object-cover" loading="lazy" />
              </motion.div>
            )}
          </div>
          <a href="#gallery" className="absolute bottom-7 end-7 hidden items-center gap-3 text-[10px] uppercase tracking-[.18em] text-muted-foreground xl:flex">
            {t.nav.gallery}<ArrowDown className="size-4" aria-hidden="true" />
          </a>
        </section>

        <div className="overflow-hidden border-y border-primary/20 bg-primary py-4 text-primary-foreground sm:py-5" dir="ltr">
          <div className="marquee flex w-max gap-10 whitespace-nowrap font-serif text-xl italic sm:gap-14 sm:text-2xl">
            {[...t.marquee, ...t.marquee, ...t.marquee].map((label, index) => (
              <span key={`${label}-${index}`} className="flex items-center gap-10 sm:gap-14">{label}<span className="text-gold">✦</span></span>
            ))}
          </div>
        </div>

        <section id="gallery" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <motion.div {...reveal()} className="mb-10 grid gap-5 md:grid-cols-[1fr_.65fr] md:items-end sm:mb-14">
            <div>
              <p className="mb-4 text-xs uppercase tracking-[0.24em] text-gold sm:text-sm">{t.galleryKicker}</p>
              <h2 className="font-serif text-4xl font-medium leading-tight text-primary sm:text-6xl">{t.galleryTitle}</h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8 md:justify-self-end">{t.galleryText}</p>
          </motion.div>

          <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label={t.category}>
            <button
              type="button"
              onClick={() => setCategory(null)}
              aria-pressed={category === null}
              className={`rounded-full border px-4 py-2 text-xs transition-colors sm:text-sm ${category === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"}`}
            >
              {t.catalog.all}
            </button>
            {categories.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                aria-pressed={category === value}
                className={`rounded-full border px-4 py-2 text-xs transition-colors sm:text-sm ${category === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-primary"}`}
              >
                {label}
              </button>
            ))}
            <span className="ms-auto text-xs text-muted-foreground" aria-live="polite">{visibleProducts.length} {t.catalog.count}</span>
          </div>

          {loadFailed && <p className="mb-5 text-sm text-muted-foreground" role="status">{t.catalog.error}</p>}

          {isLoading && products.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-[2rem] border border-dashed border-border text-sm text-muted-foreground" role="status">
              {t.catalog.loading}
            </div>
          ) : visibleProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-3 lg:gap-x-7">
              {visibleProducts.map((product, index) => (
                <motion.article
                  key={product.id}
                  {...reveal((index % 3) * 0.08)}
                  className={`group ${index % 5 === 1 ? "lg:mt-12" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveProduct(product)}
                    aria-label={`${t.catalog.open}: ${localizedProduct(product, lang).title}`}
                    className="relative mb-4 block w-full overflow-hidden rounded-2xl bg-secondary text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 sm:mb-5 sm:rounded-[1.7rem]"
                  >
                    <img
                      src={product.image}
                      alt={localizedProduct(product, lang).title}
                      loading="lazy"
                      className={`w-full object-cover transition-transform duration-700 ${reduceMotion ? "" : "group-hover:scale-[1.04]"} ${index % 3 === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}`}
                    />
                    <span className="absolute inset-0 bg-primary/0 transition-colors duration-500 group-hover:bg-primary/10" />
                    <span className="absolute bottom-3 end-3 grid size-9 translate-y-2 place-items-center rounded-full bg-background/90 text-primary opacity-0 shadow-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                      {arrow === ArrowUpLeft ? <ArrowUpLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
                    </span>
                  </button>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="mb-1 text-[10px] uppercase tracking-[0.16em] text-gold sm:text-xs">{localizedProduct(product, lang).category || t.collection}</p>
                      <h3 className="truncate font-serif text-lg leading-snug text-primary sm:text-2xl">{localizedProduct(product, lang).title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{product.price || t.catalog.priceOnRequest}</p>
                    </div>
                    <a
                      href={orderUrl(product.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 grid size-9 shrink-0 place-items-center rounded-full border border-border text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      aria-label={`${t.catalog.order}: ${localizedProduct(product, lang).title}`}
                    >
                      <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                    </a>
                  </div>
                  <a href={orderUrl(product.id)} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-primary underline-offset-4 hover:underline sm:text-sm">
                    {t.catalog.order}<span className="sr-only">: {localizedProduct(product, lang).title}</span><span aria-hidden="true">↗</span>
                  </a>
                </motion.article>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-[2rem] border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
              {t.catalog.empty}
            </div>
          ) : (
            <div className="grid min-h-64 place-items-center rounded-[2rem] border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
              {t.catalog.noMatches}
            </div>
          )}

          <motion.div {...reveal(0.1)} className="mt-10 text-center sm:mt-14">
            <Button asChild variant="outline" className="h-11 rounded-full border-foreground/20 px-5">
              <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noreferrer"><Instagram className="size-4" aria-hidden="true" />@{contact.instagram}</a>
            </Button>
          </motion.div>
        </section>

        <section id="craft" className="scroll-mt-28 bg-secondary/70 py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <motion.div {...reveal()} className="mb-12 text-center sm:mb-16">
              <p className="mb-4 text-xs uppercase tracking-[0.24em] text-gold sm:text-sm">{t.craftKicker}</p>
              <h2 className="font-serif text-4xl font-medium text-primary sm:text-6xl">{t.craftTitle}</h2>
            </motion.div>
            <div className="grid gap-4 md:grid-cols-3 md:gap-6">
              {t.steps.map(([title, text], index) => (
                <motion.article key={title} {...reveal(index * 0.08)} whileHover={reduceMotion ? undefined : { y: -5 }} className="rounded-[1.7rem] border border-border/70 bg-background/70 p-6 shadow-sm transition-shadow hover:shadow-[var(--shadow-soft)] sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-full border border-gold/60 font-serif text-xl text-gold">{lang === "fa" ? ["۱", "۲", "۳"][index] : `0${index + 1}`}</span>
                    <Sparkles className="size-5 text-primary/45" aria-hidden="true" />
                  </div>
                  <h3 className="mt-9 font-serif text-2xl text-primary sm:text-3xl">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{text}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section id="order" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <motion.div {...reveal()} className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-14 text-center text-primary-foreground sm:rounded-[2.5rem] sm:px-12 sm:py-20">
            <div aria-hidden="true" className="pointer-events-none absolute -end-20 -top-20 size-64 rounded-full bg-gold/15 blur-3xl" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-16 size-64 rounded-full bg-blush/15 blur-3xl" />
            <p className="relative mb-4 text-xs uppercase tracking-[0.24em] text-gold sm:text-sm">{t.orderKicker}</p>
            <h2 className="relative font-serif text-4xl font-medium sm:text-6xl">{t.orderTitle}</h2>
            <p className="relative mx-auto mt-5 max-w-xl text-sm leading-7 text-primary-foreground/75 sm:text-base sm:leading-8">{t.orderText}</p>
            <div className="relative mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-3 sm:gap-4">
              {[
                { href: orderUrl(), icon: Send, label: t.telegram, value: `@${contact.telegramBot}` },
                ...(contact.phone ? [{ href: `tel:${contact.phone.replace(/\s/g, "")}`, icon: Phone, label: t.phone, value: contact.phone }] : []),
                { href: `https://instagram.com/${contact.instagram}`, icon: Instagram, label: t.instagram, value: `@${contact.instagram}` },
              ].map(({ href, icon: Icon, label, value }) => (
                <a key={label} href={href} target={href.startsWith("tel:") ? undefined : "_blank"} rel="noreferrer" className="group rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 p-5 transition-colors duration-300 hover:bg-primary-foreground/10 sm:p-6">
                  <Icon className="mx-auto mb-3 size-5 text-gold transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
                  <span className="block text-xs text-primary-foreground/65">{label}</span>
                  <span className="mt-1 block truncate text-sm font-medium" dir="ltr">{value}</span>
                </a>
              ))}
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-border px-5 py-8 text-center sm:px-8 sm:py-10">
        <a href="#top" className="font-serif text-xl text-primary">{t.brand}</a>
        <p className="mt-2 text-xs text-muted-foreground">{t.footer} © {new Date().getFullYear()}</p>
      </footer>

      <AnimatePresence>
        {activeProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.24 }}
            className="fixed inset-0 z-[70] grid place-items-center bg-foreground/75 p-4 backdrop-blur-sm sm:p-8"
            onMouseDown={(event) => event.target === event.currentTarget && setActiveProduct(null)}
          >
            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="product-dialog-title"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
              transition={{ duration: reduceMotion ? 0.12 : 0.3 }}
              className="relative grid max-h-[92svh] w-full max-w-4xl overflow-auto rounded-[1.7rem] bg-background shadow-2xl sm:grid-cols-2 sm:rounded-[2rem]"
            >
              <button type="button" onClick={() => setActiveProduct(null)} aria-label={t.close} className="absolute end-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-background/90 text-foreground shadow-sm transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="size-5" aria-hidden="true" />
              </button>
              <div className="max-h-[48svh] overflow-hidden bg-secondary sm:max-h-none">
                <img src={activeProduct.image} alt={localizedProduct(activeProduct, lang).title} className="h-full min-h-64 w-full object-cover" />
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
                <p className="text-xs uppercase tracking-[0.18em] text-gold">{localizedProduct(activeProduct, lang).category || t.collection}</p>
                <h2 id="product-dialog-title" className="mt-3 font-serif text-3xl leading-tight text-primary sm:text-4xl">{localizedProduct(activeProduct, lang).title}</h2>
                <p className="mt-3 text-sm text-muted-foreground">{activeProduct.price || t.catalog.priceOnRequest}</p>
                {localizedProduct(activeProduct, lang).description && <p className="mt-6 text-sm leading-7 text-muted-foreground">{localizedProduct(activeProduct, lang).description}</p>}
                <Button asChild className="mt-8 h-12 rounded-full px-6">
                  <a href={orderUrl(activeProduct.id)} target="_blank" rel="noreferrer"><Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />{t.catalog.order}</a>
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
