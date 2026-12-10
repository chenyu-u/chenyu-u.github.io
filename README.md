# chenyu-u.github.io

Personal website of **Chenyu Li (李辰宇)**, Mechanical Engineering at the University of Toronto.
Live at **https://chenyu-u.github.io**

It is a plain static site: HTML, CSS and JavaScript files served as they are by GitHub Pages.
There is nothing to compile or build.

## Pages

| File | What it is |
|---|---|
| `index.html` | Home, "Things that move": the wind cover, then a gallery with one kinetic mobile (`home.js`), hung like a Calder and turned by Toronto's live wind. Nine modelled pieces, grouped on branches, stand for parts of my work: engineering (turbine team, projects, robotics), leadership (competitions, business), research (buildings) and life (sport, the Follow the Wind story, the 3D office). A catalogue beside it lists the same pieces; picking one brings the camera to it and opens its wall label, and a label's links fly the camera into the piece before the next page opens. Phones see the mobile from the side, with the catalogue as a strip of chips. |
| `story.html` | "Follow the wind", the 3D journey from the Rockies to Calgary, Toronto and Delft (`world.js`). In Delft the team's turbine runs in a model of the open-jet tunnel (`tunnel.js`, textures in `tex/`, made by `tools/gentex.py`), fading in over the landscape. |
| `experience.html` | Every role in full |
| `projects.html` | Work: all projects, with filters. The gearbox card at the top holds a live 3D SolidWorks model (`cad-viewer.js`) |
| `life.html` | Running (Strava), hobbies, travel map, volunteering |
| `resume.html` | Education, awards, skills and the resume request form |
| `coursework.html` | Courses by minor and the full plan term by term |
| `classic.html` | Old one-page portfolio address: forwards to the page that now holds each section |
| `laptop.html` | 3D office, linked from the side tab and footer (the projects page runs on the laptop screen) |
| `robot-sim.html` | Interactive robotic arm simulator and build notes |
| `project-*.html` | Project write-ups (EMA survey app, Bluetooth-controlled car, light-up drawer) |
| `map.html` | Full-screen travel map |

## Scripts and styles

| File | What it does |
|---|---|
| `world.js` | The 3D world behind the story page: scene, camera shots, lighting, weather, frame loop |
| `world-terrain.js` | The landscape as numbers: map of places, terrain height and colour, forests (no three.js) |
| `world-worker.js` | Runs `world-terrain.js` on a second thread so loading never stalls the page |
| `live-weather.js` | Current wind and weather in Toronto (Open-Meteo), shown on the cover and in the world |
| `sound.js` | Soundtrack for the home page (files in `audio/`) |
| `site-prefs.js`, `site-prefs.css` | Theme and language menus on every page, the fonts, the translations loader, and the rule that a reload on any page goes back to the home cover |
| `site.css`, `site.js` | Look and behaviour of the experience, projects, life and resume pages (photo viewer, filters, running log, request form) |
| `shell.css` | The header, footer and office tab every page shares |
| `travel-map.js` | The travel map on the life page |
| `cad-viewer.js` | 3D viewer for SolidWorks assemblies: ratio buttons, Run (gears turn at their true speeds), Explode (gears stop while apart), Covers, parts list with a plain name and role for each part, click a part to see what it is |
| `project.css` | Layout of the project write-ups (colours come from the shared tokens) |

## Folders

| Folder | Contents |
|---|---|
| `projects/`, `hobbies/`, `hockey/`, `travel/`, `img/`, `logos/` | Photos and logos, as web-sized WebP files |
| `fonts/`, `vendor/` | Fonts and third-party libraries, served from this site (see `vendor/README.md`) |
| `audio/` | Soundtrack recordings |
| `code/` | Arduino sketches linked from the project pages |
| `models/` | 3D models exported from SolidWorks (`.glb`) for the 3D viewer, one folder per project |
| `i18n/` | Chinese (`zh.js`) and German (`de.js`) translations, plus `glossary.json` |
| `tools/` | `shell.mjs` (writes the shared header and footer into every page), `i18n-sync.mjs` (finds and translates new English text), `optimize-images.mjs` (prepares photos), `cad.mjs` (shrinks a SolidWorks `.glb` export) |
| `.github/workflows/` | Automations: nightly Strava update, automatic translation |

## Editing

1. `git pull`
2. Edit the English in the `.html` files.
3. `git add -A`, `git commit -m "..."`, `git push`

To change a link in the header or footer, edit `tools/shell.mjs` and run `node tools/shell.mjs`
(the home page's header is written by hand in `index.html`).

Resume requests from `resume.html` are emailed to info.chenyuli@gmail.com through FormSubmit
(the address is in `site.js`). The very first request sends a one-time activation email: click its link.

Changes go live in about two minutes. New text is translated automatically on push
(DeepL; needs the `DEEPL_API_KEY` repository secret).

### Adding a photo

Camera photos are several megabytes each; the site only needs a fraction of that.
Convert a photo before adding it:

```
npm install --no-save sharp          (once)
node tools/optimize-images.mjs --replace travel/map/lisbon.jpg
```

This writes `travel/map/lisbon.webp` at the right size and prints the `<img>` tag to paste,
with its width and height. Keep your original photos somewhere outside this folder.

### Adding a SolidWorks model

Browsers cannot open `.SLDASM` or `.SLDPRT` files, so export the assembly once:

1. Open the top-level assembly in SolidWorks.
2. File > Save As, type **Extended Reality Binary (*.glb)**, Save. Every part keeps its SolidWorks name.
3. Shrink it (about 3 MB down to about 0.3 MB, no visible change):

```
npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@0.22   (once)
node tools/cad.mjs "C:/path/My_Assembly.glb" models/my-project/my-assembly.glb
```

4. Put a viewer on any page that has the three.js import map (see `projects.html`):

```html
<div class="cad" data-cad
     data-variants='[{"label":"Version A","src":"models/my-project/my-assembly.glb"}]'></div>
<script type="module" src="cad-viewer.js"></script>
```

Add more entries to `data-variants` for versions of the same design (they become buttons).
For a gear train, list the gears from input to output in `data-gears` as patterns of their
part names, for example `'["^GB-21","^GB-10","^GB-11"]'`. Tooth counts are read from the names
(`Pinion_24T`, `Compound_36T-16T`), and every part on a gear's axis turns with it.
`data-parts` and `data-speeds` point at elements that receive the parts list and the shaft speeds.
The header comment of `cad-viewer.js` lists every option.

### Trying the site on your computer

The home page uses JavaScript modules, which browsers only load from a web address,
so open the folder through a small local server rather than by double-clicking a file:

```
npx serve .          (or: python -m http.server)
```
