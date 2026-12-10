import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "fa" | "en";

export const dict = {
  en: {
    language: "Language",
    nav: { gallery: "Collection", craft: "Our craft", order: "How to order" },
    brand: "Spring Rezin Art",
    kicker: "A little piece of spring, kept close",
    heroA: "Persian art,",
    heroB: "made to bloom.",
    heroText: "Small-batch resin jewelry shaped by hand, with color and pattern drawn from the details of Persian life.",
    ctaOrder: "Find your piece",
    ctaGallery: "Explore the collection",
    heroNote: "Handmade in Tehran",
    handmade: "Made slowly, by hand",
    marquee: ["Hand-poured resin", "Persian color", "Small-batch pieces", "Made to be kept", "A little spring"],
    galleryKicker: "The collection",
    galleryTitle: "Objects with a little soul.",
    galleryText: "Each piece carries its own color, pattern and small imperfections. Choose the one that feels like you.",
    catalog: {
      all: "All pieces",
      order: "Ask about this piece",
      priceOnRequest: "Price on request",
      loading: "Gathering the latest pieces…",
      empty: "New pieces are on their way. Come back soon.",
      error: "Showing the pieces already saved on this page.",
      noMatches: "No pieces in this category yet.",
      open: "View details",
      count: "pieces",
    },
    craftKicker: "The hands behind it",
    craftTitle: "A slower kind of making.",
    steps: [
      ["Find the detail", "A color, a flower or the geometry of a tile becomes the first sketch."],
      ["Pour and wait", "Clear resin holds the small details in place, layer by layer."],
      ["Finish by hand", "Each piece is polished and checked before it finds a new home."],
    ],
    orderKicker: "A note, then a piece",
    orderTitle: "Find the one that feels like you.",
    orderText: "Choose a piece and send a quick note on Telegram. We will help with availability, details and delivery.",
    telegram: "Chat on Telegram",
    phone: "Call or message",
    instagram: "Follow on Instagram",
    footer: "Made with care in Tehran.",
    close: "Close",
    featured: "A closer look",
    category: "Category",
    collection: "Collection",
  },
  fa: {
    language: "زبان",
    nav: { gallery: "مجموعه", craft: "ساخت", order: "روش سفارش" },
    brand: "اسپرینگ رزین آرت",
    kicker: "تکه‌ای از بهار، برای همیشه",
    heroA: "هنر ایرانی،",
    heroB: "در شکلی تازه.",
    heroText: "اکسسوری‌های رزینی دست‌ساز در تیراژ محدود، با رنگ و نقش‌هایی برگرفته از جزئیات زندگی ایرانی.",
    ctaOrder: "انتخاب یک قطعه",
    ctaGallery: "دیدن مجموعه",
    heroNote: "ساخته‌شده با دست در تهران",
    handmade: "آرام و دست‌ساز",
    marquee: ["رزین دست‌ساز", "رنگ ایرانی", "قطعه‌های محدود", "برای ماندن", "تکه‌ای از بهار"],
    galleryKicker: "مجموعه",
    galleryTitle: "قطعه‌هایی با روح خودشان.",
    galleryText: "هر قطعه رنگ، نقش و ظرافت‌های کوچک خودش را دارد. آنی را انتخاب کنید که به شما نزدیک‌تر است.",
    catalog: {
      all: "همه‌ی قطعه‌ها",
      order: "سفارش این قطعه",
      priceOnRequest: "قیمت با هماهنگی",
      loading: "در حال آماده‌کردن تازه‌ترین کارها…",
      empty: "کارهای تازه به‌زودی می‌رسند. دوباره سر بزنید.",
      error: "فعلاً کارهای ذخیره‌شده در این صفحه را می‌بینید.",
      noMatches: "هنوز قطعه‌ای در این دسته نیست.",
      open: "دیدن جزئیات",
      count: "قطعه",
    },
    craftKicker: "دست‌های سازنده",
    craftTitle: "ساختنی از جنس صبر.",
    steps: [
      ["پیدا کردن جزئیات", "یک رنگ، یک گل یا هندسه‌ی یک کاشی، طرح نخست را می‌سازد."],
      ["ریختن و صبر", "رزین شفاف، جزئیات کوچک را لایه‌به‌لایه کنار هم نگه می‌دارد."],
      ["پرداخت با دست", "هر قطعه پیش از رسیدن به دست شما، پرداخت و بررسی می‌شود."],
    ],
    orderKicker: "یک پیام، یک قطعه",
    orderTitle: "قطعه‌ای را پیدا کنید که شبیه شماست.",
    orderText: "یک کار را انتخاب کنید و در تلگرام پیام بدهید. برای موجودی، جزئیات و ارسال راهنمایی‌تان می‌کنیم.",
    telegram: "گفت‌وگو در تلگرام",
    phone: "تماس یا پیام",
    instagram: "اینستاگرام",
    footer: "با مهر، در تهران ساخته شده.",
    close: "بستن",
    featured: "از نزدیک‌تر",
    category: "دسته‌بندی",
    collection: "مجموعه",
  },
} as const;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (typeof dict)[Lang] };
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("fa");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lang");
      if (saved === "en" || saved === "fa") setLang(saved);
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    try {
      localStorage.setItem("lang", lang);
    } catch {
      // The current session still works without persisted language choice.
    }
  }, [lang]);

  return <I18n.Provider value={{ lang, setLang, t: dict[lang] }}>{children}</I18n.Provider>;
}

export function useI18n() {
  const context = useContext(I18n);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
