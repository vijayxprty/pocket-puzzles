(() => {
  "use strict";

  const COUNT = 2000;
  const themes = [
    ["Garden plants", "ROSE FERN TULIP IVY MOSS LILAC LILY DAISY IRIS ASTER PANSY CLOVER ORCHID PEONY VIOLET VERBENA MARIGOLD LAVENDER SWEETPEA PRIMROSE SUNFLOWER FOXGLOVE"],
    ["Ocean life", "RAY EEL CRAB CLAM SEAL CORAL SHARK OTTER WHELK SQUID URCHIN WALRUS DOLPHIN MANATEE STARFISH SEAWEED NARWHAL OCTOPUS LOBSTER SEAANEMONE JELLYFISH"],
    ["On the farm", "HEN COW OAT HAY PIG DUCK GOAT MARE MULE PONY PLOW LAMB CROP BARN SILO TRACTOR HARVEST PASTURE SCARECROW GREENHOUSE SUNFLOWER WHEELBARROW"],
    ["Mountain trail", "PEAK CAMP MAP ROCK PATH CRAG DEER GOAT PINE LAKE SLOPE RIDGE STEEP BOULDER SUMMIT FROST VALLEY PASSAGE WATERFALL CARABINER"],
    ["Night sky", "MOON STAR MARS ORION NOVA COMET VENUS NEPTUNE SATURN JUPITER ECLIPSE PLANET METEOR GALAXY ASTEROID PULSAR TELESCOPE CONSTELLATION AURORA SOLSTICE"],
    ["Fruit bowl", "FIG PEAR KIWI DATE APPLE MANGO PLUM PEACH MELON LEMON GUAVA PAPAYA APRICOT BANANA CASHEW CHERRY ORANGE PERSIMMON NECTARINE PINEAPPLE BLUEBERRY WATERMELON"],
    ["Rainy day", "DEW MIST RAIN DROP POOL WAVE POND CLOUD DRIZZLE SHOWER THUNDER PUDDLE WINDOW JACKET UMBRELLA RAINBOW BOOTS FLOOD SPRINKLE DOWNPOUR"],
    ["Music room", "HARP OBOE TUBA DRUM BELL KOTO HORN GUITAR VIOLIN BANJO MANDOLIN CELLO FIDDLE SITAR ORGAN PIANO MARIMBA TAMBOURINE METRONOME XYLOPHONE"],
    ["Space flight", "MARS MOON ORBIT DOCK PROBE RELAY ROVER COMET ROCKET LAUNCH MODULE LANDER AIRLOCK CAPSULE SHUTTLE BOOSTER SATELLITE EXOPLANET ASTRONAUT SPACEWALK"],
    ["Bird watching", "OWL EMU TERN KITE SWAN WREN LARK DOVE CROW LOON ROBIN HERON FINCH EAGLE OWLET PIGEON OSPREY PELICAN KINGFISHER GOLDFINCH MACAW COCKATOO"],
    ["Camping trip", "TENT TARP CAMP LOG PACK HIKE COAL FLINT STOVE ROPE CANOE TRAIL CREEK PEGS COOLER LANTERN KINDLING COMPASS SLEEPINGBAG BACKPACK FLASHLIGHT"],
    ["Fresh vegetables", "PEA YAM KALE BEET CORN OKRA LEEK CHARD TURNIP ONION RADISH CARROT CELERY SQUASH GARLIC LETTUCE SHALLOT CABBAGE EGGPLANT ARTICHOKE BROCCOLI PARSNIP"],
    ["At the bakery", "BUN ROLL TART LOAF CAKE PUFF CRUST ICING SCONE BISCUIT COOKIE MUFFIN PRETZEL BRIOCHE DOUGHNUT FOCACCIA BAGUETTE CROISSANT MERINGUE SHORTBREAD"],
    ["Tree walk", "ASH OAK ELM YEW FIG FIR PINE LIME HOLLY MAPLE BIRCH CEDAR WILLOW LARCH MORINGA JUNIPER ALMOND POPLAR MULBERRY SYCAMORE MAGNOLIA CHESTNUT"],
    ["Building a house", "NAIL TILE WIRE ROOF DOOR BEAM WALL PLANK BRICK STONE FLOAT LEVEL SCREW HAMMER CHISEL RAFTER LADDER PAINTER CARPENTER BLUEPRINT FOUNDATION"],
    ["Word studio", "INK PEN TYPE PAGE PLOT LINE DRAFT VERSE STANZA SCENE CHAPTER EDITOR JOURNAL RHYME AUTHOR LETTER CURSOR NOTEPAD LITERATURE BOOKSHELF"],
    ["At the beach", "SAND TIDE SURF WAVE DUNE GULL CRAB SHELL ROPE COVE MARINA BUOY CORAL OTTER KAYAK PADDLE LAGOON BOARDWALK SANDCASTLE LIFEGUARD"],
    ["Winter walk", "ICE HAT RIME SNOW SLED COAT BOOT FROST MITTEN GLOVE PARKA SCARF WARMTH SKATES ICICLE SNOWFLAKE EARMUFFS BLIZZARD SNOWSHOE HIBERNATE"],
    ["Autumn woods", "OAK LEAF PINE MOSS FERN DEW NUT FROG PATH RUST BARK ACORN CHILL HARVEST PUMPKIN CHESTNUT MAPLE FOREST FIELD CAPE BRISK SQUIRREL MUSHROOM HEDGEHOG"],
    ["Picnic basket", "MAT MUG CUP PEAR JAM BRIE SALAD MELON PIE GRAPES KNIFE PLATE FORK OLIVES LEMONADE SANDWICH BASKET NAPKINS BLANKET THERMOS WATERMELON"],
    ["Road trip", "VAN CAR TAXI BUS TIRE LANE MAP TOLL TRIP SEAT TUNNEL TRAILER WAGON ROADWAY BRIDGE MILESTONE HIGHWAY JUNCTION OVERPASS SIGNPOST TOLLBOOTH"],
    ["Trail animals", "ELK FOX DEER MOLE VOLE WOLF HARE BADGER OTTER BOBCAT WEASEL PORCUPINE LEMMING RACCOON COYOTE CHIPMUNK WOLVERINE POSSUM SQUIRREL MARMOT"],
    ["At the fair", "RIDE POP WHEEL GATE DART BAND CASH SHOW BOOTH PRIZE FLUTE CROWN FERRIS TICKET JUGGLER MARCHING PARADE CARNIVAL TRAPEZE CAROUSEL FIREWORKS"],
    ["Paper crafts", "GLUE TAPE INK CARD FOLD CREPE LINEN TRACE PAGE STAMP PENCIL STICKER RIBBON FOLDER CONFETTI SCISSORS CUTOUT COLLAGE ORIGAMI STENCIL PUNCHER"],
    ["On the water", "OAR SAIL HULL KEEL RAFT SKIFF FERRY KAYAK CANOE TUGBOAT GONDOLA SCHOONER STEAMER SEAPLANE OUTRIGGER CATAMARAN LIFEBOAT BOATHOUSE BUOY ANCHOR"],
    ["At the library", "BOOK TALE ATLAS INDEX COVER NOVEL COMIC POETRY SHELF TITLE AUTHOR ESSAY MEMOIR FOREWORD LIBRARIAN PAPERBACK HARDBACK BOOKMARK BIBLIOGRAPHY ALMANAC"],
    ["Animal homes", "DEN DAM NEST HIVE LAIR WEB REEF POOL PERCH TUNNEL LODGE BURROW THICKET HATCHERY AQUARIUM AVIARY ROCKPOOL ROOST WARREN KENNEL STABLE HABITAT"],
    ["Cooking herbs", "DILL MINT SAGE THYME BASIL CHIVE CUMIN SUMAC ANISE FENNEL PAPRIKA GINGER PARSLEY OREGANO CILANTRO CARAWAY TARRAGON TURMERIC ROSEMARY MARJORAM CARDAMOM"],
    ["Water birds", "DUCK SWAN LOON GULL TERN RAIL EGRET HERON STORK PLOVER CURLEW AVOCET GADWALL SANDPIPER GREBE CORMORANT SPOONBILL FLAMINGO MALLARD PELICAN"],
    ["In the kitchen", "PAN POT OVEN FORK WOK LADLE CUTTER SPOON WHISK GRATER SIEVE TRAY TONGS SKILLET COLANDER APRON BLENDER KETTLE SPATULA SAUCEPAN MORTAR"],
    ["An art studio", "INK CLAY CHALK WAX PAINT BRUSH PLATE FRAME TONER GLAZE STONE PAPER PENCIL PASTEL EASEL CANVAS CHARCOAL WATERCOLOR SKETCHBOOK SCULPTURE CRAYON"],
    ["Cloud watching", "SUN FOG MIST HAZE WIND SNOW GUST HAIL DEW CLOUD STORM DRIZZLE MONSOON CUMULUS CIRRUS NIMBUS DOWNDRAFT THUNDERSTORM LIGHTNING TWILIGHT RAINBOW"],
    ["Tropical island", "REEF PALM COVE SAND FISH MANGO COCONUT CORAL TROPIC LAGOON ISLAND VILLAGE BANANA CASSAVA VANILLA PANDAN SEASHELL TEAKWOOD HIBISCUS BREADFRUIT"],
    ["A bicycle ride", "BIKE PUMP BELL RIM HUB TIRE TUBE CHAIN SPOKE PEDAL BRAKE VALVE HELMET SADDLE RACK FENDER BICYCLE HANDLEBAR MUDGUARD DERAILLEUR SPROCKET"],
    ["The science lab", "BULB CELL ATOM ION MOLE WAVE LENS FLASK LASER SCALE FILTER BEAKER PRISM BURETTE MAGNET CAPILLARY PIPETTE MICROSCOPE GRADUATE DIAGRAM SPECTRUM"],
    ["Desert life", "DUNE SAND ARID HEAT WIND ROCK OASIS CAMEL GECKO CACTUS AGAVE BASALT IGUANA GOBI SAHARA SCORPION TORTOISE KANGAROO REDSTONE DRYLAND HORIZON"],
    ["Stargazing gear", "LENS TRIPOD FOCUS CHART LIGHT SKY MAP KNOB METER FRAME GLASS CLOCK FILTER OCULAR ZOOM FINDER MIRROR APERTURE EYEPIECE TELESCOPE BINOCULARS"],
    ["Flying high", "JET KITE WING SAIL GLIDER DRONE RUDDER FLAP ROTOR TURBINE PROPELLER BALLOON AIRSHIP BIPLANE HELIPAD COPTER AVIATOR HANGAR AIRFIELD PARACHUTE"],
    ["Toy chest", "DOLL KITE YOYO TOP CUBE BALL RING MARBLE PUZZLE CRAYON ROBOT BLOCKS PUPPET DOMINO KAZOO SPINNER SLINKY PINWHEEL XYLOPHONE HOPSCOTCH"],
    ["Meadow life", "BEE ANT MOTH WREN LARK DEW GRASS SWIFT BLOOM THISTLE CLOVER HARE OTTER MILKWEED MAYFLY CRICKET LADYBIRD BUMBLEBEE BUTTERFLY GRASSHOPPER"],
    ["School day", "DESK CHALK BOOK BELL CLASS PENCIL ERASER RULER STAPLER PERIOD RECESS SCIENCE HISTORY JOURNAL TEACHER STUDENT LESSON HOMEWORK NOTEBOOK WHITEBOARD"],
    ["In a museum", "ART COIN URN MASK VASE RELIC MODEL PILLAR GALLERY MARBLE PORTRAIT ARCHAEOLOGY ARTIFACT PLINTH DOCENT EXHIBIT FOSSIL SUNDIAL MOSAIC TAPESTRY"],
    ["Useful tools", "SAW FILE AWL VISE DRILL WEDGE PLANE NAIL CHUCK HANDLE PLIERS CHISEL WRENCH MALLET BIT TOOLBOX CALIPER HACKSAW CLAWHAMMER SCREWDRIVER SANDPAPER"],
    ["Bug safari", "ANT BEE FLY MOTH FLEA MITE GNAT WASP TICK BEETLE CICADA TERMITE CRICKET DRAGONFLY LADYBUG BUMBLEBEE MILLIPEDE CENTIPEDE LACEWING SILKWORM"],
    ["Colors", "RED TAN PINK BLUE MINT PLUM LIME TEAL GOLD RUST SAGE INDIGO VIOLET AMBER CORAL ORANGE LAVENDER CRIMSON TURQUOISE CHARCOAL CHARTREUSE MAGENTA"],
    ["In the orchestra", "BASS HARP HORN OBOE TUBA DRUM CHOIR FLUTE CELLO SNARE TRUMPET BASSOON CYMBAL TIMPANI PICCOLO CLARINET TROMBONE VIOLIST CONDUCTOR PERCUSSION"],
    ["Animal tracks", "PAW HOOF CLAW WING TAIL FANG MANE FOOT BEAK PAD TRACK SCALE TUSK ANTLER TALON FLIPPER FEATHER WEBBING WHISKER FOOTPRINT TRAIL GROOVE"],
    ["Waterways", "LAKE RILL RIFT BOG DAM POOL FORD WEIR INLET TARN DIKE MARSH SWALE DELTA RIVER CANAL CREEK ESTUARY RESERVOIR WATERFALL WATERSHED HEADWATER"],
    ["Morning routine", "RISE LAMP TOWEL SOAP COMB BRUSH CLOCK ALARM SHOWER TOAST FRUIT WATER JACKET CEREAL SOCKS LACING LUNCHBOX BACKPACK BREAKFAST TOOTHPASTE"],
    ["Foxes and friends", "FOX FEN FUR VIXEN CUB DEN TRACK STOAT OTTER MINK WOLF COYOTE BADGER WEASEL MARTEN POLECAT PINEWOOD REDWOODS LYNX BOBCAT SNOWSHOE HARE"],
    ["Board games", "DICE PAWN TILE CHESS TOKEN CHECK QUEEN KNIGHT ROOK BISHOP MOVE SCORE ROUND PLAYER PUZZLE STRATEGY LETTERS DOMINOES CHECKERS BACKGAMMON SCORECARD"],
    ["Songs and sounds", "SING HUM BEAT TONE NOTE CHIME BELL RING CLAP SNAP CHORD ECHO VERSE RHYTHM MELODY CHORUS ALLEGRO LULLABY HARMONY SYNCOPATION TEMPO CRESCENDO"],
    ["Fossil hunt", "BONE CLAY ROCK SAND MUD PAW CAST STONE SHALE DIGSITE FOSSIL STRATA AMBER FERN IMPRINT TRILOBITE AMMONITE PETRIFIED SEDIMENT SKELETON CRETACEOUS"],
    ["Making clothes", "HEM TIE SEAM TAPE PIN SILK WOOL TWILL PATCH THREAD NEEDLE BUTTON LINEN DENIM COTTON ZIPPER GARMENT SPINDLE SCISSORS THIMBLE CORDUROY EMBROIDERY"],
    ["Around town", "BANK PARK ROAD SHOP LANE PIER PORT HALL MALL HOTEL STORE CHURCH CAFE SCHOOL BAKERY GARAGE STATION MARKET MUSEUM FOOTPATH LIBRARY CROSSWALK"],
    ["A concert night", "TUNE SONG SEAT HALL STAGE CHOIR SCORE SOUND TICKET ENCORE PIANO GUITAR CABLE RHYTHM DANCER SINGER DRUMMER SPOTLIGHT LOUDSPEAKER MICROPHONE"],
    ["Camping foods", "TEA JAM NUT FIG SOUP OATS RICE BEANS CRACKER BANANA NOODLE RAISIN GRANOLA CEREAL BISCUIT APRICOT CHICKPEA SANDWICH CHOCOLATE TRAILMIX MARSHMALLOW"],
    ["Exploring space", "SUN DUST MOON GAS ORBIT BLAZE COMET CRESCENT QUASAR PULSAR PLANET NEBULA NOVA SHOCK ASTEROID DARKMATTER SUPERNOVA SATELLITE STARDUST BLACKHOLE EXOPLANET"],
    ["In the workshop", "GLUE JOINT BENCH CHALK GRIP DRILL BLOCK CLAMP BRUSH DOWEL SAWHORSE FINISH RASP MITER ROUTER HANDLE TOOLBOX SANDPAPER WORKBENCH WOODWORKING PLYWOOD"],
    ["River animals", "EEL CARP BASS PERCH TROUT TENCH SMELT PIKE SALMON SHAD CATFISH BEAVER OTTER MUSKRAT KINGFISHER TADPOLE DRAGONFLY STURGEON CRAYFISH CADDISFLY"],
    ["Map reading", "MAP KEY GRID LAND EAST WEST NORTH SOUTH HILL ROAD CAPE ROUTE SCALE BORDER LEGEND SYMBOL COMPASS CONTOUR ELEVATION MERIDIAN OUTLINE WAYPOINT"],
    ["Snow sports", "ICE SLED LUGE POLE SKATE BOOT JUMP SPEED CURVE SLOPE BLADE MITTEN PARKA GOGGLE SLALOM HELMET SHOVEL SNOWBOARD BOBSLED SNOWSHOE BIATHLON"],
    ["Kitchen spices", "SALT MACE CUMIN ANISE CLOVE PEPPER CHILI GINGER SUMAC SAFFRON FENNEL PAPRIKA CINNAMON TURMERIC NUTMEG ALLSPICE CARDAMOM CARAWAY CORIANDER VANILLA"],
    ["Seaside town", "SEA BAY SAND WAVES PIER GULL BOAT PORT COVE DOCK CRAB LIDO FERRY BEACH WHARF MARINA ROCKPOOL BOARDWALK LIGHTHOUSE TIDEPOOL COASTLINE PROMENADE"],
    ["Making a film", "CAST EDIT DUB LENS TAKE SET CLIP VIEW SHOT CUT SCENE SCRIPT TRIPOD ACTOR LIGHT AUDIO DIRECTOR CAMERA SUBTITLE SOUNDTRACK STORYBOARD FRAME"],
    ["Games in the park", "TAG BALL BASE GOAL SWING SLIDE KITE HOOP BEANBAG TENNIS ROUNDERS MARBLES HOPSCOTCH HANDBALL CRICKET BADMINTON BASKETBALL FOOTBALL VOLLEYBALL DISC"],
    ["Dinner table", "CUP FORK KNIFE JUICE TEA BOWL DISH MEAL SOUP PLATE SPOON SALAD PEAS BREAD WATER CARAFE NAPKIN SAUCER CUTLERY PLACEMAT SERVER TRIVET"],
    ["Bamboo grove", "LEAF STEM ROOT WOOD BARK SEED MOSS POND CRANE WIND DEW PANDA SHOOT SHADE REED HARVEST LATTICE BAMBOO PAVILION FOOTPATH GARDEN RHIZOME"],
    ["Wildflowers", "POPPY ASTER VIOLET CLOVER PRIMROSE CORNFLOWER YARROW BLUEBELL FOXGLOVE DAISY ORCHID IRIS BUTTERCUP LUPINE CAMPION MARIGOLD DANDELION SUNFLOWER VERBENA GERANIUM"],
    ["The weather station", "SUN AIR DEW RAIN WIND SNOW FOG HAIL MIST FROST CLOUD STORM RAINFALL PRESSURE CLIMATE FORECAST THERMOMETER HYGROMETER BAROMETER ANEMOMETER WINDSOCK"],
    ["Animal calls", "ROAR HOWL YAWP BARK GROWL MEOW MOO BLEAT CHIRP WHISTLE CHATTER TRILL CROW CROAK BELLOW SCREECH QUACK SQUAWK TWITTER BUZZ COO HISS"],
    ["Shapes and patterns", "ARC OVAL CUBE CONE RING DOT LINE LOOP SPIRAL CIRCLE SQUARE PRISM TRIANGLE HEXAGON PENTAGON OCTAGON STARBURST RECTANGLE TESSELLATION RHOMBUS"],
    ["Family garden", "POT SOIL SEED LEAF HOSE RAKE SPADE GLOVE FENCE CUTTER MULCH COMPOST WATER BORDER BENCH TRELLIS TOPSOIL SEEDLING GREENHOUSE WHEELBARROW"],
    ["Making a map", "GRID KEY PIN MARK PAGE SCALE LABEL NORTH SOUTH EAST WEST BORDER LEGEND COMPASS COASTLINE TERRAIN CONTOUR MAPMAKER WAYPOINT TOPOGRAPHY"],
    ["Railway station", "RAIL TIE TRACK LAMP BELL TRAIN GUARD SIGNAL ENGINE TICKET CABIN WAGON SHUNT TRESTLE PLATFORM CARRIAGE TERMINUS CONDUCTOR LOCOMOTIVE RAILROAD JUNCTION"],
    ["Breakfast cafe", "EGG JAM TEA OATS MUG HASH LOAF CUP TOAST CREPE WAFFLE CEREAL MUFFIN FRUIT BACON FRENCHTOAST OMELETTE PANCAKE CAPPUCCINO CORNFLAKES CROISSANT"]
  ].map(([theme, list]) => [theme, [...new Set(list.toUpperCase().split(" "))]]);

  const directions = [
    [0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]
  ];
  const alphabet = "AAAAAABBCCDDDDEEEEEEEEEFFGGHHHHIIIIIIIJKKLLLLMMNNNNNNOOOOOOPPQRRRRRSSSSSSTTTTTTUUUVVWWXYYYYZ";
  const forbidden = ["FUCK", "SHIT", "CUNT", "BITCH", "SLUT", "TWAT", "DICK", "PISS", "COCKSUCKER", "BASTARD"];

  function seed(number) {
    let state = (0x81f20fed ^ Math.imul(number, 0x9e3779b9)) >>> 0;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 0x100000000;
    };
  }

  function rules(level) {
    if (level <= 160) return { size: 7, count: 5, reach: 2, overlap: 0.24, length: 7 };
    if (level <= 350) return { size: 8, count: 5, reach: 3, overlap: 0.32, length: 8 };
    if (level <= 500) return { size: 8, count: 6, reach: 4, overlap: 0.46, length: 8 };
    if (level <= 775) return { size: 9, count: 7, reach: 5, overlap: 0.73, length: 9 };
    if (level <= 1050) return { size: 10, count: 8, reach: 6, overlap: 0.9, length: 10 };
    if (level <= 1250) return { size: 10, count: 9, reach: 8, overlap: 1, length: 10 };
    if (level <= 1500) return { size: 11, count: 10, reach: 8, overlap: 1.14, length: 11 };
    if (level <= 1725) return { size: 12, count: 11, reach: 8, overlap: 1.3, length: 12 };
    return { size: 12, count: 12, reach: 8, overlap: 1.48, length: 12 };
  }

  const inside = (row, col, size) => row >= 0 && row < size && col >= 0 && col < size;
  const indexOf = (size, row, col) => row * size + col;
  const coordinate = (size, index) => ({ row: Math.floor(index / size), col: index % size });
  const lineKey = (from, to) => Math.min(from, to) + ":" + Math.max(from, to);

  function pickWords(choices, config, random, first) {
    if (first) return ["ROSE", "FERN", "TULIP", "IVY", "MOSS"];
    const sorted = choices.filter((word) => word.length <= config.length && word.length >= 3)
      .map((word) => ({ word, score: random() * 11 + (config.count > 7 ? word.length * 0.58 : 0) }))
      .sort((a, b) => b.score - a.score);
    const words = [];
    for (const { word } of sorted) {
      if (words.some((chosen) => chosen.includes(word) || word.includes(chosen))) continue;
      words.push(word);
      if (words.length === config.count) break;
    }
    return words;
  }

  function locate(flat, size, word) {
    const matches = new Set();
    for (let first = 0; first < flat.length; first += 1) {
      if (flat[first] !== word[0]) continue;
      const { row, col } = coordinate(size, first);
      for (const [dy, dx] of directions) {
        const lastRow = row + dy * (word.length - 1);
        const lastCol = col + dx * (word.length - 1);
        if (!inside(lastRow, lastCol, size)) continue;
        const stride = dy * size + dx;
        let length = 1;
        while (length < word.length && flat[first + stride * length] === word[length]) length += 1;
        if (length === word.length) matches.add(lineKey(first, indexOf(size, lastRow, lastCol)));
      }
    }
    return matches;
  }

  function arrange(words, config, random) {
    const { size, reach, overlap } = config;
    const flat = Array(size * size).fill("");
    const placements = new Map();
    const rowWeight = new Array(size).fill(0);
    const colWeight = new Array(size).fill(0);
    const allowed = directions.slice(0, reach);
    const longestFirst = [...words].sort((a, b) => b.length - a.length);
    for (const word of longestFirst) {
      let best;
      for (let row = 0; row < size; row += 1) {
        for (let col = 0; col < size; col += 1) {
          const first = indexOf(size, row, col);
          for (const [dy, dx] of allowed) {
            const lastRow = row + dy * (word.length - 1);
            const lastCol = col + dx * (word.length - 1);
            if (!inside(lastRow, lastCol, size)) continue;
            let shared = 0;
            let step = 0;
            const stride = dy * size + dx;
            for (; step < word.length; step += 1) {
              const letter = flat[first + step * stride];
              if (letter && letter !== word[step]) break;
              if (letter) shared += 1;
            }
            if (step !== word.length) continue;
            const inUse = rowWeight[row] + colWeight[col] + rowWeight[lastRow] + colWeight[lastCol];
            const score = random() * 4 + shared * overlap - inUse * 0.11;
            if (!best || score > best.score) best = { first, stride, score };
          }
        }
      }
      if (!best) return null;
      const cells = [];
      for (let step = 0; step < word.length; step += 1) {
        const index = best.first + best.stride * step;
        const cell = coordinate(size, index);
        if (!flat[index]) {
          rowWeight[cell.row] += 1;
          colWeight[cell.col] += 1;
        }
        flat[index] = word[step];
        cells.push(cell);
      }
      placements.set(word, cells);
    }
    return { flat, placements };
  }

  function getLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > COUNT) throw new RangeError("No Word Hunt level " + level);
    const random = seed(level);
    const config = rules(level);
    const { size, reach, count } = config;
    // Rotate the starting point each cycle while preserving a different topic at the next level.
    const pass = Math.floor((level - 1) / themes.length);
    const [theme, choices] = themes[(level - 1 + pass * 11) % themes.length];
    for (let attempt = 0; attempt < 55; attempt += 1) {
      const wanted = pickWords(choices, config, random, level === 1);
      if (wanted.length !== count) continue;
      const plan = arrange(wanted, config, random);
      if (!plan) continue;
      for (let fill = 0; fill < 12; fill += 1) {
        const flat = plan.flat.map((letter) => letter || alphabet[Math.floor(random() * alphabet.length)]);
        if (wanted.some((word) => locate(flat, size, word).size !== 1)) continue;
        if (forbidden.some((word) => locate(flat, size, word).size)) continue;
        const grid = Array.from({ length: size }, (_, row) => flat.slice(row * size, (row + 1) * size));
        return {
          level, size, theme, directions: directions.slice(0, reach),
          grid, words: wanted.map((text) => ({ text, cells: plan.placements.get(text) }))
        };
      }
    }
    throw new Error("Could not make Word Hunt level " + level + " (" + theme + ")");
  }

  const instructions = "Drag across a word or tap its first and last letters.";
  const inkColors = 6;

  function element(tag, className, content) {
    const item = document.createElement(tag);
    item.className = className;
    if (content) item.textContent = content;
    return item;
  }

  function mount(container, options = {}) {
    const { level, size, theme, grid, words } = getLevel(options.level);
    const { onMove, onSolved, onWin, onStatus, sound } = options;
    const root = element("section", "word-hunt");
    const puzzle = element("div", "word-board");
    const matrix = element("div", "word-grid");
    const notes = element("div", "word-notes");
    const header = element("div", "word-heading");
    const title = element("h2", "word-theme", theme);
    const count = element("span", "word-found-count");
    const targets = element("ul", "word-targets");
    const ink = element("div", "word-ink-layer");
    const guide = element("div", "word-ink word-ink--guide");
    const preview = element("div", "word-ink word-ink--preview");
    let focusIndex = 0;
    let anchor = null;
    let hintStart = null;
    let hintTarget = null;
    let pointer = null;
    let held = false;
    let complete = false;
    let winSent = false;
    let finish = 0;

    title.id = "word-theme-" + level;
    root.setAttribute("aria-labelledby", title.id);
    root.style.setProperty("--word-size", size);
    matrix.setAttribute("role", "grid");
    matrix.setAttribute("aria-label", "Letter grid, " + size + " rows by " + size + " columns");
    matrix.setAttribute("aria-description", "Use the arrow keys to move between letters. Press Enter at each end of a word.");
    targets.setAttribute("aria-label", "Words to find");
    ink.setAttribute("aria-hidden", "true");
    guide.hidden = true;
    preview.hidden = true;
    ink.append(guide, preview);

    function indexOf(row, col) {
      return row * size + col;
    }

    function coordinate(index) {
      return { row: Math.floor(index / size), col: index % size };
    }

    const buttons = [];
    grid.forEach((row, rowIndex) => {
      const gridRow = element("div", "word-row");
      gridRow.setAttribute("role", "row");
      row.forEach((letter, colIndex) => {
        const gridCell = element("div", "word-grid-cell");
        gridCell.setAttribute("role", "gridcell");
        const tile = element("button", "word-cell", letter);
        const index = indexOf(rowIndex, colIndex);
        tile.type = "button";
        tile.tabIndex = index === 0 ? 0 : -1;
        tile.dataset.row = rowIndex;
        tile.dataset.col = colIndex;
        tile.dataset.index = index;
        tile.setAttribute("aria-label", letter + ", row " + (rowIndex + 1) + ", column " + (colIndex + 1));
        buttons.push(tile);
        gridCell.append(tile);
        gridRow.append(gridCell);
      });
      matrix.append(gridRow);
    });

    const targetByLine = new Map();
    const entries = words.map((word, index) => {
      const first = word.cells[0];
      const last = word.cells.at(-1);
      const from = indexOf(first.row, first.col);
      const to = indexOf(last.row, last.col);
      const item = element("li", "word-target");
      const check = element("span", "word-target-check");
      const label = element("span", "word-target-text", word.text);
      const mark = element("div", "word-ink word-ink--found");
      check.setAttribute("aria-hidden", "true");
      item.dataset.word = word.text;
      item.dataset.found = "false";
      item.style.setProperty("--word-ink", "var(--word-ink-" + (index % inkColors) + ")");
      mark.style.setProperty("--word-ink", "var(--word-ink-" + (index % inkColors) + ")");
      mark.hidden = true;
      paintLine(mark, from, to);
      item.append(label, check);
      ink.insertBefore(mark, guide);
      targets.append(item);
      targetByLine.set(lineKey(from, to), index);
      return { word, from, to, item, mark };
    });

    header.append(title, count);
    notes.append(header, targets);
    puzzle.append(ink, matrix);
    root.append(notes, puzzle);
    container.replaceChildren(root);
    const history = [];
    report(instructions);
    reportCount();

    function report(message) {
      onStatus?.(message);
    }

    function reportCount() {
      count.textContent = history.length + " of " + words.length + " found";
      onMove?.(history.length);
    }

    function paintLine(mark, from, to) {
      const start = coordinate(from);
      const end = coordinate(to);
      const dx = end.col - start.col;
      const dy = end.row - start.row;
      const diameter = 0.74;
      const length = Math.hypot(dx, dy) + diameter;
      mark.style.left = (start.col + 0.5) * 100 / size + "%";
      mark.style.top = (start.row + 0.5) * 100 / size + "%";
      mark.style.width = length * 100 / size + "%";
      mark.style.height = diameter * 100 / size + "%";
      mark.style.transform = "translateY(-50%) rotate(" + Math.atan2(dy, dx) + "rad) translateX(" +
        (-diameter * 50 / length) + "%)";
    }

    function showSelection(from, to = from) {
      preview.hidden = from === null;
      if (from !== null) paintLine(preview, from, to);
    }

    function clearHint() {
      if (hintStart !== null) buttons[hintStart].classList.remove("word-cell--hint");
      if (hintTarget !== null) entries[hintTarget].item.classList.remove("word-target--hint");
      hintStart = null;
      hintTarget = null;
      guide.hidden = true;
    }

    function clearSelection() {
      if (anchor !== null) buttons[anchor].classList.remove("word-cell--anchor");
      anchor = null;
      showSelection(null);
    }

    function setAnchor(index) {
      clearSelection();
      anchor = index;
      if (index !== null) {
        buttons[index].classList.add("word-cell--anchor");
        showSelection(index);
      }
    }

    function markFound(index, found) {
      const { item, mark, word } = entries[index];
      item.dataset.found = String(found);
      if (found) item.setAttribute("aria-label", word.text + ", found");
      else item.removeAttribute("aria-label");
      mark.hidden = !found;
    }

    function finishAfterInk() {
      if (!complete || finish || winSent || held) return;
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
      finish = window.setTimeout(() => {
        finish = 0;
        if (held || !complete) return;
        winSent = true;
        onWin?.(history.length);
      }, duration);
    }

    function chooseLine(from, to) {
      clearSelection();
      if (from === to) {
        report(instructions);
        return;
      }
      const a = coordinate(from);
      const b = coordinate(to);
      if (!onLine(a, b)) {
        report("Choose two ends of a straight line.");
        sound?.("invalid");
        return;
      }
      const index = targetByLine.get(lineKey(from, to));
      if (index === undefined) {
        report("Try matching a word in the list.");
        sound?.("invalid");
        return;
      }
      if (history.includes(index)) {
        report(entries[index].word.text + " is already found.");
        return;
      }
      clearHint();
      history.push(index);
      markFound(index, true);
      reportCount();
      sound?.("word-found", { units: entries[index].word.text.length });
      complete = history.length === words.length;
      report(complete ? "You found every word!" : entries[index].word.text + " found.");
      if (complete) {
        onSolved?.(history.length);
        finishAfterInk();
      }
    }

    function select(index) {
      if (anchor !== null) {
        chooseLine(anchor, index);
        return;
      }
      if (hintStart !== index) clearHint();
      setAnchor(index);
      report("Choose the final letter.");
      sound?.("word-start");
    }

    function onLine(a, b) {
      return a.row === b.row || a.col === b.col || Math.abs(a.row - b.row) === Math.abs(a.col - b.col);
    }

    function pointFromPointer(event) {
      const box = matrix.getBoundingClientRect();
      const row = Math.max(0, Math.min(size - 1, Math.floor((event.clientY - box.top) / box.height * size)));
      const col = Math.max(0, Math.min(size - 1, Math.floor((event.clientX - box.left) / box.width * size)));
      return { row, col };
    }

    function snapLine(from, endpoint) {
      const start = coordinate(from);
      const rowDelta = endpoint.row - start.row;
      const colDelta = endpoint.col - start.col;
      const angle = Math.round(Math.atan2(rowDelta, colDelta) / (Math.PI / 4)) * Math.PI / 4;
      const rowStep = Math.round(Math.sin(angle));
      const colStep = Math.round(Math.cos(angle));
      let length = Math.round((rowDelta * rowStep + colDelta * colStep) / (rowStep ** 2 + colStep ** 2));
      if (rowStep) length = Math.min(length, rowStep > 0 ? size - 1 - start.row : start.row);
      if (colStep) length = Math.min(length, colStep > 0 ? size - 1 - start.col : start.col);
      return indexOf(start.row + rowStep * length, start.col + colStep * length);
    }

    function setFocus(index) {
      if (focusIndex !== index) {
        buttons[focusIndex].tabIndex = -1;
        buttons[index].tabIndex = 0;
        focusIndex = index;
      }
    }

    function startPointer(event) {
      const tile = event.target.closest(".word-cell");
      if (!tile || held || complete || pointer || !event.isPrimary || event.button !== 0) return;
      const from = Number(tile.dataset.index);
      pointer = { id: event.pointerId, from, to: from, x: event.clientX, y: event.clientY, moved: false };
      matrix.setPointerCapture(event.pointerId);
      setFocus(from);
      if (anchor === null) showSelection(from);
    }

    function movePointer(event) {
      if (!pointer || pointer.id !== event.pointerId) return;
      const point = pointFromPointer(event);
      const { from, x, y, moved } = pointer;
      if (!moved && (indexOf(point.row, point.col) === from || Math.hypot(event.clientX - x, event.clientY - y) < 7)) return;
      if (!moved) {
        if (hintStart !== from) clearHint();
        setAnchor(from);
        sound?.("word-start");
      }
      const to = snapLine(from, point);
      if (!moved || to !== pointer.to) showSelection(from, to);
      pointer.moved = true;
      pointer.to = to;
    }

    function clearPointer(id) {
      pointer = null;
      if (matrix.hasPointerCapture(id)) matrix.releasePointerCapture(id);
    }

    function endPointer(event) {
      if (!pointer || pointer.id !== event.pointerId) return;
      movePointer(event);
      const { from, to, moved, id } = pointer;
      clearPointer(id);
      if (moved) {
        setFocus(to);
        chooseLine(from, to);
      } else {
        select(from);
      }
    }

    function cancelPointer(event) {
      if (!pointer || (event && pointer.id !== event.pointerId)) return;
      clearPointer(pointer.id);
      clearSelection();
    }

    function keyboard(event) {
      const tile = event.target.closest(".word-cell");
      if (!tile || held || complete) return;
      const index = Number(tile.dataset.index);
      let { row, col } = coordinate(index);
      switch (event.key) {
        case "ArrowUp": row -= 1; break;
        case "ArrowDown": row += 1; break;
        case "ArrowLeft": col -= 1; break;
        case "ArrowRight": col += 1; break;
        case "Home": col = 0; break;
        case "End": col = size - 1; break;
        case "Escape":
          if (anchor === null) return;
          event.preventDefault();
          event.stopPropagation();
          clearSelection();
          clearHint();
          report(instructions);
          return;
        default: return;
      }
      event.preventDefault();
      row = Math.max(0, Math.min(size - 1, row));
      col = Math.max(0, Math.min(size - 1, col));
      const next = indexOf(row, col);
      setFocus(next);
      buttons[next].focus({ preventScroll: true });
      if (anchor !== null) showSelection(anchor, onLine(coordinate(anchor), { row, col }) ? next : anchor);
    }

    matrix.addEventListener("pointerdown", startPointer);
    matrix.addEventListener("pointermove", movePointer);
    matrix.addEventListener("pointerup", endPointer);
    matrix.addEventListener("pointercancel", cancelPointer);
    matrix.addEventListener("lostpointercapture", cancelPointer);
    matrix.addEventListener("keydown", keyboard);
    matrix.addEventListener("click", (event) => {
      const tile = event.target.closest(".word-cell");
      if (tile && !event.detail && !held && !complete) {
        setFocus(Number(tile.dataset.index));
        select(focusIndex);
      }
    });
    matrix.addEventListener("focusin", (event) => {
      const tile = event.target.closest(".word-cell");
      if (tile) setFocus(Number(tile.dataset.index));
    });

    return {
      undo() {
        if (held || complete || !history.length) return;
        cancelPointer();
        clearSelection();
        clearHint();
        markFound(history.pop(), false);
        reportCount();
        report(instructions);
        sound?.("undo");
      },
      restart() {
        window.clearTimeout(finish);
        finish = 0;
        complete = false;
        winSent = false;
        cancelPointer();
        clearSelection();
        clearHint();
        history.splice(0).forEach((index) => markFound(index, false));
        reportCount();
        report(instructions);
        sound?.("restart");
      },
      hint() {
        if (held || complete) return;
        cancelPointer();
        clearHint();
        hintTarget = entries.findIndex((_, index) => !history.includes(index));
        const { word, from, item } = entries[hintTarget];
        hintStart = from;
        const second = word.cells[1];
        clearSelection();
        guide.hidden = false;
        paintLine(guide, from, indexOf(second.row, second.col));
        buttons[from].classList.add("word-cell--hint");
        item.classList.add("word-target--hint");
        sound?.("hint");
        const first = word.cells[0];
        const vertical = second.row < first.row ? "up" : "down";
        const horizontal = second.col < first.col ? "left" : "right";
        const direction = second.row === first.row ? horizontal : second.col === first.col ? vertical : vertical + " and " + horizontal;
        report(word.text + " starts at row " + (first.row + 1) + ", column " + (first.col + 1) + ". Read " + direction + ".");
      },
      setPaused(paused) {
        held = paused;
        if (held) {
          cancelPointer();
          window.clearTimeout(finish);
          finish = 0;
        } else {
          finishAfterInk();
        }
      },
      destroy() {
        window.clearTimeout(finish);
        cancelPointer();
        root.remove();
      }
    };
  }

  const api = { count: COUNT, getLevel, mount };
  globalThis.WordHunt = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})();
