(function () {
  const L = window.LimoneLogic;
  const DATA = window.LIMONE_DATA;
  const KEY = 'limone.v1';
  const SHARE_URL = 'https://appuccinohub.github.io/wordle-italiano/';
  const BANCO = new URLSearchParams(location.search).has('banco');
  const RIGHE = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['INVIO', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'CANC']
  ];
  const WIN = {
    1: ['Al primo colpo.', 'First try.'],
    2: ['Due e via.', 'In two.'],
    3: ['Ci sei.', 'Got it.'],
    4: ['Ben fatto.', 'Nice work.'],
    5: ['Preso.', 'You got it.'],
    6: ['Per un pelo.', 'Just in time.']
  };

  const state = {
    view: 'home',
    levelId: 1,
    mode: 'oggi',
    entry: null,
    guesses: [],
    current: '',
    hintEn: false,
    hintCat: false,
    end: null,
    justSubmitted: false,
    pendingSubmit: false,
    shake: false,
    overlay: null,
    shareFallback: '',
    settings: { contrasto: false, screen: 'home', levelId: 1, mode: 'oggi' },
    stats: {},
    oggi: {},
    pratica: {},
    live: ''
  };

  const DICT = [];
  const DICT_SET = new Set();
  let toastTimer = 0;
  let flipTimer = 0;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function levelById(id) {
    return DATA.levels.find(function (level) { return level.id === Number(id); });
  }

  function reduceMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function wordmark() {
    return '<span class="marca-nome">Parol<em>ine</em></span>';
  }

  function lemon(size) {
    return '<svg class="limone-segno" width="' + size + '" height="' + size + '" viewBox="0 0 64 64" aria-hidden="true">' +
      '<rect width="64" height="64" rx="14" fill="#1554E8"/>' +
      '<ellipse cx="31" cy="36" rx="13" ry="18" transform="rotate(-18 31 36)" fill="#FFE14A" stroke="#FFFFFF" stroke-width="1.6"/>' +
      '<path d="M30 20c1.2 8 1.2 16 0 24" stroke="#1554E8" stroke-width="1.2" fill="none" opacity=".55"/>' +
      '<path d="M36 18.5c1.4 9 1.2 18-.2 27" stroke="#1554E8" stroke-width="1.2" fill="none" opacity=".55"/>' +
      '<path d="M40 16c7 2 12 8 10 14-6-1-11 0-14 4 1-8 1-14 4-18z" fill="#D8F5E4"/>' +
      '<path d="M44 18c4 3 7 7 6 10" stroke="#178A45" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      '</svg>';
  }

  let guessesPromise = null;
  let guessesLoaded = false;
  function ensureGuesses() {
    if (guessesLoaded) return Promise.resolve();
    if (guessesPromise) return guessesPromise;
    guessesPromise = fetch('js/guesses.txt').then(function (res) {
      if (!res.ok) throw new Error('guesses');
      return res.text();
    }).then(function (text) {
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const word = lines[i].trim();
        if (word.length === 5 && !DICT_SET.has(word)) {
          DICT_SET.add(word);
          DICT.push(word);
        }
      }
      DATA.levels.forEach(function (level) {
        level.words.forEach(function (entry) {
          if (!DICT_SET.has(entry.w)) {
            DICT_SET.add(entry.w);
            DICT.push(entry.w);
          }
        });
      });
      guessesLoaded = true;
    }).catch(function (err) {
      guessesPromise = null;
      throw err;
    });
    return guessesPromise;
  }

  async function readyGuesses() {
    for (let attempt = 0; attempt < 3 && !guessesLoaded; attempt++) {
      try {
        await ensureGuesses();
      } catch (err) {
        await new Promise(function (resolve) { setTimeout(resolve, 300); });
      }
    }
    return guessesLoaded;
  }

  function buildDict() {
    DATA.levels.forEach(function (level) {
      level.words.forEach(function (word) {
        if (!DICT_SET.has(word.w)) {
          DICT_SET.add(word.w);
          DICT.push(word.w);
        }
      });
    });
    DATA.extra.forEach(function (word) {
      if (/^[A-Z]{5}$/.test(word) && !DICT_SET.has(word)) {
        DICT_SET.add(word);
        DICT.push(word);
      }
    });
  }

  function blankStore() {
    const stats = {};
    DATA.levels.forEach(function (level) { stats[level.id] = L.emptyStats(); });
    return {
      settings: { contrasto: false, screen: 'home', levelId: 1, mode: 'oggi' },
      stats: stats,
      oggi: {},
      pratica: {}
    };
  }

  function load() {
    const base = blankStore();
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (parsed && typeof parsed === 'object') {
        base.settings = Object.assign(base.settings, parsed.settings || {});
        base.oggi = parsed.oggi || {};
        base.pratica = parsed.pratica || {};
        DATA.levels.forEach(function (level) {
          const incoming = parsed.stats && parsed.stats[level.id];
          if (!incoming) return;
          base.stats[level.id] = Object.assign(L.emptyStats(), incoming);
          if (!Array.isArray(base.stats[level.id].dist) || base.stats[level.id].dist.length !== 6) {
            base.stats[level.id].dist = [0, 0, 0, 0, 0, 0];
          }
        });
      }
    } catch (err) { /* keep blank */ }
    return base;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        settings: state.settings,
        stats: state.stats,
        oggi: state.oggi,
        pratica: state.pratica
      }));
    } catch (err) { /* private mode */ }
  }

  function todayPack(level) {
    const date = L.nyDate();
    const idx = L.dailyIndex(date, level.id, level.words.length, level.legacy);
    return { date: date, entry: level.words[idx] };
  }

  function fresh(entry) {
    return {
      word: entry.w,
      guesses: [],
      current: '',
      hintEn: false,
      hintCat: false,
      end: null,
      date: L.nyDate()
    };
  }

  function applySaved(saved, level) {
    const entry = level.words.find(function (word) { return word.w === saved.word; }) || level.words[0];
    state.entry = entry;
    state.guesses = (saved.guesses || []).slice();
    state.current = saved.current || '';
    state.hintEn = !!saved.hintEn;
    state.hintCat = !!saved.hintCat;
    state.end = saved.end || null;
  }

  function snapshot() {
    return {
      word: state.entry.w,
      guesses: state.guesses.slice(),
      current: state.current,
      hintEn: state.hintEn,
      hintCat: state.hintCat,
      end: state.end,
      date: L.nyDate()
    };
  }

  function persistGame() {
    if (!state.entry) return;
    const snap = snapshot();
    if (state.mode === 'oggi') state.oggi[state.levelId] = snap;
    else state.pratica[state.levelId] = snap;
    save();
  }

  function newPractice(level, avoid) {
    const todayWord = todayPack(level).entry.w;
    let pool = level.words.filter(function (word) {
      return word.w !== avoid && word.w !== todayWord;
    });
    if (!pool.length) pool = level.words.slice();
    const entry = pool[Math.floor(Math.random() * pool.length)];
    const game = fresh(entry);
    state.pratica[level.id] = game;
    return game;
  }

  function restoreGame() {
    const level = levelById(state.levelId);
    if (state.mode === 'oggi') {
      const today = todayPack(level);
      const saved = state.oggi[level.id];
      if (saved && saved.date === today.date && saved.word) applySaved(saved, level);
      else {
        const game = fresh(today.entry);
        state.oggi[level.id] = game;
        applySaved(game, level);
      }
    } else {
      let saved = state.pratica[level.id];
      if (!saved || !saved.word) saved = newPractice(level, null);
      applySaved(saved, level);
    }
  }

  function openLevel(id) {
    state.levelId = Number(id);
    state.mode = 'oggi';
    state.view = 'play';
    state.overlay = null;
    state.shareFallback = '';
    state.justSubmitted = false;
    state.shake = false;
    state.settings.screen = 'play';
    state.settings.levelId = state.levelId;
    state.settings.mode = 'oggi';
    restoreGame();
    save();
    render();
  }

  function goHome() {
    if (state.view === 'play') persistGame();
    state.view = 'home';
    state.overlay = null;
    state.justSubmitted = false;
    state.settings.screen = 'home';
    save();
    render();
  }

  function setMode(mode) {
    if (mode === state.mode) return;
    persistGame();
    state.mode = mode;
    state.settings.mode = mode;
    state.shareFallback = '';
    state.justSubmitted = false;
    state.shake = false;
    restoreGame();
    save();
    render();
  }

  function again() {
    const level = levelById(state.levelId);
    const avoid = state.entry ? state.entry.w : null;
    state.mode = 'pratica';
    state.settings.mode = 'pratica';
    state.shareFallback = '';
    state.justSubmitted = false;
    applySaved(newPractice(level, avoid), level);
    save();
    render();
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('visibile');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('visibile'); }, 1900);
  }

  function hideToast() {
    const el = document.getElementById('toast');
    if (!el) return;
    el.classList.remove('visibile');
    clearTimeout(toastTimer);
  }

  function typingLocked() {
    return state.view !== 'play' || state.overlay || state.end || state.justSubmitted || state.pendingSubmit;
  }

  function typeLetter(ch) {
    if (typingLocked()) return;
    if (state.current.length >= 5) return;
    state.shake = false;
    state.current += ch;
    persistGame();
    render();
  }

  function del() {
    if (typingLocked()) return;
    if (!state.current) return;
    state.shake = false;
    state.current = state.current.slice(0, -1);
    persistGame();
    render();
  }

  async function submit() {
    if (state.view !== 'play' || state.overlay || state.end || state.justSubmitted || state.pendingSubmit) return;
    const level = levelById(state.levelId);
    const guess = L.fold(state.current);
    state.current = guess;
    if (guess.length < 5) {
      state.shake = true;
      showToast(level.inglese ? 'Servono 5 lettere. Need 5 letters.' : 'Servono 5 lettere.');
      render();
      return;
    }
    if (state.guesses.indexOf(guess) !== -1) {
      state.shake = true;
      showToast(level.inglese ? 'Già provata. Already tried.' : 'Già provata.');
      render();
      return;
    }
    state.pendingSubmit = true;
    const loaded = await readyGuesses();
    state.pendingSubmit = false;
    if (state.view !== 'play' || state.end) return;
    if (!loaded) {
      state.shake = true;
      showToast('Un momento, riprova · try again in a moment');
      render();
      return;
    }
    if (!DICT_SET.has(guess)) {
      const near = L.suggest(guess, DICT, state.entry.w);
      state.shake = true;
      showToast(near ? 'Quasi: volevi dire ' + near + '?' : 'Non è una parola italiana · not an Italian word');
      render();
      return;
    }
    state.guesses.push(guess);
    state.current = '';
    state.shake = false;
    hideToast();
    const marks = L.score(guess, state.entry.w);
    state.live = 'Tentativo ' + state.guesses.length + ': ' + L.describeGuess(guess, marks);
    if (guess === state.entry.w) {
      state.end = 'win';
      finish(true);
    } else if (state.guesses.length >= 6) {
      state.end = 'loss';
      finish(false);
    }
    state.justSubmitted = !reduceMotion();
    persistGame();
    render();
    if (state.justSubmitted) {
      clearTimeout(flipTimer);
      flipTimer = setTimeout(releaseFlip, 1700);
    }
  }

  function finish(win) {
    const stats = state.stats[state.levelId];
    if (state.mode === 'oggi') L.recordDaily(stats, win, state.guesses.length, L.nyDate());
    else if (win) stats.pratica = (stats.pratica || 0) + 1;
  }

  function releaseFlip() {
    if (!state.justSubmitted) return;
    state.justSubmitted = false;
    document.querySelectorAll('.tile.gira').forEach(function (tile) {
      tile.classList.remove('gira');
      tile.classList.add('fissa');
    });
  }

  function onFlipEnd(e) {
    if (!e.animationName || String(e.animationName).indexOf('flip') !== 0) return;
    if (e.target.getAttribute('data-last') !== '1') return;
    releaseFlip();
  }

  function shareBody() {
    const level = levelById(state.levelId);
    const n = state.end === 'win' ? String(state.guesses.length) : 'X';
    const rows = state.guesses.map(function (guess) {
      return L.score(guess, state.entry.w).map(function (mark) {
        if (mark === 'correct') return '🟦';
        if (mark === 'present') return '🟨';
        return '⬜';
      }).join('');
    }).join('\n');
    const name = level.id === 5 ? 'AP' : 'Livello ' + level.id;
    return 'Paroline · ' + name + ' · ' + n + '/6\n\n' + rows + '\n\n' + SHARE_URL;
  }

  function doShare() {
    const text = shareBody();
    const done = function () { showToast('Copiato. Incollalo dove vuoi.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        state.shareFallback = text;
        state.justSubmitted = false;
        render();
      });
    } else {
      state.shareFallback = text;
      state.justSubmitted = false;
      render();
    }
  }

  function toggleContrast() {
    state.settings.contrasto = !state.settings.contrasto;
    state.justSubmitted = false;
    save();
    render();
  }

  function showEn() {
    const level = levelById(state.levelId);
    return state.hintEn || (level.indizio === 'auto' && state.guesses.length >= 2);
  }

  function titleFor(level) {
    return level.etichetta ? level.nome + ' · ' + level.etichetta : level.nome;
  }

  function tileLabel(ch, stato) {
    if (!ch) return 'vuota';
    if (stato === 'correct') return ch + ', posto giusto';
    if (stato === 'present') return ch + ', altra posizione';
    if (stato === 'absent') return ch + ', non c’è';
    return ch;
  }

  function htmlHeader() {
    const tools =
      '<div class="strumenti">' +
        '<button class="icona" data-act="help" aria-label="Come si gioca">?</button>' +
        '<button class="icona" data-act="stats" aria-label="Statistiche">' +
          '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1.5" y="9" width="3.2" height="7" rx="1" fill="currentColor"/><rect x="7.4" y="5" width="3.2" height="11" rx="1" fill="currentColor"/><rect x="13.2" y="2" width="3.2" height="14" rx="1" fill="currentColor"/></svg></button>' +
        '<button class="icona" data-act="contrast" aria-pressed="' + (state.settings.contrasto ? 'true' : 'false') + '" aria-label="Contrasto alto">◐</button>' +
      '</div>';
    if (state.view === 'home') {
      return '<button class="marca-btn" data-act="home" aria-label="Paroline, inizio">' + lemon(36) +
        wordmark() + '</button>' + tools;
    }
    const level = levelById(state.levelId);
    return '<button class="indietro" data-act="home" aria-label="Torna ai livelli"><span aria-hidden="true">←</span> <span class="indietro-parola">Livelli</span></button>' +
      '<button class="marca-btn" data-act="home" aria-label="Torna all’inizio">' + lemon(32) +
      wordmark() + '</button>' + tools +
      '<span class="sr-only">Stai giocando: ' + esc(titleFor(level)) + '</span>';
  }

  function htmlHome() {
    const cards = DATA.levels.map(function (level) {
      const badge = level.id === 5 ? 'AP' : String(level.id);
      return '<button class="livello" data-act="level" data-level="' + level.id + '" data-n="' + level.id + '">' +
        '<span class="medaglia" aria-hidden="true">' + badge + '</span>' +
        '<span><span class="nome-liv">' + esc(titleFor(level)) + '</span>' +
        '<span class="desc">' + esc(level.descrizione) + '</span>' +
        '<span class="en" lang="en">' + esc(level.en) + '</span></span>' +
        '<span class="vai" aria-hidden="true">→</span></button>';
    }).join('');
    return '<div class="home">' +
      '<section class="hero">' +
        '<div class="marchio">' + lemon(64) +
          '<p class="kicker">cinque lettere</p>' +
          '<h1>Parol<em>ine</em></h1>' +
        '</div>' +
        '<p class="lead">La parola del giorno, per tutta la classe.</p>' +
        '<p class="en" lang="en">The same daily word for everyone in class.</p>' +
        '<ul class="chips"><li>5 lettere</li><li>6 tentativi</li><li>Niente timer</li></ul>' +
        '<button class="fantasma" data-act="help">Come si gioca</button>' +
      '</section>' +
      '<section class="livelli">' +
        '<h2>Scegli il livello</h2>' +
        '<p class="en" lang="en">Pick your level.</p>' +
        '<div class="lista">' + cards + '</div>' +
      '</section>' +
    '</div>';
  }

  function htmlLegend(inglese) {
    return '<ul class="legenda">' +
      '<li><i class="mini correct" aria-hidden="true"></i><span>Posto giusto' +
        (inglese ? ' <span class="en" lang="en">· right spot</span>' : '') + '</span></li>' +
      '<li><i class="mini present" aria-hidden="true"></i><span>Altro posto' +
        (inglese ? ' <span class="en" lang="en">· wrong spot</span>' : '') + '</span></li>' +
      '<li><i class="mini absent" aria-hidden="true"></i><span>Non c’è' +
        (inglese ? ' <span class="en" lang="en">· not in word</span>' : '') + '</span></li>' +
    '</ul>';
  }

  function htmlHint(level) {
    if (state.end) return htmlLegend(level.inglese);
    const entry = state.entry;
    let body = '<p class="indizio-label">Indizio</p>';
    if (level.emoji && entry.emoji) {
      const lungo = String(entry.emoji).length > 2 ? ' lungo' : '';
      body += '<div class="disegno' + lungo + '" aria-hidden="true">' + esc(entry.emoji) + '</div>';
    }
    if (showEn()) {
      body += '<p class="significato-live" lang="en">' + esc(entry.en) + '</p>';
    }
    if (state.hintCat) body += '<p class="cat-live">' + esc(entry.cat) + '</p>';
    const actions = [];
    if (!showEn()) {
      actions.push('<button class="bottone-indizio" data-act="hint-en">Significato' +
        (level.inglese ? ' <span class="en" lang="en">· meaning</span>' : '') + '</button>');
    }
    if (!state.hintCat) {
      actions.push('<button class="bottone-indizio" data-act="hint-cat">Categoria' +
        (level.inglese ? ' <span class="en" lang="en">· category</span>' : '') + '</button>');
    }
    if (actions.length) body += '<div class="indizio-azioni">' + actions.join('') + '</div>';
    if (!showEn() && level.indizio === 'auto') {
      const left = Math.max(0, 2 - state.guesses.length);
      const it = left === 1
        ? 'Ancora un tentativo, poi l’indizio.'
        : 'L’indizio in inglese arriva dopo 2 tentativi.';
      const en = left === 1
        ? 'One more try, then the hint.'
        : 'The English hint shows after 2 tries.';
      body += '<p class="promessa">' + it + (level.inglese ? ' <span class="en" lang="en">' + en + '</span>' : '') + '</p>';
    }
    const stats = state.stats[level.id];
    return '<section class="indizio" aria-label="Indizio">' + body + '</section>' +
      htmlLegend(level.inglese) +
      '<p class="serie">Serie · ' + (stats.streak || 0) +
        (level.inglese ? ' <span class="en" lang="en">· daily streak</span>' : '') + '</p>';
  }

  function htmlGrid() {
    let rows = '';
    for (let r = 0; r < 6; r++) {
      let letters = '';
      let marks = null;
      let pending = false;
      if (r < state.guesses.length) {
        letters = state.guesses[r];
        marks = L.score(letters, state.entry.w);
      } else if (r === state.guesses.length && !state.end) {
        letters = state.current;
        pending = true;
      }
      const isNew = state.justSubmitted && r === state.guesses.length - 1;
      const shake = state.shake && r === state.guesses.length;
      let tiles = '';
      for (let c = 0; c < 5; c++) {
        const ch = letters[c] || '';
        const stato = marks ? marks[c] : '';
        const cls = ['tile'];
        if (ch && pending) cls.push('piena');
        if (c === letters.length - 1 && pending && ch) cls.push('ultima');
        if (marks && isNew) cls.push('gira', stato);
        else if (marks) cls.push('fissa', stato);
        const last = isNew && c === 4 ? ' data-last="1"' : '';
        tiles += '<div class="' + cls.join(' ') + '" style="--i:' + c + '"' + last +
          ' role="img" aria-label="' + esc(tileLabel(ch, stato)) + '"><span class="faccia">' +
          esc(ch) + '</span></div>';
      }
      const rowCls = ['riga'];
      if (pending) rowCls.push('attiva');
      if (shake) rowCls.push('scuoti');
      if (isNew) rowCls.push('ultima');
      const label = letters ? 'Tentativo ' + (r + 1) : 'Tentativo ' + (r + 1) + ', vuoto';
      rows += '<div class="' + rowCls.join(' ') + '" role="group" aria-label="' + label + '">' + tiles + '</div>';
    }
    return '<div class="griglia' + (state.end === 'win' ? ' vinto' : '') + '">' + rows + '</div>';
  }

  function keyColors() {
    const rank = {};
    const order = { absent: 1, present: 2, correct: 3 };
    const name = { 1: 'absent', 2: 'present', 3: 'correct' };
    state.guesses.forEach(function (guess) {
      const marks = L.score(guess, state.entry.w);
      for (let i = 0; i < 5; i++) {
        const r = order[marks[i]];
        if (!rank[guess[i]] || r > rank[guess[i]]) rank[guess[i]] = r;
      }
    });
    const out = {};
    Object.keys(rank).forEach(function (ch) { out[ch] = name[rank[ch]]; });
    return out;
  }

  function htmlKeyboard() {
    const colors = keyColors();
    const rows = RIGHE.map(function (row, idx) {
      const keys = row.map(function (key) {
        if (key === 'INVIO') {
          return '<button class="tasto largo" data-act="enter" aria-label="Invio">INVIO</button>';
        }
        if (key === 'CANC') {
          return '<button class="tasto largo" data-act="del" aria-label="Cancella">CANC</button>';
        }
        const col = colors[key] ? ' ' + colors[key] : '';
        return '<button class="tasto' + col + '" data-act="key" data-key="' + key + '">' + key + '</button>';
      }).join('');
      return '<div class="fila-tasti' + (idx === 1 ? ' media' : '') + '">' + keys + '</div>';
    }).join('');
    return '<div class="tastiera">' + rows + '</div>';
  }

  function htmlEsito(level) {
    const entry = state.entry;
    const win = state.end === 'win';
    const pair = win ? WIN[state.guesses.length] : ['Oggi no. Va bene.', 'Not this one. That’s ok.'];
    const emoji = level.emoji && entry.emoji
      ? '<span class="disegno' + (String(entry.emoji).length > 2 ? ' lungo' : '') + '" aria-hidden="true">' + esc(entry.emoji) + '</span>'
      : '';
    const dailyNote = state.mode === 'oggi'
      ? '<p class="domani">Domani c’è una parola nuova.' +
        (level.inglese ? '<span class="en" lang="en">A new word tomorrow.</span>' : '') + '</p>'
      : '';
    const fallback = state.shareFallback
      ? '<textarea class="fallback" readonly aria-label="Testo da copiare">' + esc(state.shareFallback) + '</textarea>'
      : '';
    return '<section class="esito">' +
      '<div class="esito-top"><h2>' + esc(pair[0]) + '</h2>' +
        (level.inglese ? '<p class="en" lang="en">' + esc(pair[1]) + '</p>' : '') +
      '</div>' +
      '<div class="parola-riga">' + emoji + '<p class="parola">' + esc(entry.w) + '</p></div>' +
      '<p class="sign"><span class="etichetta">Significa</span><span lang="en">' + esc(entry.en) + '</span></p>' +
      '<p class="cat"><span class="etichetta">Categoria</span>' + esc(entry.cat) + '</p>' +
      '<p class="esempio"><span class="etichetta">Esempio</span>' + esc(entry.ex) + '</p>' +
      dailyNote +
      '<div class="azioni">' +
        '<button class="primaria" data-act="again">Ancora!</button>' +
        '<button class="secondaria" data-act="share">Condividi</button>' +
      '</div>' +
      '<button class="testo-btn" data-act="home">Cambia livello</button>' +
      fallback +
    '</section>';
  }

  function htmlPlay() {
    const level = levelById(state.levelId);
    let status;
    if (state.end === 'win') status = 'Risolto in ' + state.guesses.length;
    else if (state.end === 'loss') status = 'Sei tentativi';
    else status = 'Tentativo ' + (state.guesses.length + 1) + ' di 6';
    const day = state.mode === 'oggi'
      ? L.formatDay(L.nyDate())
      : 'Pratica libera';
    const enMode = state.mode === 'oggi'
      ? 'Same word today.'
      : 'Unlimited practice.';
    const ended = !!state.end;
    return '<section class="gioco' + (ended ? ' finita' : '') + '">' +
      '<div class="meta">' +
        '<div class="modi" role="group" aria-label="Modalità">' +
          '<button data-act="mode" data-mode="oggi" aria-pressed="' + (state.mode === 'oggi' ? 'true' : 'false') + '">Oggi</button>' +
          '<button data-act="mode" data-mode="pratica" aria-pressed="' + (state.mode === 'pratica' ? 'true' : 'false') + '">Pratica</button>' +
        '</div>' +
        '<p class="quando">' + esc(titleFor(level)) + ' · ' + esc(status) +
          '<span class="en" lang="en"> · ' + esc(day) + (level.inglese ? ' · ' + enMode : '') + '</span></p>' +
      '</div>' +
      '<aside class="lato">' + (ended ? '' : htmlHint(level)) + '</aside>' +
      '<div class="griglia-wrap">' + htmlGrid() + '</div>' +
      '<div class="sotto">' + (ended ? '' : htmlKeyboard()) + '</div>' +
      (ended ? '<div class="esito-velo">' + htmlEsito(level) + '</div>' : '') +
    '</section>';
  }

  function htmlHelp() {
    return '<div class="scheda" role="dialog" aria-modal="true" aria-labelledby="aiuto-titolo">' +
      '<div class="maniglia" aria-hidden="true"></div>' +
      '<div class="chiudi-riga"><h2 id="aiuto-titolo">Come si gioca</h2>' +
        '<button class="icona" data-act="close" aria-label="Chiudi">×</button></div>' +
      '<p class="en" lang="en">How to play</p>' +
      '<ol>' +
        '<li>C’è una parola italiana di 5 lettere. <span class="en" lang="en">There is a 5-letter Italian word.</span></li>' +
        '<li>Hai 6 tentativi. Nessun timer. <span class="en" lang="en">You get 6 tries. No timer.</span></li>' +
        '<li>Oggi: la stessa parola per tutta la classe. Pratica: quante ne vuoi. <span class="en" lang="en">Today is the same word for the class. Practice is unlimited.</span></li>' +
      '</ol>' +
      '<div class="passi-colori">' +
        '<div><i class="mini correct" aria-hidden="true"></i> Lettera giusta, posto giusto. <span class="en" lang="en">Right letter, right spot.</span></div>' +
        '<div><i class="mini present" aria-hidden="true"></i> La lettera c’è, ma non qui. <span class="en" lang="en">The letter is in the word, wrong spot.</span></div>' +
        '<div><i class="mini absent" aria-hidden="true"></i> La lettera non c’è. <span class="en" lang="en">Not in the word.</span></div>' +
      '</div>' +
      '<p>Le forme restano anche se cambi i colori: riga, punto, oppure niente. Le accentate contano come lettere semplici: È vale E.</p>' +
      '<p class="en" lang="en">Shapes stay if you change the colors: a bar, a dot, or neither. Accented letters count as plain ones: È counts as E.</p>' +
    '</div>';
  }

  function htmlStats() {
    const blocks = DATA.levels.map(function (level) {
      const s = state.stats[level.id];
      const pct = s.played ? Math.round(100 * s.wins / s.played) : 0;
      const max = Math.max.apply(null, s.dist.concat([1]));
      const bars = s.dist.map(function (n, i) {
        const width = Math.max(12, Math.round(100 * n / max));
        return '<div class="dist-riga"><span>' + (i + 1) + '</span><div class="barra" style="width:' + width + '%">' + n + '</div></div>';
      }).join('');
      const pratica = s.pratica ? '<p class="vuoto-stats">In pratica: ' + s.pratica + '</p>' : '';
      const empty = s.played ? '' : '<p class="vuoto-stats">Nessuna partita di oggi, ancora.</p>';
      return '<section class="stat-liv"><h3>' + esc(titleFor(level)) + '</h3>' +
        '<div class="numeri">' +
          '<div><strong>' + s.played + '</strong><span>Giocate</span></div>' +
          '<div><strong>' + pct + '%</strong><span>Vittorie</span></div>' +
          '<div><strong>' + s.streak + '</strong><span>Serie</span></div>' +
          '<div><strong>' + s.maxStreak + '</strong><span>Record</span></div>' +
        '</div>' + empty + '<div class="dist">' + bars + '</div>' + pratica + '</section>';
    }).join('');
    return '<div class="scheda" role="dialog" aria-modal="true" aria-labelledby="stats-titolo">' +
      '<div class="maniglia" aria-hidden="true"></div>' +
      '<div class="chiudi-riga"><h2 id="stats-titolo">Statistiche</h2>' +
        '<button class="icona" data-act="close" aria-label="Chiudi">×</button></div>' +
      '<p class="en" lang="en">Saved on this device. The streak is for the daily word.</p>' +
      blocks +
    '</div>';
  }

  function renderOverlay() {
    const el = document.getElementById('overlay');
    if (!state.overlay) {
      el.hidden = true;
      el.innerHTML = '';
      document.body.classList.remove('overlay-aperta');
      return;
    }
    el.hidden = false;
    document.body.classList.add('overlay-aperta');
    el.innerHTML = state.overlay === 'help' ? htmlHelp() : htmlStats();
    const close = el.querySelector('[data-act="close"]');
    if (close) close.focus();
  }

  function render() {
    document.body.classList.toggle('contrasto', !!state.settings.contrasto);
    document.getElementById('header').innerHTML = htmlHeader();
    document.getElementById('app').innerHTML = state.view === 'home' ? htmlHome() : htmlPlay();
    renderOverlay();
    if (state.live) {
      document.getElementById('live').textContent = state.live;
      state.live = '';
    }
    if (state.justSubmitted) {
      const grid = document.querySelector('.griglia');
      if (grid) grid.addEventListener('animationend', onFlipEnd);
    }
    if (BANCO) window.__parola = function () { return state.entry && state.entry.w; };
  }

  function onClick(e) {
    const button = e.target.closest('[data-act]');
    if (!button) {
      if (e.target.id === 'overlay') {
        state.overlay = null;
        render();
      }
      return;
    }
    const act = button.dataset.act;
    if (act === 'key' || act === 'enter' || act === 'del') button.blur();
    if (act === 'home') goHome();
    else if (act === 'level') openLevel(button.dataset.level);
    else if (act === 'mode') setMode(button.dataset.mode);
    else if (act === 'key') typeLetter(button.dataset.key);
    else if (act === 'del') del();
    else if (act === 'enter') submit();
    else if (act === 'hint-en') {
      state.hintEn = true;
      state.justSubmitted = false;
      persistGame();
      render();
    } else if (act === 'hint-cat') {
      state.hintCat = true;
      state.justSubmitted = false;
      persistGame();
      render();
    } else if (act === 'again') again();
    else if (act === 'share') doShare();
    else if (act === 'help') { state.overlay = 'help'; render(); }
    else if (act === 'stats') { state.overlay = 'stats'; render(); }
    else if (act === 'close') { state.overlay = null; render(); }
    else if (act === 'contrast') toggleContrast();
  }

  let fromKey = false;

  function onBeforeInput(e) {
    if (fromKey) return;
    if (!e.data || e.inputType !== 'insertText') return;
    if (state.view !== 'play' || state.overlay || state.end || state.justSubmitted) return;
    const folded = L.fold(e.data);
    if (!folded) return;
    e.preventDefault();
    for (let i = 0; i < folded.length; i++) typeLetter(folded[i]);
  }

  function onKey(e) {
    if (e.key === 'Escape' && state.overlay) {
      state.overlay = null;
      render();
      return;
    }
    if (state.overlay) return;
    const focused = e.target.closest && e.target.closest('button, textarea, input');
    if (focused && (e.key === 'Enter' || e.key === ' ')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      del();
    } else if (e.key.length === 1) {
      const folded = L.fold(e.key);
if (folded.length === 1 && folded >= 'A' && folded <= 'Z') {
      fromKey = true;
      e.preventDefault();
      typeLetter(folded);
      setTimeout(function () { fromKey = false; }, 0);
    }
    }
  }

  function init() {
    const saved = load();
    state.settings = saved.settings;
    state.stats = saved.stats;
    state.oggi = saved.oggi;
    state.pratica = saved.pratica;
    buildDict();
    ensureGuesses();
    if (state.settings.screen === 'play' && state.settings.levelId) {
      state.levelId = state.settings.levelId;
      state.mode = state.settings.mode || 'oggi';
      state.view = 'play';
      restoreGame();
    }
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('beforeinput', onBeforeInput);
    render();
  }

  init();
})();
