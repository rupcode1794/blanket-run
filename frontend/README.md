# Blanket Run — Frontend

A single static HTML page (`index.html`) using plain HTML, CSS, and vanilla JavaScript — no frameworks, no build step, and no npm required.

## Run locally

### Option 1: Python built-in server

From the project root:

```bash
cd frontend
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

### Option 2: VS Code Live Server

1. Open the repository in VS Code.
2. Right-click `frontend/index.html`.
3. Select **Open with Live Server**.

## Changing the API base URL

Open `frontend/index.html` and update the single constant near the top of the `<script>` tag (no trailing slash):

```js
const API_BASE_URL = "https://qnvtijnwe9.execute-api.ap-south-1.amazonaws.com/Prod";
```

## Notes

- All API data is rendered safely using `textContent` to prevent XSS.
- If a bundle is claimed by another volunteer before your request completes, the API returns `409 Conflict`, the UI shows a warning message, and both lists refresh automatically.
