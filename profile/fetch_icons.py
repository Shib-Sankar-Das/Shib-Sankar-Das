"""Refresh profile/icons.json from the Simple Icons CDN (CC0 path data + brand colour).

render.py only reads icons.json, so the Action never needs the network for icons.
Run this by hand when you add a technology or platform:

    python profile/fetch_icons.py

Brands that Simple Icons no longer ships (MATLAB, Photoshop, LinkedIn) are listed in
MONOGRAMS and drawn by render.py as a lettered tile in the brand colour.
LANGUAGES gives the programming languages in the aquarium their logos.
"""
from __future__ import annotations

import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent / "icons.json"

SLUGS = [
    # stack
    "c", "cplusplus", "openjdk", "python", "javascript", "typescript", "kotlin", "dart",
    "html5", "css", "react", "nextdotjs", "nodedotjs", "express", "tailwindcss", "bootstrap", "mongodb",
    "android", "flutter", "firebase", "unity",
    "arduino", "espressif", "opencv",
    "figma", "git", "linux", "postman",
    # platforms
    "github", "x", "stackoverflow", "discord", "codechef", "hackerrank", "codeforces", "leetcode",
    "hackerearth", "geeksforgeeks", "topcoder", "buymeacoffee", "netlify", "huggingface",
]
MONOGRAMS = {
    "matlab": {"text": "M", "hex": "E16737"},
    "photoshop": {"text": "Ps", "hex": "31A8FF"},
    "linkedin": {"text": "in", "hex": "0A66C2"},
}

# Logos for the languages GitHub detects (names as in vendor/fish-tank/lib/linguist.json). Every pair was checked
# by its brand, because an equal name can be another company: "shell" is the oil company, "ring" makes doorbells.
# A language that is not here has no logo; render.py gives it a tile with its letters.
LANGUAGES = {name: re.sub(r"[^a-z0-9]", "", name.lower()) for name in """
4D, Ada, Astro, AutoHotkey, AutoIt, B4X, Browserslist, C, CMake, CSS, Clojure, CoffeeScript, Common Lisp,
Common Workflow Language, Crystal, D, Dart, Dotenv, EJS, EditorConfig, Elixir, Elm, Erlang, Fortran, Gleam, Go, Gradle,
GraphQL, HAProxy, Haskell, Haxe, JSON, JavaScript, Jinja, Julia, Just, Kotlin, LLVM, LabVIEW, Less, Lua, Luau, MDX,
Markdown, Marko, Max, Mermaid, NSIS, Nextflow, Nginx, Nim, NumPy, Nunjucks, Nushell, OCaml, Odin, OpenSCAD, Org, PHP,
Perl, PostCSS, Prisma, Pug, Puppet, PureScript, Python, R, Racket, ReScript, Reason, Red, Ren'Py, RobotFramework, Ruby,
Rust, SVG, Sass, Scala, Scilab, Slint, Solidity, Stylus, Svelte, Swift, TOML, TypeScript, Typst, V, Vala, WebAssembly,
Wolfram Language, XML, YAML, Zig""".replace("\n", " ").strip().split(", ")}
LANGUAGES |= {  # the logo of the tool or project behind the language
    "ABAP": "sap", "ASP.NET": "dotnet", "ApacheConf": "apache", "BibTeX": "latex", "Blade": "laravel", "C#": "dotnet",
    "C++": "cplusplus", "Cuda": "nvidia", "Dockerfile": "docker", "Emacs Lisp": "gnuemacs", "F#": "fsharp",
    "FreeMarker": "apachefreemarker", "GDScript": "godotengine", "GLSL": "opengl", "Git Attributes": "git",
    "Git Commit": "git", "Git Config": "git", "Git Revision List": "git", "Go Checksums": "go", "Go Module": "go",
    "Go Workspace": "go", "Godot Resource": "godotengine", "Groovy": "apachegroovy", "HCL": "terraform", "HTML": "html5",
    "Handlebars": "handlebarsdotjs", "Java": "openjdk", "Jupyter Notebook": "jupyter", "Liquid": "shopify",
    "Makefile": "gnu", "Maven POM": "apachemaven", "Nix": "nixos", "PLpgSQL": "postgresql", "QML": "qt", "SCSS": "sass",
    "ShaderLab": "unity", "Shell": "gnubash", "Starlark": "bazel", "TeX": "latex", "Terraform Template": "terraform",
    "Unity3D Asset": "unity", "Vim script": "vim", "Visual Basic .NET": "dotnet", "Vue": "vuedotjs", "WGSL": "webgpu",
    "fish": "fishshell",
}


def fetch(slug: str) -> dict:
    req = urllib.request.Request(f"https://cdn.simpleicons.org/{slug}", headers={"User-Agent": "profile-icons"})
    svg = urllib.request.urlopen(req, timeout=20).read().decode()
    path = re.search(r'<path[^>]*\sd="([^"]+)"', svg).group(1)
    hexm = re.search(r'fill="#([0-9A-Fa-f]{6})"', svg)
    title = re.search(r"<title>([^<]+)</title>", svg)
    return {"title": title.group(1) if title else slug, "hex": hexm.group(1).upper() if hexm else "888888", "path": path}


def main():
    slugs = list(dict.fromkeys(SLUGS + sorted(LANGUAGES.values())))
    with ThreadPoolExecutor(8) as pool:
        icons = dict(zip(slugs, pool.map(fetch, slugs)))
    for slug, icon in icons.items():
        print(f"{slug:22s} #{icon['hex']}  {icon['title']}")
    data = {"source": "https://simpleicons.org (CC0-1.0); brand marks belong to their owners",
            "icons": icons, "monograms": MONOGRAMS, "languages": dict(sorted(LANGUAGES.items()))}
    OUT.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT.name}: {len(icons)} icons for {len(LANGUAGES)} languages and the cards + {len(MONOGRAMS)} monograms")


if __name__ == "__main__":
    main()
