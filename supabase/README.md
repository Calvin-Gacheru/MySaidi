# Saidi on Telegram

A private assistant bot that runs on Supabase's free plan: chat, tasks, reminders, morning and evening messages, and Gmail with a Send button.

## What is here

- `functions/bot/core.ts`: chat, tasks, reminders and check-ins
- `functions/bot/mail.ts`: email cards and approval. Nothing is sent without a tap on Send
- `functions/bot/gs.ts`: the Google Apps Script that connects Gmail
- `functions/bot/index.ts`: the entry point. It checks a secret key on every request
- `migrations/`: the database, in a private schema
- `tests/bot.test.ts`: checks that use a pretend Telegram, AI and inbox

## Setting it up

1. Put your project reference in place of `YOUR-PROJECT-REF` in `migrations/20261226080500_saidi_heartbeat.sql`.
2. Apply the three migrations in order.
3. Deploy the `bot` function with JWT verification off, because it does its own checks.
4. Add the function secrets `TELEGRAM_BOT_TOKEN` and either `DEEPSEEK_API_KEY` or `ANTHROPIC_API_KEY`. With both, DeepSeek chats and Claude backs it up and reads email.
5. Read the one-time code: `select value from saidi.settings where key = 'pair_code'`. Send your bot `/start CODE`.
6. Send `/gmail` to the bot to connect email.

Never commit keys or the filled-in Gmail script.

## Testing

Install `@electric-sql/pglite`, then run:

    node --experimental-strip-types supabase/tests/bot.test.ts

Tested live: chat, reminders, web search and receiving email. Not tested live: sending email from the bot.
