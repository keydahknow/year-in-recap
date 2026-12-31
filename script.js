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

  markCurrentNav();
  setupDialogs();
  setupMonthFilter();
  setupCountUp();
  setupHiddenMessage();
  setupBackToTop();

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
})();
