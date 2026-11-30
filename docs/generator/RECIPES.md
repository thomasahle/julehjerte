# Stored hidden cuts

The generator builds a heart's hidden cuts from constructions: panels, gates,
seams, legs and their retries. On the board circle and in the circle frames
these leave cuts that step and hook around the motif. The exact-outline search
Mal uses (`static/inverse/core/exact`) finds templates for the same picture
with straight hidden cuts from the motif's corners to the squares' corners,
board squares of one colour split where that helps, and often less weak paper.
It takes seconds to minutes and its solver is not in the page's bundle, so it
runs offline and the page keeps what it found.

## Topologies

A frame's picture at a size setting is fixed rings (the board's checks, the
frame's rays) and the motif scaled with its circle. Its outline changes shape
only at a few sizes, where the circle passes a corner of the board. Between
them every picture has the same rings with the same corners, so one solved
template draws all of them: its cuts run from the same corners as the corners
move. The generator's `picture` is the outline; two pictures have the same
topology when they have as many rings, each with as many corners (a vertex
turning more than 20°, or one another ring meets).

## The recipe

`src/lib/generator/recipes.ts`. Each slit of each paper is a list of pieces in
the picture's sheet: a stretch of one ring's outline, between two places, which
that paper alone cuts; or a hidden cut both papers cut, straight between two
places or through the bends the search gave it, each given along and across
the cut as a share of its length. A place is the k-th corner of ring r and a
share u of the way to the next. The picture's rings overlap where its parts
are combined even–odd (a check and the circle laid over it), so its outline
can turn from one ring to another at a corner of one on the other's side; a
place there is named by that corner. Two rings can also cross at a vertex of
neither (a motif over a check's side): a place there is their crossing, named
on one ring with the other as `x`. And two rings can share a side that
cancels (two checks of a colour side by side): a cut along it is hidden, so
the script calls a piece of a slit visible only where the picture's colour
changes across it, not wherever it lies on a ring.

A recipe lists the sizes (whole percents) and the space around the motif it
was checked at, and the corners of each ring. Such a recipe is a motif's solve
(`scripts/generator/solves`); `generate` draws one for the request's size,
space and outline, if any, as the edges of a construction and finishes it like
any other, keeping it only where it cuts cleanly. The page ships no motif's
own: it loads `static/generator/recipes/<style>.json` for the frame chosen
(its topologies' recipes, below), where `index.json` lists it, and passes them
in the request.
The board circle's file also gives, for each featured motif and board, the
size from which the motif is divided, kept whole below it past the touching
circle (`whole`, chosen by `scripts/generator/whole.mjs`; see RESULTS.md).

## A topology's recipe

On the board circle a recipe is a topology's, not a motif's. Inside the circle
the board's lines are cleared (each check and its part inside the circle
cancel even–odd), so the motif is an island that touches none of the board's
outline, and any two motifs whose rings nest alike (one outline; an outline
with a hole; ...) can be drawn into each other without touching the board. The
heart's and the star's solves at 60% on five strips are the same, piece for
piece; only where the hidden cuts land on the motif differs (the heart's dip,
the star's tip). So the topology is the board's outline and how the motif's
rings nest (`nestingOf`), and one recipe draws every motif of it.

In the rays the motif is likewise an island in its circle, and the four
corners the frame's cuts turn over outside the circle take the board's place:
the picture lists them first and the motif's rings after (`motif`: 4), and the
corners' outline is the topology's board.

The board's outline is what the picture shows (`boardOutline`): where the
colour changes, the sides that cancel even–odd left out, as a graph whose
vertices are where three or more pieces of it meet, where it meets the
paper's edge, or where it turns more than 20°, numbered by walking the graph
itself (breadth first from the leftmost vertex on the paper's top edge, each
vertex's edges clockwise from the one it was reached by), so that the numbers
hold while the circle grows. Its rings' corners would not do: as the circle
passes a line it cuts a thin lens into the check beyond, which adds corners to
the rings, but the check's edge just follows the circle there and nothing is
cut along the line. Counted so, the board circle has 3, 5, 10 and 12
topologies on 3, 5, 7 and 9 strips (by the rings' corners, 4, 6, 12 and 15).

Such a recipe (`outline`, `motif` and `places`, see `TopologyRecipe` in
recipes.ts and topologyRecipes.ts) names its places on the board by an edge
of the outline and a share along it, its board stretches as stretches of one
edge, and its places on the motif by their order round each ring (`motifRings`: outer
rings first, each followed by those inside it, all running with positive
area), each with where it lay when solved: its direction from its ring's
centre and its distance as a share of the ring's mean radius. Rings nesting
alike are named by where their centres lay (`rings`), not by the order of
their directions alone: a ring right of the motif's middle lies at 0° or 360°
by a hair, and the polar star's points swapped places between 86% and 87%.
Where the places fall on a particular motif is chosen when it is drawn
(`placeMotif`): each is first put at the point of its ring nearest where it
lay (at a vertex where it lay at one), and where those are in order round the
ring they stay there; else every point a unit apart round
the ring may take a place, the places keep their order, and each goes where
its hidden cuts are shortest. A held recipe (`held`) keeps every place it can
cut from; another moves each to make its cuts short. Its hidden cuts keep the
solve's bends, taken along and across each cut as before. A cut may not cross the outline, nor come nearer than the board's
clearance to it or to another cut away from its ends, nor meet the outline at
under 8° (a cut along a star's point into it meets it at half its tip, which
the generator allows); under 45° it costs more. A thin part of the motif (where
its outline comes back near itself, as the generator's severe pinch has it)
needs a place in it, so that the paper on either side is cut by different
papers.

Where that finds no places (a recipe solved on another motif, whose straight
cuts the motif's branches block, or whose cuts end in the narrow corners
between the circle, the board's circle and its lines), it is placed twice
more; a heart drawn so already is drawn as before. First a cut whose straight
way is blocked goes round the motif (`ways`): through bends two clearances
off the corners of its outline (to within half a clearance) and of the
board's, on the side each corner points to, by the shortest way through them
that keeps clear as a straight cut must. Then the cuts need only cross
nothing, as a held recipe's on its own motif, each place staying where it
lay where its cuts do: the generator judges their paper as it judges a
solve's. Neither is tried where the board's own hidden cuts cross the motif. The
page tries every listed recipe straight before any of these, and draws one
so only where fewer than three drew straight: a recipe drawn only so never
takes the place of one that drew as before. The nisse's 5×5 cuts at 71–77%
then draw on the tree, the yule goat and the snowflake, and the circle's at
86% on the star, tree, heart and diamond. Each such try costs a few tenths
of a second, and a heart's tries together stop once they have checked
`FALLBACK_WORK` straight pieces of cut: the polar star in the rays, where
none draws so, took 2.5 s more a size without it (a third pass, searching
for places with the cuts only crossing nothing, drew 2 of 64 recipes and was
dropped).

A recipe's cuts end where they ended on the motif solved, carried to this
board and motif, and the placement keeps them only the generator's clearance
apart (1.2 units on five strips, 0.86 on seven), less than paper needs (2 mm
of an 80 mm print, 2.5 units): its heart may leave a sliver of paper by a
line, the paper's edge or the motif that tears. So the page refines the best
heart a topology's recipes drew straight while its paper may tear, first by
its hidden cuts' ends (`endsRefined` in generate.ts): it finds where
(`paperFaults`' `where`, each weak piece's widest point), takes the hidden
cuts nearest (within `REFINE_NEAR`), and
moves an end of the nearest a step along its board edge (`movedEnd`: the
stretches of the edge ending there move with it, and it keeps a unit from
every other end on the edge) or round its ring of the motif (`placeMotif`'s
`moves`), ±1.5 and ±3 units; where the lobes share a template, the end's
mirror image across the heart's middle moves too, the mirrored way, so they
still do. The first move whose heart has better cuts (`betterCuts`) is kept,
and it starts again from there, until no move helps or it has drawn
`ENDS_DRAWS` hearts. It compares hearts before their connections are bent
(`improveSharedConnections`), which may rank them otherwise (the wreath at
57% on seven strips: no tear unrefined, one refined), so `fromTopology` bends
each and keeps the firmest (below): a heart so only ever gets better. Where
a weak piece is paper boxed in by the cuts, held only where they meet the
motif (the house at 87% on five strips, one recipe for its pair), no move
frees it: refining moves where cuts end, never which cuts there are. On
every 6th size of the 48 featured motifs (every second of those, both run at
once, for the times) it made 11 page hearts better and none worse on five
strips (311 places the paper may tear → 294) and 14 better, none worse, on
seven (888 → 878); a size took 13% longer on average (2.2 s → 2.5 s on five
strips), most no longer, the butterfly at 99% on five 8 s longer (its tears
15 → 11).

Then, where its paper still tears in a few places (`REFINE_FEW`), the page
refines that heart on its construction's own cuts (`refined`, with the moves
in `cutMoves.ts`): the star at 100% on five strips held only at a 130 mm
print where a millimetre's move of its cuts by an inner corner holds it at
90. A weak piece hangs by a neck: the narrowest place of the widest way from
the piece up to the ear (`paperFaults`' `necks`, a bottleneck search on the
template's grid; the piece is the paper wider than that about it, the neck
where the shortest way on leaves it). By the necks, nearest first, it slides
a switch (where one paper's outline gives way to the other's and a shared cut
leaves: an A edge, a B edge and an AB edge) along its outline (`slideSwitch`,
±0.5, ±1.5 and ±3 units: the outline it passes changes paper and the shared
cut's end follows), then bends a shared cut there across its course
(`bendShared`, ±0.5 and ±1.5 units, at a straight piece's middle, or a bend
it made moved); where the lobes share a template, the move's mirror image
across the heart's middle too. Each move is drawn by finishing the edited
construction anew (no new placement: about twice as fast a draw as a
recipe's) and judged as the page shows it, its shared connections bent. The
first that is firmer is kept (`firmerCuts`: fewer places the paper may tear,
or as many holding at a narrower print, in 10 mm steps, no sharper and not
much busier) and tried again first; moves that draw nothing are not tried
again; up to `REFINE_DRAWS` hearts since the last firmer paper, `REFINE_MOST`
in all. `fromTopology` bends the first heart, the one refined by its ends and
this one, keeps the firmest, and shows it only where it is firmer than the
generator's own heart (a recipe's heart with fewer turns but holding at a
wider print no longer wins). Alone, these moves lost to the ends' on twelve
hearts on seven strips (the church at 75%: none weak → 4), so they come
after them, and where the paper tears in many places a move frees too little
of it to pay for its draws. Against refining by the ends alone, on every 6th
size of the 48 featured motifs, no heart tears more or holds at a wider print:
five strips 43 better (507 places the paper may tear → 471), seven 45 better
(2180 → 2127); the 2 and 4 worse are as torn, a turn or a few millimetres
busier, holding at a narrower print (the yule goat at 75% on seven strips:
190 → 110 mm). A size took 7% longer on average (3.1 s → 3.3 s on five
strips, 3.3 s → 3.5 s on seven), half no longer.

Paper that holds may still hang by a thin neck: a sliver too narrow a piece
for `paperFaults` to count, or a weak piece's neck short of holding. `thinnestNeck` measures it: the narrowest neck, in millimetres, any
paper a tenth of a millimetre wider than its neck hangs by from the ear (the
same bottleneck search). So once its paper is as firm as these moves make it,
`refined` tidies the heart, hearts that hold from the start too: it
straightens the shared cuts' bends sharper than `TIDY_BEND`
(`straightenShared`, the sharpest first), then slides the switches and bends
the shared cuts by the thinnest neck, and keeps a move whose heart, as torn
and holding at as narrow a print as the page finds it, hangs by a neck
`NECK_STEP` wider with cuts no sharper, no busier and at most 2% longer, or
has better cuts by a neck about as wide; up to `TIDY_DRAWS` hearts since the
last kept, `TIDY_MOST` in all. `firmerCuts` so also ranks hearts as firm as
each other by their thinnest neck, up to `NECK_ENOUGH` (4 mm), past which a
neck is wide enough. Against the refining above, on the same featured sizes: thinnest necks
wider on 58, 56, 48 and 34 hearts on three, five, seven and nine strips (mean
2.40 → 2.51 mm, 1.83 → 1.93, 1.54 → 1.63, 1.33 → 1.38), on 21, 11, 11 and 2
of the 30 unseen motifs' every 12th size, and narrower on one heart (the santa
hat at 69% on nine strips, where its paper tears anyway: 0.85 → 0.68 mm at
the same print, its cuts 3 units shorter); no heart tears more or holds at a
wider print, six hold at a narrower one, and the hearts it ranks worse are a
few units longer for their wider necks. A size took 13–21% longer on average
(2.0 s → 2.4 s on three strips, 3.3 s → 4.0 s on five, 3.1 s → 3.5 s on nine),
the median 4–6%. Some of those necks were none: the search then read one cell
of its grid in a plain corner of paper as a piece (see below), and the star at
75% on three strips, given here as tidied from a neck of 1.2 mm to 6.7 mm,
hung by 6.7 mm before too.

A heart whose lobes share a template (`lobesShareTemplate`) and a tip of
whose picture lies on its middle (the sheet's diagonal: the star's top tip)
is cut down that tip by both papers, each paper's point there an 18° needle
of a 36° tip. No such heart is without them, so `cutMeasures` counts those
needles (`middleNeedles`, within `MIDDLE_NEEDLE` of the middle) as sharp tips
only, not as places the paper may tear: counted so, the star's symmetric
solves on five strips at 87–100% lost to a recipe with two templates whose
hidden cuts zigzag across the circle, and the page drew that (the start
heart at 100%). Within 8 mm of such a needle, where an 18° point is still
under 2.5 mm wide, the neck search counts no piece of paper (`thinnestNeck`'s
`spared`, `kept`: the paper kept, not cut away, where the paper between it
and a cut nearby would look a neck); how wide the needle is held counts as a
neck instead (`middleNeedleBases`: how far apart the cut's two legs are where
the first of them turns away, the star's top tip held where a paper's cut
leaves its flank for a hidden cut). Tidying looks at a heart's six narrowest
necks (`necksOf`, each next found with the paper about those before cut away,
on that lobe's template alone), compared narrowest first, or, none 0.25 mm
apart, by 0.5 mm wider all told (a neck that widens past others as narrow
leaves each place in the order a little wider), and its moves tried by the
narrowest first: around a star's tip several are thin. A wider neck may cost
two hidden turns more (`NECK_TURNS`). No neck in that order counts narrower
than the one before it (with the paper about that one cut away, a way round
it may be narrower than any the heart has); while the paper may tear, only
the narrowest counts for a wider neck (small gains further down led the dog
on seven strips at 75% away from the neck that tears); and a move kept for
better cuts holds the three narrowest about as wide (`NECKS_HELD`; all six
held, the penguin on seven strips at 75% kept 58 hidden turns of the 34 that
straightening takes it to). Tidying also lays a shared piece whose ends lie on the board
circle along it (`followArc`), where the picture shows none of the circle
there, cuts no sharper, busier or narrower and at most 3% longer: a hidden
cut is not quite invisible, and looks best along a line the picture shows
elsewhere. A heart whose lobes are mirror images but for a hair (a cut split
once more on one side than the other) is cut from one template where that
measures no worse (`mirroredLobes`, within 1% of the square: the gingerbread
man on five strips at 100%). While the cuts are refined the page shows the
hearts found on the way (`onProgress`): the generator's own, then a recipe's
first drawing where that already cuts firmer, under a bar saying it is
improving the cuts.

The user's report of the star at 100% on five strips: its top tip's paper
still hung narrow, where a longer hidden cut would hold it wider. The tidying
above did not move it, for four reasons. The needle's hold was not measured
(the switch, 7.4 mm from the tip, lay within the 8 mm left out); the 8 mm
cut away made necks of 1.4 mm of the paper between it and the circle, which
no move widens, and tidying ranked its moves by those. A move of a heart
whose lobes share a template moves its mirror image too, and that was looked
for at the image itself, where the star's lobes, sharing a template while a
unit apart, have no point: every move came to nothing, undrawn. It now moves
the points of the cuts nearest the image, within `MIRROR_NEAR`. And a switch
slid 3 units down the flank met the hidden cut at 51°, where the grid's one
cell farthest from the stepped cuts was half a cell wider than those about
it: a piece, hanging by a neck of 1.2 mm. A piece is now more than a cell of
it. Tidying also kept moves by better cuts and a neck about as wide at each
step, narrowing a neck by steps (the star's tip 2.48 → 2.28 → 2.21 mm for two
units shorter): it now keeps them only while its necks are about as wide as
those it began with; and a bend straightened or a cut laid along the circle
that it did not keep is not tried again. The star on five strips at 81–100%:
its top tip held 2.5 mm → 3.6–4.2 mm wide, its cuts up to 1% longer (100%:
1182 → 1195 units).

A pair's recipes were chosen once; a better one found later for some of its
motif sizes takes no other's place. `pairs.mjs` with `EXTRA=1` keeps a pair's
shipped recipes and adds, after them, each motif's own best solve where that
makes one of its sizes better (`betterCuts`), screened only where the shipped
recipes draw two templates or paper that may tear at a middle size. They are
marked `extra`, and drawn for the motif they were solved on alone: the page
draws a pair's first recipes as before, until `TOPOLOGY_TRIES` of them draw,
and then, where none of those is clean with one template, up to as many of
the motif's own extra ones (`storedDrawings`), and refines the best of the
first and, where drawn it already tears less or shares a template the other
does not, the best of the extras, keeping the firmest (`fromTopology`): the
heart it drew before stays one to choose from. Candidates that make a pair's
hearts better at the most motif sizes (`EXTRA_MOST`, 0) placed fewer weak
pieces still (on five strips 470 → 426, against 450), but six hearts on seven
and nine strips tore more with them. On the featured motifs, 257 recipes →
398 (137 extra), 524 KB → 747 KB gzipped. The star on five strips at 99%: two
templates, 29 hidden turns → one template, 26, its paper as firm; 87%: one
place the paper may tear, two templates, 58 turns → one template, 26.

With all of the above, against the page before, on every 6th size of the
featured motifs: places the paper may tear 437 → 436, 470 → 450, 2127 → 2073
and 3944 → 3862 on three, five, seven and nine strips; thinnest necks, as one
search finds them on both, wider on 25, 52, 41 and 52 hearts (mean 2.83 →
2.89 mm, 2.20 → 2.31, 1.87 → 1.95, 1.58 → 1.68) and narrower on one (the
stocking at 45% on nine strips: 2.28 → 1.18 mm, its cuts a turn fewer: its
own solve, drawn with 14 hidden turns, beat the pair's recipe refined to a
2.84 mm neck with 17, more than `NECK_TURNS` busier); 1, 1, 3 and 4 hearts
holding at a narrower print (the bauble at 51–63% on nine strips: 190 → 110,
170 → 100, 160 → 90 mm), and four clean that were hard to cut. One heart tears
in a place less but holds at a wider print and needs two templates (the bell
at 81% on seven strips: 12 places, 160 mm → 11, 180 mm); the others ranked
worse are as firm, a turn or two or a few units busier for wider necks (here
or, as the page does not measure, at a needle's hold or the second or third
narrowest). The rays at 50, 70, 85 and 100%: five hearts better, none worse.
A size took 9–16% longer at the median (2.4 s → 3.0 s mean on three strips,
3.7 → 4.4 on five, 3.7 → 4.3 on seven, 3.3 → 4.0 on nine; the rays as
before).

A recipe whose places lie in mirror pairs across the heart's middle (the
sheet's diagonal; a solve tied so, its places at the corners nearest each
other across it) keeps them in mirror pairs on any motif that is its own
mirror image there (to a unit), so the heart's two lobes share one template
(`lobesShareTemplate`). One place of each pair is kept and the other put at
its mirror image (at the corner nearest it where the kept one is at a
corner: a place a hair beside a corner adds a segment to one lobe only, and
the lobes no longer match); a place paired with itself goes where its ring
crosses the middle between its neighbours (at the corner there, or a hair
beside it, where the tip itself is too sharp to cut from). The cheapest of
three ways to choose which place is kept (those right of the middle, those
left, each pair's cheaper) is taken where every cut is clear and the places
keep their order; else the places stay as found. Drawn so, the heart's 5×5
solves at 45–86% keep one template on the tree, house and diamond at nearly
every size (9 of 30 such draws without it, 24 with), and over the page's
recipes at five sizes on ten symmetric motifs 33 draws gain one template and
none loses it.

The page loads the frame's `board.json` as well, and `generate` makes its own
heart first, then draws up to three of the topology's recipes for the size and
keeps the best where it beats its own (`fromTopology`): fewer places the paper
may tear (the paper check at 80 mm, `paperNecks`, and needles), then one
template for both lobes over two, then sharp tips, hidden turns and length,
as below. Its sharp tips are then bent as the generator bends its own, a tip
with its mirror image in the other lobe where the lobes share a template,
which they go on sharing (bent one at a time, the star's 96% lost its one
template for four fewer sharp tips). They are drawn on its own heart's
picture (whole, or on a larger circle, where it keeps the motif so). A recipe
whose places all lie on the motif's outline (`motifFit`: it was solved on this
motif, at whatever size) is drawn first, the one solved for this size
(`solved`) first of those: held, it is that solve, so a solved motif keeps
every heart its own recipes drew. A held recipe's places a hair off the
outline (`exact`) are drawn there only where they fall within half a unit of
where it places them: on its own motif at the size solved. A motif no recipe was solved for
draws its topology's all the same: the butterfly, which never solved, is one
outline like the star (an owl, with its eyes as holes, is another topology).

Off a board, whose circle the generator's own heart tells its picture, a
recipe held on the motif at a size it is `solved` for is drawn before that
heart is made, and where it cuts cleanly the topology's next two beside it,
the best kept (`fromSolve`): `topology.mjs` lists it there only where it beats
the generator's heart, so any that beats it does too. In the rays the
wreath's own heart takes 13–30 s past 54%, its solve a fifth of a second.

## Hidden cuts drawn short, in every figure frame

A finished figure heart's hidden cuts are drawn anew, whatever made them
(`shortened` in generate.ts, the last step of `generate`; a heart that is hard
to cut is left alone). A hidden cut that leaves the middle of a square's arc
and bends on its way makes the paper whose line came along the arc turn back
on itself into the cut. So each hidden cut of the construction (`sharedCuts`)
is drawn straight (`redrawShared`), and each of its ends may move: to the next
corner of that paper's line (`slideToCorner`, where the line then runs
straight on into the cut; the board's circle and grid lines count as lines
there), or, on the motif, to the point nearest the cut's other end
(`slideNearest`). An end on the heart's middle line stays, and where the lobes
share a template a cut is drawn only together with its mirror image, the
mirrored way. Each cut's ways are ranked by their length, `BEND_COST` a bend
and a penalty where a line and the cut make less than `HAIRPIN` degrees, and
checked by the builder's cheap checks before a heart is drawn. Tried: every
cut's best way at once; every cut's best way that moves no end on the motif;
then one cut at a time, the most gained first, up to `SHORTEN_DRAWS` hearts or
`SHORTEN_FAILS` not kept, on the heart a round was kept for as on the first
where none was (the round that put the star's cuts on the squares' corners at
88% left its two cuts across the lower arms slanted: each is then put square
to the arm's side). A heart is kept only where no measure of `cutMeasures` is
worse and its cuts are shorter, no fault by itself grows (weak places, loose
paper, needles, sharp tips), it is not hard to cut where the other was not,
its lobes still share a template to the millimetre where they did, no neck is
narrower by `neckAsWide`, and its thinnest neck is no narrower at all where
that is under 2 mm; nor is either lobe's own thinnest, unless the heart's
thinnest gets wider. What is tried after a kept round must also hook no end of
a hidden cut more (`cutHooks`: an end leaving 30° or more off the straight
line to the cut's other end, as a cut meeting an outline at a narrow angle is
bent to leave it squarely) and leave the thinnest neck as wide as the round
did, however wide: `neckAsWide` holds necks only up to `NECK_ENOUGH`, and
step upon step a bird tidied to hang by 4.8 mm went to 4.0.

A heart on a finer board than its frame's usual one has no picture known
(`picture`), which `cutMeasures` reads the hidden cuts from, and is left as
built (a third of the featured hearts in Stråler). Run there with the hidden
cuts taken as those both lobes cut, the pass helps most (2026-11-25: weak
places 26 → 17 over the 21 such hearts it changed in Stråler) but costs one
to three seconds a heart, its trial hearts fitting the outline's runs anew:
branch `claude/hooks-nopicture`, not on main.

Measured on the 49 featured motifs (2026-11-24, against the hearts before):
Cirkel · Lige store tern on five strips at seven sizes from 50 to 100%, 171 of
343 hearts changed (weak places 218 → 202, sharp tips 105 → 96, turns along
hidden cuts 5434 → 4405); on three, seven and nine strips 44 of 98, 66 of 147
and 49 of 98 (on nine strips at 90%, needles 265 → 89); with 9% of air 51 of
98. At 50, 70 and 90%: Stråler 30 of 147, Kiler 27, Tæt om figuren 23,
Strålekrans 71, Cirkel med dobbelt bort 64, Tern i spidserne 61 (weak places
96 → 80), Små motiver 27, Figur i ternene 6. No heart of these 1960 has a
fault more, a narrower neck under 2 mm, a template more or is newly refused. Of the
identity hearts 206 of 711 figures changed, none worse; their pictures differ
by single cells along the outlines (at most 28 of the 25 600), where a cut's
end is rounded into the outline at another place. A heart takes 0.03–0.1 s
longer in most frames, about 0.3 s in Små motiver and on the board.

Going on after a kept round, with the hook rule and each lobe's neck held
(2026-11-25, the same 1960 hearts against those of the day before): 131
changed, 27 of them on five strips, 18 on nine, 24 in Cirkel med dobbelt
bort, 13 in Strålekrans. Over the changed hearts weak places went 1172 → 1141,
hooked ends of hidden cuts 118 → 82, the cuts 2311 units shorter in all. No
heart has a fault more or is newly refused, but the pig in Tern i spidserne at
50%: it has the 2.8 mm neck of one template back that the pass had taken to
1.9 mm, and with it one hooked end. Of the identity hearts 41 of 711 figures
changed, none worse; all text hearts are as they were. A heart the pass goes
on with takes up to 0.4 s longer.

Where stored cuts and the generator's own heart are both at hand (Cirkel ·
Lige store tern, Stråler), `firmerCuts` chooses between them before this
pass, by measures compared in a fixed order. Since 2026-11-30 the one set
aside is finished too and kept where it is surely the better
(`surelyBetter` in templateScore.ts): no term of the template score is more
than the other's (thin paper, hidden length, winding, tips, turns), it needs
no second template and has no hooked end more, its hidden cuts are shorter by
three hundredths of the square's side at the least, and nothing tears that
held (`tearsNoMore`). It asks for no weighing of the terms; where one term is
less and another more the first choice stands, and such pairs are what the
weights are to be judged on. Of 1150 hearts of the fifty list figures, asked
for as the page asks, 18 changed, all on the board (five strips at eleven
sizes from 50 to 100%: 14 of 550; seven strips at six: 4 of 300; Stråler: 0
of 300): hidden cuts 1496 → 1330 hundredths, hidden turns 11 → 1 quarter
turns, hooked ends 12 → 1; none with a term, a tip or a tear more; pictures
within 31 cells of 25 600. Finishing the second heart takes 0.4 s.

Since 2026-11-30 a text's heart goes through the same pass, in the frames
whose picture is known before the cuts are (Helt ind til teksten on equal
checks, Tern, Cirkel med dobbelt bort; the pass leaves a heart without a
picture alone, as it does a figure's). Its rule is the strict one: nothing
may tear that held, no tip more, cuts shorter. On the 156 text hearts of the
identity run in those frames and in Tekst i ternene (13 texts in three
fonts): Helt ind til teksten 36 of 39 changed, sharp tips 68 → 14, needles
14 → 7, pieces under 2 mm 195 → 151, hidden cuts 4231 → 3648 hundredths;
Cirkel med dobbelt bort 21 of 39, pieces under 2 mm 37 → 18, hooked ends
29 → 4, hidden cuts 2461 → 1954; Tern 22 of 39, pieces 125 → 117, hooked
ends 159 → 131; Tekst i ternene none. No heart has a piece, tip or needle
more; four in Helt ind til teksten end one hidden cut hooked where they lose
two to five tips (the first round does not look at hooks). A text in Helt ind
til teksten takes 0.8 s longer, one in Cirkel med dobbelt bort 0.5 s.

A script that asks `generate` for a board heart has to ask as the page does
(request.ts), or it measures hearts no visitor gets: `keepWhole` between 70%
and the size the board's file divides the motif from, and the `layout` the
70% heart reported.

## One recipe for each pair, on every board

On the board circle a picture is of two topologies: the outer one, the
board's outline as blobs (`boardOutline` with no corner for a turn): where the
circle stands among the squares, whatever its size; and the inner one, how
the motif's rings nest. Some outer ones are the same on several boards (the
circle past the middle lines' ends on five, seven and nine strips). The
board's recipes are one for each pair of an outer and an inner topology ("We
don't need a separate recipe for each motif x size. Only one for each
topology"), up to three for a pair: `pairs.mjs` chooses them. Every solve on
any board is a candidate for each pair it was solved in, held and made short;
at each motif and size judged it is carried to the outline there
(`transferTopology`: a place keeps its share along its blob's edge between
the corners both outlines have, one gone with the stretch to it) and drawn
beside the generator's own heart, first at one size of each board and motif,
then the best few at every size judged. The one that beats the generator's
heart at the most motif sizes (then: the fewest places the paper may tear,
the fewest hidden turns) is kept, then each next that adds the most motif
sizes where the best of those kept beats it.

Each is stored once, with the outline it was solved on (`frame`: the blobs'
signature, each blob edge's ends, middle and whether it runs along the
paper's edge, the corners along each, and the blob edge each of its own
edges lies along). The page carries it from there to the outline of any
picture of its pair, at any size on any board (`carryTopology`), draws it,
refines it (above) and keeps it where it beats the generator's own heart: no
sizes are listed, and a motif nobody solved draws its pair's recipes on
whatever outline its picture has. A blob edge can run from a vertex round
back to it (two blobs touching at a corner of the squares); a stretch from
that vertex lies at either end of it.

The first 114 recipes shipped (78 pairs; 1.3 MB, where the topologies' 505 listed
recipes took 2.2 MB) were chosen on the 49 featured motifs, every third size
of each board, on a slider tried on a branch (the circle's radius growing
evenly over the settings). On this slider, every sixth size, against the
topologies' recipes (both refined): on 30 motifs nobody solved, as good (five
strips 28 sizes better, 27 worse, 178 places the paper may tear → 184; seven
17 better, 10 worse, 1107 → 1099); on the featured motifs, whose own solves
the topologies' recipes listed, five strips 72 better, 119 worse (621 → 601),
seven 46 better, 62 worse (2381 → 2389), most of those turns and length only;
as fast (2.2 s a size on five strips, 2.0 s on seven). Where no candidate
beat the generator's heart in a pair (203 pairs of 281, 1196 of 3724 motif
sizes judged, most on seven and nine strips), the page draws the generator's
own. `UNSOLVED=file` writes those pairs; one solve for each with five or more
motif sizes, at its most common motif's middle size, kept wherever it draws
cleanly (`recipes.mjs` with `KEEP_ALL` and `OUT_FILE`, into
`<motif>.board-<strips>.pair<size>.json`, from nothing and then from the
generator's own heart), gave 18 of 85 (the 13 pairs more): those solves name
their sizes as that slider had them (`slider: 'even'`), and `pairs.mjs`
converts them on the circle they were made for (`solvedAt`). A second round,
one solve for each pair still without (203, those of one motif size too),
kept 28. `ADD=1` chose only for the pairs without recipes and kept the
shipped ones as they were, so a heart the page drew changes only where a new
pair's recipe beats it: 11 pairs more, 126 recipes (89 pairs, 1.5 MB). Every
sixth size on the page's slider, 34 motif sizes better and none worse (the
featured motifs on five strips 4, seven 10, nine 16; the 30 nobody solved on
nine strips 4). A third, at a motif or size of each pair not tried before
(`pair-queue.mjs`; 159 pairs, the 33 others have only sizes tried), kept 14:
6 pairs more, 133 recipes (95 pairs, 1.7 MB), 13 motif sizes better and none
worse (featured seven strips 5, nine 2; the 30 on seven 5, nine 1).

Most of those solves found no start in time (101 of 159; 120 s instead of 30
found none of 8 either). The generator's own heart is a solve too:
`recipes.mjs` with `OWN` reads its cuts as the solve's, with no search (each
point a hair off a ring put on it, the ring's own points followed between, its
hidden cuts straightened), into `<motif>.board-<strips>.own<size>.json`. For
each pair without a recipe, each motif's best heart and middle size (up to
eight a pair): 159 of 678 draw (most of the others meet themselves wrongly
where the heart's curve runs along a ring), and carried to the other sizes of
their pairs they beat the generator's heart there: 60 pairs more, 202 recipes
(155 pairs; 2.9 MB, 0.38 MB as sent), 118 motif sizes better and none worse
(featured three strips 16, five 27, seven 45, nine 20; the 30 on five 3, seven
2, nine 5); a size draws more recipes, so the page takes longer (median on
seven strips 1.7 → 1.9 s, nine strips' unseen 1.0 → 1.2 s). 126 pairs, 567 of
the 3724 motif sizes, still draw the generator's own heart: 93 with no
candidate that draws, 33 whose candidates beat it nowhere.

Read from its curves, a heart of the generator's met itself wrongly mostly
for four reasons. It is now read from the cuts it was built from
(`constructionOf`: each heart's straight edges and its own copy of the motif,
hard to cut or not), each edge's family the construction's rather than the
picture's colours (a line following the circle through a square of one
colour), split where it passes a ring's point (the corner of the squares a
line runs along), on the picture with the construction's motif (the generator
shrinks a motif a little where nothing finishes at its size, by 2.5% for the
mitten on seven strips at 78%). And a recipe's hidden cut can be one paper's
alone (`one`, see `RecipeChord`): the generator's lines crossing the circle to
the motif where the other paper covers them, which a recipe of shared hidden
cuts could not hold. One that makes a weave but does not finish at its own size
(hard to cut there) is still a candidate. Of 487 hearts, 375 are candidates
(the others: the motif's rings not the picture's, cuts curved to build, or
meeting wrongly still), and 91 of the 119 pairs left have one; 7 pairs more,
210 recipes (162 pairs; 0.39 MB as sent), 13 motif sizes better and none worse
(the snowman at 99% on five, seven and nine strips: 2, 10 and 10 places the
paper may tear to 1, 2 and 3). The 91 pairs' candidates beat the generator's
heart nowhere: most are its own heart at some size, the same there.

