/**
 * Seed catalog — the real InsertCoin Olympia robot menu.
 *
 * REAL (from app/mappings.py LIVE_DRINKS + Toast menu export):
 *   toastItemGuid, toastName, makrRecipeId, makrRecipeName
 * REAL (from "Signature Cocktails.md"): glass, garnish, ingredient list
 * SAMPLE (replace when Daniel / Toast menu provides them):
 *   price (→ Toast menus/v2 item price), image (→ owner photos), description,
 *   ml volumes + ABV (→ Makr Shakr GET /recipes ingredients[].quantity / alcoholPerc)
 */
import type { Drink, DrinkCategory, Ingredient, MakrRecipe, ToastMenuItem } from "../types";

const img = (slug: string) => `${import.meta.env.BASE_URL}images/drinks/${slug}.jpg`;

const oz = (n: number) => Math.round(n * 30);
const I = (name: string, ounces: number, abv = 0): Ingredient => ({ name, ml: oz(ounces), abv });

export function abvOf(ings: Ingredient[]): number {
  const vol = ings.reduce((s, i) => s + i.ml, 0);
  if (!vol) return 0;
  return ings.reduce((s, i) => s + i.ml * i.abv, 0) / vol;
}

type Def = Omit<Drink, "abv" | "enabled" | "image"> & { imageSlug: string; enabled?: boolean };

const PRICE: Record<DrinkCategory, number> = {
  Signature: 14,
  Potions: 13,
  "Level Up": 18,
  Fishbowls: 22,
  Variants: 15,
  Classics: 14,
};

