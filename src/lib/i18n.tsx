import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "fa" | "en";

export const dict = {
  en: {
    nav: { gallery: "Gallery", craft: "Craft", order: "Order" },
    brand: "Spring Rezin Art",
    kicker: "Handmade resin jewelry · Tehran",
    heroA: "Persian art,",
    heroB: "worn as light.",
    heroText: "Earrings, necklaces and gifts hand-poured in resin, framed in gold and painted with the patterns of Persian tilework.",
    ctaOrder: "Order on Telegram",
    ctaGallery: "View the collection",
    marquee: ["Handmade", "Resin", "Persian patterns", "Gold-framed", "One of a kind", "Gift-ready"],
    galleryKicker: "The collection",
    galleryTitle: "Small pieces, slow made.",
    galleryText: "Every piece is poured, cured and polished by hand — no two are exactly alike.",
    craftKicker: "The craft",
    craftTitle: "From pattern to pendant",
    steps: [
      ["Design", "Each motif is chosen from Persian tile and miniature traditions."],
      ["Pour", "Layers of crystal resin are poured and cured over several days."],
      ["Finish", "Gold-tone frames, careful polishing and gift packaging."],
    ],
    orderKicker: "Custom & orders",
    orderTitle: "Have a piece in mind?",
    orderText: "Send a message to order from the collection or request a custom design. Shipping across Iran.",
    telegram: "Telegram ordering bot",
    phone: "Call or message",
    instagram: "Follow on Instagram",
    footer: "Handmade with care.",
    close: "Close",
  },
  fa: {
    nav: { gallery: "گالری", craft: "ساخت", order: "سفارش" },
    brand: "اسپرینگ رزین آرت",
    kicker: "اکسسوری رزینی دست‌ساز · تهران",
    heroA: "هنر ایرانی،",
    heroB: "که می‌درخشد.",
    heroText: "گوشواره، گردنبند و هدیه‌های رزینی دست‌ساز، با قاب طلایی و نقش‌های کاشی ایرانی.",
    ctaOrder: "سفارش در تلگرام",
    ctaGallery: "مشاهده‌ی مجموعه",
    marquee: ["دست‌ساز", "رزین", "نقش ایرانی", "قاب طلایی", "تک و منحصربه‌فرد", "مناسب هدیه"],
    galleryKicker: "مجموعه",
    galleryTitle: "قطعه‌های کوچک، با حوصله ساخته‌شده.",
    galleryText: "هر قطعه با دست ریخته، خشک و پرداخت می‌شود — هیچ دو قطعه‌ای کاملاً یکسان نیستند.",
    craftKicker: "فرآیند ساخت",
    craftTitle: "از نقش تا آویز",
    steps: [
      ["طراحی", "هر نقش از سنت کاشی‌کاری و نگارگری ایرانی انتخاب می‌شود."],
      ["ریختن رزین", "لایه‌های رزین کریستالی ریخته و طی چند روز خشک می‌شوند."],
      ["پرداخت", "قاب طلایی، پرداخت دقیق و بسته‌بندی هدیه."],
    ],
    orderKicker: "سفارش و طراحی اختصاصی",
    orderTitle: "قطعه‌ای در ذهن دارید؟",
    orderText: "برای سفارش از مجموعه یا طراحی اختصاصی پیام دهید. ارسال به سراسر ایران.",
    telegram: "ربات سفارش تلگرام",
    phone: "تماس یا پیام",
    instagram: "اینستاگرام",
    footer: "با عشق، دست‌ساز.",
    close: "بستن",
  },
} as const;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (typeof dict)[Lang] };
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("fa");
  useEffect(() => {
    const saved = localStorage.getItem("lang");
    if (saved === "en" || saved === "fa") setLang(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    localStorage.setItem("lang", lang);
  }, [lang]);
  return <I18n.Provider value={{ lang, setLang, t: dict[lang] }}>{children}</I18n.Provider>;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}
