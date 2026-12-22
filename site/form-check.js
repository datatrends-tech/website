// Tells the form handler (functions/_middleware.js) that a person used the page: adds a hidden
// "used" field with the number of seconds between page load and Send, only after a real key press,
// tap or edit. No cookies, nothing stored. Without it the visitor gets one extra "Send" click.
(function () {
  var start = Date.now();
  var touched = false;
  ['pointerdown', 'keydown', 'touchstart', 'input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (e) { if (e.isTrusted) touched = true; }, { capture: true, passive: true });
  });
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!touched || !form.querySelector('input[name="form-name"]')) return;
    var field = form.querySelector('input[name="used"]');
    if (!field) {
      field = document.createElement('input');
      field.type = 'hidden';
      field.name = 'used';
      form.appendChild(field);
    }
    field.value = String(Math.round((Date.now() - start) / 1000));
  }, true);
})();
