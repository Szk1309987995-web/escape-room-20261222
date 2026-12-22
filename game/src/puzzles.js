// The Clockmaker's Study — the three locks and the clue viewers.
// Every lock is driven by the game's state in main.js; this file only owns the
// modal widgets (wheels, dial, keypad) and reports their outcomes back.
(function () {
  'use strict';

  var DRAWER_CODE = [2, 5, 9]; // the owls, left to right
  var SAFE_HOUR = 7;           // the clock stands at 7:25
  var SAFE_MINUTE = 25;
  var DOOR_CODE = '2597';      // the owls, and the hour they keep

  function $(id) { return document.getElementById(id); }

  function show(id) { $(id).classList.remove('hidden'); }
  function hide(id) { $(id).classList.add('hidden'); }

  // ---- Drawer: three brass wheels, 0-9 each. ----
  var wheels = [0, 0, 0];
  function paintWheels() {
    for (var i = 0; i < 3; i += 1) $('wheel-' + i).textContent = String(wheels[i]);
  }
  function openDrawerModal(onSolved) {
    wheels = [0, 0, 0];
    paintWheels();
    show('overlay-drawer');
    EscapeAudio.click();
  }
  document.querySelectorAll('#combo-wheels button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var i = Number(btn.getAttribute('data-wheel'));
      var dir = Number(btn.getAttribute('data-dir'));
      wheels[i] = (wheels[i] + dir + 10) % 10;
      paintWheels();
      EscapeAudio.click();
    });
  });
  $('combo-open').addEventListener('click', function () {
    if (wheels[0] === DRAWER_CODE[0] && wheels[1] === DRAWER_CODE[1] && wheels[2] === DRAWER_CODE[2]) {
      hide('overlay-drawer');
      EscapeAudio.unlock();
      window.EscapeGame.onDrawerSolved();
    } else {
      EscapeAudio.error();
      window.EscapeGame.say('The drawer stays shut. The wheels spin back — that is not the owls’ number.');
    }
  });
  $('combo-close').addEventListener('click', function () { hide('overlay-drawer'); EscapeAudio.click(); });

  // ---- Safe: a dial, 0-59. First turn left to the hour, then right to the minute. ----
  var dialValue = 0;
  var dialStage = 0; // 0 = turn left to the hour, 1 = turn right to the minute
  var lastDirection = null;
  function paintDial() {
    $('dial-value').textContent = String(dialValue);
    $('dial-needle').style.transform = 'rotate(' + (dialValue * 6) + 'deg)';
    $('dial-stage').textContent = dialStage === 0
      ? 'Turn the dial: first left, to the hour.'
      : 'Good — the hour is set. Now turn right, to the minute.';
  }
  function openSafeModal() {
    dialValue = 0;
    dialStage = 0;
    lastDirection = null;
    paintDial();
    show('overlay-safe');
    EscapeAudio.click();
  }
  function turnDial(dir) {
    // dir -1 = left (value falls), +1 = right (value rises); the dial wraps 0-59.
    lastDirection = dir;
    dialValue = (dialValue + dir + 60) % 60;
    EscapeAudio.click();
    if (dialStage === 0 && dir === -1 && dialValue === SAFE_HOUR) {
      dialStage = 1;
      EscapeAudio.pickup();
      window.EscapeGame.say('Click. The dial catches at seven — the hour is set.');
    } else if (dialStage === 1 && dir === 1 && dialValue === SAFE_MINUTE) {
      hide('overlay-safe');
      EscapeAudio.unlock();
      window.EscapeGame.onSafeSolved();
      return;
    }
    paintDial();
  }
  $('dial-left').addEventListener('click', function () { turnDial(-1); });
  $('dial-right').addEventListener('click', function () { turnDial(1); });
  $('dial-close').addEventListener('click', function () { hide('overlay-safe'); EscapeAudio.click(); });

  // ---- Door keypad: four digits, then ✓. ----
  var entered = '';
  function paintKeypad() {
    var shown = '';
    for (var i = 0; i < 4; i += 1) shown += (i < entered.length ? entered[i] : '_') + ' ';
    $('keypad-display').textContent = shown.trim();
  }
  function openKeypadModal() {
    entered = '';
    paintKeypad();
    show('overlay-keypad');
    EscapeAudio.click();
  }
  document.querySelectorAll('#keypad-grid button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var k = btn.getAttribute('data-key');
      if (k === 'C') { entered = ''; paintKeypad(); EscapeAudio.click(); return; }
      if (k === 'E') {
        if (entered === DOOR_CODE) {
          hide('overlay-keypad');
          EscapeAudio.unlock();
          window.EscapeGame.onDoorSolved();
        } else {
          EscapeAudio.error();
          window.EscapeGame.say('The keypad buzzes red. That is not the code the door remembers.');
          entered = '';
          paintKeypad();
        }
        return;
      }
      if (entered.length < 4) { entered += k; paintKeypad(); EscapeAudio.click(); }
    });
  });
  $('keypad-close').addEventListener('click', function () { hide('overlay-keypad'); EscapeAudio.click(); });

  // ---- Painting zoom: the owls' acorns, big enough to read at last. ----
  function openPaintingModal(withGlass) {
    $('painting-text').textContent = withGlass
      ? 'Through the magnifying glass, the carving snaps into focus: each owl clutches an acorn, and each acorn carries a number — 2, 5, 9.'
      : 'Three owls on a branch, each clutching an acorn. The acorns are carved so small you can barely see them.';
    if (withGlass) $('painting-zoom').classList.remove('hidden');
    else $('painting-zoom').classList.add('hidden');
    show('overlay-painting');
    EscapeAudio.click();
  }
  $('painting-close').addEventListener('click', function () { hide('overlay-painting'); EscapeAudio.click(); });

  // ---- The torn note. ----
  function openNoteModal() { show('overlay-note'); EscapeAudio.click(); }
  $('note-close').addEventListener('click', function () { hide('overlay-note'); EscapeAudio.click(); });

  window.EscapePuzzles = {
    openDrawerModal: openDrawerModal,
    openSafeModal: openSafeModal,
    openKeypadModal: openKeypadModal,
    openPaintingModal: openPaintingModal,
    openNoteModal: openNoteModal
  };
})();
