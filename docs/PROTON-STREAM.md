# Building and testing the proton stream

The same renderer drives the equipment preview, solo hunt, friend overlay and both players in co-op. It draws onto the existing effects canvas in CSS pixels, so the stream is present in captured media.

## Reference and evidence

The [linked thumbnail](https://i.ytimg.com/vi/-xaDnW6tY9w/maxresdefault.jpg) identifies [Nomad R Productions' DaVinci Resolve tutorial](https://www.youtube.com/watch?v=-xaDnW6tY9w), published November 20, 2021. The image supplies the bright warm ribbon, cooler outer strands, perspective taper and small flare at the far end. The author's published chapter list and [companion overview](https://dvresolve.com/tutorial/ghostbusters-proton-energy-beam-fusion/) identify the stages below. The tutorial uses a compositor. Our numerical settings and real-time geometry are original browser implementation choices. A transcript and continuous video frames were unavailable. These chapter times are reference points, not verified software instructions.

| Reference | Implementation |
| --- | --- |
| [00:07](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=7s) | Use the projected muzzle as the near end. Rotate a local axis to the true aim point. Interpolate 56 intervals and fill both edges of a tapered ribbon. |
| [03:16](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=196s) | Send three uneven blue-violet branches along the axis. Multiply lateral displacement by an envelope that vanishes at both ends. |
| [06:59](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=419s) | Vary phase downstream in simulation seconds. Scale width and amplitude with distance. Preserve blue and orange team identification. |
| [07:33](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=453s) | Sample only the electrical paths a second time 32 ms earlier. This produces short trails without storing any camera history for the effect. |
| [07:52](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=472s) | Add a radial glow and star at contact. Successful hits produce a larger flare and falling sparks. Keep the rest of the camera frame untouched. |
| [09:05](https://www.youtube.com/watch?v=-xaDnW6tY9w&t=545s) | Review at full speed. Check the muzzle, aim point and scene readability against bright walls and dim backgrounds. |

## Adapt the effect

1. Keep [gear.js](../dist/gear.js) responsible for the rod pose. Pass the returned muzzle point to [stream.js](../dist/stream.js). Its other inputs are the canvas context, time in seconds, target X and Y, and optional hit, player, duo and boost flags.
2. Adjust the two palettes in `plasma` and the envelope in `stream`. Draw the dark outline first, then composite the colored ribbons additively. Keep the bright band small so it reads at night without flooding the frame.
3. Keep gameplay alignment and crossing checks in [arena.js](../dist/arena.js). A decorative branch touching another stream must never take health. A shared endpoint is a cooperative hit.
4. Use **Field guide → Proton pack → Test charge**. Listen for a single charging cue and look for the return to the pack after roughly three seconds. Reduced motion should show a still sample. Run `node stream-tests.mjs` for endpoint, animation, taper, team, boost and reduced-motion checks.
5. Try both players in a real room before signing off hardware performance. Check that the HUD stays readable, the flare does not flash across the whole view and releasing a cannon clears its stream.

The equipment preview uses the same functions as the hunt. No video frames, third-party project files, reference photography or tutorial audio are embedded.
