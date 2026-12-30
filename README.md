<img src="icons/icon-128.png" width="96" alt="">

# Stillwater

Small, calm scenes for ChatGPT's empty new-chat screen. The page itself stays as it is: one scene sits at the
bottom, and each one has a little event of its own when you send. It fades out as soon as the chat has a message
(URL becomes `/c/…` or a message bubble appears) and comes back on a fresh new chat.

There are twelve looks. Pick one in the toolbar popup:
- **Village** (the default), described below.
- **Castle:** a castle on a crag above a lake, its 24 windows reflected in the water. Floating
  candles hang beside the composer and an owl carries a letter across now and then. No tree, fairy lights or
  sleigh.
- **Stars:** the quietest. A reindeer constellation in the corner gains one star a day, antlers last. Days
  still to come show as small rings. No tree, fairy lights, sleigh or village.
- **Ink:** one sweep of a palm paints a mountain, a swordsman steps onto its peak and a dragon draws itself
  towards him. When you send, he leaps and cuts, and the dragon bursts into ink. Every new chat paints a different
  mountain; click it for another. The plum branch is an old Chinese winter calendar: 9 blossoms of 9 petals,
  one petal a day from 22 December until spring. Click it to see the day.
- **Fireside:** a stone fireplace, a sleeping cat and snow at the window. The garland gains one light a day until
  Christmas Eve and the mantel clock shows the real time. The fire grows a little as you write, and the cat looks up at
  longer messages. When you send, your message folds into a letter and flies into the fire. You can stroke the cat
  and stir the fire.

Seven quiet looks fit any season. They have no snow, frost, fairy lights or tree, only a small scene at the bottom:
- **Lanterns:** a pagoda and a bridge on still water, with a few paper lanterns drifting beside the composer. When you
  send, four more rise from the bridge.
- **Wave:** one great wave, a small mountain and a boat. When you send, the foam turns into birds.
- **Blossom:** a cherry tree and a stone lantern. When you send, a gust takes some petals along.
- **Black Hole:** a black hole with a slowly turning disc and a small planet. The bent light is worked out from the real equations for a
  black hole that does not spin. When you send, your message breaks into lines of light and is pulled in.
- **Temple:** a stone temple below a Himalayan peak, with oil lamps on its steps. When you send, lights climb the tower
  and lamps rise into the sky.
- **Lighthouse:** a tower on a headland, a slow beam and a small ship. When you send, the beam swings from your message
  to the ship, and the ship flashes back.
- **Koi Pond:** three koi, lotus flowers and a bamboo spout. When you send, one of the koi leaps.

Click the scene to see its little event again. The Snowfall setting does nothing in these seven.

In Ink, Fireside and the quiet looks the send-off lasts under two seconds, over the page and never in its way: any key, click or
scroll ends it at once. With `prefers-reduced-motion` these looks are still pictures without opening or send-off.

`dev/compare.html` shows all looks under each other, and `dev/studio.html` freezes Ink and Fireside at any moment for a close look.

Along the bottom of the Village look sits a small winter village:
- It works like an advent calendar. One more window lights up each day from 1 to 24 December, the church
  tower last. All 24 stay lit until 6 January; the rest of the year six are on.
- The glow behind the mountains follows your clock: dusk, night, dawn, day.
- In dark mode the moon is out from 4pm to 8am, in its real phase for that date. Where the composer sits
  high (project pages), it moves into the margin beside it, or stays away if there is no room.
- It only uses empty space below the composer, page text stays readable through it, and it hides in small windows.

Things to click (clicks still reach the page as usual):
- the village: the windows light up again and you see how many days are left
- the tree: snow falls off and the lights change colour
- empty space: a gust blows the snow away

While a dialog (such as "Create project") covers the composer, everything above hides, and it comes back
when the dialog closes.

Extras (same lifecycle as the snow):
- A Christmas tree pops up in the bottom-right corner (twinkling lights, glowing star, wiggles on hover).
  It never blocks clicks, and stays away in small windows or when it would cover a button.
  Change its lean with `TREE_TILT` in `content.js`.
- The composer frost melts as you type and refreezes when you clear it. It leaves the buttons clear.
- While there is text in the composer the snow slows and dims, and nothing new crosses the sky.
- A handful of real six-armed snowflakes drift and turn slowly among the small ones.
- The snow on the composer piles up for about two minutes and droops over the edge, but never reaches the greeting.
- Flakes fade as they pass the greeting, so it stays readable.
- When you send, the snow cap lifts off as a puff of powder.
- Snowflakes drift away from your cursor.
- A shooting star crosses the sky every 15–35 s (dark mode only).
- A soft aurora breathes along the top edge (dark mode only, pure CSS).
- Tiny amber fairy lights drape into the top corners (hidden when the column is narrower than 760px so the header stays clear).
- A few small clusters of icicles hang under the composer.
- Every 30–45 s a faint Santa sleigh glides across the upper sky with a sparkle trail (first one ~10–18 s after load).
  It never shares the sky with a shooting star.

## Install (Chrome / Edge / Brave / Arc)
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Reload chatgpt.com.

After changing or updating the files, press the reload arrow on Stillwater's card in
`chrome://extensions`, then reload chatgpt.com.

## Controls
- Click the toolbar icon for on/off, snowfall (light, normal, heavy), decorations (tree, fairy lights, sleigh)
  and the winter village (with the moon).
  It also says whether it is snowing in the current tab and, if not, why.
- `Alt/Option + Shift + S` toggles it on and off. A short message confirms it.
- Respects `prefers-reduced-motion` (fewer, slower flakes).

Settings are saved in this browser with the `storage` permission. Nothing is sent anywhere. See [PRIVACY.md](PRIVACY.md).

## If ChatGPT changes its DOM
Click the toolbar icon first: it says what went wrong. The same reason is logged in the page's
console as `[Stillwater] off: …`. The hooks live near the top of `content.js`:
- composer input: `INPUT_SEL`, then `COMPOSER_SEL`, then any wide text box (`ANY_INPUT_SEL`)
- "a message exists": `MESSAGE_SEL` and `TRANSCRIPT_SEL` (only counts what is really visible)
- snow area: the `<main>` element
- send button: `SEND_SEL`

`dev/preview.html` imitates both ChatGPT layouts, so you can test without logging in. Serve this folder
(`python3 -m http.server 8799`) and open `http://localhost:8799/dev/preview.html?shell=new&theme=dark`.
The options are listed at the top of that file.

## Chrome Web Store
`dev/package.sh` builds the zip to upload. The listing text and pictures are in [store/](store/).

## License

MIT. See [LICENSE](LICENSE). Unofficial: not affiliated with OpenAI, and it may need updates when ChatGPT changes its page.
