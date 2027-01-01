// AI receptionist: chat panel, booking box and message box. Talks only to /api/receptionist/*.
// The chat is kept in this browser tab (sessionStorage) and is gone when the tab closes.
(function () {
  'use strict';
  var API = '/api/receptionist/';
  var KEY = 'rx-chat';
  var HELLO = "Hello, I'm the AI receptionist for DataTrends. I can answer from this website, show you free call times and pass a message to Kanthi.";
  var STARTS = ['What does a chatbot audit cost?', 'Can you build a receptionist like this for my business?', 'I would like to book a call'];
  var here = document.getElementById('receptionist-here');
  var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  var chat = [];
  try { chat = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { chat = []; }
  var busy = false;

  function el(tag, cls, text, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    return n;
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(chat.slice(-20))); } catch (e) { /* private mode */ } }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { error: 'off' }; }); });
  }

  if (!here && !document.querySelector('link[href*="receptionist.css"]')) document.head.appendChild(el('link', '', '', { rel: 'stylesheet', href: '/receptionist.css' }));

  // ---- panel ----
  var panel = el('section', 'rx ' + (here ? 'rx-inline' : 'rx-float'), '', { 'aria-label': 'AI receptionist' });
  var top = el('div', 'rx-top');
  var name = el('div');
  name.append(el('b', '', 'DataTrends receptionist'), el('span', '', 'AI assistant, not a person'));
  top.append(name);
  var log = el('div', 'rx-log', '', { role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Conversation' });
  var form = el('form', 'rx-ask');
  var input = el('textarea', '', '', { 'aria-label': 'Your question', placeholder: 'Type your question', maxlength: '600', rows: '1' });
  var send = el('button', '', 'Send', { type: 'submit' });
  form.append(input, send);
  var foot = el('p', 'rx-foot', 'It can make mistakes. Please do not type private or client data. ');
  foot.append(el('a', '', 'Privacy', { href: '/privacy' }));
  panel.append(top, log, form, foot);

  function bottom(node) {
    if (node && node.offsetHeight > log.clientHeight - 40) log.scrollTop = node.offsetTop - log.offsetTop - 10;
    else log.scrollTop = log.scrollHeight;
  }
  function bubble(role, text) {
    var b = el('div', 'rx-msg ' + (role === 'user' ? 'rx-me' : 'rx-bot'), text);
    log.append(b); bottom(b);
    return b;
  }
  function pages(list) {
    if (!list || !list.length) return;
    var p = el('div', 'rx-pages');
    list.forEach(function (x) { if (/^\/[a-z0-9\-\/]*$/.test(x.url)) p.append(el('a', '', x.title, { href: x.url })); });
    log.append(p); bottom();
  }
  function dropBoxes() { log.querySelectorAll('.rx-box[data-open]').forEach(function (b) { b.remove(); }); }
  function box(title, tag) {
    dropBoxes();
    var b = el(tag || 'form', 'rx-box', '', { 'data-open': '', novalidate: '' });
    b.append(el('h3', '', title));
    return b;
  }
  function field(label, tag, attrs) {
    var l = el('label', '', label);
    var i = el(tag, '', '', attrs);
    l.append(i);
    return { label: l, input: i };
  }
  // Name, email, note and Send, shared by both boxes.
  function details(b, noteLabel, noteNeeded, button, go) {
    var opened = Date.now();
    var n = field('Your name', 'input', { autocomplete: 'name', maxlength: '120' });
    var e = field('Email', 'input', { type: 'email', autocomplete: 'email', maxlength: '254' });
    var t = field(noteLabel, 'textarea', { maxlength: '2000' });
    var trap = field('Leave this empty', 'input', { tabindex: '-1', autocomplete: 'off' });
    trap.label.className = 'rx-trap'; trap.label.setAttribute('aria-hidden', 'true');
    var err = el('p', 'rx-err', '', { role: 'alert' });
    var s = el('button', 'btn btn-primary', button, { type: 'submit' });
    b.append(n.label, e.label, t.label, trap.label, err, s);
    function bad(text, where) { err.textContent = text; s.disabled = false; if (where) where.focus(); }
    b.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!n.input.value.trim()) return bad('Please type your name.', n.input);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.input.value.trim())) return bad('Please check the email address.', e.input);
      if (noteNeeded && !t.input.value.trim()) return bad('Please write your message.', t.input);
      err.textContent = ''; s.disabled = true;
      var used = (Date.now() - opened) / 1000;
      go({ name: n.input.value, email: e.input.value.trim(), note: t.input.value, website: trap.input.value, zone: zone, used: used }, function (code) {
        bad({ name: 'Please type your name.', email: 'Please check the email address.', note: 'Please write your message.', automated: 'That was very quick. Please wait a moment and press the button again.', limit: 'Too many requests today. Please email hello@datatrends.tech.' }[code] || 'That did not work. Please email hello@datatrends.tech.');
      });
    });
    return n.input;
  }

  function messageBox() {
    var b = box('Leave a message for Kanthi');
    details(b, 'Your message', true, 'Send message', function (data, fail) {
      post('message', data).then(function (r) {
        if (!r.ok) return fail(r.error);
        b.remove();
        say('Thank you. Your message is with Kanthi, who replies within one working day.');
      }).catch(function () { fail('off'); });
    });
    log.append(b); bottom(b);
  }

  function ics(at, end) {
    var f = function (t) { return t.replace(/[-:]|\.\d{3}/g, ''); };
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DataTrends//Receptionist//EN', 'BEGIN:VEVENT', 'UID:' + f(at) + '@datatrends.tech', 'DTSTAMP:' + f(new Date().toISOString()), 'DTSTART:' + f(at), 'DTEND:' + f(end), 'SUMMARY:Call with Kanthi Kiran Sirra (DataTrends)', 'DESCRIPTION:Kanthi emails you the meeting link. Changes: hello@datatrends.tech', 'END:VEVENT', 'END:VCALENDAR'];
    return URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  }

  function timesBox(problem) {
    var b = box('Book a 30-minute call', 'div');
    b.append(el('p', 'rx-note', 'Loading free times…'));
    log.append(b); bottom(b);
    fetch(API + 'calls').then(function (r) { return r.json(); }).then(function (r) {
      if (!b.isConnected) return;
      b.lastChild.remove();
      if (problem) b.append(el('p', 'rx-err', problem, { role: 'alert' }));
      if (!r.times || !r.times.length) { b.append(el('p', '', 'No free times right now. Please leave a message instead.')); return setTimeout(messageBox, 0); }
      var days = {};
      var dayText = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
      var hour = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
      var full = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
      r.times.forEach(function (t) { var d = dayText.format(new Date(t)); (days[d] = days[d] || []).push(t); });
      b.append(el('p', 'rx-note', 'Times are in your time zone: ' + zone.replace(/_/g, ' ') + '.'));
      var dayRow = el('div', 'rx-row', '', { role: 'group', 'aria-label': 'Day' });
      var timeRow = el('div', 'rx-row', '', { role: 'group', 'aria-label': 'Time' });
      var rest = el('form', 'rx-rest', '', { novalidate: '' });
      function press(row, btn) { row.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); }); }
      function showDay(d, btn) {
        press(dayRow, btn); timeRow.textContent = ''; rest.hidden = true;
        days[d].forEach(function (t) {
          var c = el('button', 'rx-chip', hour.format(new Date(t)), { type: 'button', 'aria-pressed': 'false' });
          c.addEventListener('click', function () { press(timeRow, c); chosen(t); });
          timeRow.append(c);
        });
      }
      var at = '';
      var when = el('b');
      function chosen(t) {
        at = t; rest.hidden = false;
        if (when.isConnected) when.textContent = full.format(new Date(t));
        else {
          when.textContent = full.format(new Date(t));
          rest.append(when);
          var first = details(rest, 'What is it about? (optional)', false, 'Book this call', function (data, fail) {
            data.at = at;
            post('calls', data).then(function (res) {
              if (res.error === 'taken' || res.error === 'invalid') return timesBox('Sorry, that time has just gone. Please pick another.');
              if (!res.ok) return fail(res.error);
              b.remove();
              say('Your call is booked for ' + full.format(new Date(res.at)) + ' (' + zone.replace(/_/g, ' ') + '). Kanthi will email you the meeting link.' + (res.mailed ? '' : ' Our alert email had a problem, so please also write to hello@datatrends.tech.'));
              var p = el('div', 'rx-pages');
              p.append(el('a', '', 'Add it to your calendar', { href: ics(res.at, res.end), download: 'datatrends-call.ics' }));
              log.append(p); bottom();
            }).catch(function () { fail('off'); });
          });
          first.focus({ preventScroll: true });
          rest.scrollIntoView({ block: 'nearest' });
        }
      }
      Object.keys(days).slice(0, 6).forEach(function (d, i) {
        var c = el('button', 'rx-chip', d, { type: 'button', 'aria-pressed': 'false' });
        c.addEventListener('click', function () { showDay(d, c); });
        dayRow.append(c);
        if (i === 0) showDay(d, c);
      });
      var other = el('button', 'rx-chip', 'None of these suit me', { type: 'button' });
      other.addEventListener('click', messageBox);
      b.append(dayRow, timeRow, rest, other);
      bottom(b);
    }).catch(function () { if (b.isConnected) messageBox(); });
  }

  function say(text) { bubble('assistant', text); chat.push({ role: 'assistant', content: text }); save(); }

  function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    busy = true; send.disabled = true;
    var s = log.querySelector('.rx-starts'); if (s) s.remove();
    dropBoxes();
    bubble('user', q);
    var wait = bubble('assistant', 'Looking on our website…');
    post('chat', { question: q, history: chat.slice(-8) }).then(function (r) {
      wait.remove();
      chat.push({ role: 'user', content: q });
      if (!r.reply) { say('Sorry, that did not work. You can leave a message below.'); messageBox(); return; }
      say(r.reply);
      pages(r.pages);
      if (r.show === 'times') timesBox();
      if (r.show === 'message') messageBox();
      if (r.off) { var c = el('button', 'rx-chip', 'Show free call times', { type: 'button' }); c.addEventListener('click', function () { c.remove(); timesBox(); }); log.append(c); }
    }).catch(function () {
      wait.remove();
      bubble('assistant', 'I could not connect. Please try again, or email hello@datatrends.tech.');
    }).then(function () { busy = false; send.disabled = false; });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); if (busy) return; var q = input.value; input.value = ''; ask(q); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  bubble('assistant', HELLO);
  if (chat.length) chat.forEach(function (m) { bubble(m.role, String(m.content)); });
  else {
    var starts = el('div', 'rx-starts');
    STARTS.forEach(function (q) { var c = el('button', 'rx-chip', q, { type: 'button' }); c.addEventListener('click', function () { ask(q); }); starts.append(c); });
    log.append(starts);
  }

  if (here) { here.append(panel); return; }
  var open = el('button', 'rx-open', 'Ask our AI receptionist', { type: 'button', 'aria-expanded': 'false' });
  var close = el('button', 'rx-close', 'Close', { type: 'button' });
  function toggle(on) { panel.hidden = !on; open.hidden = on; open.setAttribute('aria-expanded', String(on)); if (on) { bottom(); input.focus(); } else open.focus(); }
  top.append(close);
  panel.hidden = true;
  open.addEventListener('click', function () { toggle(true); });
  close.addEventListener('click', function () { toggle(false); });
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
  document.body.append(open, panel);
})();
