# The Butter Club · Mushroom WebAR v1.1

Standalone mobile WebAR demo, built from the two cup-side photographs and two colored mascot artwork references supplied by the owner. Cropped logo areas and their cream-ink masks are the only scan inputs; the full reference photographs and the test captures are not deployed.

- Two independent image targets (wordmark and mascot).
- Camera starts with explicit permission and stops on Back. All frames stay on-device.
- Live target recognition uses JSFeat/MushroomTracker feature matching, homography and optical flow; a multi-view shape matcher also recognizes pale ink on curved, partially empty cups. It uses small anonymous silhouette grids from supplied references and never publishes the full camera recording.
- The original design is traced as animated layered SVG (2.5D): two poses, head bob, blink, croissant bounce, jump on tap.
- Camera-free preview is included.
- Intended for HTTPS / GitHub Pages. Tested using simulated camera frames; physical iPhone scan accuracy remains to be validated.
- JSFeat MIT and the existing Mushroom tracker are reused from this repository.
