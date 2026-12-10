import { handleTelegramWebhook, type BotEnv } from "./handler";

export default {
  fetch(request: Request, env: BotEnv): Promise<Response> {
    return handleTelegramWebhook(request, env);
  },
};
