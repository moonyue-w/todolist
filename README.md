# Todos

A small todo list that runs in the browser. Tasks stay on this device in local storage. There is no account and no server.

## Run it

Open `index.html` in your browser.

Or serve this folder and visit the site:

```bash
python3 -m http.server 8080
```

Then go to [http://localhost:8080](http://localhost:8080).

## What you can do

- Add a task
- Mark it done or not done
- Edit the text
- Delete a task
- Show all tasks, only active ones, or only finished ones
- Clear finished tasks
- Export the full list as a CSV file (`todos.csv`). The file has a `text,done` header. `done` is `true` or `false`. The current filter does not limit the export.
- Refresh the page — the list is still there

Tasks are stored in this browser’s local storage for this page. Clearing the site’s data removes them.

## Tests

```bash
node --test
```
