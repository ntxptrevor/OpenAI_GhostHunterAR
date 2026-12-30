# Ghost Scanner verification

## Evidence at handoff

| Scope | Result | Evidence and limits |
| --- | --- | --- |
| Automated regression | Passed | All nine repository test scripts ran successfully under Node 24.24.0. They use synthetic inputs, mock browser APIs and in-memory peers. |
| Chrome browser checks | Observed | Portrait and landscape menus, Quick Hunt, equipment UI, simulated camera frames and pose coverage, room rotation, target moving on and off screen, photo and video previews. |
| Physical iPhone, iPad or Android | Pending | No physical-device run was verified. Safari permission prompts, live movement, tracking quality, heat, audio routing and saved-file playback need device checks. |
| Two physical phones | Pending | An in-memory link exercises game logic. Actual QR scanning, network discovery, reconnection and placement agreement on separate phones remain unverified. |
| Immersive AR hardware | Pending | The XR suite supplies synthetic poses, floor hits and planes. A live passthrough session remains unverified. |

A passing simulation establishes the behavior of the supplied inputs. It cannot establish a device's tracking accuracy, frame rate or codec support.

## Repeatable regression

From the repository root, use the same Node version as the handoff for the closest comparison. The scripts have no package installation step.

```sh
set -e
for suite in tests.mjs *-tests.mjs
do
  node "$suite"
done
```

| Script | What it checks |
| --- | --- |
| `tests.mjs` | 101 timer selections, walking and trace gates, solo stun and trap, boss evasion, co-op rules and a rear hiding spot |
| `solo-tests.mjs` | Bounded retreat at several frame intervals, turn wrap, pitch, cues, mapped hiding, interrupted movement, stun, trap and scare settings |
| `sensor-tests.mjs` | Synthetic motion and image sequences, stationary drift, gait filtering, heading corrections, camera selection and feed loss |
| `room-tests.mjs` | Placement gates, fallback distance, projection, tracking loss, stale beam and throw expiry, co-op boost, blast and linked win |
| `xr-tests.mjs` | Mock viewer transforms, floor hits, vertical planes, tracking interruption and session cleanup |
| `capture-tests.mjs` | Pointer and accessible activation, camera crop, layers, mock recorder formats, cancellation, rotation, 45-second cutoff and cleanup |
| `sound-tests.mjs` | Trigger timing, overlapping charge prevention, effects, equipment preview, recording bus, pause and mute |
| `splash-tests.mjs` | 32 simulated two-minute motion paths, continuity, speed and frame-rate independence |
| `stream-tests.mjs` | Endpoints, color, team boost, taper, reduced motion and frame repeatability |

## Device matrix

Use the same served revision on all devices. Open the HTTPS URL in the full browser. Confirm the page can load the models, WASM and audio on that network. Use a well-lit, uncluttered room with distinct features. Obtain consent before using a person as the boss or recording. Keep clear of stairs and traffic. Testers should stop walking before firing.

| Priority | Configuration | Scenarios | Status |
| --- | --- | --- | --- |
| 1 | iPhone Safari in portrait, with a repeat in landscape | A–F, H | Pending |
| 1 | Two iPhones on the same private Wi-Fi | G–H | Pending |
| 2 | iPad Safari with touch and a hardware keyboard if available | A–F, H | Pending |
| 2 | Android Chrome with immersive AR and DOM overlay | A–H, including XR placement and exit | Pending |
| 2 | Android Chrome without immersive AR, paired with an iPhone | B, E, G–H | Pending |
| 3 | Desktop Chrome with a keyboard and mouse | A, F. Try B only with a camera. | Partial browser evidence above |

## Scenarios and acceptance checks

**A. Entry and practice**

