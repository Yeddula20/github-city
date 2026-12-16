# GitHub City

GitHub City turns a repository's files into an interactive 3D city. Each folder
becomes a district, and each file becomes a building.

## Run the demo

1. Install Python if it is not already installed.
2. Open a terminal in this folder.
3. Run `python -m http.server 8000`.
4. Open <http://localhost:8000> in your browser.
5. Press `Ctrl+C` in the terminal to stop the local server.

The demo uses sample file data bundled with the app, so it makes no GitHub API
calls and needs no token or backend. The Three.js library is loaded from a CDN,
so your browser needs an internet connection to display the 3D scene.

## Build a city from GitHub

1. Copy the main URL of a public repository, for example
   `https://github.com/octocat/Hello-World`.
2. Paste it into the repository box and select **Build City**.
3. GitHub City reads the repository's default branch and turns its files into
   buildings. You can select **Try Demo** at any time to return to the bundled
   sample city without contacting GitHub.

The app sends unauthenticated requests to GitHub's public REST API. GitHub limits
unauthenticated requests, so if you reach that limit, wait until the time shown
in the message and try again. A city contains at most 500 files; the page says
when it is showing only the first 500 or when GitHub reports an incomplete tree.

## Explore a city

- Drag on the city to rotate it. Scroll or pinch to zoom.
- Right-drag with a mouse, or use two fingers, to pan.
- Hover over a building to see its file name. Click it to see its path, size,
  type, and (for GitHub repositories) a link to the file.
- Search by a file name or path to show matching buildings. Use **Try Demo** to
  return to the sample data at any time.
- Use the color legend to identify file types.
