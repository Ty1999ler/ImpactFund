/* Student Impact Fund by Alumo — shared behavior
   - mobile burger menu
   - language dropdown
   - sticky / hide-on-scroll header (matches the live site's headroom behavior)
   - contact form: validates client-side, then POSTs to /api/contact.php,
     which answers JSON {ok, error, fields} (503 until api/config.php exists
     on the server) — per-field errors land inline on the matching inputs
   - scheduled content: the submission rounds from /api/schedule.php
     ([data-opens-at] / [data-closes-at] states, [data-round] dates in the
     text) + the ?preview-at= site preview, the pinned before./open./closed.
     preview copies, and their banner
*/
(function () {
  "use strict";

  var header = document.querySelector(".site-header");

  /* ---- Mobile burger menu ---- */
  var burger = document.querySelector(".hamburger-menu-toggle-btn");
  if (burger && header) {
    burger.addEventListener("click", function () {
      burger.classList.toggle("open");
      header.classList.toggle("show");
      document.body.style.overflow = header.classList.contains("show") ? "hidden" : "";
    });
    // Close the menu when a nav link is chosen (anchor links on the same page)
    header.querySelectorAll(".nav-menu a").forEach(function (link) {
      link.addEventListener("click", function () {
        burger.classList.remove("open");
        header.classList.remove("show");
        document.body.style.overflow = "";
      });
    });
  }

  /* ---- Language dropdown ---- */
  var langSwitcher = document.querySelector(".lang-switcher");
  if (langSwitcher) {
    var toggle = langSwitcher.querySelector(".lang-current");
    if (toggle) {
      toggle.addEventListener("click", function (e) {
        e.stopPropagation();
        langSwitcher.classList.toggle("is-open");
      });
    }
    document.addEventListener("click", function (e) {
      if (!langSwitcher.contains(e.target)) {
        langSwitcher.classList.remove("is-open");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") langSwitcher.classList.remove("is-open");
    });
  }

  /* ---- Sticky header (headroom-style) ---- */
  if (header) {
    var lastY = window.scrollY;
    var onScroll = function () {
      var y = window.scrollY;
      if (y > 10) {
        header.classList.add("sticky-header");
      } else {
        header.classList.remove("sticky-header");
      }
      if (y > lastY && y > 120 && !header.classList.contains("show")) {
        header.classList.add("is-unpinned");
        header.classList.remove("is-pinned");
      } else {
        header.classList.add("is-pinned");
        header.classList.remove("is-unpinned");
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---- Contact form → POST /api/contact.php (PHP handler, see PLANS.md) ---- */
  document.querySelectorAll('form[data-handler="email"]').forEach(function (form) {
    var fr = (document.documentElement.lang || "").toLowerCase().indexOf("fr") === 0;
    var MSG = {
      sending: fr ? "Envoi en cours…" : "Sending…",
      ok: fr ? "Merci ! Votre message a bien été envoyé." : "Thank you! Your message has been sent.",
      fail: fr ? "Le message n'a pas pu être envoyé. Veuillez réessayer plus tard."
               : "The message could not be sent. Please try again later.",
      required: fr ? "Ce champ est obligatoire." : "This field is required.",
      invalidEmail: fr ? "Veuillez entrer une adresse courriel valide."
                       : "Please enter a valid email address."
    };
    var status = document.createElement("p");
    status.className = "form-status";
    status.hidden = true;
    status.setAttribute("role", "status");
    form.appendChild(status);

    /* Inline field errors — same pattern as the apply form. The note is
       styled inline because the shared stylesheet only carries the
       aria-invalid red border for contact forms. */
    function fieldWrap(el) { return el.closest(".form-field") || el.parentElement; }
    function setFieldError(el, message) {
      el.setAttribute("aria-invalid", "true");
      var wrap = fieldWrap(el);
      var note = wrap.querySelector(".field-error");
      if (!note) {
        note = document.createElement("p");
        note.className = "field-error";
        note.style.color = "#b3261e";
        note.style.fontSize = "0.875rem";
        note.style.margin = "4px 0 0";
        wrap.appendChild(note);
      }
      note.textContent = message;
    }
    function clearFieldError(el) {
      el.removeAttribute("aria-invalid");
      var wrap = fieldWrap(el);
      if (!wrap) return;
      var note = wrap.querySelector(".field-error");
      if (note) note.parentNode.removeChild(note);
    }
    function fields() {
      return Array.prototype.filter.call(
        form.querySelectorAll("input, textarea"),
        function (el) { return !el.closest(".hp-field"); }
      );
    }
    /* Correcting a field clears its error right away (it used to stay red
       even after being fixed). */
    form.addEventListener("input", function (e) {
      if (e.target.matches("input, textarea")) clearFieldError(e.target);
    });
    form.addEventListener("change", function (e) {
      if (e.target.matches("input, textarea")) clearFieldError(e.target);
    });

    /* Client-side validation: required fields + email shape, with inline
       messages — nothing is sent until the form passes. */
    function validate() {
      var invalid = [];
      fields().forEach(function (el) {
        clearFieldError(el);
        if (el.required && el.value.trim() === "") {
          setFieldError(el, MSG.required);
          invalid.push(el);
        } else if (el.type === "email" && el.value.trim() !== "" && !el.checkValidity()) {
          setFieldError(el, MSG.invalidEmail);
          invalid.push(el);
        }
      });
      if (invalid.length) invalid[0].focus();
      return !invalid.length;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var hp = form.querySelector('input[name="website"]');
      if (hp && hp.value) return; /* spam trap — silently drop */
      if (!validate()) { status.hidden = true; return; }
      var btn = form.querySelector('[type="submit"]');
      if (btn) btn.disabled = true;
      status.hidden = false;
      status.textContent = MSG.sending;
      status.classList.remove("is-error");

      fetch("/api/contact.php", { method: "POST", body: new FormData(form) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok) {
            fields().forEach(clearFieldError);
            form.reset();
            status.textContent = MSG.ok;
          } else {
            if (res.j && res.j.fields) {
              Object.keys(res.j.fields).forEach(function (n) {
                var el = form.querySelector('[name="' + n + '"]');
                if (!el) return;
                /* api/contact.php answers in English — localize its two
                   known field errors. */
                setFieldError(el, res.j.fields[n] === "Invalid email"
                  ? MSG.invalidEmail : MSG.required);
              });
            }
            status.textContent = (res.j && res.j.error) || MSG.fail;
            status.classList.add("is-error");
          }
        })
        .catch(function () {
          status.textContent = MSG.fail;
          status.classList.add("is-error");
        })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  });

  /* ---- Scheduled content (the submission rounds) ----
     ONE list of rounds drives everything scheduled on the site (Dec 2026):
     which state each page shows — before a round, open, closed — and every
     date written in the text. The list is the server's (api/schedule.php:
     'rounds' in api/config.php, else the list committed in api/_lib.php), so
     a date is changed in one spot and the pages follow.

     What the pages carry, and what happens to it:
     - data-opens-at / data-closes-at: ISO dates WITH an offset
       ("2027-03-01T23:59:59-05:00"), the window [opens-at, closes-at) of the
       round the release was built with. An element carrying both either
         - holds an .apply-form-closed and an .apply-form-open child: the open
           one shows inside the window, the closed one outside it; or
         - is shown/hidden itself (author it with `hidden`): shown inside the
           window, or, with data-show-when="closed", only OUTSIDE it.
     - data-round="…": a piece of text written from the rounds —
         "current"      the dates of the round that is open (or, with none
                        open, the next one): "January 4 to March 1, 2027";
         "next"         the dates of the next round to open, or "to be
                        announced" when the list has none;
         "next-opens"   the day the next round opens: "January 4, 2027"
                        (left alone when there is none — put it inside a
                        data-round-needs="next" element, which is then hidden);
         "pill-closed"  the hero pill's line while submissions are closed;
         "list"         the home card's lines, one per round still running
                        or to come.
       data-round-form="title" starts the French range with a capital ("Du 4
       janvier…"). data-round-needs="next" hides its element when no round is
       still to come.

     Two passes, same code:
     1. at once, from the page's own dates (one round: the one it was built
        with) — so the page is right without the server, and nothing flashes
        while the list is on its way;
     2. when api/schedule.php answers, from its list: the dates on the
        elements and the text are brought into line with it, and the states
        are worked out again. The same list as the page's own changes
        nothing. No answer (or a bad one) leaves pass 1 standing.
     A date that is present but does not parse (or has no offset) leaves its
     element exactly as authored — never new Date(null), which is 1970.
     Worked out on page load ON PURPOSE, no timer: flipping an open tab at the
     deadline would take a half-filled form away from someone api/apply.php
     would still accept during its grace window.
     Previews are visual only (api/apply.php gates on the rounds itself and
     never sees these):
     - ?preview-form=1 forces the open state (this page only);
     - ?preview-at=2027-03-02T09:00:00-05:00 renders the site as at that
       moment and STICKS for the tab (sessionStorage), so one link can be
       clicked around; a banner says so and links to ?preview-at=off, which
       ends it. A value that does not parse is ignored. Given twice, the
       LAST one wins (so a hand-appended value or "off" takes effect).
       Honoured on PREVIEW_HOSTS only: on production a shared link would
       show real visitors a closed site on every page they click to, with
       the consent banner covering the only sign that it is a preview;
     - before.alumoimpact.ca / open.alumoimpact.ca / closed.alumoimpact.ca
       always show the site before the round / the round open / the round
       closed (the pinned preview copies, below). */
  var ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/;
  function parseIso(value) {
    if (typeof value !== "string" || !ISO_WITH_OFFSET.test(value)) return null;
    var d = new Date(value);
    return isNaN(d) ? null : d;
  }
  /* "2027-01-04" -> {y, m, d}, or null. A calendar day, no clock. */
  function parseDay(value) {
    var m = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
    if (!m) return null;
    var day = { y: parseInt(m[1], 10), m: parseInt(m[2], 10), d: parseInt(m[3], 10) };
    return day.m >= 1 && day.m <= 12 && day.d >= 1 && day.d <= 31 ? day : null;
  }

  var PREVIEW_KEY = "sifPreviewAt";
  var PREVIEW_HOSTS = ["staging.alumoimpact.ca", "before.alumoimpact.ca",
    "open.alumoimpact.ca", "closed.alumoimpact.ca", "impactfund.wareham.stream",
    "localhost", "127.0.0.1"];
  /* Without a leading "www.": cPanel gives each subdomain a www. alias, and
     www.closed.alumoimpact.ca must not quietly look like production.
     www.alumoimpact.ca becomes alumoimpact.ca, which is in neither list. */
  var schedHost = window.location.hostname.replace(/^www\./, "");
  var schedQuery = window.location.search;
  var store = null;
  try { store = window.sessionStorage; } catch (e) { /* storage blocked: preview lasts one page */ }
  /* Split rather than regex the query: the last preview-at= wins, and the
     exit link (keptQuery) drops every copy of it. The pinned copies' link
     to staging (plainQuery) drops preview-form= as well. */
  var previewParam = null;
  var keptQuery = [];
  var plainQuery = [];
  schedQuery.replace(/^\?/, "").split("&").forEach(function (part) {
    if (part.indexOf("preview-at=") === 0) {
      previewParam = part.slice("preview-at=".length);
    } else if (part) {
      keptQuery.push(part);
      if (part.indexOf("preview-form=") !== 0) plainQuery.push(part);
    }
  });
  var previewRaw = null;
  if (previewParam !== null) {
    try { previewRaw = decodeURIComponent(previewParam); } catch (e) { /* bad %-sequence: ignore */ }
  }
  if (previewRaw === "off" || PREVIEW_HOSTS.indexOf(schedHost) === -1) {
    previewRaw = null;
    try { if (store) store.removeItem(PREVIEW_KEY); } catch (e) { /* ignore */ }
  } else if (parseIso(previewRaw)) {
    try { if (store) store.setItem(PREVIEW_KEY, previewRaw); } catch (e) { /* ignore */ }
  } else {
    /* No (usable) value in the URL: carry on with the tab's stored one. */
    previewRaw = null;
    try { if (store) previewRaw = store.getItem(PREVIEW_KEY); } catch (e) { /* ignore */ }
  }
  var previewAt = parseIso(previewRaw);
  var realNow = new Date();
  var forceOpen = /[?&]preview-form=1/.test(schedQuery);
  var schedFr = (document.documentElement.lang || "").toLowerCase().indexOf("fr") === 0;

  /* ---- Pinned preview copies ----
     before.alumoimpact.ca, open.alumoimpact.ca and closed.alumoimpact.ca are
     cPanel subdomains on staging's own document root: the same files as
     staging, and the host name alone picks the view, so a plain link (no
     parameter to lose on the way) shows each state on any day:
     - before.: the site just before the round opens — the real clock until
       then, the last second before its opening after that;
     - open.: the round open — the real clock while it is open, its first
       moment before that, its last second after it has closed;
     - closed.: the site as from the close moment (the real clock once that
       has passed).
     The moments are those of the round the real clock picks from the list
     (the one open, else the next to open, else the last one). So nothing
     here needs editing from one round to the next. A page with nothing
     scheduled (the legal pages) only gets the banner, undated.
     A ?preview-at= (in the URL or stored for the tab) wins over the pin, and
     its exit link comes back to it; ?preview-form=1 still forces open (and
     then gets the open copy's banner, even on before. and closed.).
     Visual only, like the previews: a form sent from the open copy goes to
     staging's api/apply.php, which gates on staging's own rounds (and marks
     it [TEST], like everything sent from staging). */
  var PINNED_VIEWS = { "before.alumoimpact.ca": "before", "open.alumoimpact.ca": "open",
    "closed.alumoimpact.ca": "closed" };
  var pinnedView = null;
  if (!previewAt && Object.prototype.hasOwnProperty.call(PINNED_VIEWS, schedHost)) {
    pinnedView = PINNED_VIEWS[schedHost];
  }

  /* ---- Dates as text ----
     Written from the Eastern CALENDAR days the server sends (opens_on /
     closes_on), so no time-zone arithmetic happens in the browser.
     French spacing: these strings go in via text nodes, where an HTML entity
     would print literally, so no-break spaces are written as \u00A0 escapes. */
  var MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];
  var MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet",
    "août", "septembre", "octobre", "novembre", "décembre"];
  function dayText(day, withYear) {
    if (schedFr) {
      return day.d + (day.d === 1 ? "er" : "") + " " + MONTHS_FR[day.m - 1] + (withYear ? " " + day.y : "");
    }
    return MONTHS_EN[day.m - 1] + " " + day.d + (withYear ? ", " + day.y : "");
  }
  /* "January 4 to March 1, 2027" / "du 4 janvier au 1er mars 2027"; the year
     is said twice only when the round runs over New Year. */
  function rangeText(round, title) {
    var sameYear = round.opensOn.y === round.closesOn.y;
    if (schedFr) {
      return (title ? "Du " : "du ") + dayText(round.opensOn, !sameYear) + " au " + dayText(round.closesOn, true);
    }
    return dayText(round.opensOn, !sameYear) + " to " + dayText(round.closesOn, true);
  }
  function setText(el, text) {
    /* Untouched when it already says so: the authored markup (a <sup> in
       "1er", say) stays as it is. */
    if (el.textContent !== text) el.textContent = text;
  }

  /* A usable round from the server's JSON (or the page's own dates), or null. */
  function makeRound(name, nameFr, opensRaw, closesRaw, opensOn, closesOn) {
    var opens = parseIso(opensRaw);
    var closes = parseIso(closesRaw);
    var from = parseDay(opensOn);
    var to = parseDay(closesOn);
    if (!opens || !closes || !from || !to || opens >= closes) return null;
    return { name: typeof name === "string" ? name : "",
             nameFr: typeof nameFr === "string" && nameFr ? nameFr : (typeof name === "string" ? name : ""),
             opens: opens, closes: closes, opensRaw: opensRaw, closesRaw: closesRaw,
             opensOn: from, closesOn: to };
  }

  var scheduled = document.querySelectorAll("[data-opens-at], [data-closes-at]");
  var roundTexts = document.querySelectorAll("[data-round], [data-round-needs]");

  /* The page's own round: the first element carrying both dates, both
     parsing. Its calendar days are the dates' own first ten characters (they
     are written with the Eastern offset). It has no name: the page's text
     already says what it should until the server's list arrives. */
  function pageRounds() {
    var bounded = document.querySelectorAll("[data-opens-at][data-closes-at]");
    for (var k = 0; k < bounded.length; k++) {
      var o = bounded[k].getAttribute("data-opens-at");
      var c = bounded[k].getAttribute("data-closes-at");
      var round = makeRound("", "", o, c, o.slice(0, 10), c.slice(0, 10));
      if (round) return [round];
    }
    return null;
  }

  var schedBanner = null;   /* {el, text, link} once a banner is up */

  /* Everything scheduled, from one list of rounds (oldest first; [] = no
     round at all, everything closed). fromServer: the list is the server's,
     so the elements' dates are set from it and the home card's lines are
     written; the page's own list (pass 1) leaves both as authored. */
  function renderSchedule(rounds, fromServer) {
    function openAt(t) {
      for (var i = 0; i < rounds.length; i++) {
        if (t >= rounds[i].opens && t < rounds[i].closes) return rounds[i];
      }
      return null;
    }
    function nextAfter(t) {
      for (var i = 0; i < rounds.length; i++) {
        if (rounds[i].opens > t) return rounds[i];
      }
      return null;
    }
    var last = rounds.length ? rounds[rounds.length - 1] : null;

    /* The round whose window the elements carry: by the previewed moment,
       else the real clock. */
    var pickAt = previewAt || realNow;
    var win = openAt(pickAt) || nextAfter(pickAt) || last;

    /* The moment the page is drawn for: the preview's, the pinned copy's, or
       now. */
    var now = pickAt;
    if (pinnedView && win) {
      if (pinnedView === "before") {
        if (realNow >= win.opens) now = new Date(win.opens.getTime() - 1000);
      } else if (pinnedView === "closed") {
        now = realNow >= win.closes ? realNow : win.closes;
      } else if (realNow < win.opens) {
        now = win.opens;
      } else if (realNow >= win.closes) {
        now = new Date(win.closes.getTime() - 1000);
      }
    }

    /* 1. Open or closed. */
    Array.prototype.forEach.call(scheduled, function (el) {
      if (fromServer && win && el.hasAttribute("data-opens-at") && el.hasAttribute("data-closes-at")) {
        el.setAttribute("data-opens-at", win.opensRaw);
        el.setAttribute("data-closes-at", win.closesRaw);
      }
      var opensAt = el.hasAttribute("data-opens-at") ? parseIso(el.getAttribute("data-opens-at")) : undefined;
      var closesAt = el.hasAttribute("data-closes-at") ? parseIso(el.getAttribute("data-closes-at")) : undefined;
      if (opensAt === null || closesAt === null) return;   /* malformed: as authored */
      var isOpen = forceOpen || (!(fromServer && !win) &&
        (!opensAt || now >= opensAt) && (!closesAt || now < closesAt));
      var closed = el.querySelector(".apply-form-closed");
      var open = el.querySelector(".apply-form-open");
      if (closed && open) {
        closed.hidden = isOpen;
        open.hidden = !isOpen;
      } else {
        el.hidden = el.getAttribute("data-show-when") === "closed" ? isOpen : !isOpen;
      }
    });

    /* 2. The dates in the text. */
    var current = openAt(now) || nextAfter(now) || last;   /* for the open cards */
    var next = nextAfter(now);                             /* the next to open */
    Array.prototype.forEach.call(roundTexts, function (el) {
      var needs = el.getAttribute("data-round-needs");
      if (needs === "next") el.hidden = !next;
      var kind = el.getAttribute("data-round");
      var title = el.getAttribute("data-round-form") === "title";
      if (kind === "current") {
        if (current) setText(el, rangeText(current, title));
      } else if (kind === "next") {
        setText(el, next ? rangeText(next, title)
          : schedFr ? (title ? "À venir" : "à venir") : (title ? "To be announced" : "to be announced"));
      } else if (kind === "next-opens") {
        if (next) setText(el, dayText(next.opensOn, true));
      } else if (kind === "pill-closed") {
        setText(el, next
          ? (schedFr ? "Les soumissions ouvrent en " + MONTHS_FR[next.opensOn.m - 1]
                     : "Submissions open in " + MONTHS_EN[next.opensOn.m - 1])
          : (schedFr ? "Les soumissions sont présentement fermées" : "Submissions are currently closed"));
      } else if (kind === "list" && fromServer) {
        /* One line per round still running or to come: "Winter: January 4 to
           March 1, 2027" (the round's name without its year, which the dates
           give). Built from nodes, never from markup: the names come from a
           config file. */
        var lines = rounds.filter(function (r) { return r.closes > now; });
        var wanted = lines.map(function (r) {
          return (schedFr ? r.nameFr : r.name).replace(/\s+\d{4}$/, "") + (schedFr ? "\u00A0: " : ": ") + rangeText(r, false);
        }).join("\n") || (schedFr ? "Les prochaines dates seront annoncées sous peu." : "The next dates will be announced soon.");
        if (el.getAttribute("data-round-written") === wanted) return;
        if (!el.hasAttribute("data-round-written") && el.textContent.replace(/\s+/g, " ").trim() === wanted.replace(/\s+/g, " ")) {
          el.setAttribute("data-round-written", wanted);   /* as authored: leave the markup alone */
          return;
        }
        while (el.firstChild) el.removeChild(el.firstChild);
        if (!lines.length) {
          el.appendChild(document.createTextNode(wanted));
        }
        lines.forEach(function (r, n) {
          if (n) el.appendChild(document.createElement("br"));
          var label = document.createElement("strong");
          label.textContent = (schedFr ? r.nameFr : r.name).replace(/\s+\d{4}$/, "") + (schedFr ? "\u00A0:" : ":");
          el.appendChild(label);
          el.appendChild(document.createTextNode(" " + rangeText(r, false)));
        });
        el.setAttribute("data-round-written", wanted);
      }
    });

    /* 3. The preview banner. */
    if (previewAt) {
      var exitSearch = keptQuery.length ? "?" + keptQuery.join("&") : "";
      showBanner(
        (schedFr ? "Aperçu\u00A0: le site tel qu'il apparaîtra le "
                 : "Preview: the site as it will look on ") +
          (formatPreviewDate(previewAt, schedFr) || previewRaw) + ". ",
        window.location.pathname + exitSearch + (exitSearch ? "&" : "?") +
          "preview-at=off" + window.location.hash,
        schedFr ? "Quitter l'aperçu" : "Exit preview");
    } else if (pinnedView) {
      /* The before copy names the opening moment and the closed copy the close
         moment, as "on {date}" / "le {date}" rather than in parentheses (the
         French date already ends in "(heure de l'Est)"); a page with nothing
         scheduled has no date to name, so that part is left out. A page forced
         open by ?preview-form=1 says open, whichever copy it is on. The link
         goes to the same page on staging, minus the preview parameters. */
      var pinnedOn = function (d, raw) {
        return d ? (schedFr ? " le " : " on ") + (formatPreviewDate(d, schedFr) || raw) : "";
      };
      var bannerView = forceOpen ? "open" : pinnedView;
      var pinnedText;
      if (bannerView === "open") {
        pinnedText = schedFr
          ? "Copie d'aperçu\u00A0: le site tel qu'il apparaît pendant la période de soumission. "
          : "Preview copy: the site as it looks while submissions are open. ";
      } else if (bannerView === "before") {
        pinnedText = schedFr
          ? "Copie d'aperçu\u00A0: le site tel qu'il apparaît avant l'ouverture des soumissions" +
            pinnedOn(win && win.opens, win && win.opensRaw) + ". "
          : "Preview copy: the site as it looks before submissions open" +
            pinnedOn(win && win.opens, win && win.opensRaw) + ". ";
      } else {
        pinnedText = schedFr
          ? "Copie d'aperçu\u00A0: le site tel qu'il apparaîtra après la fermeture des soumissions" +
            pinnedOn(win && win.closes, win && win.closesRaw) + ". "
          : "Preview copy: the site as it will look after submissions close" +
            pinnedOn(win && win.closes, win && win.closesRaw) + ". ";
      }
      showBanner(pinnedText,
        "https://staging.alumoimpact.ca" + window.location.pathname +
          (plainQuery.length ? "?" + plainQuery.join("&") : "") + window.location.hash,
        schedFr ? "Aller au site d'essai" : "Go to staging");
    }
  }

  /* ---- Preview banner (while a ?preview-at= preview is active, and on
     the pinned copies) ----
     Fixed bottom-left so it never covers the header's menu button; z-index
     98, just under the header's 99, so the open mobile menu (language
     switcher included) covers it; the body gets bottom padding the banner's
     height so the end of the footer scrolls clear of it. Styled inline
     because no stylesheet owns it. Its link (exit the preview / go to
     staging) is a real link, so it is reachable by keyboard; the site
     strips focus outlines globally (style.css), so this one draws its own.
     The date is written out in Eastern time; if the browser can't do that,
     the raw value is shown. Called again when the server's rounds arrive:
     the one banner is then reworded, never doubled. */
  function formatPreviewDate(d, fr) {
    var MONTHS = fr ? MONTHS_FR : MONTHS_EN;
    try {
      var p = {};
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Toronto", hour12: false,
        year: "numeric", month: "numeric", day: "numeric",
        hour: "numeric", minute: "numeric"
      }).formatToParts(d).forEach(function (part) { p[part.type] = part.value; });
      var year = parseInt(p.year, 10);
      var month = parseInt(p.month, 10);
      var day = parseInt(p.day, 10);
      var hour = parseInt(p.hour, 10) % 24;   /* some engines say 24 for midnight */
      var minute = parseInt(p.minute, 10);
      if (isNaN(year) || !MONTHS[month - 1] || isNaN(day) || isNaN(hour) || isNaN(minute)) {
        return null;
      }
      minute = (minute < 10 ? "0" : "") + minute;
      if (fr) {
        return day + (day === 1 ? "er" : "") + " " + MONTHS[month - 1] + " " + year +
          " à " + hour + "\u00A0h\u00A0" + minute + " (heure de l'Est)";
      }
      return MONTHS[month - 1] + " " + day + ", " + year + ", " + (hour % 12 || 12) + ":" +
        minute + " " + (hour < 12 ? "a.m." : "p.m.") + " ET";
    } catch (e) {
      return null;   /* no Intl / formatToParts / time-zone data */
    }
  }
  function showBanner(text, href, linkText) {
    if (schedBanner) {
      schedBanner.text.nodeValue = text;
      schedBanner.link.href = href;
      schedBanner.link.textContent = linkText;
      return;
    }
    var banner = document.createElement("div");
    banner.className = "preview-banner";
    banner.setAttribute("role", "status");
    banner.style.cssText =
      "position:fixed;left:16px;bottom:16px;z-index:98;box-sizing:border-box;" +
      "max-width:calc(100% - 32px);padding:10px 16px;border-radius:12px;" +
      "background:var(--text);color:var(--primary-light-1);" +
      "font-family:var(--font-inter);font-size:14px;line-height:1.4;" +
      "box-shadow:0 6px 24px rgba(0,0,0,.18)";
    var textNode = document.createTextNode(text);
    banner.appendChild(textNode);
    var link = document.createElement("a");
    link.href = href;
    link.textContent = linkText;
    link.style.cssText = "color:var(--primary);font-weight:600;text-decoration:underline";
    link.addEventListener("focus", function () {
      link.style.outline = "2px solid var(--primary)";
      link.style.outlineOffset = "2px";
    });
    link.addEventListener("blur", function () { link.style.outline = ""; });
    banner.appendChild(link);
    /* Right after the skip link, so keyboard users meet it early. */
    var skip = document.querySelector(".skip-link");
    if (skip && skip.parentNode === document.body) {
      document.body.insertBefore(banner, skip.nextSibling);
    } else {
      document.body.insertBefore(banner, document.body.firstChild);
    }
    var reserveRoom = function () {
      document.body.style.paddingBottom = (banner.offsetHeight + 32) + "px";
    };
    reserveRoom();
    window.addEventListener("resize", reserveRoom);
    schedBanner = { el: banner, text: textNode, link: link };
  }

  /* Pass 1: the page's own dates. (A page with nothing scheduled still gets
     its preview banner, from an empty list.) */
  renderSchedule(pageRounds() || [], false);

  /* Pass 2: the server's list. Only pages with something scheduled ask. */
  if ((scheduled.length || roundTexts.length) && typeof window.fetch === "function") {
    window.fetch("/api/schedule.php", { credentials: "omit" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (body) {
        if (!body || body.ok !== true || !Array.isArray(body.rounds)) return;
        var rounds = [];
        for (var i = 0; i < body.rounds.length; i++) {
          var r = body.rounds[i] || {};
          var round = makeRound(r.name, r.name_fr, r.opens_at, r.closes_at, r.opens_on, r.closes_on);
          /* One round it cannot read and the whole answer is set aside: half
             a list would show the wrong "next" round. */
          if (!round) return;
          rounds.push(round);
        }
        rounds.sort(function (a, b) { return a.opens - b.opens; });
        renderSchedule(rounds, true);
      })
      .catch(function () { /* no server, or not JSON (a static copy): pass 1 stands */ });
  }
})();
