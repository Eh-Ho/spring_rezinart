import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpLeft, ArrowUpRight, ChevronLeft, ChevronRight, Instagram, Phone, Send, Sparkles, X } from "lucide-react";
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
  images?: string[];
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
      { name: "description", content: "Resin jewelry in vivid colors and patterns inspired by Persian art." },
      { property: "og:title", content: "Spring Rezin Art | Handmade Resin Jewelry" },
      { property: "og:description", content: "Resin jewelry in vivid colors and patterns inspired by Persian art." },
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
  const images = Array.isArray(candidate["images"])
    ? Array.from(new Set([image, ...candidate["images"].filter((item): item is string => typeof item === "string" && item.startsWith("/artwork/"))])).slice(0, 8)
    : [];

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
    ...(images.length > 1 ? { images } : {}),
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
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const arrow = lang === "fa" ? ArrowUpLeft : ArrowUpRight;
  const activeImages = activeProduct ? activeProduct.images ?? [activeProduct.image] : [];

  useEffect(() => setActiveImageIndex(0), [activeProduct?.id]);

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
      if (activeImages.length > 1 && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        const next = lang === "fa" ? event.key === "ArrowLeft" : event.key === "ArrowRight";
        setActiveImageIndex((index) => (index + (next ? 1 : -1) + activeImages.length) % activeImages.length);
      }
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
  }, [activeProduct, activeImages.length, lang]);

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
      <header className="absolute inset-x-0 top-0 z-40 px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="mx-auto flex max-w-7xl items-center justify-between border-b border-foreground/20 pb-4 sm:pb-5">
          <a href="#top" aria-label={t.brand} className="inline-flex items-center gap-2.5 font-serif text-lg font-semibold tracking-wide text-primary sm:text-xl">
            <img src="/brand-mark.svg" alt="" aria-hidden="true" className="size-9 sm:size-10" />
            <span>{t.brand}</span>
          </a>
          <nav className="hidden items-center gap-8 text-xs uppercase tracking-[0.14em] text-muted-foreground md:flex">
            <a href="#gallery" className="transition-colors hover:text-primary">{t.nav.gallery}</a>
            <a href="#craft" className="transition-colors hover:text-primary">{t.nav.craft}</a>
            <a href="#order" className="transition-colors hover:text-primary">{t.nav.order}</a>
          </nav>
          <div className="flex items-center gap-2">
            <div className="flex gap-2 text-xs" role="group" aria-label={t.language}>
              {(["fa", "en"] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  onClick={() => setLang(language)}
                  aria-pressed={lang === language}
                  className={`px-2 py-1 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${lang === language ? "font-semibold text-primary underline" : "text-muted-foreground hover:text-primary"}`}
                >
                  {language === "fa" ? "فا" : "EN"}
                </button>
              ))}
            </div>
            <a href="#gallery" className="grid size-9 place-items-center border border-border text-primary md:hidden" aria-label={t.ctaGallery}>
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl justify-center gap-6 border-b border-border py-3 text-[10px] uppercase tracking-[0.12em] text-muted-foreground md:hidden">
          <a href="#gallery" className="transition-colors hover:text-primary">{t.nav.gallery}</a>
          <a href="#craft" className="transition-colors hover:text-primary">{t.nav.craft}</a>
          <a href="#order" className="transition-colors hover:text-primary">{t.nav.order}</a>
        </nav>
      </header>

      <main>
        <section className="relative mx-auto grid min-h-[88svh] max-w-7xl items-center gap-8 px-5 pb-14 pt-28 sm:px-8 sm:pt-32 lg:grid-cols-[.82fr_1.18fr] lg:gap-16 lg:pb-20">
          <div className="relative z-10 order-2 lg:order-1">
            <motion.p {...reveal()} className="mb-6 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-gold sm:text-xs"><span className="h-px w-8 bg-gold" />{t.kicker}</motion.p>
            <motion.h1 {...reveal(0.08)} className="max-w-2xl font-serif text-[clamp(3.25rem,8vw,7.2rem)] font-medium leading-[.96] tracking-[-0.045em] text-primary">
              <span className="block">{t.heroA}</span>
              <span className="mt-2 block italic text-foreground">{t.heroB}</span>
            </motion.h1>
            <motion.p {...reveal(0.16)} className="mt-7 max-w-md text-base leading-8 text-muted-foreground sm:mt-9 sm:text-lg sm:leading-9">{t.heroText}</motion.p>
            <motion.div {...reveal(0.24)} className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 sm:mt-10">
              <Button asChild size="lg" className="h-12 rounded-none px-6 shadow-none">
                <a href="#gallery">{t.ctaOrder}<ArrowDown className="rtl:-scale-x-100" aria-hidden="true" /></a>
              </Button>
              <a href={orderUrl()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />{t.telegram}</a>
            </motion.div>
            <motion.div {...reveal(0.3)} className="mt-12 flex items-center gap-4 border-t border-border pt-4 text-xs text-muted-foreground sm:mt-16">
              <span className="font-serif text-lg text-gold" aria-hidden="true">✳</span>
              <span>{t.heroNote}</span>
            </motion.div>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[760px] lg:order-2">
            <motion.div
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reduceMotion ? 0.15 : 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-[48svh] min-h-[330px] max-h-[690px] overflow-hidden bg-secondary sm:h-[64svh] sm:min-h-[470px]"
            >
              {featured ? (
                <img src={featured.image} alt={localizedProduct(featured, lang).title} fetchPriority="high" className="h-full w-full object-cover object-center" />
              ) : (
                <div className="grid h-full place-items-center text-primary/50"><Sparkles className="size-12" aria-hidden="true" /></div>
              )}
              {featured && <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-foreground/70 to-transparent px-5 pb-5 pt-16 text-background sm:px-7 sm:pb-7">
                <span className="text-xs uppercase tracking-[0.16em]">{t.handmade}</span>
                <span className="font-serif text-sm italic sm:text-base">{localizedProduct(featured, lang).title}</span>
              </div>}
            </motion.div>
            {detail && detail.id !== featured?.id && (
              <motion.div
                initial={{ opacity: 0, y: reduceMotion ? 0 : 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0.15 : 0.8, delay: reduceMotion ? 0 : 0.2 }}
                className="absolute -bottom-8 end-3 hidden w-[27%] overflow-hidden border-4 border-background shadow-[var(--shadow-editorial)] sm:block lg:-end-6"
              >
                <img src={detail.image} alt={localizedProduct(detail, lang).title} className="aspect-[3/4] w-full object-cover" loading="lazy" />
              </motion.div>
            )}
          </div>
          <a href="#gallery" className="absolute bottom-7 end-7 hidden items-center gap-3 text-[10px] uppercase tracking-[.18em] text-muted-foreground xl:flex">
            {t.nav.gallery}<ArrowDown className="size-4" aria-hidden="true" />
          </a>
        </section>

        <div className="border-y border-border bg-secondary/50 px-5 py-4 sm:px-8 sm:py-5" dir={lang === "fa" ? "rtl" : "ltr"}>
          <div className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-7 gap-y-2 text-center font-serif text-sm italic text-primary sm:justify-between sm:text-base">
            {t.marquee.map((label) => <span key={label} className="flex items-center gap-7">{label}<span className="text-gold" aria-hidden="true">✳</span></span>)}
          </div>
        </div>

        <section id="gallery" className="scroll-mt-28 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <motion.div {...reveal()} className="mb-9 grid gap-5 border-b border-foreground/20 pb-8 md:grid-cols-[1fr_.65fr] md:items-end sm:mb-12 sm:pb-10">
            <div>
              <p className="mb-3 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-gold sm:text-xs"><span className="h-px w-7 bg-gold" />{t.galleryKicker}</p>
              <h2 className="font-serif text-4xl font-medium leading-[1.05] tracking-tight text-primary sm:text-6xl">{t.galleryTitle}</h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8 md:justify-self-end">{t.galleryText}</p>
          </motion.div>

          <div className="mb-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border pb-4" role="group" aria-label={t.category}>
            <button
              type="button"
              onClick={() => setCategory(null)}
              aria-pressed={category === null}
              className={`border-b pb-1 text-xs transition-colors sm:text-sm ${category === null ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:border-border hover:text-primary"}`}
            >
              {t.catalog.all}
            </button>
            {categories.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                aria-pressed={category === value}
                className={`border-b pb-1 text-xs transition-colors sm:text-sm ${category === value ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:border-border hover:text-primary"}`}
              >
                {label}
              </button>
            ))}
            <span className="ms-auto text-xs tabular-nums text-muted-foreground" aria-live="polite">{visibleProducts.length} {t.catalog.count}</span>
          </div>

          {loadFailed && <p className="mb-5 text-sm text-muted-foreground" role="status">{t.catalog.error}</p>}

          {isLoading && products.length === 0 ? (
            <div className="grid min-h-64 place-items-center border-y border-border text-sm text-muted-foreground" role="status">
              {t.catalog.loading}
            </div>
          ) : visibleProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 lg:gap-x-8 xl:grid-cols-4">
              {visibleProducts.map((product, index) => (
                <motion.article
                  key={product.id}
                  {...reveal((index % 3) * 0.08)}
                  className={`group ${index % 7 === 1 ? "lg:mt-10" : index % 7 === 4 ? "lg:-mt-5" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => { setActiveImageIndex(0); setActiveProduct(product); }}
                    aria-label={`${t.catalog.open}: ${localizedProduct(product, lang).title}`}
                    className="artwork-frame relative mb-3 block w-full overflow-hidden bg-secondary text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 sm:mb-4"
                  >
                    <img
                      src={product.image}
                      alt={localizedProduct(product, lang).title}
                      loading="lazy"
                      className={`artwork-image w-full object-cover object-center ${index % 3 === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}`}
                    />
                    <span className="absolute bottom-3 end-3 grid size-9 translate-y-2 place-items-center border border-background/70 bg-background/90 text-primary opacity-0 shadow-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                      {arrow === ArrowUpLeft ? <ArrowUpLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
                    </span>
                  </button>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="mb-1 text-[9px] uppercase tracking-[0.18em] text-gold sm:text-[10px]">{localizedProduct(product, lang).category || t.collection}</p>
                      <h3 className="font-serif text-base leading-snug text-primary sm:text-xl">{localizedProduct(product, lang).title}</h3>
                      <p className="mt-2 text-[11px] leading-5 text-muted-foreground sm:text-xs">{product.price || t.catalog.priceOnRequest}</p>
                    </div>
                  </div>
                  <a href={orderUrl(product.id)} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-[11px] font-medium text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-primary sm:text-xs">
                    {t.catalog.order}<span className="sr-only">: {localizedProduct(product, lang).title}</span><span aria-hidden="true">↗</span>
                  </a>
                </motion.article>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="grid min-h-64 place-items-center border-y border-border px-6 text-center text-sm text-muted-foreground">
              {t.catalog.empty}
            </div>
          ) : (
            <div className="grid min-h-64 place-items-center border-y border-border px-6 text-center text-sm text-muted-foreground">
              {t.catalog.noMatches}
            </div>
          )}

          <motion.div {...reveal(0.1)} className="mt-10 border-t border-border pt-6 text-center sm:mt-14 sm:pt-8">
            <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-primary underline decoration-border underline-offset-4 hover:decoration-primary sm:text-sm"><Instagram className="size-4" aria-hidden="true" />@{contact.instagram}<span aria-hidden="true">↗</span></a>
          </motion.div>
        </section>

        <section id="craft" className="scroll-mt-28 border-y border-border bg-secondary/40 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <motion.div {...reveal()} className="mb-10 grid gap-4 border-b border-border pb-8 md:grid-cols-[.8fr_1.2fr] md:items-end sm:mb-12">
              <p className="flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-gold sm:text-xs"><span className="h-px w-7 bg-gold" />{t.craftKicker}</p>
              <h2 className="font-serif text-4xl font-medium leading-[1.05] tracking-tight text-primary sm:text-6xl">{t.craftTitle}</h2>
            </motion.div>
            <p className="mb-10 max-w-3xl font-serif text-xl leading-9 text-foreground sm:text-2xl sm:leading-10">{t.artistNote}</p>
            <div className="grid gap-5 sm:grid-cols-3">
              {t.motifs.map((motif, index) => {
                const product = products[index] ?? products[0];
                return (
                  <motion.article key={motif} {...reveal(index * 0.08)} className="group">
                    {product && <div className="aspect-[4/3] overflow-hidden bg-background"><img src={product.image} alt={localizedProduct(product, lang).title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" /></div>}
                    <h3 className="mt-4 font-serif text-xl text-primary sm:text-2xl">{motif}</h3>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="order" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <motion.div {...reveal()} className="grid gap-10 border-y border-foreground/20 py-12 sm:grid-cols-[1fr_.9fr] sm:items-center sm:gap-16 sm:py-16">
            <div>
              <p className="mb-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.25em] text-gold sm:text-xs"><span className="h-px w-7 bg-gold" />{t.orderKicker}</p>
              <h2 className="font-serif text-4xl font-medium leading-[1.05] tracking-tight text-primary sm:text-6xl">{t.orderTitle}</h2>
              <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">{t.orderText}</p>
              <p className="mt-5 text-xs font-medium tracking-wide text-primary">{t.shippingFrom}</p>
            </div>
            <div className="grid gap-0 sm:justify-self-stretch">
              {[
                { href: orderUrl(), icon: Send, label: t.telegram, value: `@${contact.telegramBot}` },
                ...(contact.phone ? [{ href: `tel:${contact.phone.replace(/\s/g, "")}`, icon: Phone, label: t.phone, value: contact.phone }] : []),
                { href: `https://instagram.com/${contact.instagram}`, icon: Instagram, label: t.instagram, value: `@${contact.instagram}` },
                { href: "https://www.instagram.com/stories/highlights/17992058354837623/", icon: Sparkles, label: t.careTips, value: t.careTipsValue },
              ].map(({ href, icon: Icon, label, value }) => (
                <a key={label} href={href} target={href.startsWith("tel:") ? undefined : "_blank"} rel="noreferrer" className="group flex items-center gap-4 border-b border-border py-4 transition-colors hover:text-primary sm:py-5">
                  <Icon className="size-4 shrink-0 text-gold transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span><span className="mt-1 block truncate text-sm font-medium" dir="ltr">{value}</span></span>
                  <span className="text-sm" aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-border px-5 py-7 sm:px-8 sm:py-9">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-start">
          <a href="#top" aria-label={t.brand} className="inline-flex items-center gap-2 font-serif text-xl text-primary">
            <img src="/brand-mark.svg" alt="" aria-hidden="true" className="size-8" />
            <span>{t.brand}</span>
          </a>
          <p className="text-xs text-muted-foreground">{t.footer} © {new Date().getFullYear()}</p>
        </div>
      </footer>

      <AnimatePresence>
        {activeProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.24 }}
            className="fixed inset-0 z-[70] grid place-items-center bg-foreground/80 p-4 sm:p-8"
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
              className="relative grid max-h-[92svh] w-full max-w-5xl overflow-auto border border-border bg-background shadow-2xl sm:grid-cols-[1.1fr_.9fr]"
            >
              <button type="button" onClick={() => setActiveProduct(null)} aria-label={t.close} className="absolute end-3 top-3 z-10 grid size-10 place-items-center border border-border bg-background/95 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <X className="size-5" aria-hidden="true" />
              </button>
              <div className="relative flex max-h-[48svh] min-h-64 flex-col overflow-hidden bg-secondary sm:max-h-[78svh]">
                <img src={activeImages[activeImageIndex] ?? activeProduct.image} alt={localizedProduct(activeProduct, lang).title} className="min-h-0 flex-1 object-contain sm:object-cover" />
                {activeImages.length > 1 && <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2 px-3">
                  <button type="button" onClick={() => setActiveImageIndex((index) => (index - 1 + activeImages.length) % activeImages.length)} aria-label={t.previousImage} className="grid size-10 place-items-center border border-border bg-background/95 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {lang === "fa" ? <ChevronRight className="size-5" aria-hidden="true" /> : <ChevronLeft className="size-5" aria-hidden="true" />}
                  </button>
                  <div className="flex gap-1.5 rounded-full bg-background/90 px-2 py-1.5" role="group" aria-label={t.productImages}>
                    {activeImages.map((_, index) => <button key={index} type="button" onClick={() => setActiveImageIndex(index)} aria-label={`${t.image} ${index + 1}`} aria-pressed={activeImageIndex === index} className="grid size-8 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden="true" className={`size-2.5 rounded-full ${activeImageIndex === index ? "bg-primary" : "bg-muted-foreground/50"}`} /></button>)}
                    <span className="sr-only" aria-live="polite">{t.image} {activeImageIndex + 1} / {activeImages.length}</span>
                  </div>
                  <button type="button" onClick={() => setActiveImageIndex((index) => (index + 1) % activeImages.length)} aria-label={t.nextImage} className="grid size-10 place-items-center border border-border bg-background/95 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {lang === "fa" ? <ChevronLeft className="size-5" aria-hidden="true" /> : <ChevronRight className="size-5" aria-hidden="true" />}
                  </button>
                </div>}
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
                <p className="text-xs uppercase tracking-[0.18em] text-gold">{localizedProduct(activeProduct, lang).category || t.collection}</p>
                <h2 id="product-dialog-title" className="mt-3 font-serif text-3xl leading-tight text-primary sm:text-4xl">{localizedProduct(activeProduct, lang).title}</h2>
                <p className="mt-3 text-sm text-muted-foreground">{activeProduct.price || t.catalog.priceOnRequest}</p>
                {localizedProduct(activeProduct, lang).description && <p className="mt-6 text-sm leading-7 text-muted-foreground">{localizedProduct(activeProduct, lang).description}</p>}
                <p className="mt-4 text-sm leading-7 text-muted-foreground">{t.productQuestions}</p>
                <Button asChild className="mt-8 h-12 w-fit rounded-none px-6">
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
