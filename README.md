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

- Add a task — the newest task appears at the top
- Mark it done or not done
- Edit the text
- Delete a task
- Show all tasks, only active ones, or only finished ones
- Clear finished tasks
- Refresh the page — the list is still there

Tasks are stored in this browser’s local storage for this page, in the same order they appear. A refresh keeps that order. Clearing the site’s data removes them.

## Tests

```bash
npm test
```
