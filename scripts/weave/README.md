# Weaving films

Each gallery heart's page can show the heart being cut, woven and hung, in 3D (the "Fletning"
tile under the heart). The film is a recording of a paper simulation, made here, offline, once
per heart; the page only plays it. A recording holds the paper's shape through the film and
nothing of how it looks: the page draws it live, so the visitor can turn and zoom it, and it is
drawn in the paper colours the heart has on the page (`src/lib/weave/papers.ts`).

A heart without a recording (a visitor's own heart, a shared one, a gallery heart the simulator
has not done) gets a film all the same: `src/lib/weave/sketch.ts` works one out in the browser
from the heart's cuts, in a few milliseconds. It has the same steps and words and ends as the
same weave, but its movements are a formula, not simulated paper: strips are laid one crossing
at a time and may pass through each other on the way. It never refuses a heart.

    static/hearts/<id>.svg --unweave.py--> run.npz --pack.py--> static/weave/<id>.jhb

- `unweave.py`, `cutmesh.py`, `labels.py`, `verify.py`: the simulator. It reads the cuts of a
  heart's SVG, meshes the two halves as paper, starts from the finished weave and takes it apart
  crossing by crossing; played backwards that is the weaving. `NOTES.md` says how it works.
- `pack.py`: turns a run into the compact recording the page fetches (`.jhb`: quantised
  positions, delta-coded and deflated, with the steps' times and tags).
- `repack.mjs`: a recording written small ('JHB2'; `static/weave/unpack.js` reads it and says how it is
  laid out): a coarser lattice with its own step in height, only the points that move, each one's
  step told against its neighbours across the mesh, all through a range coder (`rangeWriter.mjs`),
  and the mesh on whole steps. Under a seventh of the size with every frame kept: the 97 films go
  from 366 MB to 49 MB, 95 of them under 1 MB.
  `node scripts/weave/repack.mjs IN.jhb OUT.jhb [--every K | --under BYTES]`; `--report` prints the
  sizes for every frame step. It reads its file back with the player's own reader before writing
  it. The player never unpacks such a film whole: it keeps every 16th frame and reads the others as
  they are shown (the longest film holds 28 MB that way; unpacked it is 280 MB, which is what a
  recording as pack.py writes it takes). A recording that does not end as it was written is
  refused, and the page shows the film worked out from the cuts. ON TRIAL (December 2026): four hearts have small recordings
  in `static/weave/small` (under 1 MB) and `static/weave/every` (every frame), shown with
  `?film=small` and `?film=every` on the heart's page; the recordings themselves are as before.
- `viewer.html`: the simulator's own viewer, kept as the reference `static/weave/film.js` (the
  page's player) was made from.
- `films.mjs`: makes the films of the gallery's hearts and keeps `films.json`.
- `films-data.mjs`: what `films.json` means; shared with `scripts/generate-heart-data.mjs`.

## Making films

    python3 -m venv .venv-weave && .venv-weave/bin/pip install -r scripts/weave/requirements.txt
    export WEAVE_PYTHON=$PWD/.venv-weave/bin/python

    node scripts/weave/films.mjs --list          # what there is, and what is stale
    node scripts/weave/films.mjs --dry           # which hearts the simulator can do (seconds each)
    node scripts/weave/films.mjs --jobs 3        # every heart without an up-to-date film
    node scripts/weave/films.mjs kogle stjerne   # these hearts
    npm run generate:heart-data                  # tell the pages (also part of every build)

A heart takes from a few minutes to half an hour of one core, more for many strips. `--until
08:30` stops a long run at that time; what is done is kept, and the next run goes on with the
rest. Commit `films.json`, the new `static/weave/*.jhb` and `src/lib/data/heart-meta.json`
together.

## films.json

One line per heart that has been tried:

- `design`: hash of the cuts the film was made from (`designHash`: the SVG without its names,
  texts and credits). When a heart is redrawn the hash no longer matches, the build leaves the
  film out with a warning (it never fails), and `films.mjs` makes it again.
- `outcome`:
  - `clean`: paper never passed through paper.
  - `unclean`: the film was made, but a strip that would not go through a loop was carried
    through paper (`magic` strips, over `magicFrames` frames), or `bad` frames have paper in
    paper. Shown all the same; see `SHOWN` in `films-data.mjs`.
  - `unsupported`: the simulator cannot do this heart yet; `reason` is its own explanation
    (the cuts do not divide the halves into strips it can follow, or the finished weave
    cannot be laid out flat without paper in paper).
  - `failed`: the run broke; `reason` is its last line, and `tmp/weave/<id>/` holds its log.
- `v`, `bytes`: the recording's own hash and size. The page fetches `<id>.jhb?v=<v>` and
  knows the size beforehand for its progress bar.
- `seconds`, `crossings`, `stretch`, `retries`, `simSeconds`: the film's length as recorded,
  the crossings woven, the most the paper stretched (%), draws that needed a second try, and
  how long the simulation took.

## The page's side

- `src/lib/data/heart-meta.json` carries `film: { v, bytes } | null` per heart
  (`generate-heart-data.mjs`), so a page knows whether to offer the tile without asking the
  server.
- `src/lib/components/detail/HeartStage.svelte` shows the tile;
  `src/lib/components/detail/WeaveFilm.svelte` is the film's card (caption, transport);
  `src/lib/weave/film.ts` fetches three.js, the player and the recording when the tile is
  first chosen; `src/lib/weave/words.ts` words each step in Danish and English from its tag.
- `static/weave/film.js` is the player: `viewer.html`'s script with the page taken off. The
  weaving itself is shown faster than it was recorded (`WEAVE_PACE` in `WeaveFilm.svelte`);
  the cutting before it and the hanging after it are drawn by the player and keep their pace.
