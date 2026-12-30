# OpenAI_GhostHunterAR architecture

Ghost Scanner is a static browser game. Serve the contents of `dist/` together over HTTPS from one origin. The modules, models, WASM files, QR libraries, sounds and fonts use relative URLs. The browser must receive JavaScript modules with a JavaScript MIME type and WASM as `application/wasm`. Opening an HTML file from Files on a phone does not provide the browser context the live game needs.

The game runs on the player's device. A host serves the assets. Two phones can exchange gameplay over a direct WebRTC data channel. There is no application server for accounts, camera inference, room maps or matchmaking.

## Frame pipeline

```mermaid
flowchart TD
  V["Camera frames and motion"] --> T["Sensors and local survey"]
  V --> B["One-person pose and mask"]
  X["WebXR pose and hit tests"] --> R["Co-op room placement"]
  T --> R
  T --> S["Solo hunt"]
  B --> S
  Q["Practice hallway"] --> S
  R --> D["Host simulation and local projection"]
  S --> F["Mesh, armor and optical effects"]
  D --> F
  F --> H["Display with controls and radar"]
  F --> C["Local photo or clip when available"]
```

`game.js` owns the session, permission requests, frame clock, input, audio and cleanup. It selects one of four paths.

| Mode | Input and placement | State owner |
| --- | --- | --- |
| Start hunt | Rear camera preferred, orientation, motion and visual estimates. Target positions use the current local room estimate. | Local `Hunt` |
| Quick hunt | Hallway image with drag or keyboard steering. No camera or walking requirement. | Local `Hunt` |
| AR Overlay | One consenting person in the camera feed. The tracked body replaces the autonomous target. | Local `Hunt` and `Tracker` |
| Two players | Shared screen or paired phones. Each screen scans and places its own ghost. Immersive AR is requested on supported browsers. Otherwise this path requires a rear camera. | One `Arena` on the shared screen or P1 |

### Permissions and interruption

- `sensors.js` requests motion permission when the browser exposes a permission method. It starts that request in the game-start gesture and opens a muted, inline video stream with audio disabled. Solo prefers the environment camera. Camera co-op requests it explicitly and rejects a reported front camera.
- Missing motion events can trigger optical tracking. A well-lit, textured scene helps. If camera access fails, solo offers a retry or Quick Hunt. An interrupted co-op session can try the rear-camera path and rescan.
- `controls.js` captures pointer IDs. Solo players turn the phone or drag the view, hold the cannon to fire and slide the trap switch upward through at least 65% of its travel before releasing. Arrow keys, Space, T and Escape cover desktop solo play. Co-op uses independently draggable cannon controls. Cancellation, loss of pointer capture and blur release held inputs.
- Pause stops simulation, releases controls and requests release of the optional screen wake lock. A foreground pause can keep the camera open. Leaving the page stops the ordinary camera stream. Resuming can require reacquisition and a fresh co-op scan. XR uses the browser's session and frame lifecycle.
- Where storage is available, `gs:captures`, `gs:audio`, `gs:float` and `gs:scares` retain a win count and preferences. Reduced motion disables jump scares by default. The count tracks trapped ghosts, independent of shutter use.

## Spatial model and confidence limits

Game coordinates use metres on a horizontal plane. Positive X points right and positive Y points forward from the initial heading. Heading increases clockwise in degrees, with wrapped differences across ±180°. Positive pitch looks up. Display coordinates use CSS pixels from the upper left. Rendering applies pixel density separately.

**Camera route.** `sensors.js` estimates the rear camera's direction from device orientation, filters discontinuities and rejects ambiguous flat-phone poses. Accelerometer pulses need sustained onset and release. `optical.js` estimates movement from small grayscale frames, suppressing stationary jitter and pure pans. If motion input goes stale, consistent optical translation can add movement counts.

`survey.js` combines estimated strides, initially 0.53 m per count, with matched image patches. Separated views with sufficient parallax can triangulate sparse points. Repeated observations support lines, gaps and corners. Matching a previous view can gently correct drift. A single pan cannot establish metric depth. The camera focal length and stride are estimates. Featureless surfaces, mirrors, people moving across the scene and poor lighting can produce ambiguous evidence.

**Immersive route.** `xr.js` checks for an immersive AR session with DOM overlay and camera passthrough. It requests local floor, hit testing and plane detection as optional features. It converts the XR coordinate frame to the same horizontal game axes, reads focal scale from the projection matrix and uses the first viewer orientation as the origin. It rejects emulated tracking. A reference-space reset clears placement and requests another scan. The browser composites the physical scene and keeps its pixels out of the recording canvas.

**Co-op scan.** `room.js` requires tracking, a heading span of at least 32° and 1.8 seconds of tracked scan time. A floor hit, at least three points, a wall, or movement qualifies the scan. Movement means a new count on the camera route or more than 0.21 m on XR. After 4.5 seconds the evidence requirement relaxes, while the tracking and sweep requirements remain. Placement also requires pitch within 38° of level and a candidate more than 1.15 m away.

A floor hit takes priority. Otherwise the game estimates a point in front of a wall or nearby feature cluster. Without depth evidence it uses 2.85 m ahead. The progress bar measures scan readiness. It does not grade map accuracy or certify that a floor was detected. The radar shows a 6 m radius, estimated geometry, the player's heading and target bearings. Empty sectors are unknown. This map is unsuitable for navigation, measurement or obstacle avoidance.

