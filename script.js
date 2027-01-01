/**
 * Imani's 2026 Recap — page behaviour
 *
 * defer in the HTML means this file runs AFTER the DOM exists.
 * Each feature checks "is this markup on the page?" so one script can
 * load on home, timeline, and stats without errors.
 *
 * HTML you add or copy:
 *  - Timeline filters: <nav class="month-filter"> + buttons data-month="january"
 *    matching <section class="month" id="january">
 *  - Stat popups: <button class="stat-more" data-open-dialog="dialog-id">
 *    and <dialog id="dialog-id" class="site-dialog">…</dialog>
 *  - Hidden note: <dialog id="secret-note" class="site-dialog">
 *  - Count-up: <data value="12">12</data>  (value must be a number)
 */

(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  setupGate();
  markCurrentNav();
  setupDialogs();
  setupMonthFilter();
  setupCountUp();
  setupHiddenMessage();
  setupBackToTop();
  setupMessageGallery();

  /* ----- 0. Password gate -----------------------------------------------
     Markup: <div id="site-gate"> with <form data-gate-form>.
     A tiny script in each page's <head> adds .is-unlocked if she already
     entered, so the recap does not flash before this file loads.
     Spaces and capital letters are ignored so "21 mashed potatoes" still works.
  */
  function setupGate() {
    const form = document.querySelector("[data-gate-form]");
    if (!form) {
      return;
    }

    if (document.documentElement.classList.contains("is-unlocked")) {
      return;
    }

    const input = form.querySelector("input[name='password']");
    const error = form.querySelector(".gate-error");
    const hints = form.querySelector(".gate-hints");
    const hintBtn = form.querySelector("[data-show-hints]");
    if (input) {
      input.focus();
    }

    function revealHints() {
      if (hints) {
        hints.hidden = false;
      }
      if (hintBtn) {
        hintBtn.hidden = true;
      }
    }

    if (hintBtn) {
      hintBtn.addEventListener("click", revealHints);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const guess = (input.value || "").replace(/\s+/g, "").toLowerCase();
      if (guess === "21mashedpotatoes") {
        localStorage.setItem("imani-recap", "open");
        document.documentElement.classList.add("is-unlocked");
      } else if (error) {
        error.hidden = false;
        input.select();
      }
    });
  }

  /* ----- 1. Current page in the nav ------------------------------------- */
  function markCurrentNav() {
    const here = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    document.querySelectorAll("nav a[href]").forEach(function (link) {
      const href = link.getAttribute("href").split("/").pop().toLowerCase();
      if (href === here) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  /* ----- 2. <dialog> popups ---------------------------------------------
     Any button with data-open-dialog="the-id" opens <dialog id="the-id">.
     data-close-dialog on a button closes the nearest dialog.
     <dialog>.showModal() gives a backdrop + Escape to close for free.
  */
  function setupDialogs() {
    document.querySelectorAll("[data-open-dialog]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const id = btn.getAttribute("data-open-dialog");
        const dialog = document.getElementById(id);
        if (dialog && typeof dialog.showModal === "function") {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll("[data-close-dialog]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dialog = btn.closest("dialog");
        if (dialog) {
          dialog.close();
        }
      });
    });
  }

  /* ----- 3. Timeline month filter ---------------------------------------
     Buttons: data-month="all" | "january" | …
     Sections: class="month" id="january"
  */
  function setupMonthFilter() {
    const filter = document.querySelector(".month-filter");
    const months = document.querySelectorAll("section.month[id]");
    if (!filter || !months.length) {
      return;
    }

    filter.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-month]");
      if (!btn) {
        return;
      }

      const chosen = btn.getAttribute("data-month");

      filter.querySelectorAll("[data-month]").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });

      months.forEach(function (section) {
        const show = chosen === "all" || section.id === chosen;
        section.classList.toggle("is-hidden", !show);
      });
    });
  }

  /* ----- 4. Count-up numbers on stats -----------------------------------
     Finds <data value="109">109</data>. Skips non-numeric values (Gelato).
     Animates when the element scrolls into view (IntersectionObserver).
  */
  function setupCountUp() {
    const nodes = document.querySelectorAll("data[value]");
    if (!nodes.length) {
      return;
    }

    function animate(el) {
      const raw = el.getAttribute("value");
      const target = Number(raw);
      if (!Number.isFinite(target)) {
        return;
      }

      const original = el.textContent.trim();
      if (!/^[\d,]/.test(original)) {
        return;
      }
      const suffixMatch = original.match(/^[\d,.\s]+(.*)$/);
      const suffix = suffixMatch ? suffixMatch[1] : "";

      if (prefersReducedMotion) {
        el.textContent = formatNumber(target) + suffix;
        return;
      }

      const duration = 1200;
      const start = performance.now();
      const isInt = Number.isInteger(target);

      function frame(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = target * eased;
        el.textContent =
          (isInt ? formatNumber(Math.round(current)) : current.toFixed(1)) + suffix;
        if (t < 1) {
          requestAnimationFrame(frame);
        }
      }

      requestAnimationFrame(frame);
    }

    function formatNumber(n) {
      return n.toLocaleString("en-GB");
    }

    if (!("IntersectionObserver" in window)) {
      nodes.forEach(animate);
      return;
    }

    const seen = new WeakSet();
    const observer = new IntersectionObserver(
      function (entries, obs) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || seen.has(entry.target)) {
            return;
          }
          seen.add(entry.target);
          animate(entry.target);
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.4 }
    );

    nodes.forEach(function (el) {
      if (Number.isFinite(Number(el.getAttribute("value")))) {
        observer.observe(el);
      }
    });
  }

  /* ----- 5. Hidden message ----------------------------------------------
     Opens #secret-note if:
       - you type the letters a-n-y-w-a-y-s (anywhere except in a field)
       - or enter the Konami code (↑ ↑ ↓ ↓ ← → ← → B A)
     Edit the <dialog id="secret-note"> copy in the HTML.
  */
  function setupHiddenMessage() {
    const dialog = document.getElementById("secret-note");
    if (!dialog || typeof dialog.showModal !== "function") {
      return;
    }

    const konami = [
      "ArrowUp",
      "ArrowUp",
      "ArrowDown",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ArrowLeft",
      "ArrowRight",
      "KeyB",
      "KeyA"
    ];
    const typedKonami = [];
    let typedWord = "";

    function openSecret() {
      if (!dialog.open) {
        dialog.showModal();
      }
    }

    document.addEventListener("keydown", function (event) {
      if (event.target.closest("input, textarea, select")) {
        return;
      }

      typedKonami.push(event.code);
      if (typedKonami.length > konami.length) {
        typedKonami.shift();
      }
      if (typedKonami.join() === konami.join()) {
        openSecret();
        typedKonami.length = 0;
      }

      if (event.key.length === 1) {
        typedWord = (typedWord + event.key.toLowerCase()).slice(-7);
        if (typedWord === "anyways") {
          openSecret();
          typedWord = "";
        }
      }
    });
  }

  /* ----- 6. Back to top -------------------------------------------------
     HTML: <header id="top"> and <a class="back-to-top" href="#top">
     The link works without JS. JS only shows it after you scroll down.
  */
  function setupBackToTop() {
    const btn = document.querySelector(".back-to-top");
    if (!btn) {
      return;
    }

    function update() {
      btn.classList.toggle("is-visible", window.scrollY > 400);
    }

    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* ----- 7. Craziest Messages gallery -----------------------------------
     HTML: <div class="message-gallery" data-gallery> with .gallery-slide
     figures. Only .is-active is shown. Arrows wrap around.
  */
  function setupMessageGallery() {
    const gallery = document.querySelector("[data-gallery]");
    if (!gallery) {
      return;
    }

    const slides = gallery.querySelectorAll(".gallery-slide");
    const prev = gallery.querySelector(".gallery-nav--prev");
    const next = gallery.querySelector(".gallery-nav--next");
    const status = gallery.querySelector(".gallery-status");
    if (!slides.length) {
      return;
    }

    let index = 0;

    function show(n, fromUser) {
      index = (n + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === index);
      });
      if (status) {
        status.textContent = index + 1 + " / " + slides.length;
      }
      if (fromUser) {
        const section = gallery.closest("section") || gallery;
        section.scrollIntoView({
          block: "start",
          behavior: prefersReducedMotion ? "auto" : "smooth"
        });
      }
    }

    if (prev) {
      prev.addEventListener("click", function () {
        show(index - 1, true);
      });
    }
    if (next) {
      next.addEventListener("click", function () {
        show(index + 1, true);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.target.closest("input, textarea, select, dialog")) {
        return;
      }
      if (event.key === "ArrowLeft") {
        show(index - 1, true);
      } else if (event.key === "ArrowRight") {
        show(index + 1, true);
      }
    });

    show(0);
  }
})();
