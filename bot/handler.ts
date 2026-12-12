export type BotEnv = {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_ADMIN_USER_ID?: string;
  TELEGRAM_ADMIN_CHAT_ID?: string;
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
};

type Product = {
  id: string;
  title: string;
  category: string;
  price: string | null;
  description: string;
  titleFa?: string;
  categoryFa?: string;
  descriptionFa?: string;
  image: string;
  images?: string[];
  createdAt: string;
};

type Catalog = { version: 1; products: Product[] };

type TelegramUser = {
  id: number;
  is_bot?: boolean;
  username?: string;
  first_name?: string;
  last_name?: string;
  language_code?: string;
};

type TelegramMessage = {
  message_id: number;
  from?: TelegramUser;
  chat: { id: number; type?: string };
  text?: string;
  caption?: string;
  photo?: Array<{ file_id: string; file_size?: number }>;
  reply_to_message?: { text?: string; from?: TelegramUser };
};

type TelegramUpdate = { update_id: number; message?: TelegramMessage };

const MAX_UPDATE_BYTES = 512 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_PRODUCT_IMAGES = 8;
const CATALOG_PATH = "public/catalog.json";

export async function handleTelegramWebhook(request: Request, env: BotEnv): Promise<Response> {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const config = readConfig(env);
  if (!config) {
    console.error("Telegram bot configuration checks", configDiagnostics(env));
    return new Response("Bot is not configured", { status: 503 });
  }

  const providedSecret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!constantTimeEqual(providedSecret, config.webhookSecret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPDATE_BYTES) return new Response("Request too large", { status: 413 });

  let update: TelegramUpdate;
  try {
    const body = await request.text();
    if (body.length > MAX_UPDATE_BYTES) return new Response("Request too large", { status: 413 });
    update = JSON.parse(body) as TelegramUpdate;
  } catch {
    return new Response("Invalid update", { status: 400 });
  }

  if (!update || typeof update !== "object" || !Number.isSafeInteger(update.update_id) || !update.message?.chat?.id) {
    return new Response("OK", { status: 200 });
  }

  try {
    await processMessage(update, update.message, config);
  } catch (error) {
    console.error("Telegram update could not be processed", error instanceof Error ? error.message : "unknown error");
    try {
      await sendMessage(
        config,
        update.message.chat.id,
        localized(update.message.from, "I could not finish that request. Please try again shortly.", "انجام این درخواست ممکن نشد. لطفاً کمی بعد دوباره تلاش کنید."),
      );
    } catch {
      console.error("Telegram error reply could not be sent");
    }
  }

  return new Response("OK", { status: 200 });
}

function readConfig(env: BotEnv) {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const adminUserId = env.TELEGRAM_ADMIN_USER_ID?.trim();
  const adminChatId = env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  const githubToken = env.GITHUB_TOKEN?.trim();
  const owner = env.GITHUB_OWNER?.trim();
  const repo = env.GITHUB_REPO?.trim();

  if (!token || !webhookSecret || !adminUserId || !adminChatId || !githubToken || !owner || !repo) return null;
  if (!/^\d+$/.test(adminUserId) || !/^-?\d+$/.test(adminChatId)) return null;
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret)) return null;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;

  return {
    token,
    webhookSecret,
    adminUserId,
    adminChatId,
    githubToken,
    owner,
    repo,
    branch: env.GITHUB_BRANCH?.trim() || "main",
  };
}

function configDiagnostics(env: BotEnv) {
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  const adminUserId = env.TELEGRAM_ADMIN_USER_ID?.trim() ?? "";
  const adminChatId = env.TELEGRAM_ADMIN_CHAT_ID?.trim() ?? "";
  const owner = env.GITHUB_OWNER?.trim() ?? "";
  const repo = env.GITHUB_REPO?.trim() ?? "";

  return {
    TELEGRAM_BOT_TOKEN: Boolean(env.TELEGRAM_BOT_TOKEN?.trim()),
    TELEGRAM_WEBHOOK_SECRET: /^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret),
    TELEGRAM_ADMIN_USER_ID: /^\d+$/.test(adminUserId),
    TELEGRAM_ADMIN_CHAT_ID: /^-?\d+$/.test(adminChatId),
    GITHUB_TOKEN: Boolean(env.GITHUB_TOKEN?.trim()),
    GITHUB_OWNER: /^[A-Za-z0-9_.-]+$/.test(owner),
    GITHUB_REPO: /^[A-Za-z0-9_.-]+$/.test(repo),
  };
}

