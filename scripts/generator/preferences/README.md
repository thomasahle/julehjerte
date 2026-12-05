# Which template is better: judgments by hand

Each file is one round of judgments from the page "Template Weights" or "Weighted Rule Measured" (pairs of templates
for the same picture; the judge picks the one they would rather cut, says there is no difference, or says that both
can be improved). They are kept to tune the weights of
`templateScore` (src/lib/generator/templateScore.ts) and, later, to fit or test any other measure of a template.

A round: `round`, `judgedAt`, `slidersWhenJudged` (what the page's weights stood at, which the judge could see), and
`pairs`, each with `pick` (`a`, `b`, `same`, `neither` = both can be improved, which says nothing about which is
better, or `null` where not judged), `comment` (the judge's own words, where they wrote any), `siteChose` (which of the two the site
made that day, where one was), and both templates in full: `design` (the site's HeartDesign, coordinates rounded to
0.001), the score's `terms` as they were computed then, `necksMm` (each lobe's narrowest neck printed 80 mm wide)
and `oneTemplate`. The designs are what matters: every measure can be computed again from them.

| Round | Pairs | Notes |
|---|---|---|
| 2026-11-25 | 12 | First round. Weights reaching all eleven usable picks exist: thin 10–30 with a neck free from 4.5–5 mm; tips, turns and a second template are hardly constrained yet. `stocking94` is left out of fits: its A is thin only by the score's measure of that day (points of paper at a corner, not pieces that tear). |
| 2026-12-01 | 14 | Second round: pairs where the other candidate is shorter but has one thing more (a sharp tip, a second template, a narrower neck). The weights of round one hold: tips 5 (two tips for 10 units and six for 30 were both "same"), a second template about 60 (26 units shorter was not worth it, 52 shorter with a wider neck was, "but it should be made symmetric"), necks above 2 mm may narrow for shorter cuts (4.0 → 2.4 mm for 15 units: b). New: a neck from 3.2 to 1.7 mm is not worth 30 units (`r2-hat90`: a), so a piece under 2 mm costs a step, not only its logarithm. Three pairs are `neither`, with what to do instead: move hidden cuts' ends to corners and along the curves, and use fewer hidden cuts. |
| 2026-12-01-weighted-rule | 14 | The same heart made by the shortening pass under its rule of the day (a) and under the weighted score (b), main 3fcb5858. Eight b, five same, one neither, no a. Wide necks narrowed to 2.3–3.6 mm for 6–33 units were all b. |
| 2026-12-02-shorter-hidden-cuts | 10 | One heart before (a) and after (b) the shortening pass began to weigh, to take out hidden cuts and to draw them as mirror images, main 1210bb81 against c3e9dcda. Four b, two a, one same, three neither. Both a are hearts made one template by mirrored hidden cuts: the one template did not make up for thinner paper (a penguin's neck 2.8 → 2.3 mm). Three comments are "Impossibly thin spot on both hearts" (necks of 0.7 to 1.9 mm): a piece under 2 mm outweighs what the pass changes. |
| 2026-12-05-thin-places | 6 | One heart as the site made it (a) and with a trial step that slides the ends of hidden cuts away where paper hangs by under 2 mm (b), main a471519a against aeb0b381. Six b. With them: "Most of them are improved, but just a bit. most could be improved a lot more." Three comments: the narrow parts could be widened even more than to 2.3 mm (heart at 94%); the holly at 60% on seven strips and the polar star at 80% look as if they could have one symmetric template. |

The stored `terms` are the score's as it stood when the round was judged. In the round of 2026-11-25 that includes
`concave` (each strip's share of its convex hull left empty), which the score no longer has: since main c278cb98 the
term is `winding`, how much longer the cuts are than straight lines between their ends (`cutExcesses`). Compute the
terms again from the designs rather than reading the stored ones.
