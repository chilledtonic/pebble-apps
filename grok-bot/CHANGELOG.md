## 0.4.2

- "Tell the work bot to deploy" now goes to the bot whose nickname or name matches "work", with only "deploy" as the message. Before, it went to the default bot with the whole sentence. It needs "to", ":" or "," after "bot", "chat" or "session"; "tell Grok Bot to …" still goes to the default bot.
- A spoken name with "Grok Bot" in front or "bot" after it finds the bot when the full name matches nothing. "No Grok Bot matches" now says which name it looked for.

## 0.4.1

- Sign-in could fail with "Could not reach Grok Bot" right after the browser said "All set" (MOB-17409). Boxes that Cursor gives a port token instead of a network token are now reached with it, as the Grok Bot desktop app does.
- More sign-in logging, so the next failure says why: each box lookup logs which fields Cursor returned and which box header was sent (names only), network errors and timeouts log their redacted message, and a failed box request logs its redacted error body.

## 0.4.0

- Simpler settings, in the style of the Claude plugin: one row per thing you say and where it goes. One dropdown sets where hold to speak and "Tell Grok …" go; choosing a bot saves it.
- Settings show nicknames as chips with "Edit names", and that "… tell my *bot name* to …" sends to the bot with those words in its name.
- Signed out, settings show only the sign-in button. Sign in again, sign out and reload bots are under Account.
- Clearer wording: drop the duplicated status lines and explain the unofficial API.
