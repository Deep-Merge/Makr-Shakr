"""Hardcoded Toast → Makr recipe maps. Adding a drink is a code change."""

from __future__ import annotations

from typing import TypedDict


class DrinkMap(TypedDict):
    toast_name: str
    toast_item_guid: str
    makr_shakr_recipe_id: str
    makr_shakr_name: str


# Staging (test-api) water placeholders — not the live robot.
STAGING_DRINKS: list[DrinkMap] = [
    {"toast_name": "Smash Bandicoot", "toast_item_guid": "0c2ef898-e812-474d-a6e6-30bdeb58d4d4", "makr_shakr_recipe_id": "6abaf91ca23b9b75b4014836", "makr_shakr_name": "Smash Bandicoot"},
    {"toast_name": "Breath of the Wild", "toast_item_guid": "7ab40a11-42bc-4767-a601-1c586aa1431b", "makr_shakr_recipe_id": "6abaf952a23b9b75b4014851", "makr_shakr_name": "Breath of the Wild"},
    {"toast_name": "Fish Bowl", "toast_item_guid": "10b67c71-eaf4-48f9-8153-560dc3167aff", "makr_shakr_recipe_id": "6abaf9aedc0e1cbe82808a49", "makr_shakr_name": "Fish Bowl"},
    {"toast_name": "Health Potion", "toast_item_guid": "6e6a6256-5fc8-4155-a352-9d49e25bd419", "makr_shakr_recipe_id": "6abaf9d1dc0e1cbe82808a63", "makr_shakr_name": "Health Potion"},
    {"toast_name": "Mana Potion", "toast_item_guid": "5c150294-c936-4a2f-af9c-864d20556bd4", "makr_shakr_recipe_id": "6abaf9e9dc0e1cbe82808a7e", "makr_shakr_name": "Mana Potion"},
    {"toast_name": "Peachy Princess", "toast_item_guid": "d9a72121-8970-4219-b926-030bf4b02f82", "makr_shakr_recipe_id": "6abafa0fdc0e1cbe82808a98", "makr_shakr_name": "Peachy Princess"},
    {"toast_name": "The Vader", "toast_item_guid": "f02b3d3e-a10e-46b8-882f-ebc8f94a2067", "makr_shakr_recipe_id": "6abafa3aa23b9b75b401486d", "makr_shakr_name": "The Vader"},
    {"toast_name": "Chug Jug", "toast_item_guid": "6b50a185-7a6b-4a69-be26-2888074e8f5f", "makr_shakr_recipe_id": "6abafa5cdc0e1cbe82808ab4", "makr_shakr_name": "Chug Jug"},
    {"toast_name": "Mango Rum Punch", "toast_item_guid": "5b3bee32-8911-42b7-9a7f-ff65c049a22c", "makr_shakr_recipe_id": "6abafa7bdc0e1cbe82808ace", "makr_shakr_name": "Mango Rum Punch"},
    {"toast_name": "Triforce", "toast_item_guid": "d9e7ccb0-5474-4be3-a14a-37fbcd07028e", "makr_shakr_recipe_id": "6abafa8adc0e1cbe82808ae9", "makr_shakr_name": "Triforce"},
    {"toast_name": "Blackberry Bourbon Smash", "toast_item_guid": "6b9dca8d-858f-4fd6-824a-a9ce7dc41c5e", "makr_shakr_recipe_id": "6abafa98dc0e1cbe82808b03", "makr_shakr_name": "Blackberry Bourbon Smash"},
    {"toast_name": "Master Sword", "toast_item_guid": "f74a8293-283d-4c91-903a-99e118d22ba8", "makr_shakr_recipe_id": "6abafaa9a23b9b75b401488a", "makr_shakr_name": "Master Sword"},
]

# Live Seattle-021 Insert Coin robot.
LIVE_DRINKS: list[DrinkMap] = [
    {"toast_name": "Smash Bandicoot", "toast_item_guid": "0c2ef898-e812-474d-a6e6-30bdeb58d4d4", "makr_shakr_recipe_id": "699e266928b5565aa7e1978c", "makr_shakr_name": "Smash Bandicoot"},
    {"toast_name": "Breath of the Wild", "toast_item_guid": "7ab40a11-42bc-4767-a601-1c586aa1431b", "makr_shakr_recipe_id": "699e27fd150580fec1d983bb", "makr_shakr_name": "Breath of the Wild"},
    {"toast_name": "Fish Bowl", "toast_item_guid": "10b67c71-eaf4-48f9-8153-560dc3167aff", "makr_shakr_recipe_id": "699e2a240e8e7c5a32bb157c", "makr_shakr_name": "Fish Bowl"},
    {"toast_name": "Health Potion", "toast_item_guid": "6e6a6256-5fc8-4155-a352-9d49e25bd419", "makr_shakr_recipe_id": "699e2b570e8e7c5a32bb1af6", "makr_shakr_name": "Health Potion"},
    {"toast_name": "Mana Potion", "toast_item_guid": "5c150294-c936-4a2f-af9c-864d20556bd4", "makr_shakr_recipe_id": "699e2bc928b5565aa7e1b5a8", "makr_shakr_name": "Mana Potion"},
    {"toast_name": "Peachy Princess", "toast_item_guid": "d9a72121-8970-4219-b926-030bf4b02f82", "makr_shakr_recipe_id": "699e2ccb150580fec1d995e5", "makr_shakr_name": "Peachy Princess"},
    {"toast_name": "The Vader", "toast_item_guid": "f02b3d3e-a10e-46b8-882f-ebc8f94a2067", "makr_shakr_recipe_id": "699e2d6f150580fec1d997a6", "makr_shakr_name": "The Vader"},
    {"toast_name": "Chug Jug", "toast_item_guid": "6b50a185-7a6b-4a69-be26-2888074e8f5f", "makr_shakr_recipe_id": "699e2f3a150580fec1d99c16", "makr_shakr_name": "Chug Jug"},
    {"toast_name": "Mango Rum Punch", "toast_item_guid": "5b3bee32-8911-42b7-9a7f-ff65c049a22c", "makr_shakr_recipe_id": "699e3043150580fec1d9a561", "makr_shakr_name": "Mango Rum Punch"},
    {"toast_name": "Triforce", "toast_item_guid": "d9e7ccb0-5474-4be3-a14a-37fbcd07028e", "makr_shakr_recipe_id": "699e31080e8e7c5a32bb3486", "makr_shakr_name": "Triforce"},
    {"toast_name": "Blackberry Bourbon Smash", "toast_item_guid": "6b9dca8d-858f-4fd6-824a-a9ce7dc41c5e", "makr_shakr_recipe_id": "699e3344150580fec1d9ba53", "makr_shakr_name": "Blackberry Bourbon Smash"},
    {"toast_name": "Master Sword", "toast_item_guid": "f74a8293-283d-4c91-903a-99e118d22ba8", "makr_shakr_recipe_id": "699e353f28b5565aa7e1df1d", "makr_shakr_name": "Master Sword"},
]


def drinks_for(production: bool) -> list[DrinkMap]:
    return LIVE_DRINKS if production else STAGING_DRINKS
