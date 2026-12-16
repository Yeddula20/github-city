# GitHub City

GitHub City turns the files in a public GitHub repository into a small 3D city.
Each folder is a district and each file is a building. The app runs in your
browser; it has no backend and never needs a GitHub token.

## What you need

- A recent web browser with WebGL enabled.
- Python 3 to run a tiny local web server.
- An internet connection so the browser can load Three.js from its CDN.

## Start the app

1. Download or clone this repository.
2. Open a terminal in the `github-city` folder.
3. Start the local server:

   ```sh
   python -m http.server 8000
   ```

   On Windows, if `python` is not recognized, try `py -m http.server 8000`.
4. Open <http://127.0.0.1:8000> in your browser. If `localhost` works in your
   setup, it points to the same local server.
5. To stop the server, return to the terminal and press `Ctrl+C`.

Serve the folder over HTTP instead of double-clicking `index.html`; browser
modules need a local web server.

## Build a city from GitHub

1. Copy the main URL of a **public** repository, such as
   `https://github.com/octocat/Hello-World`.
2. Paste the URL into the box and select **Build City**.
3. GitHub City reads the repository's default branch and displays its files.
   Select **Try Demo** whenever you want to return to the bundled sample data.

The app makes unauthenticated requests to GitHub's public REST API. It does not
send credentials. GitHub applies rate limits to unauthenticated requests; if you
reach one, the app explains when to try again. A city shows no more than 500
files and says when GitHub reports an incomplete tree.

The built-in demo makes no GitHub API requests. It uses bundled sample data, so
you can explore the city without choosing a repository.

## Explore recent commits

After building a city from a public repository, choose **Load last 30 commits**
to show its recent history. Move the slider from older commits to the latest
one. Commit file trees are fetched only as you explore them, and previously
loaded commit lists and trees are cached in browser storage when available.
Commit lists are cached for 10 minutes; commit trees are cached for 30 days.

Added buildings grow into place, changed buildings briefly glow, and deleted
files appear as translucent red buildings. The change counts compare each
selected commit with the next older commit in the returned history. The oldest
commit has no older comparison in this timeline. Historical file sizes and
building heights are labeled approximate. If loading history fails, GitHub
City explains the problem and switches to its built-in demo data.

## Explore the city

- Drag to rotate. Scroll or pinch to zoom.
- Right-drag with a mouse, or use two fingers, to pan.
- Hover over a building to see its filename.
- Click a building to see its full path, size, and file type. For GitHub
  repositories, the details include a link to that file. Demo files are
  examples, so they do not have GitHub links.
- Search by filename or path to show matching buildings.
- Use the color legend to identify file types.

Building height is scaled logarithmically from file size, with a cap so very
large files do not tower over the city.

## Run the tests

The tests use Node's built-in test runner; no packages need to be installed.
From the project folder, run:

```sh
node --test
```

The tests cover repository URL parsing, GitHub API responses and limits,
commit-history and snapshot caching, file type colors, and building-height
scaling.

## Troubleshooting

- **The 3D view is blank:** Check that WebGL is enabled and that your browser can
  reach the Three.js CDN.
- **A repository will not load:** Check that the URL is the repository's main
  GitHub page and that the repository is public.
- **You reached a rate limit:** Wait until the time in the message, then try
  again. The bundled demo remains available through **Try Demo**.