Where the generator wins at a size whose pair has recipes, mostly a recipe
carried from another motif does not finish (five and seven strips: 100 and 109
of 241 and 269 such sizes), its paper too narrow there: the editor's crossing
or spacing check, or a severe pinch. Moving one of its places round its ring
rescues almost none (3 of 3360 hearts finished). But the generator itself
finishes such a heart as hard to cut (see `hardToCutResult`), and a recipe's
never did: where the generator's heart is hard to cut and no recipe's
finishes clean, the recipes' cuts are finished its way, and the heart shown
where it is no harder to cut (as wide a spacing kept, no more narrow strips)
and cuts better (`harderStored`): the cow on seven strips at 45% from five
places the paper may tear to none. Every sixth size: the featured motifs 20,
27, 17 and 23 sizes better on three, five, seven and nine strips, none worse,
the 30 others unchanged; 0.3 to 0.5 s more at the sizes it tries. `pairs.mjs`
judges a candidate so too (where the generator's heart is hard to cut and the
candidate does not finish clean, through `fromTopology`): 14 pairs more, 225
recipes (176 of 281 pairs), the featured motifs 10 and 13 sizes better on three
and five strips, none worse.

Where the generator's heart tears or is hard to cut, a search from it at its
worst size (TEMPLATE=1) mostly finds no start: the model's own start fails. The
counting CDCL's start from Mal's exact search (a prototype, on the local branch
claude/cdcl-theories-proto: `CDCL=60`, its loop theory, in `model.js`) finds one
for 30 of the 80 such pairs, kept as candidates (`.cdcl` solves, KEEP_ALL). One
pair more, 226 recipes (177 pairs): the swan on nine strips at 51 and 57%, from
11 and 10 narrow strips to 7 (no longer hard to cut at 57%), none worse. 104
pairs, 421 of the 3724 motif sizes, still draw the generator's heart: 80 with
candidates that beat it nowhere, 24 with none.

