# Key Pad

Move with WASD, arrow keys or the on-screen keys. Toggle the sound with the speaker.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Use `npm run build` for a production build. Open with `?lang=tr` for Turkish.

[Main component](src/components/lab/KeyPad.svelte)

## Sound

Key presses and releases use a short CC0 mechanical keyboard recording. The browser synthesizes the quiet footsteps. The walker position is exported for optional backdrop effects.

## License

Original code © 2026 Barbaros Hasan Gül · [MIT](LICENSE).
