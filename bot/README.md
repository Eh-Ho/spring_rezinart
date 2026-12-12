# Telegram bot publishing

The standalone Cloudflare Worker handles Telegram webhooks whether the site is hosted on Cloudflare or Vercel. It adds the image and its catalog entry to GitHub in one commit. If GitHub is connected to the site host, that commit starts the site's next deployment.

## Bot commands

To ask about a piece, a visitor taps its Telegram button and replies with a question. If they want to place an order, they can say so and include their name, phone number, city, and notes. The bot forwards the inquiry or order request to the admin chat. A Telegram message is a request, not a confirmed order or reservation.

To answer a customer, the configured admin user replies in the configured admin chat to the bot's inquiry or order notification. The bot sends that text to the customer and confirms delivery in the admin chat. Customers can reply to the studio's answer to continue the same product inquiry. Only text replies up to 1,600 characters are sent. The bot accepts a customer target only from its own notice, which includes strict customer and product ID markers.

Each order message includes a stable reference derived from Telegram's update ID. If Telegram retries delivery, the admin can recognize the same reference. This stateless setup does not store customer details or keep a durable delivery ledger.

To publish a piece, the admin sends the bot one photo with a caption in this format:

```text
/add Title | 850,000 toman | Earrings | Green tilework with gold-tone details
```

Leave the price field empty if the visitor should ask about price:

```text
/add Title |  | Necklace | Custom resin pendant
```

To add another photo view to an existing piece, send the photo with its catalog ID:

```text
/photo product-id
```

For example, `/photo green-earrings-k9x2` adds the attached photo to that existing piece. Find the ID in `public/catalog.json`. The bot preserves the original primary image and appends the new view, up to 8 photos total per piece including the primary image. A GitHub commit updates the image and catalog together; the website shows it after the site host deploys that commit. The command does not change price or availability. Only the configured admin Telegram user can publish photos.

For explicit Persian and English catalog text, use `/add /bilingual` followed by seven fields in this order:

```text
/add /bilingual title fa | title en | price or blank | category fa | category en | description fa | description en
```

If the short format is sent by an account whose Telegram language is Persian, the bot also copies its title, category, and description into the corresponding Persian catalog fields.

فارسی:

برای پرسیدن درباره یک اثر، مشتری روی دکمه تلگرام همان محصول می‌زند و پرسش خود را پاسخ می‌دهد. اگر قصد سفارش دارد، می‌تواند صریحاً درخواست سفارش را همراه با نام، شماره تماس، شهر و توضیحات بفرستد. ربات پرس‌وجو یا درخواست سفارش را برای مدیر ارسال می‌کند. پیام تلگرام درخواست است و سفارش یا رزرو قطعی محسوب نمی‌شود.

برای پاسخ به مشتری، مدیر تعیین‌شده باید در گفت‌وگوی مدیر به اعلان پرس‌وجو یا درخواست سفارش ربات پاسخ دهد. ربات متن را برای مشتری می‌فرستد و نتیجه را در گفت‌وگوی مدیر اعلام می‌کند. مشتری می‌تواند برای ادامه پرس‌وجو درباره همان محصول، به پاسخ استودیو جواب دهد. فقط پاسخ متنی تا ۱۶۰۰ نویسه ارسال می‌شود. شناسه مقصد فقط از اعلان ساخته‌شده توسط خود ربات و نشانگرهای معتبر مشتری و محصول خوانده می‌شود.

برای انتشار اثر، یک عکس را با این کپشن ارسال کنید:

```text
/add عنوان | قیمت یا خالی | دسته‌بندی | توضیحات
```

نمونه:

```text
/add گوشواره سبز | ۸۵۰٬۰۰۰ تومان | گوشواره | طرح کاشی ایرانی با جزئیات طلایی
```

اگر می‌خواهید مشتری قیمت را بپرسد، بخش قیمت را خالی بگذارید:

```text
/add گردنبند سفارشی |  | گردنبند | آویز رزینی دست‌ساز
```

برای افزودن یک نمای دیگر به محصول موجود، عکس را با شناسه محصول در کپشن بفرستید:

```text
/photo product-id
```

