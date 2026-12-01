/*
  Meeting Kanban hi-fi. Plain JavaScript, no build step, no network.
  Screens (decision Q2): Board, Record transcript (with Upload a transcript),
  Your cards, Card (with Edit, past versions and Restore).
  All meeting and drafting output comes from data.js (decision Q4).
*/
(function () {
  "use strict";

  var D = window.DEMO;
  var STORE_KEY = "meeting-kanban-hifi-v1";
  var STAGES = { todo: "To do", doing: "In progress", done: "Done" };
  var PRIORITIES = ["High", "Medium", "Low"];
  var PRANK = { High: 0, Medium: 1, Low: 2 };
  var FIELDS = ["title", "desc", "due", "priority", "stage"];

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function member(id) { for (var i = 0; i < D.members.length; i++) if (D.members[i].id === id) return D.members[i]; return null; }
  function mname(id) { var m = member(id); return m ? m.name : "Unknown"; }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function parseDate(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmtDate(iso) {
    if (!iso) return "No due date";
    var d = parseDate(iso.slice(0, 10));
    return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()];
  }
  function dueText(iso) { return iso ? "due " + fmtDate(iso) : "no due date"; }
  function fmtStamp(iso) { return fmtDate(iso.slice(0, 10)) + ", " + iso.slice(11, 16); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pick(card) { var o = {}; FIELDS.forEach(function (f) { o[f] = card[f]; }); return o; }

  /* ---------------- state ---------------- */
  var state, ui = { busy: {}, menu: false, editing: null, dialog: null, lastHeard: 0, lastDrafts: 0, flash: null, uploadText: null, uploadErr: "" };
  var recTimer = null;

  function freshState() {
    var cards = D.board.map(function (b) {
      var c = clone(b);
      c.status = "confirmed";
      c.suggested = null;
      var drafted = D.meetings[b.meeting].date + "T" + b.quote[0].time;
      c.versions = [{ n: 1, at: b.confirmedAt, by: b.owner, fields: pick(c), note: "Confirmed by " + mname(b.owner) }];
      c.history = [
        { at: drafted, text: "Drafted from " + D.meetings[b.meeting].label },
        { at: b.confirmedAt, text: "Confirmed by " + mname(b.owner) }
      ];
      if (b.stage === "done") c.history.push({ at: b.due + "T17:00", text: "Moved to Done by " + mname(b.owner) });
      else if (b.stage === "doing") c.history.push({ at: b.confirmedAt.slice(0, 10) + "T18:30", text: "Moved to In progress by " + mname(b.owner) });
      return c;
    });
    return { v: 1, viewer: D.startViewer, clock: 0, rec: { status: "idle", source: null, heard: 0 }, cards: cards };
  }
  function load() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.v === 1) {
          // A reload during playback cannot resume the scripted audio: start that meeting again.
          if (s.rec.status === "recording" || s.rec.status === "making") s.rec = { status: "idle", source: null, heard: 0 };
          return s;
        }
      }
    } catch (e) { /* storage blocked: run from memory */ }
    return freshState();
  }
  function save() { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  function now() {
    var base = new Date(D.clockStart + ":00");
    base.setMinutes(base.getMinutes() + state.clock);
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return base.getFullYear() + "-" + p(base.getMonth() + 1) + "-" + p(base.getDate()) + "T" + p(base.getHours()) + ":" + p(base.getMinutes());
  }
  function tick() { state.clock += 1; return now(); }

  function cardById(id) { for (var i = 0; i < state.cards.length; i++) if (state.cards[i].id === id) return state.cards[i]; return null; }
  function myDrafts() { return state.cards.filter(function (c) { return c.status === "draft" && c.owner === state.viewer; }); }
  function lineById(id) { for (var i = 0; i < D.transcript.length; i++) if (D.transcript[i].id === id) return D.transcript[i]; return null; }
  function draftReady(d, heard) { return Math.max.apply(null, d.lines) <= heard; }

  /* ---------------- icons (decorative) ---------------- */
  var I = {
    mark: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1" y="2" width="4.5" height="14" rx="1.3" fill="#fff"/><rect x="6.75" y="2" width="4.5" height="9.5" rx="1.3" fill="#fff"/><rect x="12.5" y="2" width="4.5" height="6" rx="1.3" fill="#fff"/></svg>',
    mic: function (s) { s = s || 18; return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/></svg>'; },
    upload: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    check: function (s) { s = s || 22; return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; },
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>',
    stop: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor"/></svg>',
    inbox: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6l2-8z"/></svg>',
    chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
  };

  function avatar(id, size) {
    var m = member(id);
    if (!m) return "";
    return '<span class="avatar ' + (size || "") + '" style="background:' + m.colour + '" aria-hidden="true">' + esc(m.id) + "</span>";
  }
  function owner(id, size) {
    return '<span class="owner ' + (size || "") + '">' + avatar(id, size) + '<span class="owner-name">' + esc(mname(id)) + "</span></span>";
  }
  function pchip(p) { return '<span class="chip ' + esc(p) + '">' + esc(p) + "</span>"; }

  /* ---------------- routing ---------------- */
  function route() {
    var h = (location.hash || "#/board").replace(/^#\/?/, "");
    var parts = h.split("/");
    return { name: parts[0] || "board", id: parts[1] || null, sub: parts[2] || null };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  /* ---------------- top bar ---------------- */
  function topbar(r) {
    var n = myDrafts().length;
    var recording = state.rec.status === "recording";
    var recBtn = recording
      ? '<a class="btn btn-rec" href="#/record"><span class="rec-dot"></span>Recording <span data-rec-clock>' + esc(meetingClock()) + "</span></a>"
      : '<a class="btn btn-primary" href="#/record">' + I.mic(18) + "Record transcript</a>";
    var me = state.viewer;
    var menu = "";
    if (ui.menu) {
      menu = '<div class="menu" role="menu"><div class="menu-label">Viewing as</div>' +
        D.members.map(function (m) {
          var on = m.id === me;
          return '<button role="menuitemradio" aria-checked="' + on + '" data-act="viewer" data-id="' + m.id + '">' + avatar(m.id, "sm") + esc(m.name) + (on ? '<span class="tick">' + I.check(16) + "</span>" : "") + "</button>";
        }).join("") +
        '<hr><button class="menu-reset" role="menuitem" data-act="ask-reset">Reset demo</button></div>';
    }
    return '<header class="topbar">' +
      '<a class="brand" href="#/board"><span class="brand-mark">' + I.mark + '</span><span><div class="brand-name">' + esc(D.product) + '</div><div class="brand-team">' + esc(D.team) + "</div></span></a>" +
      '<nav class="nav" aria-label="Main">' +
      '<a href="#/board"' + (r.name === "board" || r.name === "card" ? ' aria-current="page"' : "") + ">Board</a>" +
      '<a href="#/cards"' + (r.name === "cards" ? ' aria-current="page"' : "") + ">Your cards" + (n ? ' <span class="badge" aria-label="' + n + ' waiting">' + n + "</span>" : "") + "</a>" +
      "</nav>" +
      '<div class="spacer"></div>' + recBtn +
      '<div class="viewer"><button class="viewer-btn" aria-haspopup="menu" aria-expanded="' + ui.menu + '" data-act="menu">' + avatar(me) +
      '<span class="viewer-text"><small>Viewing as</small><b>' + esc(mname(me)) + "</b></span>" + I.chev + "</button>" + menu + "</div>" +
      "</header>";
  }

  /* ---------------- screen 1: board ---------------- */
  function sortCards(list) {
    return list.slice().sort(function (a, b) {
      var ad = a.due || "9999", bd = b.due || "9999";
      return (PRANK[a.priority] - PRANK[b.priority]) || (ad < bd ? -1 : ad > bd ? 1 : 0);
    });
  }
  function boardScreen() {
    var onBoard = state.cards.filter(function (c) { return c.status === "confirmed" || c.status === "needs-owner"; });
    var cols = ["todo", "doing", "done"].map(function (st) {
      var list = sortCards(onBoard.filter(function (c) { return c.stage === st; }));
      var tiles = list.map(tile).join("") || '<div class="column-empty">No cards</div>';
      return '<section class="column" aria-label="' + STAGES[st] + '"><div class="column-head"><h2>' + STAGES[st] + '</h2><span class="count">' + list.length + "</span></div>" + tiles + "</section>";
    }).join("");
    return '<div class="page-head"><div><h1>Board</h1></div></div><div class="board">' + cols + "</div>";
  }
  function tile(c) {
    var needs = c.status === "needs-owner";
    var who = needs
      ? '<span class="chip needs">Needs an owner</span>'
      : owner(c.owner);
    var right = c.stage === "done" ? '<span class="chip done">' + I.check(13) + "Done</span>" : '<span class="tile-meta">' + esc(D.meetings[c.meeting].label) + "</span>";
    return '<a class="tile' + (c.stage === "done" ? " is-done" : "") + (needs ? " is-needs" : "") + (ui.flash === c.id ? " flash" : "") + '" href="#/card/' + esc(c.id) + '">' +
      '<div class="tile-top">' + pchip(c.priority) + '<span class="tile-due">' + (c.due ? "Due " + esc(fmtDate(c.due)) : "No due date") + "</span></div>" +
      '<div class="tile-title">' + esc(c.title) + "</div>" +
      '<div class="tile-foot">' + who + right + "</div></a>";
  }

  /* ---------------- screen 2: record transcript ---------------- */
  function meetingClock() {
    // The scripted meeting (14:30 to about 14:38) plays back in about 30 seconds.
    // The clock is interpolated between the transcript's own time stamps, so it never runs ahead of them.
    var e = state.rec.status === "recording" ? (Date.now() - state.rec.startedAt) / 1000 : (state.rec.heard ? D.meetingEndAt : 0);
    var start = toMin(D.meetingStart);
    var pts = [[0, 0]].concat(D.transcript.map(function (l) { return [l.at, (toMin(l.time) - start) * 60 + 30]; }));
    pts.push([D.meetingEndAt, pts[pts.length - 1][1] + 20]);
    var sec = pts[pts.length - 1][1];
    for (var k = 1; k < pts.length; k++) {
      if (e <= pts[k][0]) { var a = pts[k - 1], b = pts[k]; sec = a[1] + (b[1] - a[1]) * (e - a[0]) / (b[0] - a[0]); break; }
    }
    var m = Math.floor(sec / 60), s2 = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s2 < 10 ? "0" : "") + s2;
  }
  function toMin(hhmm) { var p = hhmm.split(":"); return +p[0] * 60 + +p[1]; }
  function heardLines() { return D.transcript.filter(function (l) { return l.id <= state.rec.heard; }); }
  function readyDrafts() { var h = state.rec.heard; return D.drafts.filter(function (d) { return draftReady(d, h); }); }

  function recordScreen() {
    var r = state.rec;
    var head = '<div class="page-head"><div><h1>Record transcript</h1><p class="sub">' + esc(D.meetings[3].label) + " · " + esc(fmtDate(D.meetings[3].date)) + "</p></div></div>";
    if (r.status === "idle") {
      return head + '<div class="panel rec-start">' +
        '<div class="mic-ring"><span>' + I.mic(34) + "</span></div>" +
        "<h2>Record this meeting</h2>" +
        "<p>Uses this laptop's microphone, for a meeting in the room. While you talk, cards are drafted for whoever said they would do something. Each owner then confirms their own cards.</p>" +
        '<button class="btn btn-primary btn-lg" data-act="rec-start">' + I.mic(20) + "Record transcript</button>" +
        '<div class="alt">Already have a transcript from another tool? <a href="#/upload">Upload a transcript</a></div>' +
        "</div>";
    }
    if (r.status === "making") {
      return head + '<div class="panel making"><div class="spinner" aria-hidden="true"></div><h2>Making cards</h2><p>Sending each owner only their own cards to confirm.</p></div>';
    }
    var lines = heardLines();
    var drafts = r.status === "done" ? state.cards.filter(function (c) { return c.meeting === 3 && c.fromMeeting; }) : readyDrafts();
    var bar;
    if (r.status === "recording") {
      bar = '<div class="panel rec-bar"><span class="rec-live"><span class="rec-dot"></span>Recording</span><span class="rec-time" data-rec-clock>' + esc(meetingClock()) + "</span>" +
        '<span class="meta">This laptop\'s microphone</span><span class="spacer"></span>' +
        '<button class="btn btn-rec" data-act="rec-stop">' + I.stop + "Stop and make cards</button></div>";
    } else {
      var owners = {}; state.cards.forEach(function (c) { if (c.meeting === 3 && c.fromMeeting) owners[c.draftOwner] = 1; });
      var mine = myDrafts().length;
      bar = '<div class="panel summary"><span class="ic">' + I.check(24) + "</span><div><h2>" + esc(D.meetings[3].label) + " is in</h2><p>" +
        (r.source === "upload" ? "From an uploaded transcript. " : "Recorded on this laptop. ") +
        drafts.length + " cards drafted for " + Object.keys(owners).length + " people. Each owner confirms their own.</p></div><span class=\"spacer\"></span>" +
        (mine ? '<a class="btn btn-primary" href="#/cards">Confirm your cards (' + mine + ")</a>" : '<a class="btn" href="#/board">Go to the board</a>') + "</div>" +
        '<p class="demo-note">This demo has one scripted meeting. To record it again, choose Reset demo in the Viewing as menu.</p>';
    }
    var newFrom = ui.lastHeard;
    var lineHtml = lines.map(function (l) {
      return '<li class="line' + (l.id > newFrom ? " new" : "") + '"><time>' + esc(l.time) + '</time><span class="who">' + avatar(l.who, "sm") + esc(mname(l.who)) + "</span><span>" + esc(l.text) + "</span></li>";
    }).join("");
    var listening = r.status === "recording" ? '<div class="listening"><span class="dots"><span></span><span></span><span></span></span>Listening</div>' : "";
    var dNew = ui.lastDrafts;
    var draftHtml = drafts.map(function (d, i) {
      var who = d.draftOwner || d.owner;
      return '<div class="draft-row' + (r.status === "recording" && i >= dNew ? " new" : "") + '">' + avatar(who) +
        '<div class="body"><div class="t">' + esc(d.title) + '</div><div class="m">' + statusChip(d) + esc(mname(who)) + " · " + esc(dueText(d.due)) + "</div></div></div>";
    }).join("") || '<div class="empty-pane">' + (r.status === "recording" ? "Cards appear here when someone says they will do something." : "No cards were drafted.") + "</div>";
    ui.lastHeard = state.rec.heard; ui.lastDrafts = drafts.length;
    var draftTitle = r.status === "recording" ? "Cards being drafted from this meeting" : "Cards drafted from this meeting";
    return head + bar + '<div class="rec-layout">' +
      '<section class="panel pane" aria-label="Transcript"><div class="pane-head"><h2>Transcript</h2><span>' + lines.length + " lines</span></div><ol class=\"lines\" aria-live=\"polite\">" + lineHtml + "</ol>" + listening + "</section>" +
      '<section class="panel pane" aria-label="' + draftTitle + '"><div class="pane-head"><h2>' + draftTitle + "</h2><span>" + drafts.length + "</span></div>" + draftHtml + "</section>" +
      "</div>";
  }

  function statusChip(d) {
    if (!d.status || d.status === "draft") return '<span class="chip draft">Draft</span>';
    if (d.status === "confirmed") return '<span class="chip done">Confirmed</span>';
    if (d.status === "needs-owner") return '<span class="chip needs">Needs an owner</span>';
    return '<span class="chip Low">Deleted</span>';
  }
  function sampleTranscript() {
    return D.transcript.map(function (l) { return "[" + l.time + "] " + mname(l.who) + ": " + l.text; }).join("\n");
  }
  function uploadScreen() {
    if (state.rec.status !== "idle") return recordScreen();
    if (ui.uploadText === null) ui.uploadText = sampleTranscript();
    return '<div class="page-head"><div><div class="crumbs"><a href="#/record">Record transcript</a><span>›</span><span>Upload</span></div><h1>Upload a transcript</h1><p class="sub">' + esc(D.meetings[3].label) + " · " + esc(fmtDate(D.meetings[3].date)) + "</p></div></div>" +
      '<div class="panel upload"><p class="hint">Paste a transcript from another tool, or choose a text file. Each line needs the speaker\'s name, so cards go to the right person.</p>' +
      '<label class="sr-only" for="up-text">Transcript</label><textarea id="up-text" spellcheck="false">' + esc(ui.uploadText) + "</textarea>" +
      '<div class="row"><button type="button" class="btn" data-act="pick-file">' + I.upload + 'Choose a file</button><input id="up-file" class="sr-only" tabindex="-1" aria-hidden="true" type="file" accept=".txt,.vtt,.srt,text/plain" data-act="up-file">' +
      '<span class="spacer" style="flex:1"></span>' + (ui.uploadErr ? '<span class="err" role="alert">' + esc(ui.uploadErr) + "</span>" : "") +
      '<a class="btn" href="#/record">Cancel</a><button class="btn btn-primary" data-act="up-go">Make cards</button></div></div>';
  }

  function startRecording() {
    state.rec = { status: "recording", source: "record", heard: 0, startedAt: Date.now() };
    ui.lastHeard = 0; ui.lastDrafts = 0;
    save();
    runTimer();
    render();
  }
  function runTimer() {
    clearInterval(recTimer);
    recTimer = setInterval(function () {
      if (state.rec.status !== "recording") { clearInterval(recTimer); return; }
      var e = (Date.now() - state.rec.startedAt) / 1000;
      var heard = 0;
      D.transcript.forEach(function (l) { if (l.at <= e) heard = l.id; });
      var nodes = document.querySelectorAll("[data-rec-clock]");
      for (var i = 0; i < nodes.length; i++) nodes[i].textContent = meetingClock();
      if (heard !== state.rec.heard) {
        state.rec.heard = heard;
        // Only the record screen changes; elsewhere just the clock text updates, so typing is never lost.
        if (route().name === "record") renderKeepScroll();
      }
      if (e >= D.meetingEndAt + 1.5 && route().name === "record") {
        // Meeting over: nudge towards Stop without stopping by itself.
        var stop = document.querySelector('[data-act="rec-stop"]');
        if (stop && !stop.classList.contains("ready")) { stop.classList.add("ready"); }
      }
    }, 150);
  }
  function stopRecording(source) {
    clearInterval(recTimer);
    if (source === "upload") state.rec = { status: "making", source: "upload", heard: D.transcript.length };
    else { state.rec.status = "making"; }
    render();
    setTimeout(function () {
      var at = tick();
      readyDrafts().forEach(function (d) {
        var c = {
          id: d.id, title: d.title, desc: d.desc, due: d.due, priority: d.priority, stage: "todo",
          owner: d.owner, draftOwner: d.owner, meeting: 3, fromMeeting: true, status: "draft",
          suggested: { priority: d.priority, reason: d.reason },
          quote: d.lines.map(function (id) { var l = lineById(id); return { who: l.who, time: l.time, text: l.text }; })
        };
        c.versions = [{ n: 1, at: at, by: null, fields: pick(c), note: "Drafted from " + D.meetings[3].label }];
        c.history = [{ at: at, text: "Drafted from " + D.meetings[3].label }];
        state.cards.push(c);
      });
      state.rec.status = "done";
      save();
      render();
    }, 1600);
  }

  /* ---------------- screen 3: your cards ---------------- */
  function quoteBlock(c) {
    return '<div class="quote-label">Where it came from: ' + esc(D.meetings[c.meeting].label) + "</div>" +
      '<div class="quote">' + c.quote.map(function (q) {
        return '<div class="q"><time>' + esc(q.time) + "</time><b>" + esc(mname(q.who)) + ":</b><span>“" + esc(q.text) + "”</span></div>";
      }).join("") + "</div>";
  }
  function cardsScreen() {
    var list = myDrafts();
    var head = '<div class="page-head"><div><h1>Cards from today\'s meeting</h1><p class="sub">' +
      (list.length ? esc(D.meetings[3].label) + " · " + esc(fmtDate(D.meetings[3].date)) + " · " + list.length + " assigned to you, " + esc(mname(state.viewer)) : "Assigned to you, " + esc(mname(state.viewer))) +
      "</p></div></div>";
    if (!list.length) {
      var anyMeeting = state.rec.status === "done";
      return head + '<div class="panel empty"><div class="ic">' + (anyMeeting ? I.check(28) : I.inbox) + "</div>" +
        (anyMeeting
          ? "<h2>You're all caught up</h2><p>Nothing from the last meeting is waiting for you. Your confirmed cards are on the board.</p><a class=\"btn btn-primary\" href=\"#/board\">Go to the board</a>"
          : "<h2>No cards waiting for you</h2><p>When a meeting is recorded, the cards assigned to you show up here for you to confirm.</p><a class=\"btn btn-primary\" href=\"#/record\">" + I.mic(18) + "Record transcript</a>") +
        "</div>";
    }
    var editIdx = -1;
    list.forEach(function (c, i) { if (ui.editing === c.id) editIdx = i; });
    return head + '<div class="confirm-grid">' + list.map(function (c, i) {
      // Cards in a row share a height so the buttons line up, unless the row holds an open editor.
      var partnerEditing = editIdx >= 0 && editIdx !== i && Math.floor(editIdx / 2) === Math.floor(i / 2);
      return ui.editing === c.id ? draftEditor(c) : confirmCard(c, partnerEditing);
    }).join("") + "</div>";
  }
  function confirmCard(c, alone) {
    return '<article class="panel confirm' + (alone ? " alone" : "") + '" data-card="' + esc(c.id) + '">' +
      '<div class="confirm-top"><span class="chip draft">Draft</span><span>' + esc(D.meetings[c.meeting].label) + " · " + esc(fmtDate(D.meetings[c.meeting].date)) + "</span></div>" +
      "<h2>" + esc(c.title) + "</h2>" +
      owner(c.owner, "lg") +
      '<dl class="facts"><dt>Priority</dt><dd>' + pchip(c.priority) + (c.suggested ? '<span class="reason">Suggested: ' + esc(c.suggested.reason) + "</span>" : "") + "</dd>" +
      "<dt>Due</dt><dd><b>" + esc(fmtDate(c.due)) + "</b></dd></dl>" +
      quoteBlock(c) +
      '<div class="ask"><p>Assigned to you from this meeting. Will you do it?</p><div class="btns">' +
      '<button class="btn btn-primary" data-act="yes" data-id="' + esc(c.id) + '">' + I.check(18) + "Yes</button>" +
      '<button class="btn" data-act="edit-draft" data-id="' + esc(c.id) + '">' + I.edit + "Edit</button>" +
      '<button class="btn" data-act="follow" data-id="' + esc(c.id) + '">Follow up</button>' +
      "</div></div></article>";
  }
  function fieldsForm(c, opts) {
    var stageOpts = ["todo", "doing"].concat(c.stage === "done" ? ["done"] : []);
    return '<div class="form">' +
      '<div class="field"><label for="f-title">Title</label><input id="f-title" name="title" value="' + esc(c.title) + '"></div>' +
      '<div class="two"><div class="field"><label for="f-due">Due</label><input id="f-due" name="due" type="date" value="' + esc(c.due || "") + '"></div>' +
      '<div class="field"><label for="f-pri">Priority</label><select id="f-pri" name="priority">' + PRIORITIES.map(function (p) {
        return "<option" + (p === c.priority ? " selected" : "") + ">" + p + "</option>";
      }).join("") + "</select>" + (c.suggested ? '<div class="help">Suggested ' + esc(c.suggested.priority) + ": " + esc(c.suggested.reason) + "</div>" : "") + "</div></div>" +
      (opts && opts.stage ? '<div class="field"><label for="f-stage">Stage</label><select id="f-stage" name="stage">' + stageOpts.map(function (s) {
        return '<option value="' + s + '"' + (s === c.stage ? " selected" : "") + ">" + STAGES[s] + "</option>";
      }).join("") + "</select></div>" : "") +
      '<div class="field"><label for="f-desc">Description</label><textarea id="f-desc" name="desc" rows="3">' + esc(c.desc) + "</textarea></div>" +
      "</div>";
  }
  function deleteZone(c) {
    return '<div class="danger-zone"><p>Drafted by mistake, such as a joke turned into a task?</p><button class="btn btn-danger" data-act="ask-delete" data-id="' + esc(c.id) + '">Delete card</button></div>';
  }
  function draftEditor(c) {
    return '<article class="panel confirm" data-card="' + esc(c.id) + '">' +
      '<div class="confirm-top"><span class="chip draft">Draft</span><span>Editing · ' + esc(D.meetings[c.meeting].label) + "</span></div>" +
      "<h2>Edit card</h2>" +
      '<form data-form="draft" data-id="' + esc(c.id) + '">' + fieldsForm(c) +
      quoteBlock(c) +
      '<div class="ask"><div class="form-actions"><button type="submit" class="btn btn-primary">' + I.check(18) + 'Save and confirm</button><button type="button" class="btn" data-act="cancel-edit">Cancel</button></div></div></form>' +
      deleteZone(c) + "</article>";
  }

  /* ---------------- screen 4: card ---------------- */
  function cardScreen(id, sub) {
    var c = cardById(id);
    if (!c || c.status === "deleted" || c.status === "draft") {
      return '<div class="page-head"><div><div class="crumbs"><a href="#/board">Board</a></div><h1>Card</h1></div></div><div class="panel empty"><div class="ic">' + I.inbox + "</div><h2>This card is not on the board</h2><p>It may have been deleted, or it is still waiting for its owner to confirm it.</p><a class=\"btn btn-primary\" href=\"#/board\">Go to the board</a></div>";
    }
    var isOwner = c.status === "confirmed" && c.owner === state.viewer;
    if (sub === "edit" && isOwner) return cardEditor(c);
    var crumbs = '<div class="crumbs"><a href="#/board">Board</a><span>›</span><span>' + esc(STAGES[c.stage]) + "</span></div>";
    var head = '<div class="page-head"><div>' + crumbs + "<h1>Card</h1></div>" +
      (isOwner ? '<a class="btn btn-primary" href="#/card/' + esc(c.id) + '/edit">' + I.edit + "Edit</a>" : "") + "</div>";
    var hist = c.history.slice().reverse().map(function (h) {
      return "<li><time>" + esc(fmtStamp(h.at)) + "</time>" + esc(h.text) + "</li>";
    }).join("");
    var ownerRow = c.status === "needs-owner"
      ? '<div class="v"><span class="chip needs">Needs an owner</span></div><div class="reason" style="margin-top:6px">Followed up by ' + esc(mname(c.followedBy)) + "</div>"
      : '<div class="v">' + owner(c.owner, "lg") + "</div>";
    var pr = pchip(c.priority);
    var sugg = c.suggested && c.suggested.priority !== c.priority ? '<span class="reason">Suggested ' + esc(c.suggested.priority) + "</span>" : "";
    return head + '<div class="card-layout">' +
      '<div class="panel card-main">' +
      '<section><h2 style="font:600 24px/1.3 var(--head);margin:0 0 10px">' + esc(c.title) + "</h2><p>" + esc(c.desc) + "</p></section>" +
      "<section>" + quoteBlock(c).replace('class="quote-label"', 'class="section-label"') + "</section>" +
      '<section><div class="section-label">This card\'s history</div><ol class="timeline">' + hist + "</ol></section>" +
      "</div>" +
      '<aside class="panel card-side">' +
      '<div class="side-row"><div class="k">Owner</div>' + ownerRow + "</div>" +
      '<div class="side-row"><div class="k">Priority</div><div class="v">' + pr + sugg + "</div></div>" +
      '<div class="side-row"><div class="k">Due</div><div class="v"><b>' + esc(fmtDate(c.due)) + "</b></div></div>" +
      '<div class="side-row"><div class="k">Stage</div><div class="v">' + esc(STAGES[c.stage]) + "</div></div>" +
      '<div class="side-row"><div class="k">From</div><div class="v">' + esc(D.meetings[c.meeting].label) + " · " + esc(fmtDate(D.meetings[c.meeting].date)) + "</div></div>" +
      "</aside></div>";
  }
  function diffText(prev, next) {
    var out = [];
    if (prev.title !== next.title) out.push("title changed");
    if (prev.due !== next.due) out.push("due " + fmtDate(prev.due) + " → " + fmtDate(next.due));
    if (prev.priority !== next.priority) out.push("priority " + prev.priority + " → " + next.priority);
    if (prev.stage !== next.stage) out.push(STAGES[prev.stage] + " → " + STAGES[next.stage]);
    if (prev.desc !== next.desc) out.push("description changed");
    return out.join(", ");
  }
  function cardEditor(c) {
    var vs = c.versions.slice().reverse().map(function (v, i) {
      var prev = c.versions[v.n - 2];
      var what = prev ? (v.note || diffText(prev.fields, v.fields)) : v.note;
      var current = i === 0;
      return '<li class="version"><div class="vt"><span class="vn">v' + v.n + '</span><span class="w">' + esc(fmtStamp(v.at)) + (v.by ? " · " + esc(mname(v.by)) : "") + "</span>" +
        (current ? '<span class="now">Current</span>' : '<button class="btn" data-act="restore" data-id="' + esc(c.id) + '" data-n="' + v.n + '">Restore</button>') +
        '</div><div class="vb"><div class="d">' + esc(what) + '</div><div class="w">' + esc(v.fields.priority) + " · " + esc(dueText(v.fields.due)) + " · " + esc(STAGES[v.fields.stage]) + "</div></div></li>";
    }).join("");
    return '<div class="page-head"><div><div class="crumbs"><a href="#/board">Board</a><span>›</span><a href="#/card/' + esc(c.id) + '">' + esc(c.title) + "</a><span>›</span><span>Edit</span></div><h1>Edit card</h1></div></div>" +
      '<div class="card-layout">' +
      '<div class="panel card-main"><form data-form="card" data-id="' + esc(c.id) + '">' + fieldsForm(c, { stage: true }) +
      '<div class="form-actions" style="margin-top:18px"><button type="submit" class="btn btn-primary">Save changes</button><a class="btn" href="#/card/' + esc(c.id) + '">Cancel</a></div></form>' +
      deleteZone(c) + "</div>" +
      '<aside class="panel card-side"><div class="section-label">Past versions</div><ol class="versions">' + vs + "</ol></aside>" +
      "</div>";
  }

  /* ---------------- actions ---------------- */
  function readForm(form) {
    var o = {};
    ["title", "due", "priority", "stage", "desc"].forEach(function (k) {
      var el = form.elements[k];
      if (el) o[k] = k === "title" || k === "desc" ? el.value.trim() : el.value;
    });
    return o;
  }
  function applyEdit(c, vals, by) {
    var before = pick(c);
    FIELDS.forEach(function (f) {
      if (vals[f] === undefined) return;
      if (f === "due") c.due = vals.due || null; // an empty date means no due date
      else if (f === "desc" || vals[f] !== "") c[f] = vals[f];
    });
    var after = pick(c);
    var d = diffText(before, after);
    if (!d) return false;
    var at = tick();
    c.versions.push({ n: c.versions.length + 1, at: at, by: by, fields: after, note: "" });
    c.history.push({ at: at, text: "Edited by " + mname(by) + ": " + d });
    return true;
  }
  function confirmDraft(c) {
    var at = tick();
    c.status = "confirmed";
    c.history.push({ at: at, text: "Confirmed by " + mname(c.owner) });
    c.versions[c.versions.length - 1].confirmed = true;
  }

  var toastTimer = null;
  function toast(html) {
    var t = document.getElementById("toast");
    t.innerHTML = html;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 4200);
  }

  function leaveThen(id, fn) {
    var el = document.querySelector('[data-card="' + id + '"]');
    if (el && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("leaving");
      setTimeout(fn, 330);
    } else fn();
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act]");
    if (!t) {
      if (ui.menu && !ev.target.closest(".viewer")) { ui.menu = false; render(); }
      if (ui.dialog && ev.target.classList.contains("scrim")) { ui.dialog = null; render(); }
      return;
    }
    var act = t.getAttribute("data-act"), id = t.getAttribute("data-id");
    var c = id ? cardById(id) : null;
    switch (act) {
      case "menu": ui.menu = !ui.menu; render(); if (ui.menu) restoreFocus('.menu button[aria-checked="true"]'); break;
      case "viewer":
        state.viewer = id; ui.menu = false; ui.editing = null; save();
        // Someone else's edit page is not theirs to see (Q13).
        var r = route();
        if (r.name === "card" && r.sub === "edit") go("#/card/" + r.id); else render();
        toast("Now viewing as " + esc(mname(id)));
        break;
      case "ask-reset":
        ui.menu = false; ui.dialogReturn = '[data-act="menu"]';
        ui.dialog = { kind: "reset" };
        render();
        break;
      case "do-reset":
        clearInterval(recTimer);
        try { window.localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
        state = freshState(); ui.dialog = null; ui.editing = null; ui.uploadText = null; ui.uploadErr = "";
        save(); go("#/board"); toast("Demo reset. Meeting 3 has not been recorded yet.");
        break;
      case "close-dialog": ui.dialog = null; render(); restoreFocus(ui.dialogReturn); break;
      case "rec-start": startRecording(); break;
      case "rec-stop": stopRecording("record"); break;
      case "pick-file": var fi = document.getElementById("up-file"); if (fi) fi.click(); break;
      case "up-go":
        var ta = document.getElementById("up-text");
        ui.uploadText = ta ? ta.value : "";
        if (!ui.uploadText.trim()) { ui.uploadErr = "Paste a transcript or choose a file first."; render(); break; }
        ui.uploadErr = "";
        location.replace("#/record");
        stopRecording("upload");
        break;
      case "yes":
        if (!c || c.status !== "draft" || ui.busy[id]) break;
        ui.busy[id] = 1;
        leaveThen(id, function () {
          delete ui.busy[id];
          confirmDraft(c); save(); ui.flash = c.id; render();
          toast("On the board: " + esc(c.title) + ' <a href="#/card/' + esc(c.id) + '">View card</a>');
        });
        break;
      case "edit-draft": ui.editing = id; render(); var f = document.getElementById("f-title"); if (f) f.focus(); break;
      case "cancel-edit": ui.editing = null; render(); break;
      case "follow":
        if (!c || c.status !== "draft" || ui.busy[id]) break;
        ui.busy[id] = 1;
        leaveThen(id, function () {
          delete ui.busy[id];
          var at = tick();
          c.status = "needs-owner"; c.followedBy = state.viewer; c.owner = null;
          c.history.push({ at: at, text: "Followed up by " + mname(state.viewer) + ": on the board as Needs an owner" });
          save(); ui.flash = c.id; render();
          toast("On the board as Needs an owner: " + esc(c.title));
        });
        break;
      case "ask-delete": ui.dialog = { kind: "delete", id: id }; ui.dialogReturn = '[data-act="ask-delete"][data-id="' + id + '"]'; render(); break;
      case "do-delete":
        var dc = cardById(ui.dialog.id);
        var at = tick();
        dc.status = "deleted";
        dc.history.push({ at: at, text: "Deleted by " + mname(state.viewer) });
        ui.dialog = null; ui.editing = null; save();
        toast("Deleted: " + esc(dc.title));
        if (route().name === "card") go("#/board"); else render();
        break;
      case "restore":
        var n = +t.getAttribute("data-n");
        var v = c.versions[n - 1];
        var before = pick(c);
        FIELDS.forEach(function (fk) { c[fk] = v.fields[fk]; });
        var d = diffText(before, pick(c));
        if (!d) { toast("Version " + n + " is the same as the current card."); break; }
        var at2 = tick();
        c.versions.push({ n: c.versions.length + 1, at: at2, by: state.viewer, fields: pick(c), note: "Restored version " + n });
        c.history.push({ at: at2, text: "Version " + n + " restored by " + mname(state.viewer) + ": " + d });
        save(); render();
        toast("Restored version " + n);
        break;
    }
  });

  document.addEventListener("submit", function (ev) {
    var form = ev.target;
    var kind = form.getAttribute("data-form");
    if (!kind) return;
    ev.preventDefault();
    var c = cardById(form.getAttribute("data-id"));
    var vals = readForm(form);
    if (!vals.title) { toast("A card needs a title."); return; }
    if (kind === "draft") {
      applyEdit(c, vals, state.viewer);
      ui.editing = null;
      confirmDraft(c);
      save(); ui.flash = c.id; render();
      toast("Saved and on the board: " + esc(c.title) + ' <a href="#/card/' + esc(c.id) + '">View card</a>');
    } else {
      var changed = applyEdit(c, vals, state.viewer);
      save();
      go("#/card/" + c.id);
      toast(changed ? "Saved. The old version is kept under Edit." : "No changes to save.");
    }
  });

  document.addEventListener("change", function (ev) {
    if (ev.target.getAttribute("data-act") !== "up-file") return;
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { ui.uploadText = String(reader.result || ""); ui.uploadErr = ""; render(); };
    reader.readAsText(file);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      if (ui.dialog) { ui.dialog = null; render(); restoreFocus(ui.dialogReturn); }
      else if (ui.menu) { ui.menu = false; render(); restoreFocus('[data-act="menu"]'); }
      else if (ui.editing) { var eid = ui.editing; ui.editing = null; render(); restoreFocus('[data-act="edit-draft"][data-id="' + eid + '"]'); }
    }
    if (ev.key === "Tab" && ui.dialog) {
      // Keep Tab inside the open dialog.
      var f = document.querySelectorAll(".dialog button");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      else if (!ev.target.closest(".dialog")) { ev.preventDefault(); first.focus(); }
    }
  });
  function restoreFocus(sel) { if (!sel) return; var el = document.querySelector(sel); if (el) el.focus(); }
  // Describe the focused element so it can be focused again after a redraw.
  function focusKey() {
    var a = document.activeElement;
    if (!a || a === document.body) return null;
    if (a.id) return "#" + a.id;
    var act = a.getAttribute("data-act"), id = a.getAttribute("data-id");
    if (act) return '[data-act="' + act + '"]' + (id ? '[data-id="' + id + '"]' : "");
    var href = a.getAttribute("href");
    if (href) return 'a[href="' + href + '"]';
    return null;
  }

  /* ---------------- dialog ---------------- */
  function dialog() {
    if (!ui.dialog) return "";
    if (ui.dialog.kind === "reset") {
      return '<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">Reset the demo?</h2><p>The board goes back to how it was before Meeting 3, so the next tester starts from the same place.</p><div class="row"><button class="btn" data-act="close-dialog">Cancel</button><button class="btn btn-primary" data-act="do-reset">Reset demo</button></div></div></div>';
    }
    var c = cardById(ui.dialog.id);
    return '<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><h2 id="dlg-t">Delete this card?</h2><p>“' + esc(c.title) + '” will be removed. Use this for cards that should never have been made. If it is a real task that is not yours, use Follow up instead.</p><div class="row"><button class="btn" data-act="close-dialog">Cancel</button><button class="btn btn-danger" data-act="do-delete">Delete card</button></div></div></div>';
  }

  /* ---------------- render ---------------- */
  function render() {
    var keep = focusKey();
    var r = route();
    var body;
    switch (r.name) {
      case "record": body = recordScreen(); break;
      case "upload": body = uploadScreen(); break;
      case "cards": body = cardsScreen(); break;
      case "card": body = cardScreen(r.id, r.sub); break;
      default: body = boardScreen();
    }
    document.getElementById("app").innerHTML = topbar(r) + "<main>" + body + "</main>" + dialog();
    var titles = { record: "Record transcript", upload: "Upload a transcript", cards: "Your cards", card: "Card", board: "Board" };
    document.title = (titles[r.name] || "Board") + " · " + D.product;
    // Highlight a just-confirmed card once the board shows it, then let it go.
    if (ui.flash && r.name === "board") { var fl = ui.flash; setTimeout(function () { if (ui.flash === fl) ui.flash = null; }, 1900); }
    var dlg = document.querySelector(".dialog .btn-primary, .dialog .btn-danger");
    if (dlg) dlg.focus();
    else if (keep) restoreFocus(keep);
  }
  function renderKeepScroll() {
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }

  window.addEventListener("hashchange", function () {
    ui.menu = false; ui.editing = null; ui.uploadErr = "";
    if (route().name !== "upload") ui.uploadText = null;
    render(); window.scrollTo(0, 0);
  });

  state = load();
  save();
  render();
})();
