/* Planner — a Trello-style board.
 * Vanilla JS, no dependencies. State persists to localStorage. */

(function () {
  "use strict";

  const STORAGE_KEY = "planner.board.v1";

  /** @typedef {{ id: string, text: string }} Card */
  /** @typedef {{ id: string, title: string, cards: Card[] }} Column */
  /** @typedef {{ columns: Column[] }} Board */

  // ---------- State ----------

  /** @type {Board} */
  let board = load();

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn("Could not read saved board:", e);
    }
    // Seed a friendly starter board on first run.
    return {
      columns: [
        {
          id: uid(),
          title: "To do",
          cards: [
            { id: uid(), text: "Welcome to Planner 👋" },
            { id: uid(), text: "Drag this card to another column" },
            { id: uid(), text: "Double-click a card to edit it" },
          ],
        },
        { id: uid(), title: "In progress", cards: [] },
        { id: uid(), title: "Done", cards: [] },
      ],
    };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
    } catch (e) {
      console.warn("Could not save board:", e);
    }
  }

  // ---------- Helpers to find things in state ----------

  function findColumn(colId) {
    return board.columns.find((c) => c.id === colId);
  }

  function removeCard(cardId) {
    for (const col of board.columns) {
      const i = col.cards.findIndex((c) => c.id === cardId);
      if (i !== -1) return col.cards.splice(i, 1)[0];
    }
    return null;
  }

  // ---------- Rendering ----------

  const boardEl = document.getElementById("board");
  const addColumnBlock = document.getElementById("add-column");

  function render() {
    // Remove existing columns (keep the "add column" block in place).
    boardEl.querySelectorAll(".column").forEach((el) => el.remove());

    for (const col of board.columns) {
      boardEl.insertBefore(renderColumn(col), addColumnBlock);
    }
    save();
  }

  function renderColumn(col) {
    const colEl = document.createElement("section");
    colEl.className = "column";
    colEl.dataset.colId = col.id;
    colEl.draggable = true;

    // Header
    const header = document.createElement("div");
    header.className = "column-header";

    const title = document.createElement("input");
    title.className = "column-title";
    title.value = col.title;
    title.maxLength = 80;
    title.setAttribute("aria-label", "Column title");
    title.addEventListener("change", () => {
      col.title = title.value.trim() || "Untitled";
      title.value = col.title;
      save();
    });
    title.addEventListener("keydown", (e) => {
      if (e.key === "Enter") title.blur();
    });
    // Don't let dragging the header start while editing the title.
    title.addEventListener("mousedown", (e) => e.stopPropagation());

    const count = document.createElement("span");
    count.className = "column-count";
    count.textContent = col.cards.length;

    const del = document.createElement("button");
    del.className = "column-delete";
    del.innerHTML = "🗑";
    del.title = "Delete column";
    del.addEventListener("click", () => {
      if (
        col.cards.length === 0 ||
        confirm(`Delete "${col.title}" and its ${col.cards.length} card(s)?`)
      ) {
        board.columns = board.columns.filter((c) => c.id !== col.id);
        render();
      }
    });

    header.append(title, count, del);

    // Card list
    const list = document.createElement("div");
    list.className = "card-list";
    list.dataset.colId = col.id;

    for (const card of col.cards) {
      list.appendChild(renderCard(card));
    }

    // Add-card control
    const addBtn = document.createElement("button");
    addBtn.className = "add-card-btn";
    addBtn.textContent = "+ Add a card";

    const addForm = document.createElement("form");
    addForm.className = "add-card-form";
    addForm.hidden = true;
    const textarea = document.createElement("textarea");
    textarea.className = "add-card-input";
    textarea.placeholder = "Enter a title for this card…";
    const addRow = document.createElement("div");
    addRow.className = "form-row";
    addRow.innerHTML =
      '<button type="submit" class="btn btn-primary">Add card</button>' +
      '<button type="button" class="btn btn-ghost cancel-add">✕</button>';
    addForm.append(textarea, addRow);

    addBtn.addEventListener("click", () => {
      addBtn.hidden = true;
      addForm.hidden = false;
      textarea.focus();
    });
    function closeAdd() {
      addForm.hidden = true;
      addBtn.hidden = false;
      textarea.value = "";
    }
    addRow.querySelector(".cancel-add").addEventListener("click", closeAdd);
    addForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = textarea.value.trim();
      if (text) {
        col.cards.push({ id: uid(), text });
        count.textContent = col.cards.length;
        list.appendChild(renderCard(col.cards[col.cards.length - 1]));
        save();
      }
      textarea.value = "";
      textarea.focus();
    });
    textarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        addForm.requestSubmit();
      } else if (e.key === "Escape") {
        closeAdd();
      }
    });

    colEl.append(header, list, addBtn, addForm);

    // --- Column drag (reordering columns) ---
    colEl.addEventListener("dragstart", (e) => {
      // Only start a column drag if we're not dragging a card.
      if (dragState.cardId) return;
      dragState.colId = col.id;
      colEl.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", col.id);
    });
    colEl.addEventListener("dragend", () => {
      colEl.classList.remove("dragging");
      dragState.colId = null;
      clearColumnHighlights();
    });

    // --- Card drop zones on the list ---
    list.addEventListener("dragover", (e) => {
      if (!dragState.cardId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      list.classList.add("drag-over");
      showPlaceholder(list, e.clientY);
    });
    list.addEventListener("dragleave", (e) => {
      if (!list.contains(e.relatedTarget)) {
        list.classList.remove("drag-over");
      }
    });
    list.addEventListener("drop", (e) => {
      if (!dragState.cardId) return;
      e.preventDefault();
      list.classList.remove("drag-over");
      dropCardInto(col.id, list);
    });

    return colEl;
  }

  function renderCard(card) {
    const cardEl = document.createElement("div");
    cardEl.className = "card";
    cardEl.dataset.cardId = card.id;
    cardEl.draggable = true;

    const text = document.createElement("div");
    text.className = "card-text";
    text.textContent = card.text;

    const del = document.createElement("button");
    del.className = "card-delete";
    del.innerHTML = "✕";
    del.title = "Delete card";

    cardEl.append(text, del);

    del.addEventListener("click", (e) => {
      e.stopPropagation();
      removeCard(card.id);
      cardEl.remove();
      updateCount(cardEl);
      save();
    });

    // Edit on double-click.
    cardEl.addEventListener("dblclick", () => beginEdit());

    function beginEdit() {
      text.contentEditable = "true";
      cardEl.draggable = false;
      text.focus();
      // Place caret at end.
      const range = document.createRange();
      range.selectNodeContents(text);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    function endEdit() {
      text.contentEditable = "false";
      cardEl.draggable = true;
      const newText = text.textContent.trim();
      if (newText) {
        card.text = newText;
      } else {
        // Empty edit deletes the card.
        removeCard(card.id);
        cardEl.remove();
        updateCount(cardEl);
      }
      save();
    }
    text.addEventListener("blur", endEdit);
    text.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        text.blur();
      } else if (e.key === "Escape") {
        text.textContent = card.text;
        text.blur();
      }
    });

    // --- Card drag ---
    cardEl.addEventListener("dragstart", (e) => {
      dragState.cardId = card.id;
      dragState.cardEl = cardEl;
      cardEl.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", card.id);
      e.stopPropagation();
    });
    cardEl.addEventListener("dragend", () => {
      cardEl.classList.remove("dragging");
      dragState.cardId = null;
      dragState.cardEl = null;
      removePlaceholder();
      document
        .querySelectorAll(".card-list.drag-over")
        .forEach((l) => l.classList.remove("drag-over"));
    });

    return cardEl;
  }

  // ---------- Drag state & placeholder ----------

  const dragState = { cardId: null, cardEl: null, colId: null };

  let placeholder = null;
  function getPlaceholder() {
    if (!placeholder) {
      placeholder = document.createElement("div");
      placeholder.className = "drop-placeholder";
    }
    return placeholder;
  }
  function removePlaceholder() {
    if (placeholder && placeholder.parentNode) {
      placeholder.parentNode.removeChild(placeholder);
    }
  }

  // Figure out where in the list the placeholder should go, based on cursor Y.
  function showPlaceholder(list, y) {
    const ph = getPlaceholder();
    const cards = [...list.querySelectorAll(".card:not(.dragging)")];
    let before = null;
    for (const c of cards) {
      const rect = c.getBoundingClientRect();
      if (y < rect.top + rect.height / 2) {
        before = c;
        break;
      }
    }
    if (before) {
      list.insertBefore(ph, before);
    } else {
      list.appendChild(ph);
    }
  }

  function dropCardInto(colId, list) {
    const card = removeCard(dragState.cardId);
    if (!card) return;
    const col = findColumn(colId);
    if (!col) return;

    // Where is the placeholder? Insert at that index.
    const ph = getPlaceholder();
    let index = col.cards.length;
    if (ph.parentNode === list) {
      const siblings = [...list.children].filter(
        (el) => el.classList.contains("card") || el === ph
      );
      index = siblings.indexOf(ph);
      if (index < 0) index = col.cards.length;
    }
    col.cards.splice(index, 0, card);
    removePlaceholder();
    render();
  }

  // ---------- Column reordering ----------

  function clearColumnHighlights() {
    document
      .querySelectorAll(".column.drag-over-col")
      .forEach((el) => el.classList.remove("drag-over-col"));
  }

  boardEl.addEventListener("dragover", (e) => {
    if (!dragState.colId) return;
    e.preventDefault();
    const target = e.target.closest(".column");
    clearColumnHighlights();
    if (target && target.dataset.colId !== dragState.colId) {
      target.classList.add("drag-over-col");
    }
  });

  boardEl.addEventListener("drop", (e) => {
    if (!dragState.colId) return;
    e.preventDefault();
    const target = e.target.closest(".column");
    clearColumnHighlights();
    if (!target || target.dataset.colId === dragState.colId) return;

    const fromIdx = board.columns.findIndex((c) => c.id === dragState.colId);
    const toIdx = board.columns.findIndex(
      (c) => c.id === target.dataset.colId
    );
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = board.columns.splice(fromIdx, 1);
    board.columns.splice(toIdx, 0, moved);
    render();
  });

  // Keep a column's card count badge in sync after a DOM-only change.
  function updateCount(cardEl) {
    const list = cardEl.closest(".card-list") || null;
    // After removal cardEl may be detached; find column by state instead.
    board.columns.forEach((col) => {
      const colEl = boardEl.querySelector(
        `.column[data-col-id="${col.id}"] .column-count`
      );
      if (colEl) colEl.textContent = col.cards.length;
    });
  }

  // ---------- Add column ----------

  const addColumnBtn = document.getElementById("add-column-btn");
  const addColumnForm = document.getElementById("add-column-form");
  const addColumnInput = document.getElementById("add-column-input");
  const addColumnCancel = document.getElementById("add-column-cancel");

  addColumnBtn.addEventListener("click", () => {
    addColumnBtn.hidden = true;
    addColumnForm.hidden = false;
    addColumnInput.focus();
  });
  function closeAddColumn() {
    addColumnForm.hidden = true;
    addColumnBtn.hidden = false;
    addColumnInput.value = "";
  }
  addColumnCancel.addEventListener("click", closeAddColumn);
  addColumnInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAddColumn();
  });
  addColumnForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = addColumnInput.value.trim();
    if (title) {
      board.columns.push({ id: uid(), title, cards: [] });
      render();
    }
    addColumnInput.value = "";
    addColumnInput.focus();
  });

  // ---------- Reset ----------

  document.getElementById("clear-board").addEventListener("click", () => {
    if (confirm("Remove every column and card? This cannot be undone.")) {
      board = { columns: [] };
      render();
    }
  });

  // ---------- Go ----------
  render();
})();