Screened at one size of a few of its motifs, a candidate that loses there was
dropped though it wins at others; with TIES=1 a pair keeps the candidate drawn
at the most of its sizes, beating the generator's heart or not (the page shows
it only where it does, see `fromTopology`). And a point of the generator's
cuts off every ring (where one paper's leg meets a shared cut) is anchored once
for both papers, and a construction's motif a point or two off the picture's
is still its own: 30 pairs more, 256 recipes (207 of 281 pairs; 11 of them
beat the generator's heart where they were chosen), the featured motifs 5, 3
and 5 sizes better on five, seven and nine strips, the unseen 2 on nine, none
worse; at the same load 1 to 2% more time on seven and nine strips, the
medians unchanged. 74 pairs, 329 motif sizes, have no recipe: 54 whose
candidates draw at none of their screened sizes, the moon and stars' 3 whose
candidates do not fit the picture's outline, and the elephant's 17 (the
generator refuses it on every board, and the exact search finds no topology).
A fourth round of exact solves for the 54 (`.r4pair`, two sizes each not yet
solved with the counting CDCL's start, from the generator's heart and else from
nothing): 57 of 70 find no topology in time, 18 kept; one pair more, 257
recipes (208 pairs): the hedgehog on seven strips at 45 to 69%, the places the
paper may tear from 6 to 8 to 1 to 5 (still hard to cut), each about 2 s slower
to draw (finished hard to cut, see `harderStored`).

    node scripts/generator/pairs.mjs <motif>...      # every board, up to three recipes a pair
    ADD=1 node scripts/generator/pairs.mjs <motif>... # only for the pairs the page has none for
    EXTRA=1 ADD=1 node scripts/generator/pairs.mjs <motif>... # and extra recipes for those it has
    node scripts/generator/pair-queue.mjs <unsolved.json> <solves>... # the next round's solves

## Making recipes

    node scripts/generator/recipes.mjs <motif> board 5          # solves, every size, 45–100%
    SYMMETRY=1 node scripts/generator/recipes.mjs heart board 5   # a mirror-symmetric motif
    TEMPLATE=1 node scripts/generator/recipes.mjs gi-squirrel rays 0 80 90   # from the generator's hearts
    node scripts/generator/topology.mjs board 5 <motif>...         # the topologies' recipes
    node scripts/generator/topology.mjs rays - <motif>...          # a frame without a board

A frame's solves go to `scripts/generator/solves/<motif>.<style>.json` (the
board's `.board.json`, the rays' `.rays.json`); they are not shipped.
`topology.mjs` writes the frame's `static/generator/recipes/<style>.json` (the
rays'; the board's is `pairs.mjs`'s, above). Beside them, `<motif>.board-<strips>.sym.json` holds tied
(mirror-symmetric) solves of the symmetric motifs, made at five to ten fixed
sizes a board, from the generator's own heart as the search's start, each kept at
every size of its outline where it cuts cleanly, for `topology.mjs` to judge:
`recipes.mjs` itself starts from nothing and keeps a solve only where it beats
the generator. A file of solves made on an outline the motif has since
changed carries that outline (`contours`), and its solves are turned into
topology recipes on it: the circle's, made on a 63-gon before the circle
became an exactly symmetric 64-gon, are `circle.board-5.63gon.json` and
`circle.board-5.sym.json`. `topology.mjs` turns every one into its topology's (`topologyOf`),
draws each, held and made short, on every motif given of its topology at
every third size, beside the generator's own heart, and keeps at each size the
up to three that make the page's choice beat the generator's own heart for the
most motifs; the sizes between take the nearest's. Each held recipe is also
listed at the sizes it was solved for where it is the best of its motif's
solves there and beats the generator's heart (`solved`): the page draws only
three, and with every clean tied solve kept the star had six of its own at
71–81%. A solve is held as converted at its first size, and converted again at
the first size where that draws worse than the solve itself (the bauble's
93–96% solve, converted at 93%, left a sharp tip at 96%), so each size it was
made for keeps its cuts; a held solve whose pieces another solve has is judged
on its own motif only. For the board it wrote `static/generator/recipes/board.json`
until the pairs' recipes replaced its choice (2026-10-30).
Give it the motifs the page features (`MOTIF_GROUPS` in catalog.ts), so its
choice is not just the solved motifs'. `<motif>.board-<strips>.cover.json` holds
solves made where the motif's topology had no recipe, from the generator's own
heart at a few sizes. `ADD=1` keeps every recipe the shipped file has and adds
the run's only for topologies it has none for on that board, so no heart the
page draws already changes.

The script groups the sizes by topology and solves each group at its first
size not yet covered, then draws that solve at every size of the group through
the generator's own path (`fromStoredRecipe`). A size keeps it where the heart
cuts cleanly and is better than the generator's own heart, judged in turn by
the places its paper may tear (weak paper at the 80 mm print, where the paper
check is there, and needles), one template for both lobes over two, sharp
tips, turns along its hidden cuts and its cuts' length: the first that
differs decides, and a tie keeps the
generator's, and a heart with no fewer places that may tear wins by its
tips only if its cuts are not much busier (at most a quarter more hidden
turns and a twentieth more length). (Weak paper alone first let in solves
with six needles; tips alone, a snowflake with twice the hidden turns.)

The engine's own checks are stricter about clearance than the site's: they
fail the generator's clean star hearts on five strips at 72–95%. So a solve
the engine doubts is drawn all the same, and the generator's path judges it. (The heart at 55% on five
strips keeps its own four short symmetric cuts: the solved one meets the
heart's curve at two sharp tips.) It tries up to four solves a group and writes the motif's file for
the frame, replacing that board's recipes.

A recipe may not change what a size shows: its heart's woven picture must be
within half a percent of the generator's own. The plain picture is not always
the generator's: on a board past the touching circle it keeps some motifs
whole (the diamond at 80–85%, the circle in the edge squares' colour) and
places large ones on their enclosing circle (the star at 88–96%), as the page
learns from the hearts it has made. So the script makes the generator's own
heart at each size first, solves on the picture it tells (`picture(request,
known)`: place, board, circle, enclosed, whole), and stores that as the
recipe's `known`; the generator draws the recipe on the same picture.

`REJUDGE=1` solves nothing: it draws the file's recipes for the board again at
every size they list and keeps only the sizes that still pass, for files made
under older rules. The script judges hearts as the page compares them
(`cutMeasures`, `betterCuts` in cutQuality.ts, with the paper check).

The rays' solves were first shipped as each motif's own recipes, kept only
over runs of at least three neighbouring sizes so that the slider never met a
lone template (without the rule the nisse kept recipes at 45, 47–48, 56, 69,
71, 75–76, 93 and 99–100%, four templates taking turns with the generator's).
As solves they now keep every size they cut at, and `topology.mjs` chooses
the topologies' recipes every third size, a size between taking the nearest's.
They were renumbered once for the picture with the frame's corners first.
`frameRecipes.test.ts` checks that the page's files are one a frame, its
topologies' recipes, none a motif's own.

A motif drawn mirror-symmetric is solved with the heart's two halves tied: a
few seconds a solve rather than minutes, and the heart symmetric. The ties
need the picture exactly symmetric, and a motif drawn by hand is off by a hair
(the star's axis at 0.005), so `SYMMETRY=1` solves on the motif made exactly
symmetric (each point averaged with the one nearest its mirror image) and
checks the recipes on the motif itself: a place is a corner, so the recipe
draws on both. A size whose outline the ties still refuse (the circle through
a corner of the board) is solved untied. Without ties the search fails more
often, mostly on paper and slits crossing on the largest boards.

`TEMPLATE=1` starts each solve from the generator's own heart at that size: its
cuts are read onto the picture's outline as the search's template, which it
repairs where they do not fit. In the rays a search from nothing runs out of
time at the start (the squirrel at 80–84%); from the generator's heart it takes
three to five seconds. `VERBOSE=1` prints each size's measures beside the
generator's, and why a size is not kept.
