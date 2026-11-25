# Which template is better: judgments by hand

Each file is one round of judgments from the page "Template Weights" (pairs of templates for the same picture; the
judge picks the one they would rather cut, or says there is no difference). They are kept to tune the weights of
`templateScore` (src/lib/generator/templateScore.ts) and, later, to fit or test any other measure of a template.

A round: `round`, `judgedAt`, `slidersWhenJudged` (what the page's weights stood at, which the judge could see), and
`pairs`, each with `pick` (`a`, `b`, `same`, or `null` where not judged), `siteChose` (which of the two the site
made that day, where one was), and both templates in full: `design` (the site's HeartDesign, coordinates rounded to
0.001), the score's `terms` as they were computed then, `necksMm` (each lobe's narrowest neck printed 80 mm wide)
and `oneTemplate`. The designs are what matters: every measure can be computed again from them.

| Round | Pairs | Notes |
|---|---|---|
| 2026-11-25 | 12 | First round. Weights reaching all eleven usable picks exist: thin 10–30 with a neck free from 4.5–5 mm; tips, turns and a second template are hardly constrained yet. `stocking94` is left out of fits: its A is thin only by the score's measure of that day (points of paper at a corner, not pieces that tear). |

The stored `terms` are the score's as it stood when the round was judged. In the round of 2026-11-25 that includes
`concave` (each strip's share of its convex hull left empty), which the score no longer has: since main c278cb98 the
term is `winding`, how much longer the cuts are than straight lines between their ends (`cutExcesses`). Compute the
terms again from the designs rather than reading the stored ones.
