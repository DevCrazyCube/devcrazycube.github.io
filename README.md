<a href="https://devcrazycube.github.io">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="readme/portfolio-black.webp">
    <img src="readme/portfolio-white.webp" width="100%" alt="The top of the portfolio: Joyren Terken in large letters on a flowing pink, violet and blue paint, under a year of GitHub contributions and the line Web developer. I build software by directing AI agents.">
  </picture>
</a>

# devcrazycube.github.io

My portfolio and CV, live at **[devcrazycube.github.io](https://devcrazycube.github.io)**. I'm Joyren Terken, a web
developer who builds software by directing AI coding agents, and I'm open for work.

This repository is what GitHub Pages serves: the finished site, no build step.

| Address | What it shows |
| --- | --- |
| [/](https://devcrazycube.github.io) | Who I am, my projects, how I teach my agents and the skills they read |
| [/studysync](https://devcrazycube.github.io/studysync) | StudySync, the study app I founded |
| [/si](https://devcrazycube.github.io/si) | SI, one window for all my coding agents |
| [/cv](https://devcrazycube.github.io/cv) | My CV, also as a [PDF](https://devcrazycube.github.io/a/Joyren-Terken-CV.pdf) |

## How it works

- **One page, four addresses.** `index.html` holds the whole site; a small router reads the address and shows the
  right page. `studysync.html`, `si.html` and `cv.html` are copies of it, each with its own title, description and
  link preview, because GitHub Pages serves `studysync.html` at `/studysync` without a redirect. `404.html` sends
  addresses like `/studysync/` to the right place and anything else home.
- **The paint** (`js/paint.js`) is the marbled colour from SI, my agent app: a small fluid simulation in WebGL2 that
  you can push around with the pointer. One loop draws only the paint that is on screen. Without WebGL2 a CSS
  gradient stands in.
- **The pipe** (`js/three-pipe.min.js`, three.js r170): on a desktop one glass line leaves the cup at the top and
  runs down the page; as you scroll, the paint flows down it into the parts that fill.
- **Motion** comes from [GSAP](https://gsap.com) with ScrollTrigger and SplitText, and [Lenis](https://lenis.dev)
  for the scroll. With reduced motion on, the paint stands still, the pipe, the smooth scroll and the recordings
  stay off, and pages change with a quick fade.
- **`js/gh.js`** is a snapshot of my GitHub contribution calendar, drawn behind the name at the top.
- No framework, no cookies and no analytics. The only thing it keeps is your choice of a white or black page,
  in `localStorage`.

To run it locally, serve the folder and open it:

```sh
python3 -m http.server 8000   # then http://localhost:8000
```

## How it was made

AI coding agents (Claude Code and Codex) wrote the code; I decided what to build, wrote the briefs and judged every
round. Each design was first a prototype that an agent rendered and checked in a headless browser, on a phone and a
desktop and in both themes, before I saw it, and only my OK moved it forward. The site went through more than thirty
of those rounds. The prototypes, notes and tools live in a private repository; a script copies a finished round here.

## Credits

- [GSAP](https://gsap.com) 3.13 with ScrollTrigger and SplitText, under GreenSock's
  [standard license](https://gsap.com/standard-license)
- [three.js](https://threejs.org) r170, MIT
- [Lenis](https://github.com/darkroomengineering/lenis) 1.3, MIT
- [Figtree](https://github.com/erikdkennedy/figtree), SIL Open Font License 1.1 (`a/FIGTREE-LICENSE.txt`)
- [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), SIL Open Font License 1.1

The screens and films of StudySync and SI come from my own products, on demo data. The writing and pictures are
mine; the libraries and fonts keep their own licences.
