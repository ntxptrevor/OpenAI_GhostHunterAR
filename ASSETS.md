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
