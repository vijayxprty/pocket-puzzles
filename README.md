# Pocket Puzzles

Pocket Puzzles brings four games and 2,800 levels together for Android and the web.

[Visit the landing page](https://vijayxprty.github.io/pocket-puzzles/) · [Play in your browser](https://vijayxprty.github.io/pocket-puzzles/play/) · [Download the latest Android APK](https://github.com/vijayxprty/pocket-puzzles/releases/latest/download/Pocket-Puzzles.apk)

## Playing

- **Wood Screw** has 200 Workshop levels and 200 Classic levels. Move screws to free wooden planks. Hard Workshop boards start with 22 planks.
- **Color Sorting** has 200 levels. Sort liquid in larger sets of jars with increasingly mixed layers.
- **Word Hunt** has 2,000 levels with two ways to play. Connect the letters on a wheel in Letter Trail or find hidden words in Word Search.
- **Animal Trails** has 200 mazes. Guide goats, dogs, rabbits, and cats home. Collect keys and open gates on harder trails.
- You can start Easy, Medium, or Hard immediately in every collection. Within each difficulty, clear the fifth level in a group to unlock the next five.
- Your best scores and unlocked levels are saved on the device or in the browser you play on.

The Android download works on Android 8.0 and later. The [latest release](https://github.com/vijayxprty/pocket-puzzles/releases/latest) also has the standalone browser file, which you can save and open offline.

## Browser source

The browser game is in `src/web/`. To rebuild the standalone HTML with Python 3, run the following from the repository root.

```sh
python3 src/web/build.py docs/play/index.html
```

The landing page is in `docs/`. Its Android download link uses the `Pocket-Puzzles.apk` asset on the latest GitHub release.

Wood Screw uses [Planck.js](https://piqnt.com/planck.js/) under the [MIT License](src/web/vendor/planck-LICENSE.txt).
