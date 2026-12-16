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
4. Open <http://127.0.0.1:8000> in your browser. The URL port must match the
   server command. If port 8000 is already in use, start the server on 8001
   instead (`python -m http.server 8001`) and open
   <http://127.0.0.1:8001>.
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

After building a city from a public repository, open **Change history** and
choose **History** to show recent commits. Move the slider to see how files
changed, from older commits to the latest one. Commit file trees are fetched
only as you explore them, and previously loaded commit lists and trees are
cached in browser storage when available. Commit lists are cached for 10
minutes; commit trees are cached for 30 days. In demo mode, the history panel
shows: “Build a public repository to see its history.”

Added buildings grow into place, changed buildings briefly glow, and deleted
files appear as translucent red buildings. The change counts compare each
selected commit with the next older commit in the returned history. The oldest
commit has no older comparison in this timeline. Historical file sizes and
building heights are labeled approximate. If loading history fails, GitHub
City explains the problem and switches to its built-in demo data.

## Explore the city

- Drag to rotate. Scroll or pinch to zoom; use the on-screen **+** and **−**
  controls to zoom. Select the sun icon to toggle the 3D background to black;
  select it again to restore the normal background. Use the reset-camera icon
  to restore the initial camera framing.
- Right-drag with a mouse, or use two fingers, to pan.
- Hover over a building to see its filename.
- Click a building to see its full path, size, and file type. For GitHub
  repositories, the details include a link to that file. Demo files are
  examples, so they do not have GitHub links.
- Search by filename or path to show matching buildings.
- Use the color legend to identify file types.

Building height is scaled logarithmically from file size, with a cap so very
large files do not tower over the city.

## Try X-Ray and Fly

These controls are available right away in the built-in demo:

1. Start the app; the bundled demo city and its X-Ray estimate appear automatically.
   Click **Try Demo** any time to return to this offline sample.
2. Select **X-Ray**. The Top 5 list highlights larger files that changed more
   often across the available commit snapshots. In the demo, the note says
   “Based on 6 sample changes.” Click a file in the list to move the camera to
   its building. This is an estimate, not a code audit. Demo mode uses bundled
   example history and makes no GitHub API calls.
3. Click **Fly**. On a computer, hold **W**, **A**, **S**, or **D** to move and
   drag on the city to look around. Use **Space** to rise and **Shift** to
   descend. On a phone or tablet, drag the city to look and press the on-screen
   movement buttons. Click **Exit Fly** or press **Escape** to return to the
   normal camera controls.

For a public repository, X-Ray first loads recent commit history if needed,
then examines up to 30 commit file snapshots. This can make several GitHub API
requests; incomplete trees can make the estimate undercount changes. X-Ray
does not change the normal city controls, and exiting Fly restores them.

## Run the tests

The tests use Node's built-in test runner; no packages need to be installed.
From the project folder, run:

```sh
node --test
```

The tests cover repository URL parsing, GitHub API responses and limits,
commit-history and snapshot caching, X-Ray ranking with commit snapshots,
file type colors, and building-height scaling.

## Troubleshooting

- **The 3D view is blank:** Check that WebGL is enabled and that your browser can
  reach the Three.js CDN.
- **A repository will not load:** Check that the URL is the repository's main
  GitHub page and that the repository is public.
- **You reached a rate limit:** Wait until the time in the message, then try
  again. The bundled demo remains available through **Try Demo**.
