/* Planner — view switching + the Notes document editor.
 * Vanilla JS, no dependencies. Content persists to localStorage. */

(function () {
  "use strict";

  const VIEW_KEY = "planner.view.v1";
  const NOTE_KEY = "planner.note.v1";

  // ---------- View (tab) switching ----------

  const tabs = [...document.querySelectorAll("#view-tabs .tab")];
  const views = [...document.querySelectorAll(".view")];
  const resetBtn = document.getElementById("clear-board");

  function showView(name) {
    for (const v of views) v.hidden = v.dataset.view !== name;
    for (const t of tabs) t.classList.toggle("is-active", t.dataset.view === name);
    // "Reset board" only makes sense on the board.
    if (resetBtn) resetBtn.hidden = name !== "board";
    try {
      localStorage.setItem(VIEW_KEY, name);
    } catch (e) {}
    if (name === "notes") {
      // Give focus to the editor when switching in.
      setTimeout(() => {
        if (!titleEl.value && !bodyEl.textContent.trim()) titleEl.focus();
        else bodyEl.focus();
      }, 0);
    }
  }

  tabs.forEach((t) =>
    t.addEventListener("click", () => showView(t.dataset.view))
  );

  // ---------- Notes editor ----------

  const titleEl = document.getElementById("notes-title");
  const bodyEl = document.getElementById("notes-body");
  const saveState = document.getElementById("save-state");
  const toolButtons = [...document.querySelectorAll(".notes-toolbar .tool")];

  // Load saved note.
  function loadNote() {
    try {
      const raw = localStorage.getItem(NOTE_KEY);
      if (raw) {
        const note = JSON.parse(raw);
        titleEl.value = note.title || "";
        bodyEl.innerHTML = note.body || "";
      }
    } catch (e) {
      console.warn("Could not read saved note:", e);
    }
  }

  let saveTimer = null;
  function markDirty() {
    saveState.textContent = "Saving…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNote, 400);
  }

  function saveNote() {
    try {
      localStorage.setItem(
        NOTE_KEY,
        JSON.stringify({ title: titleEl.value, body: bodyEl.innerHTML })
      );
      saveState.textContent = "Saved";
    } catch (e) {
      saveState.textContent = "Not saved";
      console.warn("Could not save note:", e);
    }
  }

  titleEl.addEventListener("input", markDirty);
  bodyEl.addEventListener("input", markDirty);

  // ---------- Formatting toolbar ----------

  function applyCommand(cmd, value) {
    bodyEl.focus();
    if (cmd === "formatBlock") {
      // execCommand wants a tag name; some engines want it wrapped in <>.
      document.execCommand("formatBlock", false, value.toUpperCase());
    } else {
      document.execCommand(cmd, false, null);
    }
    markDirty();
    updateToolbarState();
  }

  toolButtons.forEach((btn) => {
    // Use mousedown so the editor doesn't lose its selection on click.
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      applyCommand(btn.dataset.cmd, btn.dataset.value || "");
    });
  });

  // Reflect the current selection's formatting in the toolbar.
  function updateToolbarState() {
    const checks = {
      bold: "bold",
      italic: "italic",
      underline: "underline",
      strikeThrough: "strikeThrough",
      insertUnorderedList: "insertUnorderedList",
      insertOrderedList: "insertOrderedList",
    };
    toolButtons.forEach((btn) => {
      const cmd = btn.dataset.cmd;
      if (cmd in checks) {
        let on = false;
        try {
          on = document.queryCommandState(checks[cmd]);
        } catch (e) {}
        btn.classList.toggle("is-active", on);
      }
    });
  }

  document.addEventListener("selectionchange", () => {
    if (!document.getElementById("notes").hidden) updateToolbarState();
  });

  // Enter inserts paragraphs rather than <div> for cleaner structure.
  bodyEl.addEventListener("keydown", (e) => {
    // Ctrl/Cmd+B / I / U shortcuts are handled natively by contenteditable;
    // we just need to re-sync the toolbar after them.
  });
  bodyEl.addEventListener("keyup", updateToolbarState);
  bodyEl.addEventListener("mouseup", updateToolbarState);

  // ---------- Boot ----------
  loadNote();
  let startView = "board";
  try {
    startView = localStorage.getItem(VIEW_KEY) || "board";
  } catch (e) {}
  showView(startView);
})();
