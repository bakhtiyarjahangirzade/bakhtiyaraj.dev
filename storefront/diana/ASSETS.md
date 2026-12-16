# Diana Mammadova site: assets and provenance

## Paintings (`src/works/`)
Eight images supplied by the site owner as sample works, cropped out of their frames and room mock-ups and
saved as WebP. They are stand-ins until Diana's own photographs replace them: put a file with the same
name in `src/works/` and edit `src/data.js` (title keys live in `src/i18n.js`). A ninth supplied image
carries another account's watermark and was left out.

Titles, sizes, years, prices, print editions and the artist text are placeholders written for the preview.
`config.preview` in `src/data.js` shows a note in the footer while that is true.

## Museum materials (`src/museum/tex/`)
Photographed PBR texture sets and the environment light are from [Poly Haven](https://polyhaven.com), all CC0.

| File prefix | Poly Haven asset | Use |
| --- | --- | --- |
| `floor-*` | herringbone_parquet (1k) | gallery floor |
| `lobby-*` | granite_tile (2k) | lobby floor |
| `stone-*` | marble_01 (2k) | lobby walls, door cases, skirting, cornice |
| `wall-*` | painted_plaster_wall (1k), diffuse normalised to neutral | gallery walls and ceilings (colour set in code) |
| `wood-*` | dark_wood (1k) | doors, ticket desk, benches |
| `leather-*` | brown_leather (512) | bench seats |
| `museum.hdr` | museum_of_ethnography, downsampled to 512 × 256 | image-based lighting |

Diffuse maps were toned (saturation, brightness) and everything re-encoded as WebP. Signs, plaques, light
glows and the laylight glass are drawn on canvas at run time.

## Type (`src/fonts/`)
Big Shoulders Display and Big Shoulders Stencil, Fraunces (italic, variable), Hanken Grotesk and Newsreader
(variable, used by the design options page), all under
the SIL Open Font License 1.1. Latin and Latin Extended subsets, so Azerbaijani and Turkish set correctly.
Licences sit beside the files.

## Code
three.js (MIT) is bundled by Vite. Sounds are synthesised with Web Audio; there are no audio files.

## Room stills

The four rooms of the product view (`src/rooms/*.webp`) were rendered for this site with Blender 5.3 (Cycles);
the scenes are built by `tools/rooms/build.py`. Furniture, plants and props are Poly Haven models and the
surfaces are Poly Haven texture sets, all CC0: `sofa_02`, `side_table_01`, `coffee_table_round_01`,
`modern_wooden_cabinet`, `dining_table`, `dining_chair_02`, `ClassicNightstand_01`, `throw_pillows_01`,
`potted_plant_01`, `potted_plant_02`, `ceramic_vase_01`, `ceramic_vase_03`, `ceramic_vase_04`,
`book_encyclopedia_set_01`, `brass_pot_01`, `wooden_cutting_board`, `lemon`, `wicker_basket_01`; textures
`wood_floor`, `herringbone_parquet`, `large_floor_tiles_02`, `oak_wood_planks`, `oak_veneer_01`,
`white_plaster_02`, `rough_linen`, `waffle_pique_cotton`, `knitted_fleece`. The bed, lamps and pendant are
modelled in the script.