## Encounter rules

`hunt.js` owns the sequence from scanning through peek, hunt, stun, trap and win. Live hunts draw a delay of 300–600 active seconds and require 36 movement counts and both traces. Quick Hunt uses 20 seconds and both traces. The EMF opportunity opens at 4% of the delay and the cold spot at 42%. Readings are simulated clues. Missing a trace or movement requirement can extend a hunt beyond the timer.

`haunt.js` keeps the ghost at a room position as the camera turns. A mapped hiding place or camera edge determines its initial bearing. Autonomous movement retreats slowly, with a bounded curved route toward more distant hiding spots. Stun freezes the anchor. A short optional jump scare changes the visual projection. The user can still move toward or away from the anchor. The mapping estimate can drift.

Solo charge rises by 0.56 per second of beam contact and falls by 0.085 per second without contact. Stun lasts eight seconds. A successful throw needs alignment and more than 0.55 seconds remaining. A missed throw returns after about 1.4 seconds. In friend mode the target must stay present, aligned and below the speed threshold at launch and landing. This is a projected movement estimate, so camera movement also matters.

## Rendering and capture

- `specter.js` loads `wailer.bin`, `diadem.bin` and `warden.bin`. Each file begins with two unsigned 32-bit counts for vertices and indices. Each vertex stores seven float32 values for position, normal and ambient visibility. The triangle list uses unsigned 16-bit indices. Keep the combined vertex count below 65,536. The renderer uses WebGL with a Canvas 2D triangle fallback. The fallback has different shading and performance.
- `tracking.js` loads the bundled MediaPipe pose model from `vision/` on demand. One person's landmarks and mask are projected into the same centered camera crop. `mantle.js` expands the silhouette and draws articulated armor behind the 3D head and torso. This effect can lose coverage during rapid movement, occlusion or a tracking dropout. It provides no identity protection.
- `effects.js`, `duofx.js`, `stream.js` and `gear.js` draw reticles, beam emitters, particles, the trap and co-op blast. `sound.js` mixes loaded samples and synthesized effects through Web Audio. `splash.js` animates the menu separately.
- `capture.js` composites the camera or practice hallway, mantle, 3D surface and optical effects in the same render callback. HTML controls, the radar and CSS shading sit outside the export. Tap for a JPEG. Hold for 380 ms to start a clip and release to finish. Recording targets 24 fps, stops at 45 seconds and prefers MP4 before WebM or a browser-selected format. Long edges target up to 1,920 px for stills and 1,280 px for video, subject to pixel budgets. Rotation or a feed change can finish a recording early.
- The game can add its own audio mix when sound is enabled and the browser supports it. No microphone audio is requested. Capture is disabled in immersive XR, scan, trap and final states. Save or share from the local preview before leaving it. Dismissing the preview revokes the object URL.

## Co-op protocol

`pair.js` displays a code and scans via a supported barcode detector or the bundled QR decoder. Manual paste is available. P1 creates an offer. P2 scans it and generates an answer. P1 scans the answer. Pairing codes contain connection information and should only be exchanged with the intended player.

`link.js` gathers local ICE candidates before presenting a code. It accepts local or private host candidates and mDNS aliases. There are no configured STUN or TURN servers, relays or media tracks. The token starts with `GS1`, an offer or answer marker, and a compressed or plain marker. The payload is URL-safe base64. Compressed messages require compatible browser decompression. The reliable ordered WebRTC data channel uses the label `ghost-scanner-ar-v2` and carries JSON objects up to 8,192 characters.

| Message | Direction | Meaning |
| --- | --- | --- |
| `ready`, `paused`, `quit` | Either way | Coordinate placement, suspension and exit |
| `input`, `toss` | P2 to P1 | Normalized screen aim, beam state, target visibility and target-relative offsets, plus a throw request |
| `game` | P1 to P2 | Authoritative simulated target, movement clock, beams, health, charge, shot, blast and event sequence |

Each phone anchors the game plane independently. Stand side by side and place the ghost on the same visible feature. The host sends simulated coordinates. Each device projects them into its own view. Aim offsets divide the screen-space error by projected ghost height. P1 tests linked beam crossings in a common target-relative plane. The devices exchange neither a shared spatial map nor a calibrated physical transform. Different orientations and scale estimates can disagree.

The typical packet interval is just over 48 ms. Stale remote fire and queued throws expire after 250 ms. A pause, lost tracking, unready partner or more than 2.3 seconds without a packet can halt the fight. A disconnected channel can end the round. Guest-network isolation or local connectivity restrictions can prevent pairing. Shared-screen mode bypasses the network.

`arena.js` gives each player 100 HP. One hit charges at 0.255 per second and two at 0.86, displayed as 3.4×. Intersecting beam interiors halve each remaining HP total, rounded down, and clear charge. A common endpoint is allowed. Release both cannons after a blast. The ghost can damage both players by 10 HP per strike. Either player reaching zero ends the match.

## Maintenance priorities

Run [the verification matrix](DEVICE-TESTS.md) before relying on a new phone or browser. Prioritize paired physical placement error, thermal performance of pose inference, recording playback and re-entry after interruptions. If both phones must agree on one precise physical position, add explicit common-anchor calibration and measure reprojection error. Keep source artwork in `authoring/` separate from the deployable `dist/` tree.
