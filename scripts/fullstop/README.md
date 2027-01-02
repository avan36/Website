# Fullstop

The letter pages are set in Fullstop, a typeface made for this site. It's
[Ysabeau](https://github.com/CatharsisFonts/Ysabeau) by Christian Thalmann, in
four fixed weights, with every dot redrawn as one big round ball: full stops,
the dots on the i and j, colons, commas and quotes. It keeps Ysabeau's license,
the SIL Open Font License (`src/fonts/OFL.txt`).

`build_font.py` makes the files in `src/fonts/` from Ysabeau's two variable fonts
(`Ysabeau[wght].ttf` and `Ysabeau-Italic[wght].ttf`, which Google Fonts keeps in
`ofl/ysabeau`):

```sh
pip install fonttools brotli
python3 scripts/fullstop/build_font.py ~/Downloads/Ysabeau
```

If the letters in "Hi, I'm Ambrose." change, measure them again for the tests of
the full stop's physics, then run the tests:

```sh
node scripts/fullstop/letters.mjs
npx vitest run src/fullstop
```

`letters.mjs` opens the real font in Chromium and reads the heading with the code
the page uses (`src/fullstop/measure.ts`), into `src/fullstop/__tests__/letters.json`.
If a throw no longer lands, its `known` numbers in `src/fullstop/arrivals.ts` need
finding again.

`share.mjs` draws the picture that shows when someone shares a link to a letter
page (`public/media/og-letter.png`). Run it again if the greeting, the colors or
the letters change. The island has its own, `og-default.png`.

```sh
node scripts/fullstop/share.mjs
```