شناسه محصول را در فایل `public/catalog.json` پیدا کنید. ربات عکس اصلی را نگه می‌دارد و عکس تازه را به فهرست تصاویر همان محصول اضافه می‌کند. حداکثر ۸ عکس برای هر محصول پذیرفته می‌شود که عکس اصلی هم جزو این تعداد است. عکس و کاتالوگ در یک commit گیت‌هاب ثبت می‌شوند و پس از استقرار سایت نمایش داده خواهند شد. این دستور قیمت یا موجودی محصول را تغییر نمی‌دهد. فقط حساب تلگرام مدیر مجاز به انتشار عکس است.

برای ثبت متن فارسی و انگلیسی به‌صورت جداگانه، از `/add /bilingual` و سپس این هفت بخش به همین ترتیب استفاده کنید:

```text
/add /bilingual عنوان فارسی | عنوان انگلیسی | قیمت یا خالی | دسته‌بندی فارسی | دسته‌بندی انگلیسی | توضیحات فارسی | توضیحات انگلیسی
```

نمونه:

```text
/add /bilingual گوشواره سبز | Green earrings | ۸۵۰٬۰۰۰ تومان | گوشواره | Earrings | طرح کاشی ایرانی با جزئیات طلایی | Persian tilework with gold-tone details
```

The bot accepts JPG, PNG, or WebP photos up to 8 MB. The catalog uses the title, category, price, and description exactly as entered.

## Required secrets

Set these as secrets on the Cloudflare Worker. Do not commit real values.

| Variable | Purpose |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | Random 1 to 256 character string using letters, digits, `_`, or `-` |
| `TELEGRAM_ADMIN_USER_ID` | Numeric Telegram user ID allowed to publish photos |
| `TELEGRAM_ADMIN_CHAT_ID` | Numeric private chat ID that receives customer requests |
| `GITHUB_TOKEN` | Fine-grained token with Contents read and write access to this repository |
| `GITHUB_OWNER` | GitHub owner, default `Eh-Ho` |
| `GITHUB_REPO` | Repository name, default `spring_rezinart` |
| `GITHUB_BRANCH` | Branch that triggers the website deployment, default `main` |

For a private owner chat, `TELEGRAM_ADMIN_USER_ID` and `TELEGRAM_ADMIN_CHAT_ID` are usually the same number. Get the user ID from a trusted Telegram ID bot and send the bot `/start` once so it can message you.

## Cloudflare Worker deployment

The Worker is independent of where the website is hosted. From this directory, install Wrangler once or use `npx wrangler`:

```sh
npx wrangler login
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put TELEGRAM_ADMIN_USER_ID
npx wrangler secret put TELEGRAM_ADMIN_CHAT_ID
npx wrangler secret put GITHUB_TOKEN
npx wrangler deploy
```

The non-secret repository coordinates are in `wrangler.toml`. After deploy, use the Worker URL as the Telegram webhook endpoint for either site host.

## Vercel site deployment

For a Vercel site, set `NITRO_PRESET=vercel` and use `npm run build` as the build command. Connect the GitHub repository and configure deployment from the branch named by `GITHUB_BRANCH`. Telegram still sends updates to the standalone Cloudflare Worker URL.

## Register the Telegram webhook

Generate a random secret and save it as `TELEGRAM_WEBHOOK_SECRET` on the Cloudflare Worker. Then call Telegram's `setWebhook` once, replacing the placeholders with your values. Set `<WEBHOOK_URL>` to the Worker URL. URL encode the secret if needed.

```sh
curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=<WEBHOOK_URL>&secret_token=<WEBHOOK_SECRET>"
```

Telegram sends the secret in `X-Telegram-Bot-Api-Secret-Token`. The handler rejects requests without a matching header and ignores all product uploads from users outside `TELEGRAM_ADMIN_USER_ID`.

## GitHub permissions and deployment

Create a fine-grained personal access token limited to this repository and grant **Contents: Read and write**. The bot creates one Git commit containing both the photo under `public/artwork/` and the updated `public/catalog.json`, which keeps each deployment consistent. Make sure GitHub and the site host deploy from the same branch named by `GITHUB_BRANCH`.
