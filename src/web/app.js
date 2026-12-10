(() => {
  'use strict';

  const LEVEL_COUNT = 200;
  const CHAPTER_SIZE = 25;
  const BATCH_SIZE = 5;
  const NEXT_LEVEL_DELAY = 2000;
  const TIERS = [
    { name: 'Easy', first: 1, last: 50 },
    { name: 'Medium', first: 51, last: 125 },
    { name: 'Hard', first: 126, last: 200 }
  ];
  const STORAGE_KEY = 'pocket-puzzles.v1';
  const WOOD_LEVEL_ORDER = 2;
  const previousWoodLevels = /* WOOD_LEVEL_MIGRATION */ {};
  const library = {
    wood: {
      name: 'Wood Screw',
      cover: 'DATA_WOOD_COVER',
      description: 'Clear interlocking Workshop boards.',
      help: 'Tap any screw, then an open hole to move it. Every seated screw is visible, even where planks cross. Planks start moving once the screw seats. A swinging plank can catch on a screw or another plank. Clear every plank to finish.'
    },
    classic: {
      name: 'Classic Wood Screw',
      help: 'Tap any screw, then choose an open hole. Every seated screw is visible, even where planks cross. The wood stays still until the screw is seated. A plank can then swing, catch on another piece, or fall.'
    },
    color: {
      name: 'Color Sorting',
      cover: 'DATA_COLOR_COVER',
      description: 'Pour, match, and clear every tube.',
      help: 'Tap a tube to lift it, then tap another to pour. The destination needs room and must be empty or have the same color on top. If it can’t take the pour, the lifted tube returns to its place. Fill each color’s own tube to win.'
    }
  };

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
    const validLevel = (level) => Number.isInteger(level) && level >= 1 && level <= LEVEL_COUNT;
    const readGame = (key) => Object.fromEntries(Object.entries(saved[key] || {}).filter(
      ([level, moves]) => /^[1-9]\d{0,2}$/.test(level) && validLevel(Number(level)) &&
        Number.isSafeInteger(moves) && moves > 0
    ));
    const played = Object.fromEntries(['wood', 'workshop', 'color'].map((key) => {
      const savedLevels = saved.played?.[key];
      return [key, Array.isArray(savedLevels) ? [...new Set(savedLevels.filter(validLevel))] : []];
    }));
    const soundWasOn = saved.sound !== false;
    const audio = {
      ambience: typeof saved.audio?.ambience === 'boolean' ? saved.audio.ambience : soundWasOn,
      effects: typeof saved.audio?.effects === 'boolean' ? saved.audio.effects : soundWasOn
    };
    const priorWood = readGame('wood');
    const wood = saved.woodLevelOrder >= WOOD_LEVEL_ORDER ? priorWood : Object.fromEntries(
      Object.entries(priorWood).map(([level, moves]) => [previousWoodLevels[level] ?? level, moves])
    );
    return { wood, workshop: readGame('workshop'), color: readGame('color'), played, audio, woodLevelOrder: WOOD_LEVEL_ORDER };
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
    return game === 'wood' ? 'workshop' : game === 'classic' ? 'wood' : game;
  }

  function records(game) {
    return progress[progressKey(game)];
  }

  function playedLevels(game) {
    return progress.played[progressKey(game)];
  }

  function unlockedThrough(game) {
    const clears = records(game);
    let last = BATCH_SIZE;
    while (last < LEVEL_COUNT && clears[last]) last += BATCH_SIZE;
    return last;
  }

  function canPlay(game, level, last = unlockedThrough(game)) {
    // Older versions allowed playing out of order. Keep those clears available for replay.
    return level <= last || Boolean(records(game)[level]);
  }

  function recordPlayed(game, level) {
    const played = playedLevels(game);
    if (records(game)[level] || played.includes(level)) return;
    played.push(level);
    saveProgress();
  }

  function nextLevel(game) {
    const clears = records(game);
    const last = unlockedThrough(game);
    const first = last - BATCH_SIZE + 1;
    for (let level = first; level <= last; level += 1) {
      if (!clears[level]) return level;
    }
    for (let level = 1; level < first; level += 1) {
      if (!clears[level]) return level;
    }
    return last;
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
    if (value === 'levels' || value === undefined) {
      const chapter = Number(chapterText);
      return { kind: 'levels', game, chapter: Number.isInteger(chapter) && chapter >= 1 && chapter <= LEVEL_COUNT / CHAPTER_SIZE
        ? chapter : Math.ceil(nextLevel(game) / CHAPTER_SIZE) };
    }
    const level = Number(value);
    if (!Number.isInteger(level) || level < 1 || level > LEVEL_COUNT || chapterText !== undefined) return { kind: 'home' };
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
    const level = nextLevel(game);
    const playLabel = cleared < LEVEL_COUNT ? 'Play level ' + level : 'Replay level ' + level;
    return '<article class="game-card game-card--' + game + '">' +
      '<img class="game-cover" src="' + data.cover + '" alt="" width="1200" height="800">' +
      '<div class="game-card-body"><h2 class="game-card-title">' + data.name + '</h2>' +
      '<p class="game-description">' + data.description + '</p>' +
      '<div class="game-card-progress"><div class="progress-track" aria-hidden="true">' +
      '<div class="progress-fill" style="width:' + cleared / LEVEL_COUNT * 100 + '%"></div></div>' +
      '<p class="progress-caption">' + cleared + ' / ' + LEVEL_COUNT + ' cleared</p></div>' +
      '<div class="game-card-actions"><button type="button" class="primary-button" data-route="' + game + '/' + level +
      '" aria-label="' + data.name + ', ' + playLabel + '">' + icon('play') + playLabel + '</button>' +
      '<button type="button" class="secondary-button" data-route="' + game + '/levels" aria-label="' + data.name + ' levels">' +
      icon('grid') + 'Levels</button></div></div></article>';
  }

  function renderHome() {
    main.className = 'library';
    const total = completion('wood') + completion('classic') + completion('color');
    main.innerHTML = '<div class="library-intro"><div><h1>Pick a puzzle.</h1>' +
      '<p>Two games. 600 levels to solve.</p></div>' +
      '<div class="library-total">' + icon('trophy') + total + ' / 600 cleared</div></div>' +
      '<div class="game-grid">' + ['wood', 'color'].map((game) => card(game, library[game])).join('') + '</div>';
  }

  function rangeLabel(chapter) {
    return ((chapter - 1) * CHAPTER_SIZE + 1) + '–' + chapter * CHAPTER_SIZE;
  }

  function difficultyTier(level) {
    return TIERS.find((tier) => level <= tier.last);
  }

  function tierButtons(game, current) {
    return '<div class="difficulty-list" role="group" aria-label="' + library[game].name + ' difficulty">' +
      TIERS.map((tier) => '<button type="button" class="chapter-button difficulty-button" data-difficulty="' + tier.name +
        '" data-route="' + game + '/levels/' + Math.ceil(tier.first / CHAPTER_SIZE) + '" aria-pressed="' + (tier === current) + '">' +
        '<strong>' + tier.name + '</strong><small>' + tier.first + '–' + tier.last + '</small></button>').join('') + '</div>';
  }

  function collectionButtons(current) {
    return '<div class="wood-collections" role="group" aria-label="Wood Screw collections">' +
      [['wood', 'Workshop'], ['classic', 'Classic boards']].map(([game, label]) =>
        '<button type="button" class="chapter-button" data-route="' + game + '/levels" aria-pressed="' +
        (game === current) + '">' + label + '<small>' + completion(game) + ' / 200 cleared</small></button>'
      ).join('') + '</div>';
  }

  function levelTile(game, level, chosen, last) {
    const best = records(game)[level];
    const attempted = !best && playedLevels(game).includes(level);
    const locked = !canPlay(game, level, last);
    const state = best ? 'Cleared' : locked ? 'Locked' : attempted ? 'Played' : '';
    const label = 'Level ' + level + (state ? ', ' + state.toLowerCase() : '') + (best ? ', best ' + best + ' moves' : '');
    return '<button type="button" class="level-tile" data-route="' + game + '/' + level + '" data-state="' +
      state.toLowerCase() + '" data-next="' + (level === chosen) + '" aria-label="' + label + '"' + (locked ? ' disabled' : '') +
      '><span>' + level + '</span>' + (state ? '<small>' + (locked ? icon('lock') : '') + state + '</small>' : '') + '</button>';
  }

  function renderLevels(route) {
    const { game, chapter, lockedLevel } = route;
    const first = (chapter - 1) * CHAPTER_SIZE + 1;
    const tier = difficultyTier(first);
    const clears = records(game);
    const last = unlockedThrough(game);
    const chapterLevels = Array.from({ length: CHAPTER_SIZE }, (_, index) => first + index);
    const playable = chapterLevels.filter((level) => canPlay(game, level, last));
    const recommended = nextLevel(game);
    const chosen = playable.includes(recommended) ? recommended : playable.find((level) => !clears[level]) ?? playable[0];
    const firstChapter = Math.ceil(tier.first / CHAPTER_SIZE);
    main.className = gameTheme(game) === 'wood' ? 'level-page level-page--wood' : 'level-page';
    const buttons = Array.from({ length: (tier.last - tier.first + 1) / CHAPTER_SIZE }, (_unused, index) => {
      const group = index + firstChapter;
      const label = rangeLabel(group);
      return '<button type="button" class="chapter-button" data-chapter="' + group + '" data-route="' + game +
        '/levels/' + group + '" aria-label="Levels ' + label + '" aria-pressed="' + (chapter === group) + '">' + label + '</button>';
    }).join('');
    const batches = Array.from({ length: CHAPTER_SIZE / BATCH_SIZE }, (_, index) => {
      const start = first + index * BATCH_SIZE;
      const end = start + BATCH_SIZE - 1;
      const group = chapterLevels.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE);
      const count = group.filter((level) => clears[level]).length;
      const hint = start > last ? 'Clear Level ' + (start - 1) + ' to unlock' : count + ' / ' + BATCH_SIZE + ' cleared';
      return '<section class="level-batch"><div class="level-batch-heading"><h3>' + start + '–' + end +
        '</h3><span>' + hint + '</span></div><div class="level-grid">' + group.map((level) => levelTile(game, level, chosen, last)).join('') + '</div></section>';
    }).join('');
    const play = chosen === undefined ? '' : '<button type="button" class="primary-button" data-route="' + game + '/' + chosen + '">' +
      icon('play') + (clears[chosen] ? 'Replay ' : 'Play ') + chosen + '</button>';
    const lockNotice = lockedLevel ? '<p class="level-unlock-note" role="status">Level ' + lockedLevel +
      ' is locked. Clear Level ' + last + ' to unlock Levels ' + (last + 1) + '–' + (last + BATCH_SIZE) + '.</p>' : '';
    main.innerHTML = '<div class="level-heading"><div><h1>' + library[game].name + '</h1><p>' + completion(game) +
      ' of ' + LEVEL_COUNT + ' levels cleared</p></div>' + play + '</div>' +
      (gameTheme(game) === 'wood' ? collectionButtons(game) : '') + tierButtons(game, tier) +
      '<div class="chapter-list" role="group" aria-label="Level ranges">' + buttons +
      '</div><div class="chapter-overview"><h2>Levels ' + rangeLabel(chapter) + '</h2></div>' + lockNotice + '<div class="level-batches">' + batches + '</div>';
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
    const before = unlockedThrough(game);
    clears[level] = Math.min(previousBest ?? moves, moves);
    const after = unlockedThrough(game);
    saveProgress();
    main.querySelector('#best-moves').textContent = clears[level];
    return { previousBest, clearedAll: completion(game) === LEVEL_COUNT && !previousBest, unlocked: after > before ? [before + 1, after] : null };
  }

  function nextAfterWin(game, level) {
    return level < LEVEL_COUNT && canPlay(game, level + 1) ? level + 1 : null;
  }

  function winLevel(game, level, moves, { previousBest, clearedAll, unlocked }) {
    main.querySelector('#play-status').textContent = 'Level cleared!';
    let description = 'Level ' + level + ' cleared in ' + moves + (moves === 1 ? ' move.' : ' moves.');
    if (previousBest && moves < previousBest) description += ' New personal best!';
    if (clearedAll) description += ' You solved all ' + LEVEL_COUNT + ' ' + library[game].name + ' levels!';
    if (unlocked) description += ' Levels ' + unlocked.join('–') + ' unlocked.';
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
    const tier = difficultyTier(level);
    const title = '<h1>Level ' + level + '</h1>';
    const difficulty = '<span class="play-difficulty">' + tier.name + '</span>';
    const stage = '<div class="play-stage"><div class="metrics"><span>Moves<strong id="move-count">0</strong></span>' +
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
    const engines = { wood: globalThis.WorkshopGame, classic: globalThis.WoodGame, color: globalThis.ColorGame };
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
      const chapter = control.dataset.chapter;
      const difficulty = control.dataset.difficulty;
      playSound('tap');
      navigate(path, Boolean(chapter || difficulty) || control.classList.contains('back-button'));
      if (chapter && event.detail === 0) main.querySelector('[data-chapter="' + chapter + '"]')?.focus();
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
