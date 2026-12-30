<a href="https://chinmaya1910.github.io/Portfolio/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="https://github.com/Chinmaya1910/Portfolio/raw/main/images/opening-still.webp">
    <img src="images/opening.webp" width="100%" alt="The opening of my website: an orange table tennis ball hops from left to right and plays the name Chinmaya, letter by letter.">
  </picture>
</a>

# Chinmaya Mallappa Giriyappa · Portfolio

My website: backend and cloud work, told on a table tennis table. English and German, light and dark.

**Live:** https://chinmaya1910.github.io/Portfolio/

## Run it on your computer

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/. There is nothing to install or build. Opened directly as a file, `index.html` shows the still version, because browsers only load the moving part from a server.

## Put it online

GitHub Pages serves the `main` branch from its root folder, so a merge into `main` is the release. Before merging, run

```sh
node tests/check.mjs
```

It checks that every link and file exists, that the English and German pages are built the same way, and that nothing is loaded from other servers. It also reminds you when the Impressum still has a blank.

## Where things are

| Path | What it is |
| --- | --- |
| `index.html`, `de/index.html` | The homepage with all its texts |
| `projects/`, `de/projects/` | Four case studies |
| `impressum/` | Legal notice and privacy, German first, English below |
| `images/` | The CV in both languages, and the picture at the top of this page |
| `assets/site.css`, `assets/site.js`, `assets/start.js` | Look, theme, menu, language link and copy button of every page |
| `assets/home.css`, `assets/home/` | The moving homepage, starting with `main.js` |
| `assets/pictures.js`, `assets/case.js` | The five small live pictures of the projects |
| `portfolio.html`, `studies/` | Forward old addresses to the new pages |

## Change something

- **A text:** edit it in the English page and in the German one. The scenes measure the texts and make room by themselves.
- **A project:** the scoreboard has room for exactly five. Change its `sheet` and its name in both homepages, and draw its picture in `assets/pictures.js`.
- **The CV:** replace the two PDFs in `images/` and keep their names. They are public, so leave out the phone number.
- **The photo:** replace `assets/portrait.webp`, about 1200 pixels wide with a transparent background. If its shape differs, adjust `PHOTO` in `assets/home/layout.js` and the `aspect-ratio` of `.about .me` in `assets/site.css`.
- **The colors:** the pages take them from the top of `assets/site.css`, the scenes from `assets/home/colors.js`.

## How the homepage works

The HTML and `site.css` alone are a finished page. If the browser can draw in 3D, the window is high enough and the visitor hasn't asked for less motion, `start.js` adds the class `live`, and the same texts become one long scroll through six scenes. `timeline.js` holds the running order, `ball.js` the ball. If anything fails, the page goes back to the still version.

It uses WebGL without a library, sets no cookies and asks no other server for anything. The only thing it remembers is the chosen theme, on the visitor's own device.

## Where the facts come from

- Jobs, dates, results and tools: my resumes from December 2026.
- QueryBlocks: my evaluation from 12 November 2026, done with the [UCI Online Retail](https://doi.org/10.24432/C5BW33) data. Update the page when the user study is finished.
- Smart mariculture: the final report of my bachelor's team from 2022.
- The fluid simulation code is private, so the page doesn't link to it.

## Licenses

The code is under the [Apache License 2.0](LICENSE). The typeface, [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), is under the [SIL Open Font License](assets/fonts/OFL.txt). The photo and both CVs are mine and not part of either license.
