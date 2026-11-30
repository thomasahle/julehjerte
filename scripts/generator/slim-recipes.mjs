// A frame's stored hidden cuts (static/generator/recipes/<frame>.json) say each recipe's frame in full, and the
// board's 398 recipes have 113 frames between them: nearly half the file is said again. For the page to
// fetch, the same file with each frame said once (`frames`) and each recipe naming its own by number:
// <frame>.slim.json, a third smaller as it is sent. The page puts the frames back (`wholeRecipes` in
// src/lib/generator/request.ts), so the recipes it works from are the same (checked here, each time); the
// scripts and tests keep reading the whole file. Written for the frames `slim` lists in recipes/index.json, before each build (package.json
// `prebuild`); not kept in git.
//
//   node scripts/generator/slim-recipes.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** The recipe file with each frame said once. */
function slim(file) {
	const index = new Map(), frames = [];
	const recipes = file.recipes.map((recipe) => {
		if (recipe.frame === undefined) return recipe;
		const key = JSON.stringify(recipe.frame);
		if (!index.has(key)) {
			index.set(key, frames.length);
			frames.push(recipe.frame);
		}
		return { ...recipe, frame: index.get(key) };
	});
	return { ...file, frames, recipes };
}

/** The whole file a slim one stands for, as the page makes it (`wholeRecipes`). */
function whole({ frames, recipes, ...file }) {
	return { ...file, recipes: recipes.map((recipe) => (recipe.frame === undefined ? recipe : { ...recipe, frame: frames[recipe.frame] })) };
}

const dir = fileURLToPath(new URL('../../static/generator/recipes/', import.meta.url));
const { slim: names = [] } = JSON.parse(await fs.readFile(`${dir}index.json`, 'utf8'));
for (const name of names) {
	const text = await fs.readFile(`${dir}${name}.json`, 'utf8'), file = JSON.parse(text), made = slim(file);
	// The build stops here rather than publish cuts that are not the stored ones.
	const back = whole(JSON.parse(JSON.stringify(made))), same = (key) => JSON.stringify(back[key]) === JSON.stringify(file[key]);
	if (!Object.keys(file).every(same) || Object.keys(back).length !== Object.keys(file).length) throw new Error(`${name}: the slim file does not give the whole one back`);
	await fs.writeFile(`${dir}${name}.slim.json`, JSON.stringify(made));
	console.log(`${name}: ${text.length} -> ${JSON.stringify(made).length} bytes, ${made.frames.length} frames for ${file.recipes.length} recipes`);
}
