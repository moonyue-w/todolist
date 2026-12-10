(function () {
  const STORAGE_KEY = "todolist.v1";

  const els = {
    form: document.querySelector("#add-form"),
    input: document.querySelector("#new-todo"),
    list: document.querySelector("#list"),
    empty: document.querySelector("#empty"),
    summary: document.querySelector("#summary"),
    clear: document.querySelector("#clear-done"),
    exportCsv: document.querySelector("#export-csv"),
    status: document.querySelector("#status"),
    saveNote: document.querySelector("#save-note"),
    filters: Array.from(document.querySelectorAll("[data-filter]")),
  };

  let todos = loadTodos();
  let filter = "all";
  let editingId = null;

  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return data.filter(isTodo).map(function (todo) {
        return { id: todo.id, text: todo.text.trim(), done: todo.done };
      });
    } catch (err) {
      return [];
    }
  }

  function isTodo(value) {
    return Boolean(
      value &&
        typeof value.id === "string" &&
        value.id &&
        typeof value.text === "string" &&
        value.text.trim() &&
        typeof value.done === "boolean"
    );
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
      els.saveNote.textContent = "Saved in this browser.";
    } catch (err) {
      els.saveNote.textContent = "Could not save. Browser storage may be full.";
    }
  }

  function announce(message) {
    els.status.textContent = "";
    window.setTimeout(function () {
      els.status.textContent = message;
    }, 30);
  }

  function visibleTodos() {
    if (filter === "active") return todos.filter(function (todo) { return !todo.done; });
    if (filter === "done") return todos.filter(function (todo) { return todo.done; });
    return todos.slice();
  }

  function summaryText() {
    const total = todos.length;
    const done = todos.filter(function (todo) { return todo.done; }).length;
    const left = total - done;
    if (total === 0) return "No tasks yet";
    if (left === 0) return "All done";
    const leftLabel = left === 1 ? "1 left" : left + " left";
    if (done === 0) return leftLabel;
    const doneLabel = done === 1 ? "1 done" : done + " done";
    return leftLabel + " · " + doneLabel;
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return CSS.escape(value);
    return String(value).replace(/"/g, '\\"');
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "t-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function render(focusSelector) {
    els.summary.textContent = summaryText();
    els.clear.hidden = !todos.some(function (todo) { return todo.done; });

    els.filters.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
    });

    const visible = visibleTodos();
    els.list.replaceChildren();

    if (todos.length === 0) {
      els.empty.hidden = false;
      els.empty.textContent = "Your list is empty. Add a task above.";
    } else if (visible.length === 0) {
      els.empty.hidden = false;
      els.empty.textContent = filter === "done" ? "No finished tasks yet." : "No active tasks.";
    } else {
      els.empty.hidden = true;
    }

    visible.forEach(function (todo) {
      els.list.append(renderItem(todo));
    });

    if (focusSelector) {
      const target = document.querySelector(focusSelector);
      if (target) target.focus();
    }
  }

  function renderItem(todo) {
    const li = document.createElement("li");
    li.className = todo.done ? "item is-done" : "item";
    li.dataset.id = todo.id;

    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "check";
    check.checked = todo.done;
    check.setAttribute(
      "aria-label",
      (todo.done ? "Mark not done: " : "Mark done: ") + todo.text
    );
    check.addEventListener("change", function () {
      toggleTodo(todo.id);
    });

    const body = document.createElement("div");
    body.className = "body";

    if (editingId === todo.id) {
      const editor = renderEditor(todo);
      body.append(editor.field, editor.actions);
    } else {
      const display = renderDisplay(todo);
      body.append(display.text, display.actions);
    }

    li.append(check, body);
    return li;
  }

  function renderDisplay(todo) {
    const text = document.createElement("p");
    text.className = "text";
    text.textContent = todo.text;
    text.addEventListener("dblclick", function () {
      startEdit(todo.id);
    });

    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "ghost";
    editBtn.textContent = "Edit";
    editBtn.setAttribute("aria-label", "Edit: " + todo.text);
    editBtn.dataset.focus = "edit-btn";
    editBtn.addEventListener("click", function () {
      startEdit(todo.id);
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "ghost danger";
    deleteBtn.textContent = "Delete";
    deleteBtn.setAttribute("aria-label", "Delete: " + todo.text);
    deleteBtn.addEventListener("click", function () {
      deleteTodo(todo.id);
    });

    actions.append(editBtn, deleteBtn);
    return { text: text, actions: actions };
  }

  function renderEditor(todo) {
    const field = document.createElement("input");
    field.type = "text";
    field.className = "edit-input";
    field.value = todo.text;
    field.maxLength = 500;
    field.setAttribute("aria-label", "Task text");
    field.enterKeyHint = "done";

    const actions = document.createElement("div");
    actions.className = "actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "ghost";
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "ghost";
    cancelBtn.textContent = "Cancel";

    function commit() {
      saveEdit(todo.id, field.value);
    }

    function cancel() {
      cancelEdit(todo.id);
    }

    saveBtn.addEventListener("mousedown", function (event) {
      event.preventDefault();
    });
    cancelBtn.addEventListener("mousedown", function (event) {
      event.preventDefault();
    });
    saveBtn.addEventListener("click", commit);
    cancelBtn.addEventListener("click", cancel);
    field.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
    });
    field.addEventListener("blur", function () {
      if (editingId !== todo.id) return;
      if (!field.value.trim()) cancel();
      else commit();
    });

    actions.append(saveBtn, cancelBtn);
    return { field: field, actions: actions };
  }

  function addTodo(text) {
    const trimmed = text.trim();
    if (!trimmed) return false;
    todos.push({ id: createId(), text: trimmed, done: false });
    if (filter === "done") filter = "all";
    persist();
    render("#new-todo");
    announce("Added “" + trimmed + "”.");
    return true;
  }

  function toggleTodo(id) {
    const todo = todos.find(function (item) { return item.id === id; });
    if (!todo) return;
    todo.done = !todo.done;
    if (editingId === id) editingId = null;
    persist();
    const stillVisible = visibleTodos().some(function (item) { return item.id === id; });
    render(stillVisible ? '[data-id="' + cssEscape(id) + '"] .check' : "#new-todo");
    announce(todo.done ? "Marked “" + todo.text + "” done." : "Marked “" + todo.text + "” not done.");
  }

  function startEdit(id) {
    if (!todos.some(function (todo) { return todo.id === id; })) return;
    editingId = id;
    render('[data-id="' + cssEscape(id) + '"] .edit-input');
    const field = document.querySelector('[data-id="' + cssEscape(id) + '"] .edit-input');
    if (field) field.select();
  }

  function saveEdit(id, value) {
    const todo = todos.find(function (item) { return item.id === id; });
    if (!todo || editingId !== id) return;
    const trimmed = value.trim();
    if (!trimmed) {
      announce("Task text can’t be empty.");
      const field = document.querySelector('[data-id="' + cssEscape(id) + '"] .edit-input');
      if (field) field.focus();
      return;
    }
    const changed = trimmed !== todo.text;
    if (changed) persist();
    todo.text = trimmed;
    editingId = null;
    render('[data-id="' + cssEscape(id) + '"] [data-focus="edit-btn"]');
    if (changed) announce("Updated to “" + trimmed + "”.");
  }

  function cancelEdit(id) {
    if (editingId !== id) return;
    editingId = null;
    render('[data-id="' + cssEscape(id) + '"] [data-focus="edit-btn"]');
  }

  function deleteTodo(id) {
    const visibleIndex = visibleTodos().findIndex(function (todo) { return todo.id === id; });
    const removed = todos.find(function (todo) { return todo.id === id; });
    if (!removed) return;
    todos = todos.filter(function (todo) { return todo.id !== id; });
    if (editingId === id) editingId = null;
    persist();
    const remaining = visibleTodos();
    const next = remaining[visibleIndex] || remaining[visibleIndex - 1];
    render(next ? '[data-id="' + cssEscape(next.id) + '"] .check' : "#new-todo");
    announce("Deleted “" + removed.text + "”.");
  }

  function downloadCsv(filename, csv) {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function exportCsv() {
    const csv = todosToCsv(todos);
    downloadCsv("todos.csv", csv);
    const count = todos.length;
    if (count === 0) announce("Exported an empty list.");
    else if (count === 1) announce("Exported 1 task.");
    else announce("Exported " + count + " tasks.");
  }

  function clearDone() {
    const count = todos.filter(function (todo) { return todo.done; }).length;
    if (!count) return;
    const editing = todos.find(function (todo) { return todo.id === editingId; });
    todos = visibleTodos().filter(function (todo) { return !todo.done; });
    if (editing && editing.done) editingId = null;
    persist();
    render("#new-todo");
    announce(count === 1 ? "Cleared 1 done task." : "Cleared " + count + " done tasks.");
  }

  els.form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!addTodo(els.input.value)) {
      announce("Type a task first.");
      els.input.focus();
      return;
    }
    els.input.value = "";
    els.input.focus();
  });

  els.filters.forEach(function (button) {
    button.addEventListener("click", function () {
      filter = button.dataset.filter;
      render();
    });
  });

  els.clear.addEventListener("click", clearDone);
  els.exportCsv.addEventListener("click", exportCsv);

  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) return;
    todos = loadTodos();
    if (editingId && !todos.some(function (todo) { return todo.id === editingId; })) {
      editingId = null;
    }
    render();
  });

  render();
  if (!window.matchMedia("(pointer: coarse)").matches) {
    els.input.focus();
  }
})();