const defs: Def[] = [
  {
    id: "smash-bandicoot", displayName: "Smash Bandicoot", toastName: "Smash Bandicoot",
    toastItemGuid: "0c2ef898-e812-474d-a6e6-30bdeb58d4d4", makrRecipeId: "699e266928b5565aa7e1978c", makrRecipeName: "Smash Bandicoot",
    category: "Signature", price: PRICE.Signature, imageSlug: "smash-bandicoot", glass: "Pint", garnish: "Cherry nose, orange-wedge ears",
    description: "Peach vodka, passionfruit and a sunrise of orange and pineapple with a grenadine float.",
    ingredients: [I("Peach Vodka", 2, 0.35), I("Passionfruit Syrup", 0.5), I("Orange Juice", 2.5), I("Pineapple Juice", 2.5), I("Grenadine", 0.25)],
    tags: ["fruity", "bestseller"], featured: true,
  },
  {
    id: "breath-of-the-wild", displayName: "Breath of the Wild", toastName: "Breath of the Wild",
    toastItemGuid: "7ab40a11-42bc-4767-a601-1c586aa1431b", makrRecipeId: "699e27fd150580fec1d983bb", makrRecipeName: "Breath of the Wild",
    category: "Signature", price: PRICE.Signature, imageSlug: "breath-of-the-wild", glass: "Rocks", garnish: "Dried pineapple",
    description: "Malibu, blue curaçao and fresh lime over pineapple — an island in a rocks glass.",
    ingredients: [I("Malibu", 1.5, 0.21), I("Lime", 0.75), I("Blue Curaçao", 0.75, 0.25), I("Pineapple Juice", 2.5)],
    tags: ["tropical"], featured: true,
  },
  {
    id: "fish-bowl", displayName: "Fish Bowl", toastName: "Fish Bowl",
    toastItemGuid: "10b67c71-eaf4-48f9-8153-560dc3167aff", makrRecipeId: "699e2a240e8e7c5a32bb157c", makrRecipeName: "Fish Bowl",
    category: "Fishbowls", price: PRICE.Fishbowls, imageSlug: "fish-bowl", glass: "Fish Bowl", garnish: "Nerds, glow cube, Swedish fish, gummy shark",
    description: "The shareable classic: blue raspberry, Malibu and peach over Nerds with a glow cube.",
    ingredients: [I("Blue Raspberry Vodka", 0.75, 0.35), I("Well Vodka", 0.75, 0.4), I("Malibu", 0.75, 0.21), I("Peach Schnapps", 0.75, 0.15), I("Blue Curaçao", 0.4, 0.25), I("Starry", 6)],
    tags: ["shareable", "bestseller"], featured: true,
  },
  {
    id: "health-potion", displayName: "Health Potion", toastName: "Health Potion",
    toastItemGuid: "6e6a6256-5fc8-4155-a352-9d49e25bd419", makrRecipeId: "699e2b570e8e7c5a32bb1af6", makrRecipeName: "Health Potion",
    category: "Potions", price: PRICE.Potions, imageSlug: "health-potion", glass: "Potion bottle", garnish: "Smoke bubble",
    description: "Huckleberry vodka, watermelon and raspberry — restores 50 HP. Served under a smoke bubble.",
    ingredients: [I("Huckleberry Vodka", 1, 0.35), I("Watermelon Pucker", 1, 0.15), I("Raspberry Purée", 0.5), I("Cranberry Juice", 1.5), I("Starry", 2)],
    tags: ["smoke bubble"],
  },
  {
    id: "mana-potion", displayName: "Mana Potion", toastName: "Mana Potion",
    toastItemGuid: "5c150294-c936-4a2f-af9c-864d20556bd4", makrRecipeId: "699e2bc928b5565aa7e1b5a8", makrRecipeName: "Mana Potion",
    category: "Potions", price: PRICE.Potions, imageSlug: "mana-potion", glass: "Potion bottle", garnish: "Smoke bubble",
    description: "Blue raspberry and lemon vodka with curaçao and lime. Refills your mana bar.",
    ingredients: [I("Blue Raspberry Vodka", 1.25, 0.35), I("Lemon Vodka", 1.25, 0.35), I("Blue Curaçao", 0.5, 0.25), I("Sweetened Lime", 0.4), I("Starry", 2)],
    tags: ["smoke bubble"],
  },
  {
    id: "peachy-princess", displayName: "Peachy Princess", toastName: "Peachy Princess",
    toastItemGuid: "d9a72121-8970-4219-b926-030bf4b02f82", makrRecipeId: "699e2ccb150580fec1d995e5", makrRecipeName: "Peachy Princess",
    category: "Signature", price: PRICE.Signature, imageSlug: "peachy-princess", glass: "Pint", garnish: "Peach ring",
    description: "Peach vodka, schnapps and peach syrup topped with Starry. Royalty in a pint glass.",
    ingredients: [I("Peach Vodka", 1.5, 0.35), I("Peach Schnapps", 0.75, 0.15), I("Peach Syrup", 0.5), I("Starry", 5)],
    tags: ["sweet"],
  },
  {
    id: "the-vader", displayName: "The Vader", toastName: "The Vader",
    toastItemGuid: "f02b3d3e-a10e-46b8-882f-ebc8f94a2067", makrRecipeId: "699e2d6f150580fec1d997a6", makrRecipeName: "The Vader",
    category: "Signature", price: PRICE.Signature, imageSlug: "the-vader", glass: "Rocks", garnish: "—",
    description: "Tequila and blackberry, dark as the side it comes from. Upgrade to Herradura.",
    ingredients: [I("Tequila", 1.5, 0.4), I("Blackberry Syrup", 0.5), I("Starry", 3)],
    tags: ["dark", "tequila"],
  },
  {
    id: "chug-jug", displayName: "Chug Jug", toastName: "Chug Jug",
    toastItemGuid: "6b50a185-7a6b-4a69-be26-2888074e8f5f", makrRecipeId: "699e2f3a150580fec1d99c16", makrRecipeName: "Chug Jug",
    category: "Signature", price: PRICE.Signature, imageSlug: "chug-jug", glass: "Pint", garnish: "Cherry",
    description: "Vanilla vodka, Midori and orange bitters under Blue Hawaiian Punch. Full shield.",
    ingredients: [I("Vanilla Vodka", 1.5, 0.35), I("Midori", 0.75, 0.2), I("Orange Bitters", 0.1, 0.4), I("Blue Hawaiian Punch", 5)],
    tags: ["sweet"],
  },
  {
    id: "mango-rum-punch", displayName: "Mango Rum Punch", toastName: "Mango Rum Punch",
    toastItemGuid: "5b3bee32-8911-42b7-9a7f-ff65c049a22c", makrRecipeId: "699e3043150580fec1d9a561", makrRecipeName: "Mango Rum Punch",
    category: "Signature", price: PRICE.Signature, imageSlug: "mango-rum-punch", glass: "Pint", garnish: "Cherry",
    description: "Malibu Mango, pineapple and Starry — sunshine on tap.",
    ingredients: [I("Malibu Mango", 2, 0.21), I("Pineapple Juice", 3), I("Starry", 3)],
    tags: ["tropical"],
  },
  {
    id: "triforce", displayName: "Triforce", toastName: "Triforce",
    toastItemGuid: "d9e7ccb0-5474-4be3-a14a-37fbcd07028e", makrRecipeId: "699e31080e8e7c5a32bb3486", makrRecipeName: "Triforce",
    category: "Signature", price: PRICE.Signature, imageSlug: "triforce", glass: "Pint / shot pyramid", garnish: "Gold luster dust",
    description: "Pineapple rum, passionfruit and pineapple with gold luster dust. Courage, wisdom, power.",
    ingredients: [I("Pineapple Rum", 2, 0.35), I("Passionfruit Syrup", 0.75), I("Pineapple Juice", 2)],
    tags: ["gold", "tropical"], featured: true,
  },
  {
    id: "blackberry-bourbon-smash", displayName: "Blackberry Bourbon Smash", toastName: "Blackberry  Bourbon Smash",
    toastItemGuid: "6b9dca8d-858f-4fd6-824a-a9ce7dc41c5e", makrRecipeId: "699e3344150580fec1d9ba53", makrRecipeName: "Blackberry Bourbon Smash",
    category: "Signature", price: PRICE.Signature, imageSlug: "blackberry-bourbon-smash", glass: "Pint", garnish: "Mint and blackberry",
    description: "Muddled mint, Old Crow bourbon, blackberry and lime, topped with soda.",
    ingredients: [I("Old Crow Bourbon", 2, 0.4), I("Blackberry Syrup", 0.5), I("Lime Juice", 0.75), I("Soda", 3)],
    tags: ["bourbon"],
  },
  {
    id: "master-sword", displayName: "Master Sword", toastName: "Master Sword",
    toastItemGuid: "f74a8293-283d-4c91-903a-99e118d22ba8", makrRecipeId: "699e353f28b5565aa7e1df1d", makrRecipeName: "Master Sword",
    category: "Signature", price: PRICE.Signature, imageSlug: "master-sword", glass: "Rocks", garnish: "Cherry, luster dust",
    description: "Gin, blue curaçao and elderflower with shimmering luster dust. Upgrade to Hendrick's.",
    ingredients: [I("Gin", 1.5, 0.4), I("Blue Curaçao", 0.5, 0.25), I("Elderflower Liqueur", 0.5, 0.2), I("Starry", 3)],
    tags: ["gin", "shimmer"],
  },
  {
    id: "lvlup-smash-bandicoot", displayName: "Level Up · Smash Bandicoot", toastName: "LVLUP Smash Bandicoot",
    toastItemGuid: "21c3024e-9655-43e6-93b3-236e20c6f9af", makrRecipeId: "699e271b28b5565aa7e19f0d", makrRecipeName: "Level Up Smash Bandicoot",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-smash-bandicoot", glass: "Pint", garnish: "Cherry nose, orange-wedge ears",
    description: "Smash Bandicoot with a premium pour and a double shot of attitude.",
    ingredients: [I("Premium Peach Vodka", 3, 0.35), I("Passionfruit Syrup", 0.5), I("Orange Juice", 2), I("Pineapple Juice", 2), I("Grenadine", 0.25)],
    tags: ["premium"],
  },
  {
    id: "lvlup-peachy-princess", displayName: "Level Up · Peachy Princess", toastName: "LVLUP Peachy Princess",
    toastItemGuid: "a24aaec8-b19a-456d-8681-4b9d9e68ca0f", makrRecipeId: "699e2d220e8e7c5a32bb1fb7", makrRecipeName: "Level Up Peachy Princess",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-peachy-princess", glass: "Pint", garnish: "Peach ring",
    description: "The princess, promoted: a premium peach pour.",
    ingredients: [I("Premium Peach Vodka", 2.5, 0.35), I("Peach Schnapps", 0.75, 0.15), I("Peach Syrup", 0.5), I("Starry", 4)],
    tags: ["premium"],
  },
  {
    id: "lvlup-vader", displayName: "Level Up · Vader", toastName: "LVLUP Vader",
    toastItemGuid: "1610da40-fdcf-46b6-80a3-50ab2570326e", makrRecipeId: "699e2e8428b5565aa7e1b9ff", makrRecipeName: "Level Up Vader",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-vader", glass: "Rocks", garnish: "—",
    description: "The Vader with Herradura. Join the premium side.",
    ingredients: [I("Herradura Tequila", 2.5, 0.4), I("Blackberry Syrup", 0.5), I("Starry", 2.5)],
    tags: ["premium", "tequila"],
  },
  {
    id: "lvlup-blackberry-bourbon-smash", displayName: "Level Up · Blackberry Bourbon Smash", toastName: "LVLUP Blackberry Bourbon Smash",
    toastItemGuid: "1a10e28e-d3d4-4b65-bdb7-0b0575b908b7", makrRecipeId: "699e33df28b5565aa7e1d57b", makrRecipeName: "Level Up Blackberry Bourbon Smash",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-blackberry-bourbon-smash", glass: "Pint", garnish: "Mint and blackberry",
    description: "Buffalo Trace takes the smash to the next level.",
    ingredients: [I("Buffalo Trace", 2.5, 0.45), I("Blackberry Syrup", 0.5), I("Lime Juice", 0.75), I("Soda", 2.5)],
    tags: ["premium", "bourbon"],
  },
  {
    id: "lvlup-triforce", displayName: "Level Up · Triforce", toastName: "LVLUP Triforce",
    toastItemGuid: "c886c423-587d-4a1c-aca3-73f80413b2bd", makrRecipeId: "699e31a428b5565aa7e1c9b3", makrRecipeName: "Level Up Triforce",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-triforce", glass: "Pint", garnish: "Gold luster dust",
    description: "Planteray Pineapple for the full triforce of flavor.",
    ingredients: [I("Planteray Pineapple", 2.5, 0.35), I("Passionfruit Syrup", 0.75), I("Pineapple Juice", 2)],
    tags: ["premium", "gold"],
  },
  {
    id: "lvlup-master-sword", displayName: "Level Up · Master Sword", toastName: "LVLUP Master Sword",
    toastItemGuid: "b07a3f40-2b7a-4641-b2cd-4f2c2a47a332", makrRecipeId: "699e360c0e8e7c5a32bb589a", makrRecipeName: "Level Up Mastersword",
    category: "Level Up", price: PRICE["Level Up"], imageSlug: "lvlup-master-sword", glass: "Rocks", garnish: "Cherry, luster dust",
    description: "Hendrick's-forged. The blade that seals the darkness.",
    ingredients: [I("Hendrick's Gin", 2.5, 0.41), I("Blue Curaçao", 0.5, 0.25), I("Elderflower Liqueur", 0.5, 0.2), I("Starry", 2.5)],
    tags: ["premium", "gin"],
  },
  {
    id: "long-island-iced-tea", displayName: "Long Island Iced Tea", toastName: "Long Island Iced Tea",
    toastItemGuid: "97e4ac35-0151-4052-b77e-fed853c400b1", makrRecipeId: "674e499b50f95416951266c0", makrRecipeName: "Long Island Iced Tea",
    category: "Classics", price: PRICE.Classics, imageSlug: "long-island-iced-tea", glass: "Collins", garnish: "Lemon wheel",
    description: "Five spirits, sour and cola. The robot never forgets a pour.",
    ingredients: [I("Vodka", 0.5, 0.4), I("Gin", 0.5, 0.4), I("Rum", 0.5, 0.4), I("Tequila", 0.5, 0.4), I("Triple Sec", 0.5, 0.3), I("Sour", 1), I("Cola", 2)],
    tags: ["classic", "strong"],
  },
  {
    id: "fairy-tonic-potion", displayName: "Fairy Tonic Potion", toastName: "Fairy Tonic Potion",
    toastItemGuid: "9026547e-ede7-4b1f-aeb9-f62927431978", makrRecipeId: "674e49209354cd22ed3f657d", makrRecipeName: "Fairy Tonic Potion",
    category: "Potions", price: PRICE.Potions, imageSlug: "fairy-tonic-potion", glass: "Potion bottle", garnish: "Smoke bubble, luster dust",
    description: "Vodka, lime and pomegranate shaken with luster dust and sealed with a smoke bubble.",
    ingredients: [I("Vodka", 1.5, 0.4), I("Lime", 0.5), I("PAMA Pomegranate", 0.75, 0.17), I("Starry", 2)],
    tags: ["smoke bubble", "shimmer"],
  },
  {
    id: "mai-tai", displayName: "Mai Tai", toastName: "Mai Tai",
    toastItemGuid: "dd5e3d9e-5669-496a-ab6e-0d840bddbe4a", makrRecipeId: "6811718b30d821010c6c1401", makrRecipeName: "Mai Tai",
    category: "Classics", price: PRICE.Classics, imageSlug: "mai-tai", glass: "Rocks", garnish: "Mint, lime",
    description: "Rum, orgeat, curaçao and lime — the tiki standard.",
    ingredients: [I("Light Rum", 1, 0.4), I("Dark Rum", 1, 0.4), I("Orange Curaçao", 0.5, 0.3), I("Orgeat", 0.5), I("Lime Juice", 0.75)],
    tags: ["classic", "tiki"],
  },
  {
    id: "tequila-smash-bandicoot", displayName: "Tequila Smash Bandicoot", toastName: "Tequila Smash Bandicoot",
    toastItemGuid: "e4bfc47d-0b92-496b-a595-12ba3bcaaab4", makrRecipeId: "699e28d10e8e7c5a32bb0dca", makrRecipeName: "Tequila Smash Bandicoot",
    category: "Variants", price: PRICE.Variants, imageSlug: "tequila-smash-bandicoot", glass: "Pint", garnish: "Cherry nose, orange-wedge ears",
    description: "Smash Bandicoot swapped to tequila.",
    ingredients: [I("Tequila", 2, 0.4), I("Passionfruit Syrup", 0.5), I("Orange Juice", 2.5), I("Pineapple Juice", 2.5), I("Grenadine", 0.25)],
    tags: ["tequila"],
  },
  {
    id: "rum-vader", displayName: "Rum Vader", toastName: "Rum Vader",
    toastItemGuid: "41b10349-bf2b-4467-8471-292934e20aab", makrRecipeId: "699e2ebc28b5565aa7e1ba7e", makrRecipeName: "Rum Vader",
    category: "Variants", price: PRICE.Variants, imageSlug: "rum-vader", glass: "Rocks", garnish: "—",
    description: "The Vader, rum edition.",
    ingredients: [I("Dark Rum", 1.5, 0.4), I("Blackberry Syrup", 0.5), I("Starry", 3)],
    tags: ["rum"],
  },
];