type Config = NonNullable<ReturnType<typeof readConfig>>;

async function processMessage(update: TelegramUpdate, message: TelegramMessage, config: Config) {
  const text = message.text?.trim() ?? "";
  const caption = message.caption?.trim() ?? "";
  const userId = message.from?.id;
  const isAdmin = userId != null && String(userId) === config.adminUserId;

  const botId = getBotTelegramId(config.token);
  const notice = parseForwardedNotice(message.reply_to_message, botId);
  if (notice) {
    if (!isAdmin || String(message.chat.id) !== config.adminChatId) {
      await sendMessage(config, message.chat.id, localized(message.from, "Only the configured admin can reply to customer messages from the admin chat.", "فقط مدیر تعیین‌شده می‌تواند از گفت‌وگوی مدیر به پیام مشتری پاسخ دهد."));
      return;
    }
    await handleAdminCustomerReply(message, notice, config);
    return;
  }

  if (text.startsWith("/start")) {
    await handleStart(text, message, config);
    return;
  }

  const repliedOrderId = getOrderIdFromReply(message, botId);
  if (repliedOrderId && message.chat.type === "private") {
    await handleOrderReply(update.update_id, repliedOrderId, message, config);
    return;
  }

  const studioProductId = getStudioProductIdFromReply(message, botId);
  if (studioProductId && message.chat.type === "private") {
    await handleCustomerFollowup(update.update_id, studioProductId, message, config);
    return;
  }

  if (caption.startsWith("/add") || text.startsWith("/add")) {
    if (!isAdmin) {
      await sendMessage(config, message.chat.id, localized(message.from, "Only the shop admin can publish new pieces.", "فقط مدیر فروشگاه می‌تواند آثار جدید را منتشر کند."));
      return;
    }
    await handleAddCommand(update.update_id, message, config);
    return;
  }

  if (/^\/photo(?:@\w+)?(?:\s|$)/i.test(caption) || /^\/photo(?:@\w+)?(?:\s|$)/i.test(text)) {
    if (!isAdmin) {
      await sendMessage(config, message.chat.id, localized(message.from, "Only the shop admin can add product photos.", "فقط مدیر فروشگاه می‌تواند عکس محصول اضافه کند."));
      return;
    }
    await handlePhotoCommand(message, config);
    return;
  }

  if (text.startsWith("/help")) {
    await sendMessage(
      config,
      message.chat.id,
      isAdmin
        ? localized(
            message.from,
            "To add another view to an existing piece, send one photo with the caption /photo product-id.\nTo publish a new piece, send one photo with:\n/add title | price or blank | category | description\nFor both languages, use:\n/add /bilingual title fa | title en | price | category fa | category en | description fa | description en\nLeave the price blank if you want visitors to ask.",
            "برای افزودن نمای دیگری به محصول موجود، یک عکس را با کپشن /photo product-id بفرستید.\nبرای انتشار اثر جدید، یک عکس را با این کپشن بفرستید:\n/add عنوان | قیمت یا خالی | دسته‌بندی | توضیحات\nبرای ثبت هر دو زبان، از این قالب استفاده کنید:\n/add /bilingual عنوان فارسی | عنوان انگلیسی | قیمت | دسته‌بندی فارسی | دسته‌بندی انگلیسی | توضیحات فارسی | توضیحات انگلیسی\nاگر می‌خواهید مشتری قیمت را بپرسد، بخش قیمت را خالی بگذارید.",
          )
        : localized(
            message.from,
            "Choose a piece on the website and tap Order on Telegram. I will help you send the order details.",
            "یک اثر را در وب‌سایت انتخاب کنید و روی سفارش در تلگرام بزنید. برای ثبت سفارش راهنمایی‌تان می‌کنم.",
          ),
    );
  }
}

type ForwardedNotice = { customerId: number; productId: string };

function parseForwardedNotice(reply: TelegramMessage["reply_to_message"], botId: number | null): ForwardedNotice | null {
  if (!botId || !reply?.from?.is_bot || reply.from.id !== botId || !reply.text || !/^Spring Rezin Art customer (?:inquiry|order request)\n/m.test(reply.text)) return null;
  const customerId = /^Customer ID: ([1-9]\d{0,15})$/m.exec(reply.text)?.[1];
  const productId = /^Product ID: ([a-z0-9]+(?:-[a-z0-9]+)*)$/m.exec(reply.text)?.[1];
  if (!customerId || !productId) return null;
  const numericId = Number(customerId);
  if (!Number.isSafeInteger(numericId) || numericId <= 0 || productId.length > 52) return null;
  return { customerId: numericId, productId };
}

