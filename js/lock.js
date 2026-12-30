/* PIN lock + backup file. Keeps casual hands off your save; it is not real
   security (anyone who knows browser dev tools can get around it). */
(function (A) {
  'use strict';
  var LOCK_KEY = 'ascend.lock.v1', SAVE_KEY = 'ascend.save.v1';
  var RELOCK_MS = 5 * 60 * 1000;   // lock again after 5 minutes away
  var $ = function (id) { return document.getElementById(id); };
  var hiddenAt = 0, unlocked = false;

  function read() { try { return JSON.parse(localStorage.getItem(LOCK_KEY)); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(LOCK_KEY, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function hash(pin, salt) {
    var text = salt + ':' + pin;
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      });
    }
    var h = 2166136261;                                   // fallback when crypto.subtle is unavailable
    for (var r = 0; r < 5000; r++) for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
    return Promise.resolve('f' + h.toString(16));
  }
  function newSalt() {
    var a = new Uint8Array(8);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (var i = 0; i < 8; i++) a[i] = Math.random() * 256;
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  var validPin = function (p) { return /^\d{4}$/.test(p); };

  /* Lock screen. mode: 'create' (no PIN yet) or 'enter'. Resolves once unlocked. */
  function screen(mode) {
    return new Promise(function (done) {
      var box = $('lock'), input = $('lockPin'), msg = $('lockMsg'), first = null;
      function setMode(m) {
        mode = m; first = null; input.value = ''; msg.textContent = '';
        $('lockTitle').textContent = m === 'create' ? 'Create your PIN' : 'Enter your PIN';
        $('lockText').textContent = m === 'create'
          ? 'Pick 4 digits. Nobody gets into your save without them.'
          : 'This save belongs to someone. Prove it.';
        $('lockForgot').hidden = m === 'create';
      }
      setMode(mode);
      box.hidden = false; setTimeout(function () { input.focus(); }, 50);

      $('lockForm').onsubmit = function (e) {
        e.preventDefault();
        var pin = input.value.trim();
        if (!validPin(pin)) { msg.textContent = 'Exactly 4 digits.'; return; }
        if (mode === 'create') {
          if (first === null) { first = pin; input.value = ''; msg.textContent = 'Type it again to confirm.'; return; }
          if (pin !== first) { first = null; input.value = ''; msg.textContent = "Didn't match. Start over."; return; }
          var salt = newSalt();
          hash(pin, salt).then(function (h) {
            if (!write({ salt: salt, hash: h })) { msg.textContent = "This browser won't save a PIN (private mode?)."; return; }
            finish();
          });
        } else {
          var lock = read();
          hash(pin, lock.salt).then(function (h) {
            if (h === lock.hash) finish();
            else { input.value = ''; msg.textContent = 'Wrong PIN.'; box.querySelector('.box').classList.remove('shake'); void box.offsetWidth; box.querySelector('.box').classList.add('shake'); }
          });
        }
      };
      $('lockForgot').onclick = function () {
        if (!$('lockForgot').dataset.sure) {
          $('lockForgot').dataset.sure = 1;
          $('lockForgot').textContent = 'This ERASES all progress. Press again to confirm.';
          return;
        }
        A.progress.freeze();
        try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(LOCK_KEY); } catch (e) {}
        location.reload();
      };
      function finish() {
        box.hidden = true; input.value = ''; unlocked = true;
        delete $('lockForgot').dataset.sure; $('lockForgot').textContent = 'Forgot PIN?';
        done();
      }
    });
  }

  function relock() {
    if (!unlocked || !read()) return;
    unlocked = false;
    var hud = $('hud'), pause = $('pause');
    if (hud && !hud.hidden && pause && pause.hidden) $('pauseBtn').click();
    screen('enter');
  }
  // While locked, no keys reach the game (Escape would otherwise un-pause it).
  addEventListener('keydown', function (e) {
    if ($('lock').hidden) return;
    if (e.target === $('lockPin')) { if (e.key === 'Escape') e.preventDefault(); return; }
    e.preventDefault(); e.stopPropagation(); $('lockPin').focus();
  }, true);
  $('lockPin').addEventListener('keydown', function (e) { e.stopPropagation(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > RELOCK_MS) relock();
  });

  /* Backup: download the save as a file, or load one back. */
  function download() {
    var save = null;
    try { save = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
    if (!save) { $('backupMsg').textContent = 'Nothing to back up yet.'; return; }
    var blob = new Blob([JSON.stringify({ game: 'ASCEND', version: 1, saved: new Date().toISOString(), save: save }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ascend-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    $('backupMsg').textContent = 'Backup downloaded. Keep it somewhere safe.';
  }
  function restore(file) {
    var r = new FileReader();
    r.onload = function () {
      var f; try { f = JSON.parse(r.result); } catch (e) { f = null; }
      if (!f || f.game !== 'ASCEND' || !f.save || !f.save.data) { $('backupMsg').textContent = "That isn't an ASCEND backup."; return; }
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(f.save)); } catch (e) { $('backupMsg').textContent = "Couldn't restore."; return; }
      A.progress.freeze();
      $('backupMsg').textContent = 'Restored. Reloading…';
      setTimeout(function () { location.reload(); }, 600);   // progress.load() re-checks every value on the way in
    };
    r.readAsText(file);
  }
  function changePin() {
    if (!unlocked) return;
    try { localStorage.removeItem(LOCK_KEY); } catch (e) {}
    unlocked = false;
    screen('create').then(function () { $('backupMsg').textContent = 'PIN changed.'; });
  }

  A.lock = {
    gate: function () { return screen(read() ? 'enter' : 'create'); },
    bind: function () {
      $('backupBtn').onclick = download;
      $('changePinBtn').onclick = changePin;
      $('lockNowBtn').onclick = relock;
      $('restoreFile').onchange = function () { if (this.files[0]) restore(this.files[0]); this.value = ''; };
    }
  };
})(window.ASCEND);
