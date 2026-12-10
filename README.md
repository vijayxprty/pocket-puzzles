# Pocket Puzzles

Pocket Puzzles is an offline puzzle game for Android and the web. Move screws to free wooden planks in Wood Screw, or sort colored liquid one tube at a time in Color Sorting.

[Visit the landing page](https://vijayxprty.github.io/pocket-puzzles/) · [Play in your browser](https://vijayxprty.github.io/pocket-puzzles/play/) · [Download the latest Android APK](https://github.com/vijayxprty/pocket-puzzles/releases/latest/download/Pocket-Puzzles.apk)

## Playing

- Wood Screw has 200 Workshop levels and 200 Classic levels. Color Sorting has 200 levels.
- Each collection offers Easy, Medium, and Hard difficulty. Clear the fifth level in a group to unlock the next five.
- Your best scores and unlocked levels are saved on the device or in the browser you play on.

The Android download works on Android 8.0 and later. The [latest release](https://github.com/vijayxprty/pocket-puzzles/releases/latest) also has the standalone browser file, which you can save and open offline.

## Browser source

The browser game is in `src/web/`. To rebuild the standalone HTML with Python 3, run the following from the repository root.

```sh
python3 src/web/build.py docs/play/index.html
```

The landing page is in `docs/`. Its Android download link uses the `Pocket-Puzzles.apk` asset on the latest GitHub release.

Wood Screw uses [Planck.js](https://piqnt.com/planck.js/) under the [MIT License](src/web/vendor/planck-LICENSE.txt).
