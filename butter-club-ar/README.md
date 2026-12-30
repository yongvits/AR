# The Butter Club · Mushroom WebAR v2.1

Standalone mobile WebAR demo, built from the two cup-side photographs and two colored mascot artwork references supplied by the owner. Cropped logo areas and their cream-ink masks are the only scan inputs; the full reference photographs and the test captures are not deployed.

- Two independent image targets (wordmark and mascot).
- Camera starts with explicit permission and stops on Back. All frames stay on-device.
- Live target recognition uses JSFeat/MushroomTracker feature matching, homography and optical flow; a multi-view shape matcher also recognizes pale ink on curved, partially empty cups. It uses small anonymous silhouette grids from supplied references and never publishes the full camera recording.
- The original design is traced as layered 2.5D vector artwork; the interactive canvas mascot has two poses, idle motion, blinking and three tap-triggered actions.
- Camera-free preview is included.
- Intended for HTTPS / GitHub Pages. Tested using simulated camera frames; physical iPhone scan accuracy remains to be validated.
- JSFeat MIT and the existing Mushroom tracker are reused from this repository.

## v1.2 tracking
Initial acquisition supports central wordmark regions, multiple ink/contrast masks and both targets. Local Lucas–Kanade feature flow measures frame-to-frame position, scale, rotation and projective deformation. A fixed marker-relative homography projects the artwork (no screen-size clamping), and printed-ink verification limits stale locks. The new green-cup photo was initially used as a held-out test, then the requested U–T / lower-row crop was reduced to an anonymous silhouette grid. No photograph or camera recording is published by this update. Physical camera performance still requires user validation.

## v1.3 interactive mascot and capture
Tap the character to cycle through a croissant toss and catch, dance, and heart jump. Idle eyes and limbs move independently. A padded animation canvas keeps the airborne pastry visible. The photo shutter captures JPEG; hold the shutter or use REC to record a silent video of the composite camera and augmented scene (no controls). Recording requests 30 fps and prefers MP4 on Safari; actual format and frame rate depend on the browser and device. Share or download the result; iOS Photos saving is through the system share sheet where supported. Capture uses only local camera frames and does not request microphone access.

Tracking uses fewer feature candidates, avoids an unnecessary fallback calculation and ignores duplicate camera frames; adaptive pose filtering and bounded prediction reduce follow delay. Simulated camera testing is not a substitute for live iPhone validation.

## v1.4
Seamless shirt and restored continuous outlined croissant in the running pose. Long falling toss, fade out, pause and fade into the original grip. The artwork is projected as a translation, rotation and exactly uniform scale even when printed-target homography is distorted. This applies to photo/video too.

## v1.5
Refined the front-pose shirt outline and sleeve curves and redrew the detached running-pose pastry center and lower lobe using smooth connected Bézier contours matched to the red guide. All tracking, uniform scaling, timing and capture remain unchanged.

## v1.6
Poster-traced vector lettering with the original HAVE A / BUTTER / DAY! composition. Alternative captions share its letter construction and navy ink; no drop shadows. Three fast taps trigger a red angry face, shaking and smoke from both ears. Each tap creates a star burst and local non-musical sound; recording includes synthesized effects where the browser supports mixed audio and video, without microphone access.

## v1.7
Rigid, zero-thickness projected plane from the tracked homography with estimated camera calibration. Orthonormal physical axes and one scale, smooth pose and bounded perspective; no independent axis deformation. Same geometry for recording. Closed the gap below the running croissant, synchronized held pastry/sleeve, unified the original palette, and reused the poster exclamation mark. Distinct action sound effects remain local.

## v1.8
More responsive wordmark acquisition using three additional regional printed-ink silhouette templates, optimized coarse candidate search, rotated regions, and adaptive luminance/yellow-channel contrast modes. Weak matches require another matching region at the same placement. Fast verified matches lock without waiting for full acquisition; expensive fallback passes are staggered across fresh frames. During tracking, alternate ink masks and a brief verified optical-flow hold improve continuity. Plane, artwork, animations and capture remain unchanged.

## v1.9
Butter-yellow poster lettering above the mascot for every animation and in captured images/video. A fine flat navy keyline provides contrast without drop shadows. The full title/character composition stays anchored to the printed target and uses the existing uniform physical plane.

## v2.0 video recording
Standard 720×1280 portrait or 1280×720 landscape video, with uniform camera/AR mapping and audio effects. Prefer native AVC / AAC recording, wait for the actual encoder stop, then validate and normalize locally into a regular fast-start H.264/AAC MP4 (AAC software fallback when needed). Original formats remain honestly labeled if normalization is unavailable. Playback preview appears before sharing or downloading. No microphone or upload. Vendor source and license notices in vendor/video.

## v2.0 mascot target
Added line-ink region templates for the new curved-cup mascot-side example and a thin bright-ridge mask. Independent head/body regions verify the same target placement, support changing reflections, and reduce acquisition failures without loosening unrelated wordmark matching. No full screenshot is deployed.

## v2.1 recording
The capture compositor uses one continuous perspective-correct GPU quad with premultiplied transparency (no triangle clipping seams). On WebCodecs-compatible devices, records regular AVC/AAC MP4 using exactly 30 frames per elapsed second. If the device cannot render on every frame, earlier images are held rather than compressing real time. Sound effects are rendered on the same elapsed timeline. The legacy recorder checks its actual duration against the measured recording interval rather than saving corrupt timing metadata.

