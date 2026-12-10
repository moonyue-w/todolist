(function (root) {
  function escapeCsvField(value) {
    const text = String(value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function todosToCsv(todos) {
    const rows = ["text,done"];
    for (let i = 0; i < todos.length; i++) {
      const todo = todos[i];
      const status = todo.done ? "true" : "false";
      rows.push(escapeCsvField(todo.text) + "," + status);
    }
    return rows.join("\r\n") + "\r\n";
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { todosToCsv: todosToCsv };
  }
  root.todosToCsv = todosToCsv;
})(typeof globalThis !== "undefined" ? globalThis : this);
