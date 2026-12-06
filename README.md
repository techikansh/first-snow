<img src="icons/icon-128.png" width="96" alt="">

# First Snow

Falling snow, a snow cap that builds up on top of the composer, and frosted corners on ChatGPT's
empty new-chat screen. It fades out as soon as the chat has a message (URL becomes `/c/…` or a
message bubble appears) and comes back on a fresh new chat.

Extras (same lifecycle as the snow):
- A Christmas tree pops up in the bottom-right corner (twinkling lights, glowing star, wiggles on hover).
  Change its lean with `TREE_TILT` in `content.js`.
- The composer frost melts as you type and refreezes when you clear it.
- Snowflakes drift away from your cursor.
- A shooting star crosses the sky every 15–35 s (dark mode only).
- A soft aurora breathes along the top edge (dark mode only, pure CSS).
- Tiny amber fairy lights drape into the top corners (hidden when the column is narrower than 760px so the header stays clear).
- A few translucent icicles hang under the composer.
- Every 30–45 s a faint Santa sleigh glides across the upper sky with a sparkle trail (first one ~10–18 s after load).

## Install (Chrome / Edge / Brave / Arc)
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Reload chatgpt.com.

## Controls
- `Alt/Option + Shift + S` toggles it on and off (remembered per browser).
- Respects `prefers-reduced-motion` (fewer, slower flakes).

## If ChatGPT changes its DOM
The hooks live at the top of `content.js`:
- composer input: `#prompt-textarea`
- "a message exists": `[data-message-author-role]`
- snow area: the `<main>` element
- send button: `[data-testid="send-button"]`

## License

MIT. See [LICENSE](LICENSE). Unofficial: not affiliated with OpenAI, and it may need updates when ChatGPT changes its page.