## v2.2 adaptive recording
Requests up to 60 camera frames per second non-mandatorily. The recorder chooses 60 FPS if the recent live-render cadence averages at least 50 FPS and the camera rate (when reported) also supports it. Otherwise it uses 30 FPS. Append `?fps=60` to request 60 explicitly (falls back to 30 if unsupported), or `?fps=30` for 30. The encoder uses an explicit wall-clock frame timeline, holding earlier rendered images as necessary, and verifies the actual MP4 codec, dimensions, packet durations, frame count and total duration. The preview reports the selected encoded rate and approximate render rate honestly. Mascot layer rendering follows the chosen 30/60 cadence and pauses only while the MP4 finalizes, then resumes. Existing artwork, shape tracking, effect audio and seam-free composition are unchanged.


## v2.3 — white UI and two World AR characters

- Mobile-first English landing with The Butter Club pale-yellow/red/brown brand system, supplied circular badge, original artwork lettering, two original image targets, full-screen cover camera without scanning guides. Existing image tracker, tap interactions, sound effects, photo and adaptive 30/60 FPS recording remain intact.
- Independent Croissant Hug and Croissant Run World AR buttons. iOS/iPadOS Safari opens the corresponding USDZ via Quick Look; compatible Android Chrome opens the corresponding GLB in Scene Viewer. Unsupported devices show a clear note.
- Both models use the original vector art, a thin die-cut plane with plain yellow reverse and no extruded thickness, separate blinking eyes with alternating left/right gaze, and 18-second baked loops (normal, dance, pastry toss/fall/fade/reappear, angry with steam, return to idle). No forced camera/mic permission or GPS from the landing.
- Native placement/rotate/scale gestures are provided by the system viewer; custom tap reactions, sounds and the web recorder remain in Image Target AR/Animation Preview.
- Physical device validation remains required; browser checks cover mobile layouts, fake camera tracking and native file loading/rendering.

## v2.3.1 — stable native animation

- Rebuilt both native models with a constant-scale body and head; no swapping, shrinking or stacking complete character poses. Separate expression patches, eyes, hands and bread are animated independently. Non-coplanar front/back separation is sub-millimetre, preserving the flat look.
- Native captions use the same vector lettering and yellow/dark keyline as Scan AR, positioned above the original character. Idle, dance, toss, angry and heart phrases follow a 21-second baked timeline. Heart and star effects are included.
- Body sways and jumps have slower, gentler timing while eyes blink and look left/right.
- GLB and USDZ use the same timeline, and USDZ also sets explicit visibility for captions/effects/pastry opacity variants. Real iOS Quick Look verification of this correction remains pending; Android Scene Viewer link and GLB were checked in browser only.

## v2.3.2 — responsive landing

The Butter Club landing uses the full available dynamic viewport and safe-area insets. Phone portrait grows each section with the screen; tablet landscape uses a two-column layout with the brand panel beside the scan/world controls. Compact screens scroll naturally without trapping or clipping actions. Camera, recorder and tracking are unchanged from v2.3.1. The native World AR models retain the stable independent body/head rig; their automatic animation now lasts 40 seconds per loop with separate neck, torso, legs and held pastry/hands motion. Captions remain full size for 6–10 seconds per beat, with no brief idle flashes, and counter-transform against body sway to stay readable while framing photos or video.

## v2.3.3 — original brand wordmark

The header uses a transparent vector trace of the supplied original upright bold The Butter Club® wordmark, retaining its letter silhouettes, registered symbol and dark ink. Responsive layout, 40-second native animations and capture functions remain unchanged.

## v2.3.4 — three repeats per action, stationary caption

Both World AR models use the original Scan action timing: three 2.5s idle loops, three 2.2s dances, three 3.4s croissant tosses, three 3.1s angry steam reactions and three 1.867s heart reactions (39.2s total). The mascot's world anchor stays in place with local floating body/limb motion. HAVE A BUTTER DAY! is a single static sibling of the moving mascot, always visible and independent of its motions. The pastry falls, fades through eight opacity levels and reappears in its held position on all three tosses. Image Target Scan controls, recording and responsive design remain unchanged.

## v2.3.5 — one pastry toss, independent letters, seamless trousers

The mascot remains anchored and repeats idle, dance, anger and hearts three times each. The croissant is tossed once per complete 32.4-second sequence. A single pastry transform owns every opacity state, using 32-step frame-sampled ease-in/out material levels (only the visible state is enabled), so it falls, dissolves and materializes back in the hand without another body or pastry position swap. The trouser/torso rig now uses a centered waist pivot, concealed matching-blue overlap extension and separated layer depths to avoid holes. HAVE A BUTTER DAY! is split into 15 original letter silhouettes; each holds its own anchored X/Z position and oscillates vertically with staggered 70ms delay. Scan AR and responsive landing stay intact.

## v2.3.6 — light-independent World AR artwork
Both Croissant Hug and Croissant Run now use flat light-independent artwork. GLB
uses KHR_materials_unlit, preserving the original sRGB textures and alpha.
USDZ uses UsdPreviewSurface with original artwork wired to emission, black
diffuse/specular and no clearcoat, retaining opacity and all animations.
The native iOS viewer may still apply display exposure/tone mapping; actual
Quick Look validation remains separate from browser and asset-level tests.
Scan and its recording are unchanged.


## v2.3.7 — character-only Scan recognition
Mascot detection now uses character-only ink grids from the frontal and two
curved-cup views. The neighbouring BUTTER UP! print is excluded from both
matching and pose-feature selection. Independent head/body verification,
multiple contrast masks and bounded acquisition passes support glare and
rotated views. Wordmark recognition, two native World AR models, animation,
recording and QR destinations remain unchanged. Native device verification
follows the simulated camera tests.