async function handleAdminCustomerReply(message: TelegramMessage, notice: ForwardedNotice, config: Config) {
  const reply = message.text?.trim();
  if (!reply) {
    await sendMessage(config, message.chat.id, localized(message.from, "Please reply with a text message. Empty or non-text replies are not sent to the customer.", "لطفاً با پیام متنی پاسخ دهید. پیام خالی یا غیرمتنی برای مشتری ارسال نمی‌شود."));
    return;
  }
  if (reply.length > 1600) {
    await sendMessage(config, message.chat.id, localized(message.from, "That reply is too long. Please keep it under 1,600 characters.", "پاسخ خیلی طولانی است. لطفاً آن را کوتاه‌تر از ۱۶۰۰ نویسه بنویسید."));
    return;
  }

  const studioReply = `Spring Rezin Art studio reply\nProduct ID: ${notice.productId}\n\n${cleanText(reply, 1600)}\n\nReply to this message if you have another question.`;
  try {
    await sendMessage(config, notice.customerId, studioReply);
  } catch {
    await sendMessage(config, message.chat.id, localized(message.from, `Could not deliver the reply to customer ${notice.customerId}. Telegram did not accept the message.`, `ارسال پاسخ برای مشتری ${notice.customerId} ناموفق بود. تلگرام پیام را نپذیرفت.`));
    return;
  }
  try {
    await sendMessage(config, message.chat.id, localized(message.from, `Reply sent to customer ${notice.customerId} about ${notice.productId}.`, `پاسخ برای مشتری ${notice.customerId} درباره ${notice.productId} ارسال شد.`));
  } catch (error) {
    console.error("Customer reply was delivered, but the admin acknowledgment could not be sent", error instanceof Error ? error.message : "unknown error");
  }
}

function getStudioProductIdFromReply(message: TelegramMessage, botId: number | null): string | null {
  const reply = message.reply_to_message;
  if (!botId || !reply?.from?.is_bot || reply.from.id !== botId || !reply.text || !/^Spring Rezin Art studio reply\n/m.test(reply.text)) return null;
  return /^Product ID: ([a-z0-9]+(?:-[a-z0-9]+)*)$/m.exec(reply.text)?.[1] ?? null;
}

