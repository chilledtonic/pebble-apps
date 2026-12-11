## 0.4.4

- Each bot on agent/chats now includes its avatar shape and color, and whether it is a group, so a watchapp can draw the avatar and tell groups from bots. A bot with no shape or color still appears, with those fields empty. The avatar image is not sent.

## 0.4.3

- Hold to speak could drop the message with "Grok Bot is responding slowly" when the Grok Bot computer was asleep (MOB-18002). Waking it takes about 10 seconds, and the plugin gave up on its own just before sending. It now allows for that wake-up and sends, leaving the send itself about 6 seconds of the app's 20 second limit.
- Each send logs how long the wake-up and the bot list took, how much time was left, whether it sent, and the box's run state. The logs carry the message length only, never the text.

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
