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