async function handleCustomerFollowup(updateId: number, productId: string, message: TelegramMessage, config: Config) {
  const details = message.text?.trim();
  if (!details) {
    await sendMessage(config, message.chat.id, localized(message.from, "Please reply with a text question or order request.", "لطفاً پرسش یا درخواست سفارش خود را به‌صورت متنی پاسخ دهید."));
    return;
  }
  if (details.length > 1600) {
    await sendMessage(config, message.chat.id, localized(message.from, "That message is too long. Please keep it under 1,600 characters.", "پیام خیلی طولانی است. لطفاً آن را کوتاه‌تر از ۱۶۰۰ نویسه بفرستید."));
    return;
  }
  const customer = message.from;
  const customerName = [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") || "Telegram user";
  const username = customer?.username ? `@${customer.username}` : "No username";
  const orderRef = `inq-${updateId.toString(36)}`;
  await sendMessage(
    config,
    Number(config.adminChatId),
    `Spring Rezin Art customer ${isExplicitOrderRequest(details) ? "order request" : "inquiry"}\nReference: ${orderRef}\nProduct ID: ${productId}\nCustomer ID: ${customer?.id ?? "unknown"}\nCustomer: ${customerName} (${username})\nMessage:\n${cleanText(details, 1600)}`,
  );
  await sendMessage(config, message.chat.id, localized(message.from, "Your follow-up has been sent to the studio.", "پیام تکمیلی شما برای استودیو ارسال شد."));
}

async function handlePhotoCommand(message: TelegramMessage, config: Config) {
  const source = message.caption?.trim() || message.text?.trim() || "";
  const match = /^\/photo(?:@[A-Za-z0-9_]+)?\s+([a-z0-9-]{1,52})$/i.exec(source);
  if (!match) {
    await sendMessage(config, message.chat.id, localized(message.from, "Send one photo with caption: /photo product-id", "یک عکس را با این کپشن بفرستید: /photo product-id"));
    return;
  }
  if (!message.photo?.length) {
    await sendMessage(config, message.chat.id, localized(message.from, "Attach one photo to /photo product-id.", "یک عکس را به دستور /photo product-id پیوست کنید."));
    return;
  }

  const productId = match[1].toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productId)) {
    await sendMessage(config, message.chat.id, localized(message.from, "That product ID is not valid.", "شناسه محصول معتبر نیست."));
    return;
  }
  const product = await getProduct(config, productId);
  if (!product) {
    await sendMessage(config, message.chat.id, localized(message.from, "I could not find that product ID in the catalog.", "این شناسه محصول در کاتالوگ پیدا نشد."));
    return;
  }
  if (getProductImages(product).length >= MAX_PRODUCT_IMAGES) {
    await sendMessage(config, message.chat.id, localized(message.from, "This piece already has the maximum of 8 photos.", "این اثر به حداکثر ۸ عکس رسیده است."));
    return;
  }
  const photo = message.photo.at(-1);
  if (!photo) return;
  if (photo.file_size && photo.file_size > MAX_IMAGE_BYTES) {
    await sendMessage(config, message.chat.id, localized(message.from, "That image is too large. Please send an image under 8 MB.", "حجم عکس زیاد است. لطفاً عکسی کوچک‌تر از ۸ مگابایت بفرستید."));
    return;
  }
  const { bytes, extension } = await downloadPhoto(config, photo.file_id);
  const result = await appendProductPhoto(config, productId, bytes, extension);
  await sendMessage(config, message.chat.id, localized(
    message.from,
    result === "full"
      ? "This piece already has the maximum of 8 photos."
      : result === "duplicate"
        ? "That photo is already listed for this piece."
        : `Added another photo to ${productId}. The website updates after its next deployment.`,
    result === "full"
      ? "این اثر به حداکثر ۸ عکس رسیده است."
      : result === "duplicate"
        ? "این عکس از قبل برای این اثر ثبت شده است."
        : `عکس دیگری به ${productId} اضافه شد. وب‌سایت پس از استقرار بعدی به‌روزرسانی می‌شود.`,
  ));
}

async function handleStart(text: string, message: TelegramMessage, config: Config) {
  const payload = text.split(/\s+/, 2)[1] ?? "";
  const match = /^order_([a-z0-9-]{1,52})$/.exec(payload);
  if (!match) {
    await sendMessage(
      config,
      message.chat.id,
      localized(
        message.from,
        "Welcome to Spring Rezin Art. Choose a piece on the website and tap its Telegram order button to begin.",
        "به اسپرینگ رزین آرت خوش آمدید. برای شروع، یک اثر را در وب‌سایت انتخاب کنید و روی دکمه سفارش تلگرام بزنید.",
      ),
    );
    return;
  }

  const productId = match[1];
  const product = await getProduct(config, productId);
  if (!product) {
    await sendMessage(
      config,
      message.chat.id,
      localized(message.from, "Sorry, that piece is no longer listed. Please choose another piece from the website.", "متأسفیم، این اثر دیگر در فهرست نیست. لطفاً اثر دیگری را در وب‌سایت انتخاب کنید."),
    );
    return;
  }

  const localizedTitle = /^fa(?:-|$)/i.test(message.from?.language_code ?? "") ? product.titleFa ?? product.title : product.title;
  const title = cleanText(localizedTitle, 100);
  const price = product.price
    ? localized(message.from, `\nPrice: ${cleanText(product.price, 80)}`, `\nقیمت: ${cleanText(product.price, 80)}`)
    : "";
  const orderPrompt = localized(
    message.from,
    `Product inquiry for ${product.id}\n${title}${price}\n\nReply with a question about this piece. If you want to place an order, say “I want to order” and include your name, phone number, city, and any notes. A Telegram message is a request, not a confirmed order or reservation.`,
    `پرس‌وجو درباره محصول ${product.id}\n${title}${price}\n\nبرای پرسیدن درباره این اثر، به همین پیام پاسخ دهید. اگر قصد سفارش دارید، صریحاً بنویسید «می‌خواهم سفارش بدهم» و نام، شماره تماس، شهر و توضیحات را بفرستید. پیام تلگرام درخواست است و سفارش یا رزرو قطعی محسوب نمی‌شود.`,
  );
  await sendMessage(
    config,
    message.chat.id,
    orderPrompt,
    {
      force_reply: true,
      selective: true,
      input_field_placeholder: localized(message.from, "Ask a question or request an order", "پرسش یا درخواست سفارش"),
    },
  );
}

