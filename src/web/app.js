(() => {
  'use strict';

  const CHAPTER_SIZE = 25;
  const BATCH_SIZE = 5;
  const NEXT_LEVEL_DELAY = 2000;
  const TIER_NAMES = ['Easy', 'Medium', 'Hard'];
  const STANDARD_RANGES = [
    [[1, 50], [201, 650]],
    [[51, 125], [651, 1325]],
    [[126, 200], [1326, 2000]]
  ];
  const WORD_RANGES = [[[1, 500]], [[501, 1250]], [[1251, 2000]]];
  const makeTiers = (ranges) => ranges.map((sections, index) => {
    const groups = sections.map(([first, last]) => ({
      first, last,
      chapters: Array.from({ length: (last - first + 1) / CHAPTER_SIZE }, (_, i) => Math.ceil(first / CHAPTER_SIZE) + i)
    }));
    return {
      name: TIER_NAMES[index], groups,
      levels: groups.flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i)),
      chapters: groups.flatMap((group) => group.chapters)
    };
  });
  const standardTiers = makeTiers(STANDARD_RANGES);
  const wordTiers = makeTiers(WORD_RANGES);
  const numberFormat = new Intl.NumberFormat('en-US');
  const formatNumber = (number) => numberFormat.format(number);
  const STORAGE_KEY = 'pocket-puzzles.v1';
  const WOOD_LEVEL_ORDER = 2;
  const CATALOG_REVISION = 1;
  const previousWoodLevels = /* WOOD_LEVEL_MIGRATION */ {};
  const library = {
    wood: {
      name: 'Wood Screw',
      saveKey: 'workshop',
      cover: 'DATA_WOOD_COVER',
      description: 'Clear interlocking Workshop boards.',
      help: 'Tap any screw, then an open hole to move it. Every seated screw is visible, even where planks cross. Planks start moving once the screw seats. A swinging plank can catch on a screw or another plank. Clear every plank to finish.'
    },
    classic: {
      name: 'Classic Wood Screw',
      saveKey: 'wood',
      help: 'Tap any screw, then choose an open hole. Every seated screw is visible, even where planks cross. The wood stays still until the screw is seated. A plank can then swing, catch on another piece, or fall.'
    },
    color: {
      name: 'Color Sorting',
      refreshedLevels: true,
      cover: 'DATA_COLOR_COVER',
      description: 'Sort increasingly tangled layers in glass jars.',
      help: 'Tap a tube to lift it, then tap another to pour. The destination needs room and must be empty or have the same color on top. If it can’t take the pour, the lifted tube returns to its place. Fill each color’s own tube to win.'
    },
    word: {
      name: 'Word Hunt',
      refreshedLevels: true,
      moveUnit: 'word',
      cover: 'DATA_WORD_COVER',
      description: 'Connect letter dots or find words in a grid.',
      tiers: wordTiers,
      help: 'In Letter Trail, drag through letter dots to spell a word, or tap the letters and choose Build word. In Word Search, drag across the word or tap its two ends. Find every target word to clear the level.'
    },
    maze: {
      name: 'Animal Trails',
      refreshedLevels: true,
      moveUnit: 'step',
      cover: 'DATA_MAZE_COVER',
      description: 'Guide goats, dogs, rabbits, and cats home.',
      help: 'Swipe, tap a tile in the same row or column, or use the arrows to move. On gated trails, collect each matching key before crossing its gate. Guide the animal to its shelter to clear the maze.'
    }
  };
  const games = Object.keys(library);
  const featuredGames = games.filter((game) => library[game].cover);
  const totalLevels = games.reduce((total, game) => total + levelCount(game), 0);

  function levelCount(game) {
    return difficultyTiers(game).reduce((total, tier) => total + tier.levels.length, 0);
  }

  function difficultyTiers(game) {
    return library[game].tiers ?? standardTiers;
  }

  const icons = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    play: '<path fill="currentColor" stroke="none" d="M7 5.4a1.3 1.3 0 0 1 2-.9l11 6.6a1 1 0 0 1 0 1.8l-11 6.6a1.3 1.3 0 0 1-2-.9z"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1.3"/><rect x="14" y="4" width="6" height="6" rx="1.3"/><rect x="4" y="14" width="6" height="6" rx="1.3"/><rect x="14" y="14" width="6" height="6" rx="1.3"/>',
    sound: '<path d="M3 9v6h4l5 4V5L7 9zM16 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"/>',
    quiet: '<path d="M3 9v6h4l5 4V5L7 9zM16 10l5 5m0-5-5 5"/>',
    pause: '<rect x="7" y="5.5" width="3.5" height="13" rx=".9"/><rect x="13.5" y="5.5" width="3.5" height="13" rx=".9"/>',
    undo: '<path d="M10 5l-5 5 5 5M5 10h9a5 5 0 0 1 5 5v3"/>',
    restart: '<path d="M3.9 11A8 8 0 1 1 6 17.8M4 5v6h6"/>',
    hint: '<path d="M8 17h8m-7 4h6m-7-7c0-1.4-2.2-2.4-2.2-5a6.2 6.2 0 0 1 12.4 0c0 2.6-2.2 3.6-2.2 5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.1a2.9 2.9 0 1 1 4.6 2.35c-1.07.76-1.8 1.32-1.8 2.55m0 2.8h.01"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    trophy: '<path d="M8 3h8v6a4 4 0 1 1-8 0zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 2h8m-7-2h6"/>'
  };

  const header = document.querySelector('#app-header');
  const main = document.querySelector('#app-main');
  const dialog = document.querySelector('#app-dialog');
  let currentPlay = null;
  let currentRoute = null;
  let nextLevelTimer;
  let stopConfetti;

  function storedState() {
    const readers = [
      () => globalThis.PocketPuzzlesStorage?.readState(),
      () => localStorage.getItem(STORAGE_KEY)
    ];
    for (const read of readers) {
      try {
        const serialized = read();
        if (!serialized) continue;
        const saved = JSON.parse(serialized);
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
      } catch {
        // Browser storage may be unavailable, or an older saved record may be malformed.
      }
    }
    return {};
  }

  function readProgress() {
    const saved = storedState();
    const clears = {};
    const played = {};
    for (const game of games) {
      const key = progressKey(game);
      const maxLevel = levelCount(game);
      const validLevel = (level) => Number.isInteger(level) && level >= 1 && level <= maxLevel;
      const revised = library[game].refreshedLevels && !(saved.catalogRevision >= CATALOG_REVISION);
      clears[key] = Object.fromEntries(Object.entries(saved[key] || {}).filter(
        ([level, moves]) => /^[1-9]\d*$/.test(level) && validLevel(Number(level)) &&
          (moves === null || Number.isSafeInteger(moves) && moves > 0)
      ).map(([level, moves]) => [level, revised ? null : moves]));
      const savedLevels = saved.played?.[key];
      played[key] = Array.isArray(savedLevels) ? [...new Set(savedLevels.filter(validLevel))] : [];
    }
    const soundWasOn = saved.sound !== false;
    const audio = {
      ambience: typeof saved.audio?.ambience === 'boolean' ? saved.audio.ambience : soundWasOn,
      effects: typeof saved.audio?.effects === 'boolean' ? saved.audio.effects : soundWasOn
    };
    if (!(saved.woodLevelOrder >= WOOD_LEVEL_ORDER)) {
      clears.wood = Object.fromEntries(Object.entries(clears.wood).map(
        ([level, moves]) => [previousWoodLevels[level] ?? level, moves]
      ));
    }
    return { ...clears, played, audio, woodLevelOrder: WOOD_LEVEL_ORDER, catalogRevision: CATALOG_REVISION };
  }

  const progress = readProgress();
  const audio = globalThis.PuzzleAudio?.create({ ...progress.audio });

  function playSound(cue, detail) {
    audio?.play(cue, detail);
  }

  function saveProgress() {
    const serialized = JSON.stringify(progress);
    try {
      if (globalThis.PocketPuzzlesStorage?.writeState(serialized)) return;
    } catch {
      // Fall back to Web Storage if the native app cannot write.
    }
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Private file viewers can disable storage. The current session still tracks progress.
    }
  }

  function icon(name) {
    return '<svg class="icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
  }

  function progressKey(game) {
    return library[game].saveKey ?? game;
  }

  function records(game) {
    return progress[progressKey(game)];
  }

  function playedLevels(game) {
    return progress.played[progressKey(game)];
  }

  function scoreLabel(game, moves) {
    const unit = library[game].moveUnit ?? 'move';
    return formatNumber(moves) + ' ' + unit + (moves === 1 ? '' : 's');
  }

  function summarizeLevels(levels) {
    const ranges = [];
    for (const level of levels) {
      const lastRange = ranges[ranges.length - 1];
      if (lastRange && level === lastRange[1] + 1) lastRange[1] = level;
      else ranges.push([level, level]);
    }
    return ranges.map(([first, last]) => first === last ? formatNumber(first) :
      formatNumber(first) + '–' + formatNumber(last)).join(', ');
  }

  function unlockedCount(game, tier) {
    const clears = records(game);
    let count = BATCH_SIZE;
    while (count < tier.levels.length && clears[tier.levels[count - 1]] !== undefined) count += BATCH_SIZE;
    return count;
  }

  function canPlay(game, level, tier = difficultyTier(game, level), count = unlockedCount(game, tier)) {
    // Older versions allowed playing out of order. Keep those clears available for replay.
    const index = tier.levels.indexOf(level);
    return index >= 0 && (index < count || records(game)[level] !== undefined);
  }

  function recordPlayed(game, level) {
    const played = playedLevels(game);
    if (records(game)[level] !== undefined || played.includes(level)) return;
    played.push(level);
    saveProgress();
  }

  function nextLevel(game, tier = difficultyTiers(game)[0]) {
    const clears = records(game);
    const count = unlockedCount(game, tier);
    const first = count - BATCH_SIZE;
    for (let index = first; index < count; index += 1) {
      const level = tier.levels[index];
      if (clears[level] === undefined) return level;
    }
    for (let index = 0; index < first; index += 1) {
      const level = tier.levels[index];
      if (clears[level] === undefined) return level;
    }
    return tier.levels[count - 1];
  }

  function completion(game) {
    return Object.keys(records(game)).length;
  }

  function gameTheme(game) {
    return game === 'classic' ? 'wood' : game;
  }

  function currentHash() {
    return location.hash.slice(1);
  }

  function parseRoute() {
    const [game, value, chapterText, extra] = currentHash().split('/');
    if (!Object.prototype.hasOwnProperty.call(library, game) || extra !== undefined) return { kind: 'home' };
    const max = levelCount(game);
    if (value === 'levels' || value === undefined) {
      const chapter = Number(chapterText);
      return { kind: 'levels', game, chapter: Number.isInteger(chapter) && chapter >= 1 && chapter <= max / CHAPTER_SIZE
        ? chapter : Math.ceil(nextLevel(game) / CHAPTER_SIZE) };
    }
    const level = Number(value);
    if (!Number.isInteger(level) || level < 1 || level > max || chapterText !== undefined) return { kind: 'home' };
    if (!canPlay(game, level)) return { kind: 'levels', game, chapter: Math.ceil(level / CHAPTER_SIZE), lockedLevel: level };
    return { kind: 'play', game, level };
  }

  function navigate(path, replace = false) {
    if (path === currentHash()) return;
    try {
      history[replace ? 'replaceState' : 'pushState']({ puzzleRoute: true }, '', '#' + path);
    } catch {
      if (replace) location.replace('#' + path);
      else location.hash = path;
      return;
    }
    renderRoute();
  }

  function closeDialog() {
    clearTimeout(nextLevelTimer);
    nextLevelTimer = undefined;
    stopConfetti?.();
    stopConfetti = undefined;
    if (dialog.open) {
      dialog.close();
      currentPlay?.setPaused?.(false);
    }
  }

  function goBack() {
    if (dialog.open) {
      closeDialog();
      return true;
    }
    if (currentRoute?.kind === 'play') {
      navigate(currentRoute.game + '/levels/' + Math.ceil(currentRoute.level / CHAPTER_SIZE), true);
      return true;
    }
    if (currentRoute?.kind === 'levels') {
      navigate('', true);
      return true;
    }
    return false;
  }

  window.pocketPuzzlesBack = goBack;

  function soundButton(style, label = '') {
    return '<button type="button" id="sound-settings" class="' + style + '" aria-label="Sound settings" aria-haspopup="dialog" title="Sound settings">' +
      '<span class="sound-icon"></span>' + (label ? '<span>' + label + '</span>' : '') + '</button>';
  }

  function buildHeader(route) {
    header.hidden = route.kind === 'play' && route.game === 'wood';
    if (header.hidden) {
      header.replaceChildren();
      return;
    }
    const brand = '<a href="#" class="brand" data-route=""><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Pocket Puzzles</span></a>';
    const backPath = route.kind === 'play' ? route.game + '/levels/' + Math.ceil(route.level / CHAPTER_SIZE) : '';
    const back = '<button type="button" class="back-button" data-route="' + backPath + '">' + icon('back') +
      (route.kind === 'play' ? 'Levels' : 'Games') + '</button>';
    header.innerHTML = (route.kind === 'home' ? brand : back) + soundButton('round-button');
    updateAudioButton();
  }

  function updateAudioButton() {
    const glyph = document.querySelector('#sound-settings .sound-icon');
    if (glyph) glyph.innerHTML = icon(progress.audio.ambience || progress.audio.effects ? 'sound' : 'quiet');
  }

  function card(game, data) {
    const cleared = completion(game);
    const max = levelCount(game);
    const modes = difficultyTiers(game).map((tier) => {
      const level = nextLevel(game, tier);
      const label = data.name + ', ' + (records(game)[level] === undefined ? 'play ' : 'replay ') +
        tier.name + ' level ' + formatNumber(level);
      return '<button type="button" class="card-mode" data-route="' + game + '/' + level +
        '" aria-label="' + label + '">' + tier.name + '</button>';
    }).join('');
    return '<article class="game-card game-card--' + game + '">' +
      '<img class="game-cover" src="' + data.cover + '" alt="" width="1200" height="800">' +
      '<div class="game-card-body"><h2 class="game-card-title">' + data.name + '</h2>' +
      '<p class="game-description">' + data.description + '</p>' +
      '<div class="game-card-progress"><div class="progress-track" aria-hidden="true">' +
      '<div class="progress-fill" style="width:' + cleared / max * 100 + '%"></div></div>' +
      '<div class="card-progress-details"><p class="progress-caption">' + formatNumber(cleared) + ' / ' + formatNumber(max) +
      ' cleared</p><button type="button" class="card-levels" data-route="' + game + '/levels" aria-label="' + data.name + ' levels">' +
      icon('grid') + 'Levels</button></div></div>' +
      '<div class="game-card-actions" role="group" aria-label="Play ' + data.name + ' by difficulty">' + modes + '</div></div></article>';
  }

  function renderHome() {
    main.className = 'library';
    const total = games.reduce((count, game) => count + completion(game), 0);
    main.innerHTML = '<div class="library-intro"><div><h1>Pick a puzzle.</h1>' +
      '<p>' + featuredGames.length + ' games. ' + formatNumber(totalLevels) + ' levels to solve.</p></div>' +
      '<div class="library-total">' + icon('trophy') + formatNumber(total) + ' / ' + formatNumber(totalLevels) + ' cleared</div></div>' +
      '<div class="game-grid">' + featuredGames.map((game) => card(game, library[game])).join('') + '</div>';
  }

  function rangeLabel(chapter) {
    return formatNumber((chapter - 1) * CHAPTER_SIZE + 1) + '–' + formatNumber(chapter * CHAPTER_SIZE);
  }

  function difficultyTier(game, level) {
    return difficultyTiers(game).find((tier) => tier.levels.includes(level));
  }

  function tierButtons(game, current) {
    return '<div class="difficulty-list" role="group" aria-label="' + library[game].name + ' difficulty">' +
      difficultyTiers(game).map((tier) => '<button type="button" class="chapter-button difficulty-button" data-difficulty="' + tier.name +
        '" data-route="' + game + '/levels/' + Math.ceil(nextLevel(game, tier) / CHAPTER_SIZE) + '" aria-pressed="' + (tier.name === current.name) + '">' +
        '<strong>' + tier.name + '</strong><small>' + formatNumber(tier.levels.length) + ' levels</small></button>').join('') + '</div>';
  }

  function collectionButtons(current) {
    return '<div class="wood-collections" role="group" aria-label="Wood Screw collections">' +
      [['wood', 'Workshop'], ['classic', 'Classic boards']].map(([game, label]) =>
        '<button type="button" class="chapter-button" data-route="' + game + '/levels" aria-pressed="' +
        (game === current) + '">' + label + '<small>' + formatNumber(completion(game)) + ' / ' +
        formatNumber(levelCount(game)) + ' cleared</small></button>'
      ).join('') + '</div>';
  }

  function levelTile(game, level, chosen, tier, openCount) {
    const best = records(game)[level];
    const cleared = best !== undefined;
    const attempted = !cleared && playedLevels(game).includes(level);
    const locked = !canPlay(game, level, tier, openCount);
    const state = cleared ? 'Cleared' : locked ? 'Locked' : attempted ? 'Played' : '';
    const label = 'Level ' + level + (state ? ', ' + state.toLowerCase() : '') +
      (best ? (game === 'word' ? ', ' : ', best ') + scoreLabel(game, best) : '');
    return '<button type="button" class="level-tile" data-route="' + game + '/' + level + '" data-state="' +
      state.toLowerCase() + '" data-next="' + (level === chosen) + '" aria-label="' + label + '"' + (locked ? ' disabled' : '') +
      '><span>' + formatNumber(level) + '</span>' + (state ? '<small>' + (locked ? icon('lock') : '') + state + '</small>' : '') + '</button>';
  }

  function chapterNavigation(game, chapter, tier) {
    const chapters = tier.chapters;
    const index = chapters.indexOf(chapter);
    const path = game + '/levels/';
    const arrow = (direction, target, label) => '<button type="button" class="chapter-button chapter-arrow chapter-arrow--' +
      direction + '" data-chapter-arrow="' + direction + '" data-route="' + path + (target ?? chapter) +
      '" aria-label="' + label + '"' + (target === undefined ? ' disabled' : '') + '>' + icon('back') + '</button>';
    const options = (chapters) => chapters.map((group) => '<option value="' + group + '"' +
      (chapter === group ? ' selected' : '') + '>' + rangeLabel(group) + '</option>').join('');
    const choices = tier.groups.length === 1 ? options(chapters) : tier.groups.map((group) =>
      '<optgroup label="Levels ' + formatNumber(group.first) + '–' + formatNumber(group.last) + '">' +
      options(group.chapters) + '</optgroup>').join('');
    return '<div class="chapter-picker" role="group" aria-label="Level ranges">' +
      arrow('previous', chapters[index - 1], 'Previous level range') +
      '<div class="chapter-picker-control"><label for="chapter-range">Level range</label><select id="chapter-range" data-chapter-picker>' +
      choices + '</select></div>' +
      arrow('next', chapters[index + 1], 'Next level range') + '</div>';
  }

  function renderLevels(route) {
    const { game, chapter, lockedLevel } = route;
    const first = (chapter - 1) * CHAPTER_SIZE + 1;
    const tier = difficultyTier(game, first);
    const clears = records(game);
    const openCount = unlockedCount(game, tier);
    const startIndex = tier.levels.indexOf(first);
    const chapterLevels = Array.from({ length: CHAPTER_SIZE }, (_, index) => first + index);
    const playable = chapterLevels.filter((level) => canPlay(game, level, tier, openCount));
    const recommended = nextLevel(game, tier);
    const chosen = playable.includes(recommended) ? recommended : playable.find((level) => clears[level] === undefined) ?? playable[0];
    main.className = gameTheme(game) === 'wood' ? 'level-page level-page--wood' : 'level-page';
    main.dataset.game = gameTheme(game);
    const batches = Array.from({ length: CHAPTER_SIZE / BATCH_SIZE }, (_, index) => {
      const start = first + index * BATCH_SIZE;
      const end = start + BATCH_SIZE - 1;
      const group = chapterLevels.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE);
      const count = group.filter((level) => clears[level] !== undefined).length;
      const batchIndex = startIndex + index * BATCH_SIZE;
      const hint = batchIndex >= openCount ? 'Clear Level ' + formatNumber(tier.levels[batchIndex - 1]) +
        ' to unlock' : count + ' / ' + BATCH_SIZE + ' cleared';
      return '<section class="level-batch"><div class="level-batch-heading"><h3>' + formatNumber(start) + '–' + formatNumber(end) +
        '</h3><span>' + hint + '</span></div><div class="level-grid">' +
        group.map((level) => levelTile(game, level, chosen, tier, openCount)).join('') + '</div></section>';
    }).join('');
    const play = chosen === undefined ? '' : '<button type="button" class="primary-button" data-route="' + game + '/' + chosen + '">' +
      icon('play') + (clears[chosen] === undefined ? 'Play ' : 'Replay ') + formatNumber(chosen) + '</button>';
    const lockNotice = lockedLevel ? '<p class="level-unlock-note" role="status">Level ' + formatNumber(lockedLevel) +
      ' is locked. Clear Level ' + formatNumber(tier.levels[openCount - 1]) + ' to unlock Levels ' +
      formatNumber(tier.levels[openCount]) + '–' + formatNumber(tier.levels[openCount + BATCH_SIZE - 1]) + '.</p>' : '';
    main.innerHTML = '<div class="level-heading"><div><h1>' + library[game].name + '</h1><p>' + formatNumber(completion(game)) +
      ' of ' + formatNumber(levelCount(game)) + ' levels cleared</p></div>' + play + '</div>' +
      (gameTheme(game) === 'wood' ? collectionButtons(game) : '') + tierButtons(game, tier) +
      chapterNavigation(game, chapter, tier) + '<div class="chapter-overview"><h2>Levels ' +
      rangeLabel(chapter) + '</h2></div>' + lockNotice + '<div class="level-batches">' + batches + '</div>';
  }

  function toolbarButton(action, label, glyph) {
    return '<button type="button" class="game-tool" data-action="' + action + '"' + (action === 'undo' ? ' disabled' : '') +
      '>' + icon(glyph) + '<span>' + label + '</span></button>';
  }

  function showModal(title, copy, actions, celebration = null) {
    closeDialog();
    dialog.toggleAttribute('data-celebration', Boolean(celebration));
    const flourish = celebration ? '<canvas id="win-confetti" aria-hidden="true"></canvas>' +
      '<div class="win-stamp">' + icon('check') + '</div>' : '';
    const countdown = celebration?.nextLevel ? '<div class="win-countdown">' +
      '<span>Next level in 2 seconds.</span><span class="win-countdown-track" aria-hidden="true">' +
      '<span style="--advance-time:' + NEXT_LEVEL_DELAY + 'ms"></span></span></div>' : '';
    dialog.innerHTML = flourish + '<h2 id="dialog-title">' + title + '</h2><p>' + copy + '</p>' +
      countdown + '<div class="dialog-actions">' + actions + '</div>';
    currentPlay?.setPaused?.(true);
    dialog.showModal();
  }

  function button(label, action, primary = false) {
    return '<button type="button" class="' + (primary ? 'primary-button' : 'secondary-button') +
      '" data-action="' + action + '">' + label + '</button>';
  }

  function audioSwitch(key, label, description) {
    return '<label class="audio-setting"><span class="audio-setting-copy"><strong>' + label + '</strong>' +
      '<small id="sound-' + key + '-description">' + description + '</small></span><span class="audio-switch">' +
      '<input type="checkbox" role="switch" data-sound="' + key + '" aria-label="' + label +
      '" aria-describedby="sound-' + key + '-description"' + (progress.audio[key] ? ' checked' : '') +
      '><span aria-hidden="true"></span></span></label>';
  }

  function showSoundSettings() {
    closeDialog();
    dialog.removeAttribute('data-celebration');
    dialog.innerHTML = '<h2 id="dialog-title">Sound settings</h2><div class="audio-options">' +
      audioSwitch('ambience', 'Background sound', 'Music and ambience for each game.') +
      audioSwitch('effects', 'Sound effects', 'Sounds for moves, hints, and level clears.') +
      '</div><div class="dialog-actions">' + button('Done', 'dismiss', true) + '</div>';
    currentPlay?.setPaused?.(true);
    dialog.showModal();
  }

  function recordLevel(game, level, moves) {
    const clears = records(game);
    const previousBest = clears[level];
    const tier = difficultyTier(game, level);
    const before = unlockedCount(game, tier);
    clears[level] = Math.min(previousBest ?? moves, moves);
    const after = unlockedCount(game, tier);
    saveProgress();
    main.querySelector('#best-moves').textContent = clears[level];
    return {
      previousBest,
      clearedAll: completion(game) === levelCount(game) && previousBest === undefined,
      unlocked: after > before ? tier.levels.slice(before, after) : null
    };
  }

  function nextAfterWin(game, level) {
    const tier = difficultyTier(game, level);
    const next = tier.levels[tier.levels.indexOf(level) + 1];
    return next !== undefined && canPlay(game, next, tier) ? next : null;
  }

  function winLevel(game, level, moves, { previousBest, clearedAll, unlocked }) {
    main.querySelector('#play-status').textContent = 'Level cleared!';
    let description = 'Level ' + formatNumber(level) + (game === 'word' ? ' cleared. You found all ' : ' cleared in ') +
      scoreLabel(game, moves) + '.';
    if (previousBest && moves < previousBest) description += ' New personal best!';
    if (clearedAll) description += ' You solved all ' + formatNumber(levelCount(game)) + ' ' + library[game].name + ' levels!';
    if (unlocked) description += ' Levels ' + summarizeLevels(unlocked) + ' unlocked.';
    const nextLevel = nextAfterWin(game, level);
    const actions = nextLevel
      ? button('Next level', 'next', true) + button('Levels', 'levels')
      : button('Levels', 'levels', true) + button('Replay level', 'confirm-restart');
    showModal(clearedAll ? 'All levels cleared!' : 'Level clear!', description, actions, { nextLevel });
    stopConfetti = globalThis.PuzzleConfetti?.play(dialog.querySelector('#win-confetti'), { game: gameTheme(game), duration: NEXT_LEVEL_DELAY });
    playSound('win');
    if (nextLevel) {
      const route = currentRoute;
      nextLevelTimer = setTimeout(() => {
        if (dialog.open && currentRoute === route) goToNextLevel();
      }, NEXT_LEVEL_DELAY);
    }
  }

  function goToNextLevel() {
    const route = currentRoute;
    if (route.kind !== 'play') return;
    const next = nextAfterWin(route.game, route.level);
    if (!next) return;
    navigate(route.game + '/' + next, true);
    const title = main.querySelector('h1');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }

  function renderPlay(route) {
    const { game, level } = route;
    main.className = 'play-page';
    main.dataset.game = gameTheme(game);
    const tier = difficultyTier(game, level);
    const title = '<h1>Level ' + formatNumber(level) + '</h1>';
    const difficulty = '<button type="button" class="play-difficulty" data-route="' + game + '/levels/' +
      Math.ceil(level / CHAPTER_SIZE) + '" aria-label="Change difficulty, current ' + tier.name + '">' +
      tier.name + icon('back') + '</button>';
    const workshop = game === 'wood' && globalThis.WorkshopLevels?.get(level);
    const pattern = workshop ? '<span class="workshop-pattern" aria-label="' + workshop.title + ', ' +
      workshop.pieces.length + ' planks">' + workshop.title + '<small>' + workshop.pieces.length + ' planks</small></span>' : '';
    const stage = '<div class="play-stage"><div class="metrics"' + (game === 'word' ? ' hidden' : '') + '><span>' +
      (game === 'maze' ? 'Steps' : 'Moves') + '<strong id="move-count">0</strong></span>' + pattern +
      '<span>Best<strong id="best-moves">' + (records(game)[level] || '–') + '</strong></span></div>' +
      '<div class="game-board" id="game-board" aria-label="' + library[game].name + ' game board"></div>' +
      '<div class="play-status" id="play-status" role="status" aria-live="polite"></div></div>';
    if (game === 'wood') {
      main.classList.add('workshop-play');
      main.innerHTML = '<div class="workshop-hud" aria-label="Level controls">' +
        toolbarButton('pause', 'Pause', 'pause') + '<div class="workshop-title">' + title + difficulty + '</div>' +
        toolbarButton('restart', 'Restart', 'restart') + '</div>' + stage +
        '<div class="game-toolbar" aria-label="Game tools">' + toolbarButton('undo', 'Undo', 'undo') +
        toolbarButton('hint', 'Hint', 'hint') + soundButton('game-tool', 'Sound') + '</div>';
      updateAudioButton();
    } else {
      main.innerHTML = '<div class="play-heading"><div class="play-category"><p>' + library[game].name + '</p>' +
        difficulty + '</div>' + title + '</div>' + stage + '<div class="game-toolbar" aria-label="Game controls">' +
        toolbarButton('undo', 'Undo', 'undo') + toolbarButton('restart', 'Restart', 'restart') +
        toolbarButton('hint', 'Hint', 'hint') + toolbarButton('help', 'How to play', 'help') + '</div>';
    }
    const status = main.querySelector('#play-status');
    const moveCount = main.querySelector('#move-count');
    const undo = main.querySelector('[data-action="undo"]');
    const engines = {
      wood: globalThis.WorkshopGame, classic: globalThis.WoodGame, color: globalThis.ColorGame,
      word: globalThis.WordHunt, maze: globalThis.GoatHome
    };
    const engine = engines[game];
    if (!engine) {
      status.textContent = 'This board could not load. Return to Levels to try again.';
      return;
    }
    let result;
    currentPlay = engine.mount(main.querySelector('#game-board'), {
      level,
      onMove: (moves) => {
        moveCount.textContent = moves;
        undo.disabled = moves === 0;
        if (moves > 0) recordPlayed(game, level);
      },
      onSolved: (moves) => { result = recordLevel(game, level, moves); },
      onWin: (moves) => {
        if (currentRoute === route) winLevel(game, level, moves, result);
      },
      onStatus: (message) => { status.textContent = message; },
      sound: playSound
    });
  }

  function renderRoute() {
    const next = parseRoute();
    const keepScroll = next.kind === 'levels' && currentRoute?.kind === 'levels' && next.game === currentRoute.game;
    const oldScroll = keepScroll ? window.scrollY : 0;
    currentPlay?.destroy();
    currentPlay = null;
    closeDialog();
    currentRoute = next;
    document.body.classList.toggle('workshop-mode', next.game === 'wood');
    document.body.dataset.scene = next.game ? gameTheme(next.game) : 'home';
    audio?.setScene(next.kind === 'home' ? 'home' : gameTheme(next.game));
    delete main.dataset.game;
    buildHeader(next);
    if (next.kind === 'levels') renderLevels(next);
    else if (next.kind === 'play') renderPlay(next);
    else renderHome();
    window.scrollTo(0, oldScroll);
  }

  const actions = {
    pause() {
      showModal('Paused', 'Level ' + currentRoute.level + ' · Wood Screw',
        button('Resume', 'dismiss', true) + button('Levels', 'levels') + button('How to play', 'help'));
    },
    undo() { currentPlay?.undo(); },
    hint() { currentPlay?.hint(); },
    help() {
      showModal('How to play', library[currentRoute.game].help, button('Got it', 'dismiss', true));
    },
    restart() {
      showModal('Restart this level?', 'Your moves on this attempt will reset.', button('Keep playing', 'dismiss') + button('Restart level', 'confirm-restart', true));
    },
    'confirm-restart'() {
      closeDialog();
      currentPlay?.restart();
    },
    dismiss() { closeDialog(); },
    next: goToNextLevel,
    levels() {
      const route = currentRoute;
      if (route.kind === 'play') navigate(route.game + '/levels/' + Math.ceil(route.level / CHAPTER_SIZE), true);
    }
  };

  document.addEventListener('click', (event) => {
    const control = event.target.closest('button, a');
    if (!control || control.disabled) return;
    if (control.id === 'sound-settings') {
      playSound('tap');
      showSoundSettings();
      return;
    }
    if (control.hasAttribute('data-route')) {
      event.preventDefault();
      const path = control.dataset.route;
      const chapterArrow = control.dataset.chapterArrow;
      const difficulty = control.dataset.difficulty;
      playSound('tap');
      navigate(path, Boolean(chapterArrow || difficulty) || control.classList.contains('back-button'));
      if (chapterArrow && event.detail === 0) {
        const arrow = main.querySelector('[data-chapter-arrow="' + chapterArrow + '"]:not(:disabled)');
        (arrow ?? main.querySelector('[data-chapter-picker]'))?.focus();
      }
      else if (difficulty && event.detail === 0) main.querySelector('[data-difficulty="' + difficulty + '"]')?.focus();
      else if (event.detail === 0) {
        const title = main.querySelector('h1');
        title?.setAttribute('tabindex', '-1');
        title?.focus();
      }
      return;
    }
    const action = actions[control.dataset.action];
    if (action && (currentRoute.kind === 'play' || control.dataset.action === 'dismiss')) {
      if (['pause', 'help', 'restart', 'dismiss', 'next', 'levels'].includes(control.dataset.action)) playSound('tap');
      action();
    }
  });

  main.addEventListener('change', (event) => {
    if (!event.target.matches('[data-chapter-picker]') || currentRoute.kind !== 'levels') return;
    playSound('tap');
    navigate(currentRoute.game + '/levels/' + event.target.value, true);
    main.querySelector('[data-chapter-picker]')?.focus({ preventScroll: true });
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDialog();
  });

  dialog.addEventListener('change', (event) => {
    const key = event.target.dataset.sound;
    if (key !== 'ambience' && key !== 'effects') return;
    progress.audio[key] = event.target.checked;
    audio?.setSettings({ ...progress.audio });
    saveProgress();
    updateAudioButton();
    if (key === 'effects' && progress.audio.effects) playSound('tap');
  });
  for (const eventName of ['pointerup', 'keydown', 'click']) {
    document.addEventListener(eventName, (event) => {
      if (event.isTrusted && !document.hidden) audio?.unlock();
    }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => audio?.setActive(!document.hidden));
  window.addEventListener('pagehide', () => audio?.setActive(false));
  window.addEventListener('pageshow', () => audio?.setActive(!document.hidden));

  window.addEventListener('popstate', () => {
    const route = parseRoute();
    if (JSON.stringify(route) !== JSON.stringify(currentRoute)) renderRoute();
  });
  window.addEventListener('hashchange', () => {
    const route = parseRoute();
    if (JSON.stringify(route) !== JSON.stringify(currentRoute)) renderRoute();
  });
  renderRoute();
})();