export const SEED_DRINKS: Drink[] = defs.map(({ imageSlug, enabled, ...d }) => ({
  ...d,
  image: img(imageSlug),
  abv: abvOf(d.ingredients),
  enabled: enabled ?? true,
}));

/** Relative popularity weights used by the order generator (sample). */
export const POPULARITY: Record<string, number> = {
  "smash-bandicoot": 16, "fish-bowl": 13, "breath-of-the-wild": 11, "health-potion": 9, "mana-potion": 8,
  "peachy-princess": 9, "the-vader": 7, "triforce": 7, "chug-jug": 6, "mango-rum-punch": 6,
  "blackberry-bourbon-smash": 5, "master-sword": 5, "long-island-iced-tea": 5, "fairy-tonic-potion": 4,
  "mai-tai": 3, "tequila-smash-bandicoot": 3, "rum-vader": 2, "lvlup-smash-bandicoot": 3,
  "lvlup-peachy-princess": 2, "lvlup-vader": 2, "lvlup-blackberry-bourbon-smash": 2, "lvlup-triforce": 2, "lvlup-master-sword": 2,
};

/** Makr Shakr recipe list as GET /recipes would return it for the live bar (sample ingredients). */
export const SEED_RECIPES: MakrRecipe[] = [
  ...SEED_DRINKS.map((d) => ({
    id: d.makrRecipeId, name: d.makrRecipeName, categoryId: "cat-" + d.category.toLowerCase().replace(/\s/g, "-"),
    price: d.price, ingredients: d.ingredients, barId: "66ffb6121d52e5ae1da74091",
  })),
  // Older duplicates that exist on the live bar (seen in _work/2026.9.30/live-recipe-ids.json)
  { id: "674e4843b06a2e975da5c4db", name: "Breath of the Wild (2024)", categoryId: "cat-legacy", price: 14, ingredients: [], barId: "66ffb6121d52e5ae1da74091" },
  { id: "674e4773b06a2e975da5c449", name: "Smash Bandicoot (2024)", categoryId: "cat-legacy", price: 14, ingredients: [], barId: "66ffb6121d52e5ae1da74091" },
  { id: "674e4451b06a2e975da5c174", name: "Fish Bowl (2024)", categoryId: "cat-legacy", price: 22, ingredients: [], barId: "66ffb6121d52e5ae1da74091" },
  { id: "6abf0e11a23b9b75b4019a10", name: "Cherry Moscow Mule", categoryId: "cat-signature", price: 14,
    ingredients: [I("Cherry Vodka", 2, 0.35), I("Lime", 0.5), I("Grenadine", 0.75), I("Ginger Beer", 4)], barId: "66ffb6121d52e5ae1da74091" },
  { id: "6abf0e3fa23b9b75b4019a31", name: "Golden Apple", categoryId: "cat-seasonal", price: 22,
    ingredients: [I("Bumbu Rum", 2, 0.35), I("Cinnamon Apple Syrup", 1.5), I("Lemon Juice", 0.75), I("Ginger Ale", 4)], barId: "66ffb6121d52e5ae1da74091" },
];

