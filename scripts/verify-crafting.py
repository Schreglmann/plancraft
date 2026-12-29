"""Compare Plancraft's subset against a local, unmodified Mojang server archive."""

import argparse
from collections import Counter
from io import BytesIO
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile


def verify(server_path):
    root = Path(__file__).resolve().parents[1]
    catalog = json.loads(subprocess.check_output(
        [str(root / "node_modules/.bin/tsx"), "-e",
         'import { recipeVersion, craftingRecipes } from "./src/core/crafting.ts"; '
         'console.log(JSON.stringify({version: recipeVersion, recipes: craftingRecipes}));'],
        cwd=root, text=True,
    ))
    version = catalog["version"]
    with ZipFile(server_path) as bundle, ZipFile(BytesIO(bundle.read(
        f"META-INF/versions/{version}/server-{version}.jar"
    ))) as game:
        def read(path):
            return json.loads(game.read(f"data/minecraft/{path}.json"))

        alternatives = {
            "#minecraft:planks": "minecraft:oak_planks",
            "#minecraft:oak_logs": "minecraft:oak_log",
            "#minecraft:spruce_logs": "minecraft:spruce_log",
            "#minecraft:dark_oak_logs": "minecraft:dark_oak_log",
        }

        def selected(ingredient):
            if isinstance(ingredient, list):
                assert "minecraft:coal" in ingredient, ingredient
                return "minecraft:coal"
            if ingredient.startswith("#"):
                pick = alternatives[ingredient]
                tag = ingredient.removeprefix("#minecraft:")
                assert pick in read(f"tags/item/{tag}")["values"], (ingredient, pick)
                return pick
            return ingredient

        for name, (amount, inputs) in catalog["recipes"].items():
            recipe = read(f"recipe/{name}")
            if recipe["type"] == "minecraft:crafting_shaped":
                ingredients = (recipe["key"][char] for row in recipe["pattern"]
                               for char in row if char != " ")
            elif recipe["type"] == "minecraft:crafting_shapeless":
                ingredients = iter(recipe["ingredients"])
            else:
                raise ValueError(f"Unsupported recipe type: {recipe['type']}")
            expected = Counter(selected(item).removeprefix("minecraft:") for item in ingredients)
            assert recipe["result"]["id"] == f"minecraft:{name}", name
            assert recipe["result"].get("count", 1) == amount, name
            assert expected == inputs, (name, expected, inputs)
    print(f"Java {version}: {len(catalog['recipes'])} recipe yields and inputs verified")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("server_path", type=Path)
    verify(parser.parse_args().server_path)
