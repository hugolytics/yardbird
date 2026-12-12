# Working on Yardbird

Start from an issue describing something a musician wants to do. For a practice or sound change, name a passage and what the player should listen for. For layout changes, include the device and orientation.

1. Branch from the latest `main` for one change.
2. Run `npm ci` and `npm test`. A clean checkout tests the public example and access decision. A checkout with local lessons also runs the private-library integration suite.
3. For playback changes, try a pickup, a rest, a loop boundary and switching mixes. For navigation changes, try a tablet-sized viewport with touch.
4. Open a pull request linked to the issue. Describe the audible or visible change and how you checked it. Use original, cleared examples when sharing media.
5. Merge through the pull request. A lesson deployment is a separate decision.

Private recordings, book scans, account settings, reader feedback and saved lesson data belong in the local workspace. The public example lives in `examples/side-door/`. Public presentation clips live in `docs/showcase/`.
