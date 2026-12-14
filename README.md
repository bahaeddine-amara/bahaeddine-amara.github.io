# Bahaeddine Amara · portfolio

**Live:** https://bahaeddine-amara.github.io · English, with a French toggle (`?lang=fr`)

> I build AI systems that know what they’re not allowed to decide.

A hand-built static site: plain HTML, CSS and JavaScript, no framework, no build step, no cookies, no tracking.

**Controlled chaos.** The page is playful on the surface and strict underneath. A **chaos dial** in the top bar (0 to 100, default 35) scales every rotation, scatter and speed. At 0 the page is completely still, and everything still works. Visitors whose system asks for reduced motion start at 15.

- **Hero:** your portrait drawn in particles, draggable stickers for your passions
- **At a glance:** the ten-second version for recruiters, with the CV download and contact links
- **Case studies:** ClaimShield AI (multi-agent claims review) and Vigil’s Trainer agent (self-healing MLOps), each with a live demo
- **Failure ledger:** 19 real failures across projects, filterable by project and kind
- **Off the clock:** football, Ronaldo, Formula 1, One Piece, gym, running, chess and Hyrox, as particle shapes; a mate-in-one puzzle
- **Scouting report:** soft skills on a radar chart, each with an example from a real project (self-assessed)
- **CV:** one page, English and French, in the same layout as the original CVs, as printable HTML and as PDF

## Structure

```
index.html              the page (all English text lives here)
404.html                the "offside" page
assets/css/style.css    design system: muted palette, scene colours, layout
assets/js/i18n.js       French text for the page, plus the citation sources
assets/js/main.js       chaos dial, language switch, scene colours, cursor, loader, reveals
assets/js/fx.js         letter effects, stickers, manifesto, marquees, horizontal project track
assets/js/particles.js  the particle portrait and the passion shapes
assets/js/play.js       chess puzzle, player card, soft-skill radar, kit bag physics
assets/js/claim.js      demo 1: claim routing
assets/js/trainer.js    demo 2: ship it or not
assets/js/ledger.js     the failure ledger (English and French)
assets/img/             portrait cutout (me.webp), favicon, touch icon, social preview (og.png)
cv/en.html, cv/fr.html  the CV pages; cv/photo.jpg; cv/*.pdf are their PDF exports
```

The kit-bag physics uses Matter.js 0.19.0, loaded from jsDelivr only when that section comes into view. If it can’t load, the skills simply show as a tidy list.

## Editing

- **English text:** edit it in `index.html`.
- **French text:** find the same `data-i18n="key"` in `assets/js/i18n.js` and edit that key.
- **Colours:** the six tokens at the top of `assets/css/style.css` (`--ink`, `--paper`, `--volt`, `--red`, `--violet`, `--gold`). The names are historical; the values are the softened palette.
- **CV:** edit `cv/en.html` and `cv/fr.html`. To update the PDFs, open the page in Edge or Chrome, press Ctrl+P, choose *Save as PDF*, set *Margins* to *None*, turn on *Background graphics*, and save over `cv/Bahaeddine_Amara_CV_EN.pdf` (or `_FR.pdf`). Check that it is still one page.
- **Preview locally:** in this folder run `python -m http.server 8000`, then open http://localhost:8000. Opening `index.html` directly from disk will not draw the particle portrait.

## Publishing on GitHub Pages (free)

1. Create a **public** repository named exactly `bahaeddine-amara.github.io` on the `bahaeddine-amara` account.
2. Upload the contents of this folder to it (the files themselves, not the folder around them).
3. In the repository, open **Settings → Pages**, set **Source** to *Deploy from a branch*, pick `main` and `/ (root)`, and save.
4. After a minute or two the site is live at https://bahaeddine-amara.github.io, with HTTPS.

Every new commit to `main` republishes the site automatically. To update an existing site, upload the changed files over the old ones.
