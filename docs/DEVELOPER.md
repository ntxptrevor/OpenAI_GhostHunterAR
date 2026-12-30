# OpenAI_GhostHunterAR · Ghost Scanner

[Play the game](https://ghost-scanner.ntxpllc-8595.chatgpt.site/) · [Architecture](ARCHITECTURE.md) · [Device checks](DEVICE-TESTS.md) · [Original assets](../authoring/README.md) · [Beam effect](PROTON-STREAM.md)

![The Wailer reaching out from a dark doorway](../dist/cover.webp)

An experimental camera game for mobile browsers. Hunt the Wailer, turn a consenting friend into the Gravewarden, or work together over local Wi-Fi. The private source repository is independent of the playable site.

## Start on a new computer

Use Git and Node.js 24 with npm. Windows, macOS and Linux use the same commands. The included tools accept Node.js 22.18 or newer. Sign into GitHub with an account that has access to this private repository.

```sh
git clone https://github.com/ntxptrevor/OpenAI_GhostHunterAR.git
cd OpenAI_GhostHunterAR
npm test
npm start
```

Open [localhost on port 4173](http://localhost:4173/). Choose **Quick hunt** to test without a camera or **Field guide → Proton pack → Test charge** to see the beam immediately. Restart the preview after changes. Stop it with Ctrl+C. If you downloaded a ZIP, extract it, change into the folder containing `package.json`, then run the last two commands.

The application ships as editable browser modules. All runtime assets, vision engines and model weights are checked in. No package installation, build, Git LFS, paid model generation or API credential is needed to play. For an exact handoff check run `npm run integrity` before editing. Run `npm run verify` for a fast asset validation after editing.

## Play on a phone

Open the [HTTPS game](https://ghost-scanner.ntxpllc-8595.chatgpt.site/) directly in Safari or Chrome. Give camera and motion access when prompted. Allow space to move away from steps, glass and traffic. Walk slowly. The map and instrument readings are estimates and game signals.

| Mode | Try this |
| --- | --- |
| Start hunt | Scan two traces, move around and wait for the randomly timed encounter. Center the ghost, hold the cannon, then swipe the trap up while it is stunned. |
| Quick hunt | Practice in the hallway. Drag or use arrows to aim, Space to fire, T for the trap and Escape to pause. |
| Two players | Choose a shared screen or host and join on one Wi-Fi network. Exchange the two QR codes. Sweep each phone, face the same open spot side by side and tap Place ghost. Cooperate for 3.4× stun power. Crossed beams halve each player's remaining health. |
| AR Overlay | Frame one willing friend head to toe. The armor and mask follow their pose. Tap the shutter for a photo or hold for a clip where available. |

The camera stays live in camera modes. Supported immersive AR sessions use WebXR. The browser camera path estimates a partial room from motion and image features. Separate phones do not share a surveyed coordinate system. Pause and rescan if the placement drifts. The overlay can lose body coverage. Get permission before recording.

## Work on another device

The preview serves only allowlisted files in `dist/`. To test changes on a phone, use an approved HTTPS static host or the included LAN preview on a trusted private network. The latter requires a locally trusted certificate with the computer's private IPv4 address in its subject alternative names. Keep PEM files outside this checkout. Replace the example values.

**macOS or Linux**

```sh
GHOST_LAN_IP=192.168.1.20 GHOST_HTTPS_CERT="$HOME/certs/lan.crt" GHOST_HTTPS_KEY="$HOME/certs/lan.key" npm run lan
```

**PowerShell**

```powershell
$env:GHOST_LAN_IP = '192.168.1.20'
$env:GHOST_HTTPS_CERT = "$HOME\certs\lan.crt"
$env:GHOST_HTTPS_KEY = "$HOME\certs\lan.key"
npm run lan
```

Open the HTTPS address printed by the server on the phone. Anyone who can reach this host and port can access the game. Set `GHOST_PORT` to change the port. Do not send or commit private keys.

## Continue development

| Location | Purpose |
| --- | --- |
| `dist/` | Editable source and complete static game. Deploy the contents of this directory only. |
| `authoring/` | Source PNGs, original meshes, Blender scripts, original audio and rebuild instructions. Optional for changing visuals. |
| `tools/` | Dependency-free preview, asset checks, tests and integrity check. Add new public files to the list in `tools/assets.mjs`. |
| `docs/` | Sensor, rendering, co-op and device notes, plus an implementation recipe for the proton stream. |
| `*tests.mjs` | Campaign and regression checks. Device-specific work remains in the [test plan](DEVICE-TESTS.md). |

Use a branch for changes. Run the tests, preview on a desktop, then run the appropriate phone checks. Regenerate `SHA256SUMS` with `npm run snapshot` only after reviewing intentional asset or source changes. The manifest covers `dist/` and `authoring/`. Commit the updated files together.

For release, serve `dist/` from a secure origin with JavaScript MIME types for JS and MJS and `application/wasm` for WASM. Keep relative paths and filename case intact. Enable camera, motion and spatial tracking for the game origin. Test the new build on HTTPS before replacing the live build. For rollback, republish the previous known-good `dist/` tree. No deployment token, production project binding, or automatic publishing pipeline is included.

## Privacy and reuse

Camera processing and capture happen on the device. Peer messages carry game state. Never commit recordings, pairing codes, environment files or device credentials. No ad SDK or analytics tracker is enabled. The repo contains no player photos. The game uses original characters and procedurally animated effects. Technical reference videos remain external.

This is a private handoff. No open-source license is granted for the complete game. Preserve the notices in `dist/vision/`, `dist/qr/`, `dist/*-license.txt` and `authoring/fonts/`. Confirm the source audio and model permissions before broader redistribution. See the [asset guide](../authoring/README.md).
