# Twin Cities · Beijing Central Axis & Ancient Rome

**Real-time 3D history classrooms built with Three.js and WebGL2 — walk from the Forbidden City and Beijing’s Central Axis into the streets, houses, and monuments of ancient Rome. Fully offline-ready and open source.**

**Live demos:** [Beijing Central Axis & Forbidden City](https://g2510.pages.dev/history/twin-cities/beijing/) · [Ancient Rome](https://g2510.pages.dev/history/twin-cities/rome/) · [Full book hub](https://g2510.pages.dev/history/twin-cities/)

**Offline downloads:** [Rome Ultra HTML](https://github.com/Swordslience/twin-cities/releases/download/rome-2026-12-30/rome-2026-12-30-ultra.html) · [Rome HD HTML](https://github.com/Swordslience/twin-cities/releases/download/rome-2026-12-30/rome-2026-12-30-hd.html) · [Beijing offline via in-page Pre-class Cache](https://g2510.pages.dev/history/twin-cities/beijing/)

**Portfolio:** [Unified showcase](https://g2510.pages.dev/history/twin-cities/showcase/) · [Athens repository](https://github.com/Swordslience/twin-cities-athens) · [37 vernacular dwellings](https://github.com/Swordslience/wanjia-villages) · [中文说明](README.zh-CN.md)

<table>
  <tr>
    <td width="50%"><img src="docs/readme/01_forbidden_city_taihe.webp" alt="Forbidden City — Hall of Supreme Harmony and marble terraces, real-time render" width="100%"><br><sub><b>Beijing · Forbidden City</b> — Hall of Supreme Harmony, tiered marble terraces and the Central Axis.</sub></td>
    <td width="50%"><img src="docs/readme/02_forbidden_city_roof_beasts.webp" alt="Forbidden City roof ridge beasts, real-time render" width="100%"><br><sub><b>Beijing · Roof details</b> — glazed tiles, ridge beasts and imperial roof ornaments up close.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/03_rome_colosseum.webp" alt="Colosseum of ancient Rome, real-time render" width="100%"><br><sub><b>Rome · Colosseum</b> — the amphitheatre and its surrounding plaza in real time.</sub></td>
    <td width="50%"><img src="docs/readme/04_rome_domus.webp" alt="Roman domus atrium and impluvium, real-time render" width="100%"><br><sub><b>Rome · Domus</b> — atrium, impluvium and painted rooms of a Roman house.</sub></td>
  </tr>
</table>

## Overview

**Twin Cities** pairs two major pre-modern urban worlds in one browser-based classroom tool. The Beijing chapter follows the Central Axis northward through Zhengyangmen, Tiananmen Square, the National Museum, the Forbidden City (Hall of Supreme Harmony, Qianqing Palace, Qin’an Hall) and Jingshan. The Rome chapter explores the Colosseum, aqueducts, forums, temples and domestic life.

Every important building has clickable camera viewpoints, guided explanations, labeled close-ups, cutaway views and zoomable image atlases. The site is pure static HTML/JavaScript with no backend and runs in WebGL2 browsers on desktop and mobile. Large scenes are offered in several quality tiers, and a built-in **Pre-class Cache** stores a chosen tier in the browser for classes with unreliable classroom networks.

## Highlights

- **Beijing Central Axis + Forbidden City** — 53 documented viewpoints, detailed roofs, ridge beasts, painted bands, terraces, gates and gardens.
- **Ancient Rome** — Colosseum, Forum, Pantheon, aqueducts, houses, temples and city-life scenes, including the Colossus of Sol and fountain plaza.
- **Four quality tiers** — Texture / Baked Light (best for laptops, integrated GPUs and phones), Balanced, Lightweight, and Ultra for high-end GPUs. Pick a tier explicitly on entry.
- **Classroom features** — guided viewpoints, free roam, cutaways, labels, day/night lighting, image atlas (“图览”), lesson comparison pages and an offline **Pre-class Cache**.
- **No backend** — static files, no server-side dependencies, no tracking; works from a USB drive when packaged as an offline build.

## Quality tiers

| Tier | Intended device | Notes |
|---|---|---|
| Texture / Baked Light | Laptops, integrated GPUs, phones | Baked 2048-class lighting textures with the core geometry; close to Ultra in composition at roughly 44% of Ultra’s transfer size. |
| Balanced | Standard computers and tablets | Reduced geometry and compressed textures. |
| Lightweight | Older computer labs and slow networks | Minimal model set and fastest startup. |
| Ultra | High-end GPUs (RTX 3060 class and above) | Full geometry, PBR materials, shadows, reflections and post-processing. |

The site remembers a chosen tier only when you select it in the quality chooser or switch it inside a chapter. For reliable classroom playback, choose a tier before class and cache it.

## Repository map

```text
index.html            Portal entry
release/              Build pipeline, atlas reader, packaging and QA scripts
js/ css/ data/        Runtime, styles and scene data
assets/               Lightweight assets, reference images and audio
rome/                 Ancient Rome scenes, build scripts, docs and alternative tree models
baked-edition/        Baked / low-spec edition sources and build scripts
film/                 Opening film assets
docs/                 QA reports, screenshots and detailed test records
vendor/               Three.js and third-party runtime libraries
```

## Run and rebuild

The online book hub is ready to use at <https://g2510.pages.dev/history/twin-cities/>. To serve locally, run any static file server at the repository root. Build scripts target Node.js 22 and Python 3.10+; full build and verification commands are documented in [README.zh-CN.md](README.zh-CN.md), [rome/README.md](rome/README.md) and `release/`.

## License & third-party assets

- **Original code, build scripts, documentation and original procedural scenes/models** are released under the [MIT License](LICENSE).
- **Third-party components and assets are not covered by the MIT license** and remain under their own terms — see [NOTICE.md](NOTICE.md) and [LICENSE.txt](LICENSE.txt).
  - three.js r170 — MIT License.
  - Forbidden City roof beasts, ridge ornaments and ridge finials — TRNKL, *Hall of Supreme Harmony*, **CC BY 4.0**; modifications are listed in `LICENSE.txt`.
  - Tiananmen crest detail — derived from a photo by Rabs003, **CC BY-SA 3.0** (see `docs/外景精修说明.md`).
  - Map outlines — © OpenStreetMap contributors, **ODbL**.
  - Poly Haven saplings — **CC0**; TreeGen-based cypress work — **MIT**; see `rome/` notices.
  - Tripo-generated masters (Forbidden City ridge-beast masters; Colossus of Sol) were generated by the project author; their use remains subject to Tripo’s terms. Review those terms before commercial redistribution.
- The repository is shared for classroom teaching, research and review. Please do not extract or resell third-party assets separately.

## Topics

`threejs` · `webgl` · `forbidden-city` · `ancient-rome` · `beijing-central-axis` · `3d-reconstruction` · `digital-humanities` · `cultural-heritage` · `history-education` · `offline-web-app`