function getOrderIdFromReply(message: TelegramMessage, botId: number | null): string | null {
  const reply = message.reply_to_message;
  if (!botId || !reply?.from?.is_bot || reply.from.id !== botId || !reply.text) return null;
  return /^(?:Product inquiry for|پرس‌وجو درباره محصول|Order request for|درخواست سفارش) ([a-z0-9-]{1,52})\n/m.exec(reply.text)?.[1] ?? null;
}

function getBotTelegramId(token: string): number | null {
  const prefix = /^([1-9]\d{0,15}):/.exec(token)?.[1];
  if (!prefix) return null;
  const id = Number(prefix);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function handleOrderReply(updateId: number, productId: string, message: TelegramMessage, config: Config) {
  const details = message.text?.trim();
  if (!details) {
    await sendMessage(
      config,
      message.chat.id,
      localized(message.from, "Please reply with a question or order request.", "لطفاً پرسش یا درخواست سفارش خود را در پاسخ بنویسید."),
    );
    return;
  }

  const customer = message.from;
  const customerName = [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") || "Telegram user";
  const username = customer?.username ? `@${customer.username}` : "No username";
  const orderRef = `ord-${updateId.toString(36)}`;
  const safeDetails = cleanText(details, 1600);
  await sendMessage(
    config,
    Number(config.adminChatId),
    `Spring Rezin Art customer ${isExplicitOrderRequest(details) ? "order request" : "inquiry"}\nReference: ${orderRef}\nProduct ID: ${productId}\nCustomer ID: ${customer?.id ?? "unknown"}\nCustomer: ${customerName} (${username})\nMessage:\n${safeDetails}`,
  );
  await sendMessage(
    config,
    message.chat.id,
    localized(
      message.from,
      isExplicitOrderRequest(details)
        ? `Your order request ${orderRef} has been sent. It is not confirmed or reserved yet. The studio will contact you.`
        : `Your product inquiry ${orderRef} has been sent. The studio will reply to you.`,
      isExplicitOrderRequest(details)
        ? `درخواست سفارش شما با کد ${orderRef} ارسال شد. هنوز سفارش یا رزرو قطعی نیست. استودیو با شما تماس می‌گیرد.`
        : `پرس‌وجوی شما درباره محصول با کد ${orderRef} ارسال شد. استودیو پاسخ‌تان را می‌دهد.`,
    ),
  );
}

function isExplicitOrderRequest(details: string): boolean {
  return /\b(?:i\s+want\s+to\s+order|i(?:'|’)d\s+like\s+to\s+order|place\s+an?\s+order|order\s+this)\b|می‌خواهم سفارش|میخوام سفارش|قصد سفارش|ثبت سفارش|سفارش می‌دهم|سفارش میدم/i.test(details);
}

async function handleAddCommand(updateId: number, message: TelegramMessage, config: Config) {
  if (!message.photo?.length) {
    await sendMessage(
      config,
      message.chat.id,
      localized(message.from, "Attach one photo with the caption: /add title | price or blank | category | description", "یک عکس را با این کپشن بفرستید: /add عنوان | قیمت یا خالی | دسته‌بندی | توضیحات"),
    );
    return;
  }

  const parsed = parseAddCaption(message.caption ?? "", message.from?.language_code);
  if (!parsed) {
    await sendMessage(
      config,
      message.chat.id,
      localized(message.from, "Please use: /add title | price or blank | category | description", "لطفاً از این قالب استفاده کنید: /add عنوان | قیمت یا خالی | دسته‌بندی | توضیحات"),
    );
    return;
  }

  const photo = message.photo.at(-1);
  if (!photo) return;
  if (photo.file_size && photo.file_size > MAX_IMAGE_BYTES) {
    await sendMessage(config, message.chat.id, localized(message.from, "That image is too large. Please send an image under 8 MB.", "حجم عکس زیاد است. لطفاً عکسی کوچک‌تر از ۸ مگابایت بفرستید."));
    return;
  }

  const id = `${slugify(parsed.title)}-${updateId.toString(36)}`;
  const previous = await getProduct(config, id);
  if (previous) {
    await sendMessage(config, message.chat.id, localized(message.from, `Already published: ${previous.title}`, `این اثر قبلاً منتشر شده است: ${previous.title}`));
    return;
  }

  const { bytes, extension } = await downloadPhoto(config, photo.file_id);
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    await sendMessage(config, message.chat.id, localized(message.from, "That image is too large. Please send an image under 8 MB.", "حجم عکس زیاد است. لطفاً عکسی کوچک‌تر از ۸ مگابایت بفرستید."));
    return;
  }

  const product: Product = {
    id,
    title: parsed.title,
    category: parsed.category,
    price: parsed.price,
    description: parsed.description,
    ...(parsed.titleFa !== undefined ? { titleFa: parsed.titleFa } : {}),
    ...(parsed.categoryFa !== undefined ? { categoryFa: parsed.categoryFa } : {}),
    ...(parsed.descriptionFa !== undefined ? { descriptionFa: parsed.descriptionFa } : {}),
    image: `/artwork/${id}.${extension}`,
    createdAt: new Date().toISOString(),
  };

  await publishProduct(config, product, bytes, extension);
  await sendMessage(
    config,
    message.chat.id,
    localized(message.from, `Published “${cleanText(product.title, 100)}”. The website will update after its next deployment.`, `«${cleanText(product.title, 100)}» منتشر شد. وب‌سایت پس از استقرار بعدی به‌روزرسانی می‌شود.`),
  );
}

function localized(user: TelegramUser | undefined, english: string, persian: string): string {
  return /^fa(?:-|$)/i.test(user?.language_code ?? "") ? persian : english;
}

type AddProductFields = Pick<Product, "title" | "price" | "category" | "description" | "titleFa" | "categoryFa" | "descriptionFa">;

function parseAddCaption(caption: string, languageCode?: string): AddProductFields | null {
  const bilingualCommand = /^\/add(?:@[A-Za-z0-9_]+)?\s+\/bilingual(?:\s+|$)/i;
  if (bilingualCommand.test(caption)) {
    const fields = caption.replace(bilingualCommand, "").split("|").map((field) => field.trim());
    if (fields.length < 7) return null;
    const [titleFa = "", title = "", price = "", categoryFa = "", category = "", descriptionFa = ""] = fields;
    const description = fields.slice(6).join(" | ").trim();
    if (!titleFa || !title || !categoryFa || !category) return null;
    if (titleFa.length > 120 || title.length > 120 || price.length > 80 || categoryFa.length > 80 || category.length > 80) return null;
    if (descriptionFa.length > 500 || description.length > 500) return null;
    return {
      title,
      price: price || null,
      category,
      description,
      titleFa,
      categoryFa,
      descriptionFa,
    };
  }

  const withoutCommand = caption.replace(/^\/add(?:@[A-Za-z0-9_]+)?\s*/i, "");
  const fields = withoutCommand.split("|").map((field) => field.trim());
  const [title = "", price = "", category = ""] = fields;
  if (fields.length < 3 || !title || !category) return null;
  if (title.length > 120 || price.length > 80 || category.length > 80) return null;
  const description = fields.slice(3).join(" | ").trim();
  if (description.length > 500) return null;
  const product = { title, price: price || null, category, description };
  if (/^fa(?:-|$)/i.test(languageCode ?? "")) {
    return { ...product, titleFa: product.title, categoryFa: product.category, descriptionFa: product.description };
  }
  return product;
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
  return slug || "piece";
}

function cleanText(value: string, maxLength: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, maxLength);
}

async function getProduct(config: Config, id: string): Promise<Product | null> {
  const catalog = await readCatalog(config);
  return catalog.products.find((item) => item.id === id) ?? null;
}

async function readCatalog(config: Config): Promise<Catalog> {
  const response = await githubRequest(config, `/contents/${CATALOG_PATH}?ref=${encodeURIComponent(config.branch)}`, { method: "GET" });
  if (!response.ok) {
    throw new Error(`Could not read catalog (${response.status})`);
  }

  const file = (await response.json()) as { content?: string; encoding?: string };
  if (!file.content || file.encoding !== "base64") throw new Error("Catalog contents are not readable");
  const catalog = JSON.parse(decodeBase64Utf8(file.content)) as Catalog;
  if (
    catalog.version !== 1 ||
    !Array.isArray(catalog.products) ||
    !catalog.products.every(isProduct)
  ) {
    throw new Error("Catalog has an unsupported format");
  }
  return catalog;
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    /^[a-z0-9-]{1,52}$/.test(item.id) &&
    typeof item.title === "string" &&
    typeof item.category === "string" &&
    (typeof item.price === "string" || item.price === null) &&
    typeof item.description === "string" &&
    (item.titleFa === undefined || typeof item.titleFa === "string") &&
    (item.categoryFa === undefined || typeof item.categoryFa === "string") &&
    (item.descriptionFa === undefined || typeof item.descriptionFa === "string") &&
    typeof item.image === "string" &&
    (item.images === undefined || (Array.isArray(item.images) && item.images.every((image) => typeof image === "string" && /^\/artwork\/[a-zA-Z0-9._-]+$/.test(image)))) &&
    typeof item.createdAt === "string"
  );
}

async function downloadPhoto(config: Config, fileId: string): Promise<{ bytes: Uint8Array; extension: string }> {
  const metadataResponse = await fetch(`https://api.telegram.org/bot${config.token}/getFile?file_id=${encodeURIComponent(fileId)}`);
  if (!metadataResponse.ok) throw new Error("Telegram file metadata request failed");
  const metadata = (await metadataResponse.json()) as { ok?: boolean; result?: { file_path?: string; file_size?: number } };
  const filePath = metadata.result?.file_path;
  if (!metadata.ok || !filePath || (metadata.result?.file_size ?? 0) > MAX_IMAGE_BYTES) throw new Error("Telegram file is unavailable or too large");

  const extension = /\.(jpe?g|png|webp)$/i.exec(filePath)?.[1]?.toLowerCase().replace("jpeg", "jpg");
  if (!extension) throw new Error("Telegram returned an unsupported image type");
  const fileResponse = await fetch(`https://api.telegram.org/file/bot${config.token}/${filePath}`);
  if (!fileResponse.ok) throw new Error("Telegram photo download failed");
  const bytes = new Uint8Array(await fileResponse.arrayBuffer());
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error("Telegram photo exceeds the size limit");
  return { bytes, extension };
}

async function publishProduct(config: Config, product: Product, image: Uint8Array, extension: string) {
  const imageBlob = await githubRequest(config, "/git/blobs", {
    method: "POST",
    body: JSON.stringify({ content: encodeBase64(image), encoding: "base64" }),
  });
  if (!imageBlob.ok) throw new Error(`Could not store artwork (${imageBlob.status})`);
  const { sha: imageSha } = (await imageBlob.json()) as { sha: string };

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const refResponse = await githubRequest(config, `/git/ref/heads/${encodeURIComponent(config.branch)}`, { method: "GET" });
    if (!refResponse.ok) throw new Error(`Could not read branch (${refResponse.status})`);
    const ref = (await refResponse.json()) as { object: { sha: string } };
    const parentSha = ref.object.sha;

    const commitResponse = await githubRequest(config, `/git/commits/${parentSha}`, { method: "GET" });
    if (!commitResponse.ok) throw new Error(`Could not read branch tree (${commitResponse.status})`);
    const parent = (await commitResponse.json()) as { tree: { sha: string } };

    const catalog = await readCatalog(config);
    if (catalog.products.some((item) => item.id === product.id)) return;
    const nextCatalog = { version: 1 as const, products: [product, ...catalog.products] };
    const treeResponse = await githubRequest(config, "/git/trees", {
      method: "POST",
      body: JSON.stringify({
        base_tree: parent.tree.sha,
        tree: [
          { path: `public/artwork/${product.id}.${extension}`, mode: "100644", type: "blob", sha: imageSha },
          { path: CATALOG_PATH, mode: "100644", type: "blob", content: `${JSON.stringify(nextCatalog, null, 2)}\n` },
        ],
      }),
    });
    if (!treeResponse.ok) throw new Error(`Could not create publication tree (${treeResponse.status})`);
    const { sha: treeSha } = (await treeResponse.json()) as { sha: string };

    const newCommitResponse = await githubRequest(config, "/git/commits", {
      method: "POST",
      body: JSON.stringify({ message: `Add artwork: ${product.title}`, tree: treeSha, parents: [parentSha] }),
    });
    if (!newCommitResponse.ok) throw new Error(`Could not create publication commit (${newCommitResponse.status})`);
    const newCommit = (await newCommitResponse.json()) as { sha: string };

    const updateRef = await githubRequest(config, `/git/refs/heads/${encodeURIComponent(config.branch)}`, {
      method: "PATCH",
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    });
    if (updateRef.ok) return;
    if (updateRef.status !== 422 || attempt === 2) throw new Error(`Could not publish artwork (${updateRef.status})`);
  }
}

