# Chrome Web Store listing

Copy each part into the field with the same name in the developer dashboard.

## Store listing tab

**Title** (comes from the manifest): Stillwater: quiet scenes for ChatGPT

**Summary** (comes from the manifest): Small, calm scenes for ChatGPT's new-chat screen. Twelve looks, from a koi pond to a black hole. They fade once you start chatting.

**Category:** Functionality & UI (under "Make Chrome Yours")

**Language:** English

**Description:**

```
Stillwater puts one small, calm scene on ChatGPT's empty new-chat screen. The page itself stays as it is, the middle stays clear, and the scene fades away once your chat begins.

TWELVE LOOKS
• Black Hole: a slowly turning ring of light, bent the way real physics bends it
• Koi Pond: three koi, lotus flowers and fireflies
• Lighthouse: a slow beam over the sea and a small ship
• Temple: a stone temple under a snowy peak, with floating oil lamps
• Lanterns: a pagoda and a bridge on still water
• Wave: one great wave and a small boat
• Blossom: a cherry tree and drifting petals
• Ink: a mountain, a swordsman and a dragon, painted in ink
• Fireside: a stone fireplace and a sleeping cat
• Village, Castle and Stars: winter scenes that light up a little more each day until Christmas Eve

THEY ANSWER WHEN YOU SEND
Send a message and a koi leaps, the lighthouse signals the ship, or your words spiral into the black hole. These moments are short and never block the page: in the animated send-offs, any key, click or scroll ends them.

MADE TO STAY OUT OF THE WAY
• Works in light and dark mode
• Never blocks a click
• Hides in small windows and behind dialogs
• Respects your "reduce motion" setting
• Turn it on or off from the toolbar, or with Alt+Shift+S (Option+Shift+S on a Mac)

PRIVATE
No account, no ads, no tracking. Your messages are never saved or sent. The only thing it stores is your chosen settings, in your own browser.

Free and open source: https://github.com/techikansh/first-snow

Stillwater is unofficial. It is not affiliated with, endorsed by or made by OpenAI. ChatGPT is a trademark of OpenAI.
```

**Pictures** (all in this folder):

| Field | File |
|---|---|
| Store icon | `../icons/icon-128.png` |
| Screenshots, in this order | `screenshot-1.png` to `screenshot-5.png` |
| Small promo tile | `promo-small-440x280.png` |
| Marquee promo tile | `promo-marquee-1400x560.png` |

**Homepage URL:** https://github.com/techikansh/first-snow

**Support URL:** https://github.com/techikansh/first-snow/issues

**Mature content:** No

## Privacy tab

**Single purpose:**

```
Stillwater decorates ChatGPT's empty new-chat screen with a small animated scene.
```

**Why it needs `storage`:**

```
Saves the user's own settings (on or off, chosen look, snowfall, scenery, decorations) in their browser so they are kept between visits. Nothing else is stored.
```

**Why it needs access to chatgpt.com and chat.openai.com:**

```
The scene is drawn on ChatGPT's new-chat screen, so the content script has to run there. It finds the message box to place the scene around it, checks whether the chat already has messages so it can disappear, and counts the characters typed so the scene can react. It does not save or send any page content. It runs on no other site.
```

**Remote code:** No, I am not using remote code.

**Data use:** tick none of the data types. Then tick the three statements at the bottom (not selling data, not using it for unrelated purposes, not using it for credit checks). They are true for this extension.

**Privacy policy URL:** https://github.com/techikansh/first-snow/blob/main/PRIVACY.md

## Distribution tab

- **Payment:** free
- **Visibility:** public
- **Regions:** all

## Test instructions

```
No login to the extension is needed. Open https://chatgpt.com and start a new chat: the scene appears at the bottom of the empty page. Click the toolbar icon to switch looks. Type a message and send it to see the scene react and fade away.
```
