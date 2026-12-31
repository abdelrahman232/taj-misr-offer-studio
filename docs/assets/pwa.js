/* Taj Misr offer studio - install (PWA) helpers. */
(function () {
  'use strict';
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var DISMISS_KEY = 'taj:install:dismissed';
  var HIDE_DAYS = 14;
  var bar = document.getElementById('tajInstall');
  var goBtn = document.getElementById('tajInstallGo');
  var note = document.getElementById('tajInstallNote');
  var laterBtn = document.getElementById('tajInstallLater');
  var deferred = null;

  function dismissedRecently() {
    try {
      var v = parseInt(localStorage.getItem(DISMISS_KEY) || '0', 10);
      return !!v && (Date.now() - v) < HIDE_DAYS * 86400000;
    } catch (e) { return false; }
  }
  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    if (bar) bar.hidden = true;
    document.body.classList.remove('taj-install-open');
  }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function phoneWidth() {
    try { return window.matchMedia('(max-width: 900px)').matches || isIOS(); } catch (e) { return true; }
  }
  function show(html, showButton) {
    if (!bar || standalone || dismissedRecently() || !phoneWidth()) return;
    if (note && html) note.innerHTML = html;
    if (goBtn) goBtn.hidden = !showButton;
    bar.hidden = false;
    document.body.classList.add('taj-install-open');
  }

  if (standalone) { document.documentElement.setAttribute('data-standalone', '1'); }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    show('هيفتح من أيقونة لوحده، من غير متصفح.', true);
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    dismiss();
  });

  if (goBtn) goBtn.addEventListener('click', function () {
    if (!deferred) { dismiss(); return; }
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; dismiss(); }).catch(function () {});
  });
  if (laterBtn) laterBtn.addEventListener('click', dismiss);

  if (!standalone) {
    setTimeout(function () {
      if (bar && !bar.hidden) return;
      if (isIOS()) {
        show('من سفاري: اضغط زر المشاركة ⬆️ تحت الشاشة، وبعدها «إضافة إلى الشاشة الرئيسية».', false);
      } else {
        show('من قائمة كروم ⋮ اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', !!deferred);
      }
    }, 5000);
  }
})();