async function appendProductPhoto(config: Config, productId: string, image: Uint8Array, extension: string): Promise<"added" | "duplicate" | "full"> {
  const imageBlob = await githubRequest(config, "/git/blobs", {
    method: "POST",
    body: JSON.stringify({ content: encodeBase64(image), encoding: "base64" }),
  });
  if (!imageBlob.ok) throw new Error(`Could not store artwork (${imageBlob.status})`);
  const { sha: imageSha } = (await imageBlob.json()) as { sha: string };
  const imagePath = `/artwork/${productId}-view-${imageSha.slice(0, 12)}.${extension}`;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const refResponse = await githubRequest(config, `/git/ref/heads/${encodeURIComponent(config.branch)}`, { method: "GET" });
    if (!refResponse.ok) throw new Error(`Could not read branch (${refResponse.status})`);
    const ref = (await refResponse.json()) as { object: { sha: string } };
    const parentSha = ref.object.sha;

    const commitResponse = await githubRequest(config, `/git/commits/${parentSha}`, { method: "GET" });
    if (!commitResponse.ok) throw new Error(`Could not read branch tree (${commitResponse.status})`);
    const parent = (await commitResponse.json()) as { tree: { sha: string } };
    const catalog = await readCatalog(config);
    const product = catalog.products.find((item) => item.id === productId);
    if (!product) throw new Error("Product does not exist");
    const images = getProductImages(product);
    if (images.includes(imagePath)) return "duplicate";
    if (images.length >= MAX_PRODUCT_IMAGES) return "full";
    const nextProduct: Product = { ...product, images: [...images, imagePath] };
    const nextCatalog: Catalog = {
      version: 1,
      products: catalog.products.map((item) => item.id === productId ? nextProduct : item),
    };
    const treeResponse = await githubRequest(config, "/git/trees", {
      method: "POST",
      body: JSON.stringify({
        base_tree: parent.tree.sha,
        tree: [
          { path: `public${imagePath}`, mode: "100644", type: "blob", sha: imageSha },
          { path: CATALOG_PATH, mode: "100644", type: "blob", content: `${JSON.stringify(nextCatalog, null, 2)}\n` },
        ],
      }),
    });
    if (!treeResponse.ok) throw new Error(`Could not create photo update tree (${treeResponse.status})`);
    const { sha: treeSha } = (await treeResponse.json()) as { sha: string };
    const newCommitResponse = await githubRequest(config, "/git/commits", {
      method: "POST",
      body: JSON.stringify({ message: `Add product photo: ${productId}`, tree: treeSha, parents: [parentSha] }),
    });
    if (!newCommitResponse.ok) throw new Error(`Could not create photo update commit (${newCommitResponse.status})`);
    const newCommit = (await newCommitResponse.json()) as { sha: string };
    const updateRef = await githubRequest(config, `/git/refs/heads/${encodeURIComponent(config.branch)}`, {
      method: "PATCH",
      body: JSON.stringify({ sha: newCommit.sha, force: false }),
    });
    if (updateRef.ok) return "added";
    if (updateRef.status !== 422 || attempt === 2) throw new Error(`Could not publish product photo (${updateRef.status})`);
  }
  throw new Error("Could not publish product photo after branch retries");
}

function getProductImages(product: Product): string[] {
  return [...new Set([product.image, ...(product.images ?? [])])];
}

async function githubRequest(config: Config, path: string, init: RequestInit): Promise<Response> {
  return fetch(`https://api.github.com/repos/${config.owner}/${config.repo}${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${config.githubToken}`,
      "content-type": "application/json",
      "x-github-api-version": "2022-11-28",
    },
  });
}

function decodeBase64Utf8(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function sendMessage(
  config: Config,
  chatId: number,
  text: string,
  replyMarkup?: { force_reply: true; selective: true; input_field_placeholder: string },
) {
  const response = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }),
  });
  if (!response.ok) throw new Error(`Telegram sendMessage failed (${response.status})`);
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
