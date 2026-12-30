# Ghost Scanner source assets

Run the examples from the repository root. The game serves files from `dist/`. The originals in `authoring/` are for development and can stay out of production hosting.

## Source map

| Source under `authoring/` | Runtime file under `dist/` | Use |
| --- | --- | --- |
| `art/cover.png` | `cover.webp` | Menu key art |
| `art/hall.png` | `hall.webp` | Training hallway |
| `art/iron.png` | `iron.webp` | Embossed boss armor texture |
| `art/rod.png` | `rod.webp` | First-person cannon with 80 transparent rows cropped from the top |
| `art/pack.png` | `pack.webp` | Isolated backpack power cell |
| `meshes/Wailer.glb` | `wailer.bin` | Original Meshy Wailer mesh |
| `meshes/Gravewarden.glb` | `warden.bin` | Original Meshy Gravewarden mesh |
| `blender/diadem-build.py` | `diadem.bin` | Procedural skull, crown, teeth and horns |

The three environment and texture images are the original generated PNGs. The two prop PNGs are transparent Blender renders. These originals preserve the artwork without needing another image or mesh generation job.

## Meshes and props

The original tools used Blender 4.3.2 and its bundled Python modules. Put Blender on the command path. These commands write to `authoring/build/` and leave the shipped assets unchanged. Use a new output copy when experimenting, since another run replaces the previous build products.

```sh
blender -b --python-exit-code 1 -P authoring/blender/check.py
blender -b --python-exit-code 1 -P authoring/blender/bake.py
blender -b --python-exit-code 1 -P authoring/blender/pack-warden.py -- preview
blender -b --python-exit-code 1 -P authoring/blender/pack-warden.py -- bake
blender -b --python-exit-code 1 -P authoring/blender/diadem-build.py
blender -b --python-exit-code 1 -P authoring/blender/props.py -- rod
blender -b --python-exit-code 1 -P authoring/blender/props.py -- pack
```

The first two commands inspect and pack the Wailer. The next two inspect and pack the Gravewarden. Check the front view before changing mesh orientation. The Gravewarden packer accepts an optional yaw in degrees after `preview` or `bake`. The original used zero. The diadem script generates a separate sculpt and a preview. The prop script uses the bundled Bebas Neue font under `fonts/` with its SIL Open Font License and the standard Blender `studio.exr` world light.

The binary header contains two little-endian unsigned 32-bit counts for vertices and indices. Each vertex has seven little-endian float32 values for position XYZ, normal XYZ and sky visibility. Triangle indices are unsigned 16-bit values. The meshes face +Z with Y pointing up. The diadem stores negative values in the last slot. The integer part of the magnitude selects bone, obsidian, brass, recesses, glowing inlays or fangs in that order starting at one. The fractional part stores visibility.

Check the results before copying the three rebuilt binary files into `dist/`. The original Wailer has 13,208 triangles, the Gravewarden has 25,305 and the diadem has 41,862. If the mesh changes, revisit the eye, jaw, arm and crown coordinates in the game shaders.

## Preparing images

The examples use ImageMagick 7. Run them with the archived PNGs, or substitute `authoring/build/` for `authoring/art/` on the two prop commands after rerendering. Review the resulting files in `authoring/build/` before promoting them to `dist/`.

```sh
mkdir -p authoring/build
magick authoring/art/cover.png -quality 91 authoring/build/cover.webp
magick authoring/art/hall.png -quality 90 authoring/build/hall.webp
magick authoring/art/iron.png -quality 92 authoring/build/iron.webp
magick authoring/art/rod.png -crop 510x1030+0+80 +repage -quality 90 authoring/build/rod.webp
magick authoring/art/pack.png -quality 88 authoring/build/pack.webp
```

The runtime rod is 510 × 1030. Its beam starts at approximately (255, 41) in pixels from the upper left. The 845 × 930 pack has a cable connection at approximately (540, 843). Preserve these anchors when replacing either sprite.

## Original sound effects

These MP3s are source clips. The game plays shorter, mixed versions from `dist/audio/`. Approximate offsets were checked against the decoded waveforms. The two identical dragon uploads share one source file.

| Source under `authoring/audio/` | Runtime name | Approximate start | Approximate length |
| --- | --- | --- | --- |
| `charge.mp3` | `charge.mp3` | 0.085 s | 2.92 s |
| `dragon-studio-colossal-dragon-roar-329856.mp3` | `dragon.mp3` | 0.17 s | 5.47 s |
| `dffdv-monster-warrior-roar-195877.mp3` | `warrior.mp3` | 0.10 s | 4.80 s |
| `freesound_community-low-monster-roar-97413.mp3` | `low.mp3` | 0.15 s | 4.30 s |

For an edit, start with the original clip and audition it alongside the shipped version. The runtime charge clip uses 192 kbps MP3, and the roars use 160 kbps. Playback envelopes and the procedural scanner and beam sounds live in `dist/sound.js`. The source clips retain their respective rights. Their inclusion does not establish permission to redistribute a standalone effects collection.

## Reproducibility

Use the checked-in runtime files to reproduce the current release. The Blender scripts preserve the construction and baking process. Blender versions, lighting resources, rendering hardware and encoders may change individual pixels or binary values. WebP quality settings here are rebuild guidance. The original audio processing chain was not preserved, so matching the clip ranges alone may produce different levels and fades. The folder excludes test photographs, camera frames and diagnostic renders.