/** Toast drink items that are NOT yet mapped — what the Mapping Center surfaces. */
export const SEED_UNMAPPED_TOAST: (ToastMenuItem & { image: string })[] = [
  { guid: "c1f0a7d2-5b8e-4d3a-9f21-7e6c4b2a9d10", name: "Cherry Moscow Mule", menuGroup: "Cocktails (21+)", price: 14, image: img("cherry-moscow-mule") },
  { guid: "b7e3d9a1-2c4f-4e8b-a613-5d9f0c7e2b44", name: "Golden Apple Cocktail", menuGroup: "Seasonal", price: 22, image: img("golden-apple") },
  { guid: "a92c4e17-8d3b-4f6a-b250-1e7d9c3f6a85", name: "Margarita Flight", menuGroup: "Cocktails (21+)", price: 24, image: img("triforce") },
];

export const SEED_TOAST_MENU: ToastMenuItem[] = [
  ...SEED_DRINKS.map((d) => ({ guid: d.toastItemGuid, name: d.toastName, menuGroup: "Cocktails (21+) (No Refunds)", price: d.price })),
  ...SEED_UNMAPPED_TOAST.map(({ image: _i, ...t }) => t),
];

export const CATEGORY_COLORS: Record<DrinkCategory, string> = {
  Signature: "#d8b26a",
  Potions: "#a78bfa",
  "Level Up": "#34d399",
  Fishbowls: "#60a5fa",
  Variants: "#f472b6",
  Classics: "#fb923c",
};
