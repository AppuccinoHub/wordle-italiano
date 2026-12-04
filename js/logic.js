/* Pure helpers for limone. No DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LimoneLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const TZ = 'America/New_York';

  function fold(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase();
  }

  function nyDate(date) {
    const d = date instanceof Date ? date : new Date();
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(d);
  }

  function prevDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() - 1);
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return yy + '-' + mm + '-' + dd;
  }

  function formatDay(iso) {
    const stamp = new Date(iso + 'T12:00:00-05:00');
    return new Intl.DateTimeFormat('it-IT', {
      timeZone: TZ,
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).format(stamp);
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function dailyIndex(dateIso, levelId, length, legacyLength) {
    const h = hash(dateIso + '|limone|' + levelId);
    const useLegacy = legacyLength && dateIso <= '2026-12-04';
    const n = useLegacy ? legacyLength : length;
    if (!n) return 0;
    return h % n;
  }

  function score(guess, answer) {
    const result = Array(5).fill('absent');
    const left = answer.split('');
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) {
        result[i] = 'correct';
        left[i] = null;
      }
    }
    for (let i = 0; i < 5; i++) {
      if (result[i] === 'correct') continue;
      const at = left.indexOf(guess[i]);
      if (at !== -1) {
        result[i] = 'present';
        left[at] = null;
      }
    }
    return result;
  }

  function ham(a, b) {
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
    return n;
  }

  function suggest(guess, dict, answer) {
    for (let i = 0; i < dict.length; i++) {
      const word = dict[i];
      if (word === answer || word === guess) continue;
      if (word.length === 5 && ham(guess, word) === 1) return word;
    }
    return null;
  }

  function emptyStats() {
    return {
      played: 0,
      wins: 0,
      streak: 0,
      maxStreak: 0,
      lastDate: '',
      dist: [0, 0, 0, 0, 0, 0],
      pratica: 0
    };
  }

  function recordDaily(stats, win, guesses, today) {
    const s = stats;
    if (s.lastDate === today && s.played > 0) return s;
    s.played += 1;
    if (win) {
      s.wins += 1;
      const bucket = Math.min(6, Math.max(1, guesses)) - 1;
      s.dist[bucket] += 1;
      s.streak = s.lastDate === prevDate(today) ? s.streak + 1 : 1;
    } else {
      s.streak = 0;
    }
    if (s.streak > s.maxStreak) s.maxStreak = s.streak;
    s.lastDate = today;
    return s;
  }

  const STATO_IT = {
    correct: 'posto giusto',
    present: 'altra posizione',
    absent: 'non c’è'
  };

  function describeGuess(guess, marks) {
    const bits = [];
    for (let i = 0; i < guess.length; i++) {
      bits.push(guess[i] + ' ' + (STATO_IT[marks[i]] || ''));
    }
    return bits.join(', ');
  }

  return {
    TZ: TZ,
    fold: fold,
    nyDate: nyDate,
    prevDate: prevDate,
    formatDay: formatDay,
    hash: hash,
    dailyIndex: dailyIndex,
    score: score,
    suggest: suggest,
    emptyStats: emptyStats,
    recordDaily: recordDaily,
    describeGuess: describeGuess
  };
});
