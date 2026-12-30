## Asset library and development

Open [the asset catalog](assets/index.html) locally after cloning to preview the characters, equipment and sound cues. The trap patch is for reference and is already represented in the game.
Run `npm test` and `npm run integrity` with Node.js 24. Use `npm start` to run the default game locally. See [development notes](docs/DEVELOPER.md) for setup and device testing.

- [Character profiles](assets/Characters/Profiles) link to meshes and portraits relative to `assets/`. Campaign and arcade models use separate folders.
- [Weapons](assets/Weapons) contains the cannon, pack, trap states and visual effects. [Sound](assets/Sound) includes original and runtime clips.
- [Authoring](authoring) contains editable source art, Blender scripts and mesh sources. Keep these files outside the public site.

### Alternate builds

These changes share the original Ghost Scanner code and modify overlapping files. To preserve each build, the runner applies its changes in a temporary directory. It leaves the default game untouched. Replace `test` with `start` to play locally.

| Command | Contents |
|---|---|
| `node tools/variant.mjs arcade test` | Arcade waves, versus, procedural bosses and team play |
| `node tools/variant.mjs midboss test` | Mandonlax and Ratchet Maw, artwork, effects and encounters |
| `node tools/variant.mjs trap test` | Mechanical trap, guide, sealing effects and audio |
| `node tools/variant.mjs combined test` | Campaign with the two midboss skins |
| `node tools/variant.mjs roster test` | Campaign snapshot at Sites commit 367f147 |

The arcade and midboss builds started from Sites v2 (792843e). The midboss source was captured at 828146d. The runner restores the shared v2 files before applying each build. The default runtime follows the linked site.

### Character and equipment exports

The two GLBs in `assets/Characters/Midboss` keep all 11 rigid joints and a four-second idle sample from the game. They use the original front projection. Side and rear views reuse that texture. The game draws the change of skin and translucent glow at runtime. To rebuild the GLBs from the two existing WebP skins, install FFmpeg and run `node tools/export-shell.mjs`.

For the animated TC-02 doors, run `blender -b --python-exit-code 1 -P authoring/blender/capture-cartridge.py`. To export the cannon and pack, run `blender -b --python-exit-code 1 -P authoring/blender/props-glb.py -- rod` and repeat with `pack`. Blender writes to `authoring/build`.

The catalog plays 38 distinct WAV effects. The three older `midboss-*` filenames match `original-*` byte for byte and remain available for compatibility. The three `mechanical-*` cues come from the alternate trap's 24 kHz generator, resampled to 48 kHz. Other WAVs are offline renders of the mixer recipes and can vary from browser playback. Use `byBuild` in the cue map to look up each event. The five alternate builds remain separate from the deployed game.
