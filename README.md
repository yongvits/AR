# Pleng Pry WebAR

Scan `target.png` with the rear camera. When the image locks, tap the Play button to start the scene and the original audio. Leaving the target stops playback. The musical-note button toggles sound. To view without a camera, open `?preview=1`. The image tracker also includes a synthetic diagnostic under `?demo=1` (not a device test).

Serve the files from the repository root using a static HTTPS host, or locally with `python -m http.server`. Camera permission requires HTTPS or localhost. Extracting `textures.zip` is not necessary; the application loads that pack itself.

This port carries over the source image target, layered artwork, animated frame sequences, the six position patch curves and the original M4A. The scene uses a WebGL stencil portal; original Meta Spark runtime is not required. The source project archive is not included. Project artwork and audio are retained for the repository owner; no new asset license is granted.
