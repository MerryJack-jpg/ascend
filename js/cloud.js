/* Google login + cloud save (Firebase). Off unless js/firebase-config.js has a config.
   The Firebase SDK is stored locally and only loaded when login is configured.
   Each user's save lives at saves/{uid}; Firestore rules let only that user read or write it. */
(function (A) {
  'use strict';
  var SAVE_KEY = 'ascend.save.v1', AGE_KEY = 'ascend.age13';
  var $ = function (id) { return document.getElementById(id); };
  var cfg = window.ASCEND_FIREBASE, auth = null, db = null, user = null, timer = null, ready = false;

  function load(src) {
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
  }
  function score(save) {
    var d = save && save.data; if (!d) return -1;
    return (Number(d.rank) || 0) * 100000 + (Number(d.xp) || 0) * 1000 + Math.min(999, (d.stats && Number(d.stats.answered)) || 0);
  }
  function localSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }
  function status(text) { ['cloudStatus', 'cloudStatusSet'].forEach(function (id) { if ($(id)) $(id).textContent = text; }); }
  function paint() {
    var on = !!user;
    $('signInBtn').hidden = on || !ready; $('signInBtnSet').hidden = on || !ready; $('signOutBtn').hidden = !on;
    status(!ready ? '' : on ? 'Signed in as ' + (user.displayName || user.email) + ' · progress saved to the cloud'
                            : 'Playing offline · sign in to keep your rank on every device');
  }

  function upload() {
    if (!user || !db) return;
    var s = localSave(); if (!s) return;
    db.collection('saves').doc(user.uid).set({ save: JSON.stringify(s), updated: Date.now() })
      .then(function () { status('Signed in as ' + (user.displayName || user.email) + ' · saved ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); })
      .catch(function (e) { status('Cloud save failed: ' + (e.code || e.message)); });
  }
  function queue() { clearTimeout(timer); timer = setTimeout(upload, 1500); }

  function sync() {
    db.collection('saves').doc(user.uid).get().then(function (doc) {
      var cloud = null;
      if (doc.exists) { try { cloud = JSON.parse(doc.data().save); } catch (e) {} }
      if (cloud && score(cloud) > score(localSave())) {
        localStorage.setItem(SAVE_KEY, JSON.stringify(cloud)); A.progress.freeze();
        status('Loaded your cloud save…');
        setTimeout(function () { location.reload(); }, 500);   // progress.load() re-checks every value
      } else upload();
    }).catch(function (e) { status('Could not reach your cloud save: ' + (e.code || e.message)); });
  }

  function signIn() {
    if (!auth) return;
    if (localStorage.getItem(AGE_KEY) !== 'yes') {
      if (!confirm('ASCEND accounts are for ages 13 and up.\n\nPress OK to confirm you are 13 or older.')) return;
      localStorage.setItem(AGE_KEY, 'yes');
    }
    var p = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(p).catch(function (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return auth.signInWithRedirect(p);
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') status('Sign-in failed: ' + (e.code || e.message));
    });
  }

  A.cloud = {
    init: function () {
      $('signInBtn').onclick = signIn; $('signInBtnSet').onclick = signIn;
      $('signOutBtn').onclick = function () { if (auth) auth.signOut(); };
      if (!cfg) return;
      if (location.protocol === 'file:') { status('Google login works on the website version, not from a file on your Mac.'); return; }
      // Every local save also goes to the cloud when signed in.
      var save = A.progress.save; A.progress.save = function () { save.apply(this, arguments); queue(); };
      Promise.all([load('js/vendor/firebase-app-compat.js')]).then(function () {
        return Promise.all([load('js/vendor/firebase-auth-compat.js'), load('js/vendor/firebase-firestore-compat.js')]);
      }).then(function () {
        firebase.initializeApp(cfg);
        auth = firebase.auth(); db = firebase.firestore(); ready = true; paint();
        auth.onAuthStateChanged(function (u) { user = u; paint(); if (u) sync(); });
      }).catch(function () { status('Could not load the login system.'); });
    }
  };
})(window.ASCEND);
