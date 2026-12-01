// Behaviour for the single-page site: theme switch, section highlighting in the
// navigation, fade-in of content while scrolling, and the publication list
// (grouping, filtering, expandable abstracts and author lists).
(function () {
  const root = document.documentElement;
  const nav = document.querySelector(".nav");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Theme -----------------------------------------------------------------
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  const storedTheme = () => {
    try {
      const value = localStorage.getItem("theme");
      return value === "light" || value === "dark" ? value : null;
    } catch (e) {
      return null;
    }
  };

  const applyTheme = (theme) => root.setAttribute("data-theme", theme);

  const toggle = document.querySelector(".theme-toggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      // Cross-fade between the two themes: a view transition where the browser supports
      // it, otherwise a short colour transition on every element.
      if (reduceMotion) {
        applyTheme(next);
      } else if (document.startViewTransition) {
        document.startViewTransition(() => applyTheme(next));
      } else {
        root.classList.add("theme-fade");
        applyTheme(next);
        window.setTimeout(() => root.classList.remove("theme-fade"), 350);
      }
      try {
        localStorage.setItem("theme", next);
      } catch (e) {
        // Storage can be unavailable (private mode); the choice then lasts for this page only.
      }
    });
  }

  // Follow the system setting until the visitor picks a theme themselves.
  systemDark.addEventListener("change", (event) => {
    if (!storedTheme()) applyTheme(event.matches ? "dark" : "light");
  });

  // --- Navigation ------------------------------------------------------------
  if (nav) {
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Show the name in the bar once the page heading has scrolled away.
    const heroName = document.querySelector(".hero-name");
    if (heroName && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => nav.classList.toggle("is-past-hero", !entry.isIntersecting), {
        rootMargin: "-56px 0px 0px 0px",
      }).observe(heroName);
    } else {
      nav.classList.add("is-past-hero");
    }
  }

  // Highlight the link of the section that is currently being read.
  const sectionLinks = Array.from(document.querySelectorAll(".nav-links a[data-section]"));
  const sections = sectionLinks.map((link) => document.getElementById(link.dataset.section)).filter(Boolean);

  if (sections.length) {
    const setCurrent = () => {
      const marker = window.scrollY + window.innerHeight * 0.35;
      let current = sections[0];
      for (const section of sections) {
        if (section.offsetTop <= marker) current = section;
      }
      // At the very bottom the last section is the one in view, even if it is short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = sections[sections.length - 1];
      }
      for (const link of sectionLinks) {
        if (link.dataset.section === current.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    };

    let ticking = false;
    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        setCurrent();
      });
    };

    setCurrent();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
  }

  // --- Fade-in while scrolling -------------------------------------------------
  // reveal(element) hides the element and fades it in the first time it is on screen.
  // The helper classes are removed afterwards, so they never interfere with hover styles.
  let reveal = () => {};

  if (!reduceMotion && "IntersectionObserver" in window) {
    const revealer = new IntersectionObserver(
      (entries) => {
        let order = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target;
          const delay = Math.min(order++, 5) * 60; // blocks arriving together fade in one after another
          revealer.unobserve(element);
          element.style.setProperty("--reveal-delay", delay + "ms");
          element.classList.add("is-visible");
          window.setTimeout(() => {
            element.classList.remove("reveal", "is-visible");
            element.style.removeProperty("--reveal-delay");
          }, 700 + delay);
        }
      },
      { rootMargin: "0px 0px -6% 0px" }
    );

    reveal = (element) => {
      element.classList.remove("is-visible");
      element.classList.add("reveal");
      revealer.observe(element);
    };

    // Content that is already on screen when the page opens is left alone (no flicker).
    const blocks = document.querySelectorAll(".section-head, .lead, .area, .tl-item, .pub-controls, .pub-filters, .subhead, .pub");
    for (const block of blocks) {
      if (block.getBoundingClientRect().top > window.innerHeight) reveal(block);
    }
  }

  // --- Publications ----------------------------------------------------------
  // The list is rendered once (newest first). The "Selected" view shows the papers marked
  // data-selected. The other views group by the data-year / data-topic / data-type
  // attribute of each publication, and one chip per group lets the visitor pick which
  // groups are shown.
  const pubs = document.querySelector(".pubs");
  const controls = document.querySelector(".pub-controls");
  const filters = document.querySelector(".pub-filters");

  if (pubs && controls && filters) {
    const items = Array.from(pubs.querySelectorAll("li")).filter((item) => item.querySelector(".pub"));
    const buttons = Array.from(controls.querySelectorAll("button[data-group]"));
    const modes = buttons.map((button) => button.dataset.group);
    const ALL = "*";
    const chosen = {}; // per grouping: the set of group names currently shown
    const SELECTED = "selected";
    const isSelected = (item) => item.querySelector(".pub").dataset.selected === "true";
    let mode = SELECTED;

    const groupOf = (item) => item.querySelector(".pub").dataset[mode] || "Other";

    // Groups in display order: years newest first, topics and types in their fixed order.
    const groupsInOrder = () => {
      const groups = new Map();
      for (const item of items) {
        const key = groupOf(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      }
      const keys = Array.from(groups.keys());
      if (mode === "year") {
        keys.sort((a, b) => Number(b) - Number(a));
      } else {
        const fixed = (controls.getAttribute("data-order-" + mode) || "").split("|");
        const rank = (key) => (fixed.includes(key) ? fixed.indexOf(key) : fixed.length);
        keys.sort((a, b) => rank(a) - rank(b));
      }
      return new Map(keys.map((key) => [key, groups.get(key)]));
    };

    const makeChip = (label, count, value) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dataset.value = value;
      chip.textContent = label;
      const number = document.createElement("span");
      number.className = "chip-count";
      number.textContent = count;
      chip.append(" ", number);
      return chip;
    };

    // Show the chosen groups and mark their chips as pressed.
    // With `animate`, the newly shown headings and cards fade in.
    const renderList = (animate) => {
      if (mode === SELECTED) {
        const list = document.createElement("ol");
        list.className = "bibliography";
        list.append(...items.filter(isSelected));
        pubs.replaceChildren(list);
        if (animate) for (const part of pubs.querySelectorAll(".pub")) reveal(part);
        return;
      }

      const groups = groupsInOrder();
      const fragment = document.createDocumentFragment();
      for (const [key, members] of groups) {
        if (!chosen[mode].has(key)) continue;
        const heading = document.createElement("h3");
        heading.className = "subhead";
        heading.textContent = key;
        const count = document.createElement("span");
        count.className = "subhead-count";
        count.textContent = members.length;
        heading.append(" ", count);

        const list = document.createElement("ol");
        list.className = "bibliography";
        list.append(...members);
        fragment.append(heading, list);
      }
      if (!chosen[mode].size) {
        const empty = document.createElement("p");
        empty.className = "pubs-empty";
        empty.textContent = "Select a " + mode + " above to see its papers.";
        fragment.append(empty);
      }
      pubs.replaceChildren(fragment);
      if (animate) for (const part of pubs.querySelectorAll(".subhead, .pub, .pubs-empty")) reveal(part);

      for (const chip of filters.querySelectorAll(".chip")) {
        const pressed = chip.dataset.value === ALL ? chosen[mode].size === groups.size : chosen[mode].has(chip.dataset.value);
        chip.setAttribute("aria-pressed", String(pressed));
      }
    };

    // After a click: fade the current list out, then show the new one.
    let fading = null;
    const updateList = () => {
      if (reduceMotion || !pubs.animate) return renderList(false);
      if (fading) fading.cancel();
      // Keep the list hidden after the fade (fill) until the new cards are in place.
      fading = pubs.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: "ease-out", fill: "forwards" });
      fading.onfinish = () => {
        renderList(true);
        fading.cancel();
        fading = null;
      };
    };

    // Switch the grouping: rebuild the chips, then the list.
    const setMode = (next, animate) => {
      mode = next;
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.group === mode));

      // The Selected view is a fixed list, so it has no chips.
      filters.hidden = mode === SELECTED;
      if (mode === SELECTED) {
        filters.replaceChildren();
        if (animate) updateList();
        else renderList(false);
        return;
      }

      const groups = groupsInOrder();
      // First visit to a grouping starts with its first group (the latest year).
      if (!chosen[mode]) chosen[mode] = new Set(Array.from(groups.keys()).slice(0, 1));

      const chips = [];
      for (const [key, members] of groups) chips.push(makeChip(key, members.length, key));
      chips.push(makeChip("All", items.length, ALL));
      filters.replaceChildren(...chips);
      filters.setAttribute("aria-label", "Show papers by " + mode);

      if (animate) updateList();
      else renderList(false);
    };

    let saved = null;
    try {
      saved = localStorage.getItem("pub-group");
    } catch (e) {
      // No storage: start from the default grouping.
    }
    setMode(modes.includes(saved) ? saved : SELECTED);

    // A link to one paper (#pub-...) must work even if the paper is not in the current view.
    // Returns the paper's list item once it is on the page, or undefined for an unknown id.
    const showPaper = (id) => {
      const linked = items.find((item) => item.querySelector(".pub").id === id);
      if (!linked || linked.isConnected) return linked;
      // A paper outside the Selected view is shown in the Year view instead.
      if (mode === SELECTED) setMode("year");
      chosen[mode].add(groupOf(linked));
      renderList(false);
      return linked;
    };

    if (location.hash.startsWith("#pub-")) {
      const linked = showPaper(location.hash.slice(1));
      if (linked) linked.scrollIntoView();
    }

    // Links to a paper from elsewhere on the page (the experience timeline).
    document.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#pub-"]');
      if (!link) return;
      const id = link.getAttribute("href").slice(1);
      if (!showPaper(id)) return;
      // Navigate after the paper is on the page, so the browser scrolls to it and outlines it.
      event.preventDefault();
      if (location.hash === "#" + id) history.replaceState(null, "", location.pathname + location.search);
      location.hash = id;
    });

    // Research cards: open the Topic view with that area's papers (the link itself scrolls here).
    document.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-topic]");
      if (!link) return;
      chosen.topic = new Set([link.dataset.topic]);
      setMode("topic", true);
    });

    controls.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-group]");
      if (!button) return;
      setMode(button.dataset.group, true);
      try {
        localStorage.setItem("pub-group", mode);
      } catch (e) {
        // The choice then only lasts for this visit.
      }
    });

    filters.addEventListener("click", (event) => {
      const chip = event.target.closest(".chip");
      if (!chip) return;
      const value = chip.dataset.value;
      const keys = Array.from(groupsInOrder().keys());
      if (value === ALL) {
        // "All" selects every group, or clears the selection if everything is already shown.
        chosen[mode] = new Set(chosen[mode].size === keys.length ? [] : keys);
      } else if (chosen[mode].has(value)) {
        chosen[mode].delete(value);
      } else {
        chosen[mode].add(value);
      }
      updateList();
    });
  }

  document.addEventListener("click", (event) => {
    const abstractToggle = event.target.closest(".pub-toggle");
    if (abstractToggle) {
      const panel = document.getElementById(abstractToggle.getAttribute("aria-controls"));
      if (!panel) return;
      const open = abstractToggle.getAttribute("aria-expanded") !== "true";
      abstractToggle.setAttribute("aria-expanded", String(open));
      panel.classList.toggle("is-open", open);
      return;
    }

    const authorToggle = event.target.closest(".au-toggle");
    if (authorToggle) {
      const list = authorToggle.closest(".pub-authors");
      const expanded = list.classList.toggle("is-expanded");
      authorToggle.setAttribute("aria-expanded", String(expanded));
      authorToggle.textContent = expanded ? authorToggle.dataset.less : authorToggle.dataset.more;
    }
  });
})();
