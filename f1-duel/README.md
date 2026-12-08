# F1 DUEL

A responsive, three-page head-to-head racing stopwatch and local championship tracker built with **HTML5, CSS3 and vanilla JavaScript**. No frameworks, external libraries, paid APIs or build step.

> F1 DUEL is an unofficial motorsport-inspired fan project. It is not affiliated with, endorsed by, or connected to Formula 1, FIA, or any F1 team.

## Features

- Driver setup with validation and a five-light starting sequence.
- High-resolution elapsed race clock using `performance.now()` and its time origin, preserved through page navigation.
- Two lap split records, cumulative timing table, finish state and result declaration.
- IndexedDB persistence for race history and derived driver standings.
- Search and sort standings, fastest/average lap KPIs, history archive.
- JSON backup, import and clear controls.
- Dark/light theme saved in `localStorage`.
- Responsive desktop, tablet and mobile layouts.

## Project structure

```text
f1-duel/
├── index.html
├── index2.html
├── index3.html
├── css/
│   ├── style.css
│   ├── race.css
│   └── leaderboard.css
├── js/
│   ├── theme.js
│   ├── database.js
│   ├── main.js
│   ├── race.js
│   └── leaderboard.js
├── assets/
│   ├── images/
│   ├── icons/
│   └── fonts/
├── .gitignore
├── LICENSE
└── README.md
```

## Run locally

Browser storage APIs work best from a local HTTP origin. Do not open the HTML files directly with `file://`.

### Option A — VS Code Live Server

1. Open the `f1-duel` folder in Visual Studio Code.
2. Install the **Live Server** extension if needed.
3. Right-click `index.html` and choose **Open with Live Server**.

### Option B — Python

From the project folder, run:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

On Windows, `py -m http.server 8000` may be used instead.

## How to use

1. Open `index.html`, enter two distinct driver names and press **START RACE**.
2. Watch the five red lights illuminate. The race clock's epoch-based high-resolution start timestamp is captured at lights-out, before navigation.
3. On `index2.html`, record each of the two lap splits at the finish line. The second recorded split ends the timer.
4. Select first and second place, then save the result.
5. Open the championship page to view derived standings and race history. Export JSON periodically to keep a backup.

## Data and timing notes

- Race records are stored in IndexedDB under the `F1DuelChampionship` database. Driver rows are rebuilt from race history, avoiding duplicate driver records and keeping statistics consistent.
- Theme preference uses `localStorage`; the in-progress duel uses `sessionStorage`.
- The race start is stored as `performance.timeOrigin + performance.now()` (an epoch-based high-resolution timestamp), allowing elapsed time to be recomputed on the next page without adding interval ticks.
- This is a local two-player timing tool. Both drivers' lap entries are the same shared two-lap stopwatch splits; the declared finishing order is selected by the users. It does **not** independently time two physical cars or determine a winner automatically.
- Clearing browser site data can remove local race records. Use Export JSON for backups.
- IndexedDB availability can vary in private browsing or restricted browser contexts.

## Browser support

Modern browsers with ES2017+, `performance.now()`, `sessionStorage`, `localStorage`, `Blob`, and IndexedDB. JavaScript must be enabled.

## License

MIT — see [LICENSE](LICENSE).
