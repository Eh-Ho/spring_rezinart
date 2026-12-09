import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { Send, Phone, Instagram, ArrowDown, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { contact } from "@/lib/contact";
import { Button } from "@/components/ui/button";

const mods = import.meta.glob<{ url: string }>("../assets/gallery/*.asset.json", { eager: true, import: "default" });
const photos = Object.entries(mods)
  .sort(([a], [b]) => Number(a.match(/p(\d+)/)?.[1] ?? 0) - Number(b.match(/p(\d+)/)?.[1] ?? 0))
  .map(([, m]) => m.url);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Spring Rezin Art — Handmade Resin Jewelry | اسپرینگ رزین آرت" },
      { name: "description", content: "Handmade resin earrings, necklaces and gifts inspired by Persian tilework." },
      { property: "og:title", content: "Spring Rezin Art — Handmade Resin Jewelry" },
      { property: "og:description", content: "Handmade resin earrings, necklaces and gifts inspired by Persian tilework." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const fade = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const },
};

const tg = `https://t.me/${contact.telegramBot}`;

function Index() {
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 800], [0, -120]);
  const y2 = useTransform(scrollY, [0, 800], [0, 80]);

  return (
    <div className="overflow-x-hidden">
      {/* Nav */}
      <header className="fixed inset-x-0 top-0 z-50">
        <div className="mx-auto mt-4 flex max-w-6xl items-center justify-between rounded-full border border-border/60 bg-background/70 px-5 py-3 backdrop-blur-xl md:mx-6 lg:mx-auto mx-4">
          <a href="#top" className="font-serif text-xl tracking-wide text-primary">{t.brand}</a>
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#gallery" className="transition-colors hover:text-primary">{t.nav.gallery}</a>
            <a href="#craft" className="transition-colors hover:text-primary">{t.nav.craft}</a>
            <a href="#order" className="transition-colors hover:text-primary">{t.nav.order}</a>
          </nav>
          <div className="flex rounded-full border border-border p-0.5 text-xs" role="group" aria-label="Language">
            {(["fa", "en"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
                className={`rounded-full px-3 py-1.5 transition-all ${lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"}`}>
                {l === "fa" ? "فا" : "EN"}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 pt-32 pb-16 md:grid-cols-2">
        <div>
          <motion.p {...fade} className="mb-6 text-xs uppercase tracking-[0.3em] text-gold">{t.kicker}</motion.p>
          <motion.h1 {...fade} transition={{ ...fade.transition, delay: 0.1 }} className="font-serif text-6xl leading-[1.05] text-primary md:text-8xl">
            {t.heroA}<br /><em className="text-gold">{t.heroB}</em>
          </motion.h1>
          <motion.p {...fade} transition={{ ...fade.transition, delay: 0.2 }} className="mt-8 max-w-md text-lg leading-relaxed text-muted-foreground">{t.heroText}</motion.p>
          <motion.div {...fade} transition={{ ...fade.transition, delay: 0.3 }} className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-7 shadow-[var(--shadow-soft)]">
              <a href={tg} target="_blank" rel="noreferrer"><Send className="rtl:-scale-x-100" />{t.ctaOrder}</a>
            </Button>
            <Button asChild size="lg" variant="ghost" className="rounded-full px-7">
              <a href="#gallery">{t.ctaGallery}<ArrowDown /></a>
            </Button>
          </motion.div>
        </div>
        <div className="relative h-[520px] md:h-[640px]">
          <motion.div style={{ y: y1 }} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute end-0 top-0 w-[68%] overflow-hidden rounded-t-full shadow-[var(--shadow-soft)]">
            <img src={photos[0]} alt="Handmade resin earrings" fetchPriority="high" className="aspect-[3/4] w-full object-cover" />
          </motion.div>
          <motion.div style={{ y: y2 }} initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-0 start-0 w-[48%] overflow-hidden rounded-[2rem] border-8 border-background shadow-[var(--shadow-soft)]">
            <img src={photos[2]} alt="Resin necklace" className="aspect-[3/4] w-full object-cover" />
          </motion.div>
          <motion.div initial={{ rotate: -20, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 1.4, delay: 0.6 }}
            className="absolute start-[38%] top-[8%] grid size-24 place-items-center rounded-full bg-accent text-center font-serif text-sm leading-tight text-accent-foreground shadow-lg">
            <span>✦<br />{lang === "fa" ? "دست‌ساز" : "Handmade"}</span>
          </motion.div>
        </div>
      </section>

      {/* Marquee */}
      <div className="border-y border-border bg-primary py-5 text-primary-foreground" dir="ltr">
        <div className="marquee flex w-max gap-12 whitespace-nowrap font-serif text-2xl italic">
          {[...t.marquee, ...t.marquee, ...t.marquee, ...t.marquee].map((w, i) => (
            <span key={i} className="flex items-center gap-12">{w}<span className="text-gold">✦</span></span>
          ))}
        </div>
      </div>

      {/* Gallery */}
      <section id="gallery" className="mx-auto max-w-6xl px-6 py-28">
        <motion.div {...fade} className="mb-16 grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <p className="mb-4 text-xs uppercase tracking-[0.3em] text-gold">{t.galleryKicker}</p>
            <h2 className="font-serif text-5xl text-primary md:text-6xl">{t.galleryTitle}</h2>
          </div>
          <p className="max-w-sm text-muted-foreground md:justify-self-end">{t.galleryText}</p>
        </motion.div>
        <div className="columns-2 gap-4 md:columns-3 md:gap-6">
          {photos.map((src, i) => (
            <motion.button key={src} onClick={() => setOpen(src)}
              initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.8, delay: (i % 3) * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="group relative mb-4 block w-full overflow-hidden rounded-2xl md:mb-6"
              aria-label={`Open photo ${i + 1}`}>
              <img src={src} alt={`Spring Rezin Art piece ${i + 1}`} loading="lazy"
                className={`w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-105 ${i % 3 === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}`} />
              <div className="absolute inset-0 bg-primary/0 transition-colors duration-500 group-hover:bg-primary/15" />
            </motion.button>
          ))}
        </div>
        <motion.div {...fade} className="mt-12 text-center">
          <Button asChild variant="outline" className="rounded-full px-6">
            <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noreferrer"><Instagram />@{contact.instagram}</a>
          </Button>
        </motion.div>
      </section>

      {/* Craft */}
      <section id="craft" className="bg-secondary py-28">
        <div className="mx-auto max-w-6xl px-6">
          <motion.div {...fade} className="mb-16 text-center">
            <p className="mb-4 text-xs uppercase tracking-[0.3em] text-gold">{t.craftKicker}</p>
            <h2 className="font-serif text-5xl text-primary md:text-6xl">{t.craftTitle}</h2>
          </motion.div>
          <div className="grid gap-10 md:grid-cols-3">
            {t.steps.map(([title, text], i) => (
              <motion.div key={title} {...fade} transition={{ ...fade.transition, delay: i * 0.15 }} className="text-center">
                <div className="mx-auto mb-6 grid size-16 place-items-center rounded-full border border-gold font-serif text-2xl text-gold">
                  {lang === "fa" ? ["۱", "۲", "۳"][i] : `0${i + 1}`}
                </div>
                <h3 className="mb-3 font-serif text-3xl text-primary">{title}</h3>
                <p className="mx-auto max-w-xs text-muted-foreground">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Order */}
      <section id="order" className="mx-auto max-w-6xl px-6 py-28">
        <motion.div {...fade} className="relative overflow-hidden rounded-[2.5rem] bg-primary px-8 py-20 text-center text-primary-foreground md:px-16">
          <div className="pointer-events-none absolute -end-20 -top-20 size-72 rounded-full bg-gold/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -start-16 size-72 rounded-full bg-blush/20 blur-3xl" />
          <p className="relative mb-4 text-xs uppercase tracking-[0.3em] text-gold">{t.orderKicker}</p>
          <h2 className="relative font-serif text-5xl md:text-7xl">{t.orderTitle}</h2>
          <p className="relative mx-auto mt-6 max-w-lg opacity-80">{t.orderText}</p>
          <div className="relative mx-auto mt-12 grid max-w-3xl gap-4 md:grid-cols-3">
            {[
              { href: tg, icon: Send, label: t.telegram, value: `@${contact.telegramBot}` },
              { href: `tel:${contact.phone.replace(/\s/g, "")}`, icon: Phone, label: t.phone, value: contact.phone },
              { href: `https://instagram.com/${contact.instagram}`, icon: Instagram, label: t.instagram, value: `@${contact.instagram}` },
            ].map(({ href, icon: Icon, label, value }) => (
              <a key={label} href={href} target={href.startsWith("tel") ? undefined : "_blank"} rel="noreferrer"
                className="group rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 p-6 transition-all duration-500 hover:-translate-y-1 hover:bg-primary-foreground/10">
                <Icon className="mx-auto mb-4 size-6 text-gold transition-transform duration-500 group-hover:scale-110" />
                <div className="text-sm opacity-70">{label}</div>
                <div className="mt-1 font-medium" dir="ltr">{value}</div>
              </a>
            ))}
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-border py-10 text-center text-sm text-muted-foreground">
        <span className="font-serif text-lg text-primary">{t.brand}</span> · {t.footer} © {new Date().getFullYear()}
      </footer>

      {/* Lightbox */}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] grid place-items-center bg-foreground/80 p-6 backdrop-blur-md" onClick={() => setOpen(null)}>
            <motion.img key={open} src={open} alt="" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="max-h-[85vh] rounded-2xl object-contain shadow-2xl" />
            <button aria-label={t.close} className="absolute end-6 top-6 grid size-11 place-items-center rounded-full bg-background text-foreground"><X /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
