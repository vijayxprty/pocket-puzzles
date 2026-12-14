from base64 import b64encode
from pathlib import Path
import argparse
import json

here = Path(__file__).resolve().parent

parser = argparse.ArgumentParser(description="Bundle the complete offline Pocket Puzzles game.")
parser.add_argument("output", type=Path)
parser.add_argument("--preview", action="store_true", help="Allow unfinished engines in a work-in-progress preview.")
args = parser.parse_args()

def source(filename):
    path = here / filename
    if args.preview and not path.exists():
        return ""
    return path.read_text(encoding="utf-8")

def jpeg(filename):
    path = here / filename
    if args.preview and not path.exists():
        return ""
    return "data:image/jpeg;base64," + b64encode(path.read_bytes()).decode("ascii")

app_script = source("app.js").replace("DATA_WOOD_COVER", jpeg("wood-cover.jpg"))
app_script = app_script.replace("DATA_COLOR_COVER", jpeg("color-cover.jpg"))
app_script = app_script.replace("DATA_WORD_COVER", jpeg("word-cover.jpg"))
app_script = app_script.replace("DATA_MAZE_COVER", jpeg("maze-cover.jpg"))
migration = json.loads(source("wood-level-migration.json") or "{}")
if not args.preview:
    levels = set(range(1, 201))
    if {int(level) for level in migration} != levels or set(migration.values()) != levels:
        raise ValueError("Wood Screw level migration must map each of 200 levels to one new position.")
app_script = app_script.replace("/* WOOD_LEVEL_MIGRATION */ {}", json.dumps(migration, separators=(",", ":")))

html = source("index.template.html").replace("DATA_WORKSHOP_WOOD_ATLAS", jpeg("workshop-wood-atlas.jpg"))
styles = ("app.css", "wood.css", "color.css", "workshop.css", "word.css", "maze.css")
html = html.replace("/* APP_STYLES */", "\n".join(map(source, styles)))
planck_license = source("vendor/planck-LICENSE.txt").replace("*/", "* /")
planck_source = source("vendor/planck.min.js").split("//# sourceMappingURL=", 1)[0]
engines = ("audio.js", "win-confetti.js", "wood-physics.js", "wood-motion.js", "wood-expansion.js", "wood.js",
           "color.js", "workshop-physics.js", "workshop-expansion.js", "workshop-levels.js",
           "workshop-motion.js", "word.js", "maze.js")
inline_planck = "/*\n" + planck_license + "\n*/\n" + planck_source
html = html.replace("/* GAME_ENGINES */", "\n".join((inline_planck, *map(source, engines))))
html = html.replace("/* APP_SCRIPT */", app_script)

args.output.write_text(html, encoding="utf-8")
