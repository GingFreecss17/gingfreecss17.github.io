/* Juego de permutaciones en S_n. Sin dependencias.
   Convención: aplicar g mueve la ficha de la posición i a la posición g(i).
   Los productos se componen de derecha a izquierda. */
(function () {
  'use strict';

  // ---------- Matemática (índices 0..n-1) ----------
  var identity = function (n) { return Array.from({ length: n }, function (_, i) { return i; }); };
  var compose = function (g, h) { return h.map(function (x) { return g[x]; }); }; // g∘h
  var inverse = function (g) { var r = []; g.forEach(function (x, i) { r[x] = i; }); return r; };
  var isIdentity = function (g) { return g.every(function (x, i) { return x === i; }); };
  function cycles(g) {
    var seen = [], out = [];
    for (var i = 0; i < g.length; i++) {
      if (seen[i] || g[i] === i) continue;
      var c = [];
      for (var j = i; !seen[j]; j = g[j]) { seen[j] = true; c.push(j + 1); }
      out.push(c);
    }
    return out;
  }
  var cycleString = function (g) {
    return cycles(g).map(function (c) { return '(' + c.join(' ') + ')'; }).join('') || 'e';
  };
  var gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
  var order = function (g) { return cycles(g).reduce(function (m, c) { return m * c.length / gcd(m, c.length); }, 1); };
  var isEven = function (g) { return cycles(g).reduce(function (s, c) { return s + c.length - 1; }, 0) % 2 === 0; };

  // Lee notación cíclica. Los números van de 1 a 10, así que "10" nunca es ambiguo.
  function parseCycles(text, n) {
    var s = text.trim();
    if (!/^(\s*\([\d\s,]*\))+$/.test(s)) return null;
    var result = identity(n);
    var parts = s.match(/\([^)]*\)/g);
    for (var k = parts.length - 1; k >= 0; k--) {
      var body = parts[k].slice(1, -1);
      if (/0/.test(body.replace(/10/g, ''))) return null;
      var nums = (body.match(/10|[1-9]/g) || []).map(Number);
      if (nums.some(function (x) { return x > n; }) || new Set(nums).size !== nums.length) return null;
      var c = identity(n);
      nums.forEach(function (x, i) { c[x - 1] = nums[(i + 1) % nums.length] - 1; });
      result = compose(c, result);
    }
    return result;
  }

  // Numeración de las permutaciones (código de Lehmer).
  function rank(p) {
    var r = 0, used = 0, n = p.length;
    for (var i = 0; i < n; i++) {
      var smaller = p[i];
      for (var b = used & ((1 << p[i]) - 1); b; b &= b - 1) smaller--;
      r = r * (n - i) + smaller;
      used |= 1 << p[i];
    }
    return r;
  }
  function unrank(r, n) {
    var code = new Array(n), avail = identity(n);
    for (var i = n - 1; i >= 0; i--) { code[i] = r % (n - i); r = Math.floor(r / (n - i)); }
    return code.map(function (c) { return avail.splice(c, 1)[0]; });
  }

  // Búsqueda en anchura sobre el grafo de Cayley del subgrupo generado.
  function explore(moves, n) {
    var size = 1; for (var i = 2; i <= n; i++) size *= i;
    var dist = new Int32Array(size).fill(-1), via = new Uint8Array(size), queue = new Int32Array(size);
    var head = 0, tail = 1;
    var start = rank(identity(n));
    queue[0] = start; dist[start] = 0;
    // Bucle sin crear arreglos nuevos: es la parte pesada para n = 10.
    var w = new Uint8Array(n), code = new Uint8Array(n), avail = new Uint8Array(n);
    var flat = moves.map(function (g) { return Uint8Array.from(g); });
    while (head < tail) {
      var r = queue[head++], q = r, i, j;
      for (i = n - 1; i >= 0; i--) { var base = n - i, next = (q / base) | 0; code[i] = q - next * base; q = next; }
      for (i = 0; i < n; i++) avail[i] = i;
      for (i = 0; i < n; i++) {
        var c = code[i];
        w[i] = avail[c];
        for (j = c; j < n - i - 1; j++) avail[j] = avail[j + 1];
      }
      for (var m = 0; m < flat.length; m++) {
        var g = flat[m], s = 0, used = 0;
        for (i = 0; i < n; i++) {
          var v = g[w[i]], x = used & ((1 << v) - 1);
          x -= (x >> 1) & 0x55555555;
          x = (x & 0x33333333) + ((x >> 2) & 0x33333333);
          s = s * (n - i) + v - (((x + (x >> 4) & 0x0f0f0f0f) * 0x01010101) >>> 24);
          used |= 1 << v;
        }
        if (dist[s] < 0) { dist[s] = dist[r] + 1; via[s] = m; queue[tail++] = s; }
      }
    }
    return { dist: dist, via: via, queue: queue, order: tail, full: size, diameter: dist[queue[tail - 1]] };
  }
  // Palabra más corta (índices de movimientos) que produce el elemento w, o null.
  function shortestWord(table, moves, w) {
    var r = rank(w);
    if (table.dist[r] < 0) return null;
    var word = [], x = w;
    while (table.dist[r] > 0) {
      var m = table.via[r];
      word.unshift(m);
      x = compose(inverse(moves[m]), x);
      r = rank(x);
    }
    return word;
  }

  if (typeof module !== 'undefined') {
    module.exports = { identity: identity, compose: compose, inverse: inverse, parseCycles: parseCycles,
      cycleString: cycleString, rank: rank, unrank: unrank, explore: explore, shortestWord: shortestWord };
  }
  if (typeof document === 'undefined') return;

  // ---------- Textos ----------
  var lang = /^es/i.test(document.documentElement.lang) ? 'es' : 'en';
  var T = {
    es: {
      intro: 'Elige n, define dos o tres elementos del grupo simétrico S_n y úsalos para ordenar las fichas como 1, 2, …, n.',
      rule: 'Regla: al aplicar g, la ficha en la posición i pasa a la posición g(i). Los productos se componen de derecha a izquierda.',
      s1: '1. Elige el grupo', s2: '2. Elige tus elementos', s3: '3. Juega',
      count: 'Cantidad de elementos', element: 'Elemento', key: 'tecla',
      hintCycles: 'Usa notación cíclica, por ejemplo (1 2) o (1 2 3)(4 5).',
      inv: 'Permitir inversas (Shift + tecla)', start: 'Comenzar', random: 'Nueva (soluble)', any: 'Nueva (cualquiera)',
      own: 'o escribe la tuya, ej.: 2 3 1', use: 'Usar', undo: 'Deshacer', reset: 'Reiniciar',
      ops: 'Operaciones', product: 'Producto aplicado', word: 'Secuencia', ord: 'orden', even: 'par', odd: 'impar',
      solve: '¿Tiene solución?', hint: 'Pista', solution: 'Ver solución mínima', analyze: 'Analizar el subgrupo',
      working: 'Calculando…', yes: 'Sí: se puede resolver.', no: 'No: esta permutación no está en el subgrupo generado por tus elementos.',
      next: 'Pista: aplica', minimal: 'Solución mínima desde aquí', steps: 'pasos',
      won: '¡Ordenado! Operaciones usadas:', best: 'El mínimo posible era',
      sub: 'Orden del subgrupo generado', whole: 'Es todo S_n.', alt: 'Es el grupo alternante A_n.', proper: 'Es un subgrupo propio.',
      diam: 'Máximo de pasos que puede exigir una permutación soluble',
      badCycle: 'Revisa el elemento', badKey: 'Cada elemento necesita una letra distinta (la z y la r están reservadas).',
      badId: 'La identidad no mueve nada: elige otro elemento en', badPerm: 'Escribe cada número de 1 a n exactamente una vez.',
      keys: 'Teclado: z deshace, r reinicia.', think: 'Para pensar'
    },
    en: {
      intro: 'Choose n, define two or three elements of the symmetric group S_n and use them to sort the tiles into 1, 2, …, n.',
      rule: 'Rule: applying g moves the tile at position i to position g(i). Products are composed from right to left.',
      s1: '1. Choose the group', s2: '2. Choose your elements', s3: '3. Play',
      count: 'Number of elements', element: 'Element', key: 'key',
      hintCycles: 'Use cycle notation, for example (1 2) or (1 2 3)(4 5).',
      inv: 'Allow inverses (Shift + key)', start: 'Start', random: 'New (solvable)', any: 'New (any)',
      own: 'or type your own, e.g. 2 3 1', use: 'Use', undo: 'Undo', reset: 'Restart',
      ops: 'Operations', product: 'Product applied', word: 'Sequence', ord: 'order', even: 'even', odd: 'odd',
      solve: 'Is it solvable?', hint: 'Hint', solution: 'Show shortest solution', analyze: 'Analyze the subgroup',
      working: 'Computing…', yes: 'Yes: it can be solved.', no: 'No: this permutation is not in the subgroup generated by your elements.',
      next: 'Hint: apply', minimal: 'Shortest solution from here', steps: 'steps',
      won: 'Sorted! Operations used:', best: 'The minimum possible was',
      sub: 'Order of the generated subgroup', whole: 'It is all of S_n.', alt: 'It is the alternating group A_n.', proper: 'It is a proper subgroup.',
      diam: 'Most steps any solvable permutation can require',
      badCycle: 'Check element', badKey: 'Each element needs a different letter (z and r are reserved).',
      badId: 'The identity moves nothing: choose another element for', badPerm: 'Type each number from 1 to n exactly once.',
      keys: 'Keyboard: z undoes, r restarts.', think: 'Something to think about'
    }
  }[lang];
  var QUESTIONS = lang === 'es' ? [
    '¿Qué permutaciones puedes resolver usando solo (1 2 3) y (3 4 5) en S_5? ¿Por qué?',
    '¿Generan (1 2) y (1 2 … n) todo S_n? ¿Qué pasa con (1 3) y (1 2 3 4) en S_4?',
    'La permutación inicial, vista como la función i ↦ (ficha en la posición i), es justo el producto que debes construir. ¿Por qué?'
  ] : [
    'Which permutations can you solve using only (1 2 3) and (3 4 5) in S_5? Why?',
    'Do (1 2) and (1 2 … n) generate all of S_n? What about (1 3) and (1 2 3 4) in S_4?',
    'The starting permutation, read as the map i ↦ (tile at position i), is exactly the product you must build. Why?'
  ];

  // ---------- Interfaz ----------
  var app = document.getElementById('grupos-app');
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'checked' || k === 'disabled') node[k] = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.append(c); });
    return node;
  }

  var nSelect = el('select', { 'aria-label': 'n' }, [3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return el('option', { value: n, text: 'n = ' + n }); }));
  nSelect.value = '4';
  var countSelect = el('select', {}, [2, 3].map(function (k) { return el('option', { value: k, text: k }); }));
  var genBox = el('div'), setupError = el('div', { class: 'error', role: 'alert' });
  var invCheck = el('input', { type: 'checkbox' });
  var game = el('section');
  var state = null;

  function defaults(n) {
    var full = '(' + identity(n).map(function (i) { return i + 1; }).join(' ') + ')';
    return ['(1 2)', full, '(1 2 3)'];
  }
  var genRows = ['a', 's', 'd'].map(function (key, i) {
    var cycle = el('input', { class: 'cycle', type: 'text', 'aria-label': T.element + ' ' + (i + 1) });
    var k = el('input', { class: 'key', type: 'text', maxlength: '1', value: key, 'aria-label': T.key });
    var info = el('span', { class: 'info' });
    var row = el('div', { class: 'row gen' }, [el('b', { text: 'g' + '₁₂₃'[i] + ' =' }), cycle, el('span', { text: T.key }), k, info]);
    cycle.addEventListener('input', function () { describe(genRows[i]); stop(); });
    k.addEventListener('input', stop);
    genBox.append(row);
    return { row: row, cycle: cycle, key: k, info: info };
  });
  function describe(r) {
    var g = parseCycles(r.cycle.value, +nSelect.value);
    r.info.textContent = g ? '= ' + cycleString(g) + ' · ' + T.ord + ' ' + order(g) + ' · ' + (isEven(g) ? T.even : T.odd) : '';
  }
  function refreshSetup(resetValues) {
    var n = +nSelect.value, k = +countSelect.value;
    genRows.forEach(function (r, i) {
      if (resetValues) r.cycle.value = defaults(n)[i];
      r.row.style.display = i < k ? '' : 'none';
      describe(r);
    });
    stop();
  }
  function stop() { state = null; game.textContent = ''; setupError.textContent = ''; }
  nSelect.addEventListener('change', function () { refreshSetup(true); });
  countSelect.addEventListener('change', function () { refreshSetup(false); });
  invCheck.addEventListener('change', stop);

  function begin() {
    stop();
    var n = +nSelect.value, gens = [], keys = [];
    for (var i = 0; i < +countSelect.value; i++) {
      var g = parseCycles(genRows[i].cycle.value, n), key = genRows[i].key.value.toLowerCase();
      if (!g) { setupError.textContent = T.badCycle + ' g' + (i + 1) + '. ' + T.hintCycles; return; }
      if (isIdentity(g)) { setupError.textContent = T.badId + ' g' + (i + 1) + '.'; return; }
      if (!/^[a-z]$/.test(key) || key === 'z' || key === 'r' || keys.indexOf(key) >= 0) { setupError.textContent = T.badKey; return; }
      gens.push(g); keys.push(key);
    }
    var moves = [];
    gens.forEach(function (g, i) {
      var name = 'g' + '₁₂₃'[i];
      moves.push({ perm: g, key: keys[i], inv: false, name: name });
      if (invCheck.checked && order(g) > 2) moves.push({ perm: inverse(g), key: keys[i], inv: true, name: name + '⁻¹' });
    });
    state = { n: n, moves: moves, perms: moves.map(function (m) { return m.perm; }), table: null, history: [], start: null, current: null, message: '' };
    state.message = T.working;
    buildGame();
    compute(function () { state.message = ''; newPuzzle(randomSolvable()); });
  }

  // El cálculo para n = 10 recorre 3 628 800 permutaciones; se deja pintar la pantalla antes.
  function compute(then) {
    var mine = state;
    if (mine.table) return then();
    setTimeout(function () {
      if (state !== mine) return;
      mine.table = explore(mine.perms, mine.n);
      then();
    }, 30);
  }
  function randomSolvable() {
    var t = state.table;
    return unrank(t.queue[1 + Math.floor(Math.random() * (t.order - 1))], state.n);
  }
  function randomAny() {
    var p;
    do {
      p = identity(state.n);
      for (var i = p.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = p[i]; p[i] = p[j]; p[j] = x; }
    } while (isIdentity(p));
    return p;
  }
  function newPuzzle(p) {
    state.start = p; state.current = p.slice(); state.history = []; state.message = '';
    render();
  }

  var ui = {};
  function buildGame() {
    ui.board = el('div', { class: 'board' });
    ui.count = el('div'); ui.product = el('div', { class: 'word' }); ui.word = el('div', { class: 'word' });
    ui.status = el('div', { class: 'status', 'aria-live': 'polite' });
    ui.moves = el('div', { class: 'row' }, state.moves.map(function (m, i) {
      return el('button', { type: 'button', class: 'move', onclick: function () { apply(i); } }, [
        el('span', {}, [el('b', { text: m.name + ' ' }), el('kbd', { text: (m.inv ? 'Shift+' : '') + m.key.toUpperCase() })]),
        el('small', { text: cycleString(m.perm) })]);
    }));
    var own = el('input', { type: 'text', placeholder: T.own, 'aria-label': T.own, size: '24' });
    var btn = function (label, fn) { return el('button', { type: 'button', text: label, onclick: function () { if (state && state.table) fn(); } }); };
    game.append(
      el('h2', { text: T.s3 }),
      el('div', { class: 'row' }, [btn(T.random, function () { newPuzzle(randomSolvable()); }), btn(T.any, function () { newPuzzle(randomAny()); }), own,
        btn(T.use, function () {
          var v = (own.value.match(/\d+/g) || []).map(function (x) { return +x - 1; });
          if (v.length !== state.n || new Set(v).size !== state.n || v.some(function (x) { return x < 0 || x >= state.n; })) { state.message = T.badPerm; render(); return; }
          newPuzzle(v);
        })]),
      ui.board, ui.moves,
      el('div', { class: 'row' }, [btn(T.undo, undo), btn(T.reset, function () { newPuzzle(state.start); }), el('span', { class: 'info', text: T.keys })]),
      ui.count, ui.product, ui.word, ui.status,
      el('div', { class: 'row' }, [
        btn(T.solve, function () { say(shortestWord(state.table, state.perms, state.current) ? T.yes : T.no); }),
        btn(T.hint, function () { help(false); }),
        btn(T.solution, function () { help(true); }),
        btn(T.analyze, analyze)]));
    render();
  }
  function say(text) { state.message = text; render(); }
  function help(all) {
    var w = shortestWord(state.table, state.perms, state.current);
    if (!w) return say(T.no);
    if (!w.length) return;
    var names = w.map(function (i) { return state.moves[i].name; });
    say(all ? T.minimal + ' (' + w.length + ' ' + T.steps + '): ' + names.join(', ') : T.next + ' ' + names[0]);
  }
  function analyze() {
    var t = state.table, n = state.n;
    var even = state.perms.every(isEven);
    var kind = t.order === t.full ? T.whole : (even && t.order === t.full / 2 ? T.alt : T.proper);
    say(T.sub + ': ' + t.order.toLocaleString(lang) + ' / ' + n + '! = ' + t.full.toLocaleString(lang) + '. ' + kind.replace(/_n/, '_' + n) + ' ' + T.diam + ': ' + t.diameter + '.');
  }
  function apply(i) {
    if (!state || !state.table || !state.current || isIdentity(state.current)) return;
    var g = state.moves[i].perm, next = [];
    state.current.forEach(function (tile, pos) { next[g[pos]] = tile; });
    state.current = next; state.history.push(i); state.message = '';
    render();
  }
  function undo() {
    if (!state.history.length) return;
    var g = state.moves[state.history.pop()].perm;
    state.current = g.map(function (to) { return state.current[to]; });
    state.message = ''; render();
  }
  function render() {
    if (!state || !ui.board) return;
    ui.board.textContent = '';
    var cur = state.current;
    if (cur) cur.forEach(function (tile, pos) {
      ui.board.append(el('div', { class: 'cell' }, [el('div', { class: 'pos', text: pos + 1 }), el('div', { class: 'tile' + (tile === pos ? ' ok' : ''), text: tile + 1 })]));
    });
    var product = identity(state.n);
    state.history.forEach(function (i) { product = compose(state.moves[i].perm, product); });
    ui.count.textContent = T.ops + ': ' + state.history.length;
    ui.product.textContent = T.product + ': ' + cycleString(product);
    // Se escribe de derecha a izquierda, como se componen las funciones.
    ui.word.textContent = T.word + ': ' + (state.history.map(function (i) { return state.moves[i].name; }).reverse().join(' ∘ ') || '—');
    var won = cur && isIdentity(cur);
    var message = state.message;
    if (won) {
      var best = shortestWord(state.table, state.perms, state.start);
      message = T.won + ' ' + state.history.length + '.' + (best ? ' ' + T.best + ' ' + best.length + '.' : '');
    }
    ui.status.textContent = message;
    Array.prototype.forEach.call(ui.moves.children, function (b) { b.disabled = !cur || won; });
  }

  document.addEventListener('keydown', function (e) {
    if (!state || !state.table || !state.current || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var key = e.key.toLowerCase();
    if (key === 'z') return undo();
    if (key === 'r') return newPuzzle(state.start);
    var candidates = state.moves.map(function (m, i) { return { m: m, i: i }; }).filter(function (c) { return c.m.key === key; });
    if (!candidates.length) return;
    // Un elemento de orden 2 es su propia inversa, así que Shift no cambia nada.
    var chosen = candidates.filter(function (c) { return c.m.inv === e.shiftKey; })[0] || (invCheck.checked ? candidates[0] : null);
    if (chosen) { e.preventDefault(); apply(chosen.i); }
  });

  app.append(
    el('p', { text: T.intro }), el('p', { class: 'info', text: T.rule }),
    el('section', {}, [el('h2', { text: T.s1 }), el('div', { class: 'row' }, [nSelect])]),
    el('section', {}, [el('h2', { text: T.s2 }),
      el('div', { class: 'row' }, [el('label', {}, [T.count + ' ', countSelect])]),
      genBox, el('div', { class: 'info', text: T.hintCycles }),
      el('div', { class: 'row' }, [el('label', {}, [invCheck, ' ' + T.inv])]),
      el('div', { class: 'row' }, [el('button', { type: 'button', class: 'primary', text: T.start, onclick: begin })]),
      setupError]),
    game,
    el('section', {}, [el('h2', { text: T.think }), el('ul', {}, QUESTIONS.map(function (q) { return el('li', { text: q }); }))]));
  refreshSetup(true);
})();
