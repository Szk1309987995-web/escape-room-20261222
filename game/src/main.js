// The Clockmaker's Study — game state, the room's hotspots, inventory, hints and timer.
// The puzzle chain: glass → painting (2·5·9) → drawer (259) → brass key → safe cover
// → dial (left 7, right 25) → crank → clock winds → keypad powered → door (2597).
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var BOOK_COLORS = ['#7a2e2e', '#2e4a6b', '#4a6b2e', '#6b4a2e', '#5e2e6b', '#8a6d1c', '#274b4a', '#93403a'];

  var state = null;

  function freshState() {
    return {
      started: false,
      startTime: 0,
      elapsedMs: 0,
      moves: 0,
      inventory: [],       // ids: glass, key, note, crank
      selected: null,      // selected inventory id, or null
      clueSeen: false,     // the owls' numbers read through the glass
      drawerOpen: false,
      safeCoverOpen: false,
      safeOpen: false,
      clockWound: false,
      keypadPowered: false,
      doorOpen: false,
      escaped: false,
      hintsUsed: 0
    };
  }

  function $(id) { return document.getElementById(id); }

  function say(text) {
    $('message').textContent = text;
  }

  function has(item) { return state.inventory.indexOf(item) !== -1; }

  function addItem(item, label, icon) {
    if (has(item)) return;
    state.inventory.push(item);
    EscapeAudio.pickup();
    renderInventory();
    say('Taken: ' + label + '. It joins your inventory below.');
  }

  function renderInventory() {
    var slots = $('slots');
    slots.innerHTML = '';
    var defs = [
      { id: 'glass', label: 'Magnifying glass', icon: '🔍' },
      { id: 'key', label: 'Brass key', icon: '🗝️' },
      { id: 'note', label: 'Torn note', icon: '📜' },
      { id: 'crank', label: 'Crank handle', icon: '⚙️' }
    ];
    defs.forEach(function (d) {
      var slot = document.createElement('div');
      slot.className = 'slot' + (has(d.id) ? '' : ' empty') + (state.selected === d.id ? ' selected' : '');
      slot.dataset.item = d.id;
      if (has(d.id)) {
        slot.innerHTML = '<span class="icon">' + d.icon + '</span><span>' + d.label + '</span>';
        slot.addEventListener('click', function () {
          state.selected = (state.selected === d.id) ? null : d.id;
          if (d.id === 'note' && state.selected === d.id) {
            // Reading the note opens it at once; it stays in the inventory.
            EscapePuzzles.openNoteModal();
            state.selected = null;
          }
          renderInventory();
          updateSelectedHint();
          EscapeAudio.click();
        });
      } else {
        slot.innerHTML = '<span class="icon">·</span><span>—</span>';
      }
      slots.appendChild(slot);
    });
  }

  function updateSelectedHint() {
    var el = $('selected-hint');
    if (!state.selected) { el.textContent = 'Click an item to select it, then click where to use it.'; return; }
    var labels = { glass: 'Magnifying glass', key: 'Brass key', crank: 'Crank handle' };
    el.textContent = (labels[state.selected] || state.selected) + ' selected — click the thing it belongs to.';
  }

  // ---- The bookshelf: deterministic spines, drawn once. ----
  function drawBooks() {
    var rows = [
      { id: 'books-top', y: 244, seed: 11 },
      { id: 'books-mid', y: 332, seed: 47 },
      { id: 'books-bot', y: 420, seed: 83 }
    ];
    rows.forEach(function (row) {
      var g = $(row.id);
      var x = 56;
      var s = row.seed;
      while (x < 316) {
        s = (s * 73 + 41) % 97;
        var w = 12 + (s % 14);
        var h = 62 + (s % 12);
        var color = BOOK_COLORS[s % BOOK_COLORS.length];
        var rect = document.createElementNS(SVGNS, 'rect');
        rect.setAttribute('x', x);
        rect.setAttribute('y', row.y + 74 - h);
        rect.setAttribute('width', w);
        rect.setAttribute('height', h);
        rect.setAttribute('fill', color);
        rect.setAttribute('stroke', '#1d130a');
        rect.setAttribute('stroke-width', '1');
        g.appendChild(rect);
        if (s % 5 === 0) {
          var band = document.createElementNS(SVGNS, 'rect');
          band.setAttribute('x', x);
          band.setAttribute('y', row.y + 74 - h + 10);
          band.setAttribute('width', w);
          band.setAttribute('height', 4);
          band.setAttribute('fill', '#e8c85a');
          band.setAttribute('opacity', '.7');
          g.appendChild(band);
        }
        x += w + 2;
      }
    });
  }

  // ---- Hotspots: what each part of the room does. ----
  function onHotspot(name) {
    if (!state.started || state.escaped) return;
    state.moves += 1;
    switch (name) {
      case 'window':
        say('Rain hammers the glass, and lightning splits the sky. No way out that way — the window is nailed shut.');
        EscapeAudio.click();
        break;
      case 'bookshelf':
        say('Row after row of clockmaker’s manuals. One spine reads: “Owls see what others miss.” The painting, perhaps?');
        EscapeAudio.click();
        break;
      case 'painting': {
        var withGlass = has('glass');
        EscapePuzzles.openPaintingModal(withGlass);
        if (withGlass && !state.clueSeen) {
          state.clueSeen = true;
          say('Through the glass: the owls hold acorns numbered 2, 5 and 9. A code, hiding in plain sight.');
        }
        break;
      }
      case 'glass':
        addItem('glass', 'Magnifying glass', '🔍');
        $('hs-glass').classList.add('taken');
        say('A brass magnifying glass, warm from the lamplight. Small things may matter here.');
        break;
      case 'desk':
        say('The desk is scarred with a lifetime of filings and oil. Its drawer is locked, and a magnifying glass rests by the candle.');
        EscapeAudio.click();
        break;
      case 'drawer':
        if (state.drawerOpen) { say('The drawer stands open, empty now.'); EscapeAudio.click(); break; }
        EscapePuzzles.openDrawerModal();
        break;
      case 'clock':
        if (state.selected === 'crank' && has('crank') && !state.clockWound) {
          state.clockWound = true;
          state.keypadPowered = true;
          state.selected = null;
          renderInventory();
          updateSelectedHint();
          EscapeAudio.wind();
          $('clock-label').textContent = 'ticking again';
          $('keypad-screen').setAttribute('fill', '#2a4a1e');
          say('You fit the crank and wind the clock. Gears whir, the hands shudder — and by the door, the keypad glows amber. It has power now.');
        } else if (state.clockWound) {
          say('The clock ticks steadily now, keeping the room’s time. The keypad by the door is lit.');
          EscapeAudio.click();
        } else if (has('crank')) {
          say('The clock has stopped at 7:25. There is a crank socket under its face — the crank handle would fit it.');
          EscapeAudio.click();
        } else {
          say('The clock has stopped at 7:25. Hour seven, minute twenty-five. Something in this room turns on those numbers.');
          EscapeAudio.click();
        }
        break;
      case 'safe':
        if (state.safeOpen) { say('The safe stands open, empty now.'); EscapeAudio.click(); break; }
        if (!state.safeCoverOpen) {
          if (state.selected === 'key' && has('key')) {
            state.safeCoverOpen = true;
            state.selected = null;
            renderInventory();
            updateSelectedHint();
            EscapeAudio.unlock();
            say('The brass key turns in the safe’s cover lock. The dial is free now — turn it.');
          } else {
            say('A brass cover locks the safe’s dial. It needs a small brass key.');
            EscapeAudio.click();
          }
          break;
        }
        EscapePuzzles.openSafeModal();
        break;
      case 'door':
        if (state.doorOpen) { say('The door stands open. The rain, and the road, wait.'); EscapeAudio.click(); break; }
        say(state.keypadPowered
          ? 'The door is bolted, and the keypad beside it glows amber, waiting for four digits.'
          : 'The door is bolted. Its keypad is dark — no power. Something must wake this room first.');
        EscapeAudio.click();
        break;
      case 'keypad':
        if (state.doorOpen) { EscapeAudio.click(); break; }
        if (!state.keypadPowered) {
          say('The keypad is dark and dead. It needs power before it will take a code.');
          EscapeAudio.error();
          break;
        }
        EscapePuzzles.openKeypadModal();
        break;
      default:
        EscapeAudio.click();
    }
  }

  // ---- Puzzle outcomes, called back from puzzles.js. ----
  function onDrawerSolved() {
    state.drawerOpen = true;
    say('Click-click-click. The drawer slides open: a brass key, and a torn note in Elias Alder’s hand.');
    addItem('key', 'Brass key', '🗝️');
    addItem('note', 'Torn note', '📜');
    $('hs-drawer').querySelector('text').textContent = 'open drawer';
  }

  function onSafeSolved() {
    state.safeOpen = true;
    say('The safe door swings open with a sigh. Inside: a crank handle, heavy and oiled.');
    addItem('crank', 'Crank handle', '⚙️');
  }

  function onDoorSolved() {
    state.doorOpen = true;
    state.escaped = true;
    state.elapsedMs = Date.now() - state.startTime;
    $('door-open-glow').setAttribute('opacity', '1');
    EscapeAudio.win();
    var secs = Math.floor(state.elapsedMs / 1000);
    var mm = String(Math.floor(secs / 60)).padStart(2, '0');
    var ss = String(secs % 60).padStart(2, '0');
    $('win-stats').textContent = 'You escaped in ' + mm + ':' + ss + ' and ' + state.moves +
      ' moves, with ' + state.hintsUsed + (state.hintsUsed === 1 ? ' hint' : ' hints') +
      '. The rain is still falling, but you are out in it — free.';
    setTimeout(function () { $('overlay-win').classList.remove('hidden'); }, 450);
    say('The bolt slides. The door swings open — you are out.');
  }

  // ---- Hints: one step at a time, in the order the room wants. ----
  function nextHint() {
    state.hintsUsed += 1;
    var hint;
    if (!has('glass')) hint = 'Something on the desk could help you read small things. Take it.';
    else if (!state.clueSeen) hint = 'Look at the painting through the magnifying glass. The owls are holding something.';
    else if (!state.drawerOpen) hint = 'The drawer has three wheels. The owls, left to right, know the number.';
    else if (!state.safeCoverOpen) hint = 'The safe’s dial is covered. The brass key from the drawer fits that cover. Select the key, then click the safe.';
    else if (!state.safeOpen) hint = 'Read the torn note: the safe turns left to the hour, right to the minute. The clock stopped at 7:25.';
    else if (!state.clockWound) hint = 'The keypad has no power. The crank handle from the safe fits the clock — select it, then click the clock.';
    else hint = 'The door remembers the owls, and the hour they keep: three owl numbers, then the hour. Four digits.';
    say('💡 Hint: ' + hint);
    EscapeAudio.click();
  }

  // ---- Timer. ----
  function tickTimer() {
    if (!state.started || state.escaped) return;
    var secs = Math.floor((Date.now() - state.startTime) / 1000);
    var mm = String(Math.floor(secs / 60)).padStart(2, '0');
    var ss = String(secs % 60).padStart(2, '0');
    $('timer').textContent = mm + ':' + ss;
  }

  function startGame() {
    state = freshState();
    state.started = true;
    state.startTime = Date.now();
    $('overlay-intro').classList.add('hidden');
    $('overlay-win').classList.add('hidden');
    $('hs-glass').classList.remove('taken');
    $('hs-drawer').querySelector('text').textContent = 'locked drawer';
    $('clock-label').textContent = 'stopped at 7:25';
    $('keypad-screen').setAttribute('fill', '#222');
    $('door-open-glow').setAttribute('opacity', '0');
    $('timer').textContent = '00:00';
    renderInventory();
    updateSelectedHint();
    say('You wake on the rug of a clockmaker’s study. The door is locked. Find a way out.');
    EscapeAudio.pickup();
  }

  function bind() {
    document.querySelectorAll('.hotspot').forEach(function (el) {
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        onHotspot(el.getAttribute('data-hotspot'));
      });
    });
    $('begin-btn').addEventListener('click', startGame);
    $('hint-btn').addEventListener('click', function () { if (state.started && !state.escaped) nextHint(); });
    $('restart-btn').addEventListener('click', startGame);
    $('win-restart').addEventListener('click', startGame);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'h' || ev.key === 'H') { if (state.started && !state.escaped) nextHint(); }
      if (ev.key === 'r' || ev.key === 'R') { if (state.started) startGame(); }
      if (ev.key === 'Escape') {
        document.querySelectorAll('.overlay').forEach(function (o) {
          if (o.id !== 'overlay-intro' && o.id !== 'overlay-win') o.classList.add('hidden');
        });
      }
    });
    setInterval(tickTimer, 500);
  }

  state = freshState();
  drawBooks();
  renderInventory();
  bind();

  // A read-only hook for automated play-testing: state and the hotspot entry point.
  window.EscapeGame = {
    say: say,
    onDrawerSolved: onDrawerSolved,
    onSafeSolved: onSafeSolved,
    onDoorSolved: onDoorSolved,
    getState: function () { return state; },
    clickHotspot: onHotspot,
    hint: nextHint,
    start: startGame
  };
})();
