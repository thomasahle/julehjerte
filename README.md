# Juleflet Designer

The code behind **[juleflet.dk](https://juleflet.dk/)**: free templates for Danish woven Christmas hearts
(flettede julehjerter), and tools for designing your own. Print a template, cut it from two colours of
paper, and weave.

- **[The gallery](https://juleflet.dk/)** — 100 templates from easy to expert, each as an A4 PDF.
  For example the [classic heart](https://juleflet.dk/hjerte/classic-3x3/), the
  [star](https://juleflet.dk/hjerte/stjerne/), the [pine cone](https://juleflet.dk/hjerte/kogle/) and the
  [falcons](https://juleflet.dk/hjerte/falke/) of Frederiksberg's coat of arms.
- **[Design your own heart](https://juleflet.dk/design/)** — pick a
  [figure](https://juleflet.dk/design/figure/) or write a [text](https://juleflet.dk/design/text/), choose a
  frame and the paper colours, and download the template.
- **[The editor](https://juleflet.dk/editor/)** — draw the cuts yourself, curve by curve.
- **[How to weave a heart](https://juleflet.dk/saadan-goer-du/)** — the steps, with drawings
  ([in English](https://juleflet.dk/en/how-to/)).
- **[The history of the woven heart](https://juleflet.dk/historie/)**
  ([in English](https://juleflet.dk/en/history/)).
- **[About the site](https://juleflet.dk/om/)**, and the whole site [in English](https://juleflet.dk/en/).

<img width="823" height="741" alt="Screenshot 2025-12-18 at 7 53 14 AM" src="https://github.com/user-attachments/assets/cfca1398-ceaf-4be2-b9c9-31fbd6dff6db" />


## Adding a heart

One SVG in `static/hearts/` (with its Danish and English names and descriptions written into it)
and one id in `hearts.jsonc` in the project root, then
`npm run generate:heart-data` — the steps are in [docs/ADDING-A-HEART.md](docs/ADDING-A-HEART.md).


## Similar websites

- [Majbrit og Erik Ginnerskov](http://ginnerskov.dk/hjerter.php) - Anderledes flettede hjerter
- [Alt Om Hobby](https://www.altomhobby.dk/e-bog/Julehjerte-skabeloner.pdf) - Skabeloner tilflettede julehjerter
- [Gerth Stølting Brodal](https://cs.au.dk/~gerth/julehjerter/) - Flettede Julehjerter med bogstaver
- [Papermatrix](https://papermatrix.wordpress.com/links/) - Links til mange andre hjerter
- [Johan's Hjerter](https://johansjulehjerter.dk/) - wonderfully creative cuts


## Testing and release checks

`npm test` runs application tests and the complete inverse suite, including timed
quality benchmarks. To run the inverse release gates separately, use
`npm run test:inverse:ci`; `npm run benchmark:inverse:ci` runs the advisory cases.
The heart generator's regressions that build whole hearts take seconds each and
are marked `slow`; `npm run test:slow` runs them with the rest of the generator's
tests, and the deployment workflow leaves them out.

The deployment workflow requires type checks, lint, application tests, inverse
correctness tests and a production build. Fresh image searches with strict
wall-clock quality or routing expectations are registered with `qualityBenchmark`.
They run separately with their original budgets and assertions; misses appear in
the workflow summary and the `inverse-timed-quality-1` / `-2` artifacts (kept seven days).
They do not block deploying an otherwise valid improvement, and the deploy does
not wait for them. A missing or broken benchmark run still fails its reporting
job (shown red in the run), without failing the run.

A push to `main` deploys. `npm run verify` runs the type check and the linter,
the two checks the deploy's first job most often fails on; `git config
core.hooksPath .githooks` (once per clone) runs it before every push to `main`.

Fixed-work geometry, paper connectivity, feature/image-loss and exported-rendering
regressions remain blocking, as do the longer functional photo fits. This does
not change the application's acceptance thresholds or claim every photo can be
solved in ten seconds. The measured old/new comparison and known difficult cases
are recorded in [the checkpoint study](docs/inverse/CHECKPOINT-POLICY-COMPARISON.json).


## License

MIT