1. Start Quick Hunt from a fresh tab. Expect a hallway without a camera request. Confirm the field guide and equipment charge preview work.
2. Record both traces. The 20-second timer can expire before the evidence is complete. The ghost should appear only after both conditions pass.
3. Hold Proton Cannon on the ghost. Release early to check decay. Complete a stun, deliberately miss one throw, then aim and swipe the bottom-left switch upward. Verify the win count increases once and survives refresh if storage is enabled. Repeat with jump scares off.
4. Check that touch cancellation, switching focus and releasing Space do not leave a cannon firing. Check arrow keys, T and Escape where available.

**B. Permissions and recovery**

1. Deny the camera. Confirm the game offers recovery and Quick Hunt remains usable. Permit it and retry. Check the live view against a moving object. The camera path should never silently substitute the hallway.
2. Repeat with motion permission denied and a bright, textured wall. Record whether visual movement cues work. Compare against a blank wall. Phone motion estimates may be unavailable without stable features.
3. Pause, resume, lock the phone and switch tabs. Verify the timer pauses, held input clears and the feed resumes or offers recovery. End the hunt and verify camera access ends. A foreground pause may retain the camera.

**C. Full live hunt**

1. Keep the phone still, then pan slowly without walking. Look for false movement counts, especially during a full turn across the heading wrap. Follow the orange marker and hold for the EMF and temperature traces.
2. In a safe area, log at least 36 counts. Compare with the approximate distance walked. Record active time at first appearance. No ghost should appear before five minutes. Once ten active minutes have passed, missing counts or traces can still delay the encounter.
3. Stand still and watch the ghost recede. Turn away and back. Check that the radar blip and indicated bearing lead back to it. With jump scares off, report sudden changes in apparent range. Stun it, pan off target and check the trap misses. Re-aim for a second attempt.

**D. Friend as boss**

Frame one consenting person from head to toe. Have them turn their head, extend both arms, take a slow step and turn sideways. Inspect the head, hand and foot outlines at two distances. Record uncovered areas and time to reacquire after leaving frame. Check a moving partner can evade a throw and a still, centered partner can be caught. The digital costume can expose the person's real image during tracking loss.

**E. One-screen room scan**

Pan across more than 32° and take a small step if safe. Confirm placement waits for tracking and a valid aim. A scan can complete with estimated depth even if no floor hit exists. Place the ghost, rotate until it leaves view, then return to the original direction. Compare it against a marked location. Rescan after drift. On XR hardware, also test loss of tracking, resetting the reference space and exiting into the rear-camera fallback. The immersive view should hide the shutter.

**F. Photo, video and sound**

Tap the shutter and inspect the JPEG. Hold for several seconds, release, and play the clip with preview audio unmuted. Save it and reopen it outside the game. Compare the camera crop, costume, ghost and beam with the live display. The exported media excludes HTML controls. Record the actual container, dimensions, duration and audio result. Repeat muted, rotate during a clip, then test the 45-second limit. If recording is unsupported, verify photo recovery. The game should never ask for a microphone.

**G. Paired phones**

Open Two players on both phones. Host on P1. On P2 join and scan the host code. Have P1 scan the reply. Repeat with manual paste. Each player scans and places independently, side by side, targeting the same physical feature. Check the first player waits for the other. Recheck after interrupting one feed or pausing one player. Verify a dropped link cannot leave a remote cannon firing. Test a failed connection on an isolated guest network and confirm shared-screen recovery is available.

**H. Co-op combat**

Run once on a shared screen and again on a paired link. Compare one sustained hit with two simultaneous hits. A shared endpoint should boost charge. Crossing both beam interiors should show a single blast and change both players from 100 to 50 HP before other damage. Release both controls and repeat for 25 HP. Test a missed throw and a successful throw. Check that both players see matching health and final results.

## Record a device result

For each scenario, record the revision, device model, OS and browser versions, display orientation, permission choices, tracking route, lighting, observed outcome and reproducible steps. Use **Pass**, **Fail**, **Blocked** or **Not run**. A blocked hardware feature is a separate result from the fallback. Record measured drift and timing separately from subjective visual quality. Do not include pairing codes, raw room footage or identifiable photos in shared issue reports without permission.
