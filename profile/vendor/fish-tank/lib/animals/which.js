// profile mod (new file): which animal stands for which language, and why.
//
// The animal comes from the logo or the name of the language. Three rules, the first one that fits counts:
//   1. CHOSEN   languages whose logo, mascot or name is an animal, or looks or sounds like one;
//   2. WORDS    words inside a name (…SQL is a squid, …Shell carries a shell), so relatives get the same animal;
//   3. LETTERS  otherwise an animal with the same first letter.
// So a language nobody has thought of yet gets its animal too. It is drawn in the language's colour on GitHub,
// unless its logo has a better one. profile/render.py writes the animal and the reason into AQUARIUM.md.
'use strict';

const { hash, hex } = require('./engine');
const LINGUIST = require('../linguist.json').languages;     // name → [type, colour, group], everything GitHub can detect

// what the animals are called
const NAMES = {
  snake: 'Sea snake', boxfish: 'Boxfish', swordfish: 'Swordfish', flyingfish: 'Flying fish', whale: 'Whale', angelfish: 'Angelfish', butterflyfish: 'Butterflyfish',
  barracuda: 'Barracuda', betta: 'Betta', clownfish: 'Clownfish', catfish: 'Catfish', coelacanth: 'Coelacanth', dolphin: 'Dolphin', orca: 'Orca', narwhal: 'Narwhal',
  humpback: 'Humpback whale', discus: 'Discus', goldfish: 'Goldfish', koi: 'Koi', grouper: 'Grouper', goby: 'Goby', shark: 'Shark', lionfish: 'Lionfish', mola: 'Ocean sunfish',
  moorishidol: 'Moorish idol', needlefish: 'Needlefish', pufferfish: 'Pufferfish', parrotfish: 'Parrotfish', piranha: 'Piranha', tang: 'Tang', tuna: 'Tuna', viperfish: 'Viperfish',
  anglerfish: 'Anglerfish', tetra: 'Tetra', zebrafish: 'Zebrafish', reef: 'Reef fish', cowfish: 'Cowfish', hammerhead: 'Hammerhead', eel: 'Eel', moray: 'Moray eel', manta: 'Manta ray',
  eagleray: 'Eagle ray', stingray: 'Stingray', turtle: 'Sea turtle', crab: 'Crab', lobster: 'Lobster', hermit: 'Hermit crab', shrimp: 'Shrimp', jelly: 'Jellyfish', dumbo: 'Dumbo octopus',
  octopus: 'Octopus', squid: 'Squid', cuttlefish: 'Cuttlefish', nautilus: 'Nautilus', seahorse: 'Seahorse', seadragon: 'Sea dragon', starfish: 'Starfish', urchin: 'Sea urchin', scallop: 'Scallop',
};

const CUP = { house: 'cup' }, IN_A_CUP = { name: 'Hermit crab in a cup' };

// [languages, animal, why, {options of the drawing}, {color, name: what it is called}]
const CHOSEN = [
  // ---------- it is the mascot, or in the logo ----------
  ['Python', 'snake', 'the two snakes of its logo'],
  ['Java', 'hermit', 'lives in a steaming cup of coffee, the Java logo', CUP, { ...IN_A_CUP, color: '#e0913a' }],
  ['C', 'crab', 'its claws are shaped like a C, and it runs sideways into every corner of the machine', {}, { color: '#7fa8d1' }],
  ['C++', 'lobster', "the crab's bigger relative: a C with more on top"],
  ['JavaScript', 'boxfish', 'a yellow square with a face, like the JS logo'],
  ['TypeScript', 'boxfish', 'the same boxfish, grown up: then it turns blue, like the TS logo'],
  ['Kotlin', 'manta', 'its wings fold like the corners of the K in the logo', { tint: ['#7F52FF', '#C711E1', '#E44857'] }],
  ['HTML', 'starfish', 'five arms for HTML5, in the orange of its shield'],
  ['PLpgSQL', 'dumbo', "has the ears of an elephant, like PostgreSQL's logo"],
  ['Swift', 'flyingfish', 'has wings, like the swift in its logo'],
  ['Jupyter Notebook', 'jelly', 'an orange moon jellyfish: the logo shows the moons of Jupiter', {}, { name: 'Moon jellyfish' }],
  ['CSS', 'seahorse', 'curled like a curly bracket, and always well dressed'],
  ['Objective-C|Objective-C++|Objective-J', 'octopus', 'begins with O and C, the initials of Objective-C'],
  ['Shell', 'turtle', 'carries a shell'],
  ['PowerShell', 'nautilus', 'a shell with jet power; its stripes point like the prompt in the logo', {}, { color: '#4a7fb5' }],
  ['Dockerfile', 'whale', 'carries containers on its back, like the Docker logo', { cargo: true }, { color: '#2f8fd0' }],
  ['Dart', 'swordfish', 'pointed and fast, like a dart'],
  ['Rust', 'crab', "Rust's mascot Ferris is a crab", {}, { color: '#e8663a' }],
  ['Go|Go Checksums|Go Module|Go Workspace|Go Template', 'goby', "GO-by: it lives in a burrow, like Go's gopher"],
  ['PHP|HTML+PHP', 'dumbo', "has the ears of an elephant, PHP's mascot"],
  ['Ruby|Gemfile.lock|RBS|RDoc', 'seadragon', 'the ruby seadragon is as red as a ruby', {}, { color: '#d0303c', name: 'Ruby seadragon' }],
  ['Gradle|Gradle Kotlin DSL', 'dumbo', "has the ears of an elephant, like Gradle's logo"],
  ['Ceylon', 'dumbo', "has the ears of an elephant, like Ceylon's logo"],
  ['HiveQL', 'dumbo', "has the ears of an elephant, like the bee in Hive's logo"],
  ['Hy', 'cuttlefish', "Hy's mascot Cuddles is a cuttlefish"],
  ['Gleam', 'starfish', "Gleam's mascot Lucy is a pink star", {}, { color: '#ffaff3' }],
  ['GDB', 'reef', "GDB's mascot is an archerfish, which shoots down bugs", {}, { name: 'Archerfish' }],
  ['ROS Interface', 'turtle', "ROS's mascot is a turtle"],
  ['NetLogo', 'turtle', 'its programs move turtles'],
  ['Turtle', 'turtle', 'it is in the name'],
  ['Lobster', 'lobster', 'it is in the name'],
  ['fish', 'reef', 'it is in the name'],
  ['Eagle', 'eagleray', 'an eagle ray flies through the water'],
  ['Mako', 'shark', 'a mako is a shark', {}, { name: 'Mako shark' }],
  ['Parrot|Parrot Assembly|Parrot Internal Representation', 'parrotfish', 'the parrot among the fishes'],
  ['Raku|Pod 6', 'butterflyfish', "Raku's mascot Camelia is a butterfly"],
  ['Org', 'narwhal', "the unicorn of the sea: Org's logo is a unicorn"],
  ['OCaml|CameLIGO', 'humpback', 'has a hump, like the camel of OCaml'],
  ['LLVM|LLVM TableGen|MLIR', 'seadragon', "LLVM's logo is a dragon"],
  ['Idris', 'seadragon', 'named after the dragon Idris'],
  ['TeX|BibTeX|BibTeX Style|Texinfo|METAFONT', 'lionfish', "TeX's mascot is a lion"],
  ['Leo', 'lionfish', 'leo is Latin for lion'],
  ['Mojo', 'lionfish', "also called firefish, for the flame of Mojo's logo", {}, { name: 'Firefish' }],
  ['Agda|Literate Agda', 'flyingfish', 'has wings, like the hen Agda'],
  ['Factor', 'coelacanth', 'older than the dinosaur of its logo'],
  ['Prolog|Logtalk', 'pufferfish', 'big round eyes, like the owl of SWI-Prolog'],
  ['Pug', 'pufferfish', 'a round face, like the pug of its logo'],
  ['Bison', 'humpback', 'as broad and humped as a bison'],
  ['Yacc', 'humpback', 'as broad and humped as a yak'],
  ['LOLCODE', 'catfish', 'speaks like a LOLcat'],
  ['Mustache|Handlebars', 'catfish', 'has whiskers like a moustache'],
  ['Moocode', 'cowfish', 'has the horns of a cow: moo'],
  ['Beef', 'cowfish', 'has the horns of a cow'],
  ['Ox', 'cowfish', 'has the horns of an ox'],
  ['Pony', 'seahorse', 'the pony of the sea'],
  ['Dogescript', 'shark', 'a dogfish is a shark', {}, { name: 'Dogfish' }],
  ['Goose', 'anglerfish', 'a goosefish is an anglerfish', {}, { name: 'Goosefish' }],
  ['Squirrel', 'reef', 'a squirrelfish', {}, { color: '#c8402c', name: 'Squirrelfish' }],
  ['Pike', 'barracuda', 'long and toothed, like a pike'],
  ['Hare', 'flyingfish', 'leaps like a hare'],
  ['Wren|Lark', 'flyingfish', 'has wings, like the bird it is named after'],
  ['Awk', 'flyingfish', 'flies and dives, like the auk on the AWK book'],
  ['Roc', 'manta', 'has giant wings, like the bird Roc'],
  ['Vyper', 'viperfish', 'the viper of the deep sea'],
  ['ASP.NET|Classic ASP', 'moray', 'an asp is a snake, and it looks like one'],
  ['Cython|Snakemake|Python console|Python traceback|NumPy|Pip Requirements', 'moray', "looks like a snake: Python's relative"],
  ['Monkey|Monkey C', 'octopus', 'climbs with every arm, like a monkey'],
  ['Ant Build System', 'shrimp', 'small and busy on many legs, like an ant'],
  ['Cuda', 'barracuda', 'barra-CUDA'],
  ['Batchfile', 'eagleray', 'a bat ray, for its file name .bat', {}, { name: 'Bat ray' }],
  ['POV-Ray SDL', 'manta', 'it is a ray'],
  ['R|RMarkdown', 'stingray', 'say R-ay'],
  ['SQL|TSQL|PLSQL|SQLPL', 'squid', 'SQ-uid begins like SQL'],
  ['EBNF|ABNF', 'eel', 'one long line'],

  // ---------- it looks like the logo ----------
  ['Scala', 'nautilus', 'its shell is a spiral staircase, like the logo'],
  ['Wolfram Language', 'urchin', "as spiky as Wolfram's logo, the Spikey"],
  ['Nim', 'seahorse', "wears a crown, like Nim's logo"],
  ['Nix', 'starfish', 'six arms, like the snowflake of its logo', { arms: 6 }],
  ['GraphQL', 'starfish', 'six points, like its logo', { arms: 6 }],
  ['SVG', 'starfish', 'arms on all sides, like its logo', { arms: 7 }],
  ['Groovy|Groovy Server Pages', 'starfish', 'the star of its logo'],
  ['Julia|Julia REPL', 'jelly', 'three dots in red, green and purple, like its logo', { dots: ['#CB3C33', '#389826', '#9558B2'] }],
  ['Elixir|HTML+EEX', 'jelly', 'a purple drop, like its logo'],
  ['Crystal|HTML+ECR', 'jelly', 'a crystal jelly is as clear as glass', {}, { color: '#9fd6e8', name: 'Crystal jelly' }],
  ['Smalltalk', 'jelly', 'floats like the balloon of its logo'],
  ['Elm', 'moorishidol', 'made of triangles, like its logo'],
  ['Clojure', 'discus', 'round and two-coloured, like its logo', { second: '#5881D8' }, { color: '#7fbf3f' }],
  ['Racket', 'discus', 'round, red and blue, like its logo', { second: '#c0282d' }],
  ['Smarty', 'anglerfish', 'carries a light, like the bulb of its logo'],
  ['Haskell|C2hs Haskell|Literate Haskell', 'squid', 'pointed like the arrow of its logo'],
  ['MATLAB|Scilab', 'stingray', 'its fins wave like the surface in the MATLAB logo'],
  ['Solidity', 'angelfish', 'as diamond-shaped as the logo of Ethereum'],
  ['Vim script|Vim9 Script|Vim Snippet|Vim Help File', 'angelfish', "as diamond-shaped as Vim's logo"],
  ['Prisma', 'angelfish', 'three-cornered, like its logo'],
  ['WebAssembly|WebAssembly Interface Type', 'boxfish', 'a square, like its logo'],
  ['GDScript|GDShader|Godot Resource', 'boxfish', "a square head with two big eyes, like Godot's robot"],
  ['Unity3D Asset', 'boxfish', "a cube, like Unity's logo"],
  ['mcfunction', 'boxfish', 'a cube, like everything in Minecraft'],
  ['4D', 'boxfish', 'a cube, for four dimensions'],
  ['HCL|Terraform Template', 'boxfish', "its armour is made of hexagons, like Terraform's logo"],
  ['Vue', 'manta', 'its wings make a V, like the logo'],
  ['Bicep', 'lobster', 'strong arms, like the one in its logo'],
  ['Tcl', 'lionfish', 'feathery, like the feather of its logo'],
  ['ApacheConf', 'lionfish', "feathery, like the feather of Apache's logo"],
  ['Svelte', 'eel', 'svelte means slender, and it swims in an S like the logo'],
  ['Twig', 'seadragon', 'a twig with leaves'],
  ['Maple', 'seadragon', 'has leaves, like a maple'],
  ['PlantUML', 'seadragon', 'looks like a plant'],
  ['ANTLR|Antlers', 'seadragon', 'branches like antlers'],
  ['Git Attributes|Git Commit|Git Config|Git Revision List|Ignore List', 'octopus', "branches in every direction, and GitHub's Octocat is half octopus"],

  // ---------- it is what the name says ----------
  ['Perl|Pod|XS', 'scallop', 'has a pearl in its shell', { pearl: true }, { name: 'Pearl shell' }],
  ['JSON|JSON with Comments|JSON5|JSONLD|JSONiq|Jsonnet|CSON|OASv2-json|OASv3-json', 'nautilus', 'a paper nautilus is an argonaut, like the crew of Jason'],
  ['Lua|Luau|MoonScript|MoonBit', 'mola', 'lua is Portuguese for moon, and peixe-lua, the moonfish, is this one', {}, { name: 'Moonfish' }],
  ['Io|Oberon|Component Pascal', 'jelly', 'a moon jellyfish, for the moon it is named after', {}, { name: 'Moon jellyfish' }],
  ['Apollo Guidance Computer', 'jelly', 'a moon jellyfish, for the way to the moon', {}, { name: 'Moon jellyfish' }],
  ['CoffeeScript|Literate CoffeeScript', 'hermit', 'lives in a cup of coffee', { house: 'cup', stripe: '#244776' }, IN_A_CUP],
  ['Latte', 'hermit', 'lives in a cup of latte', { house: 'cup', stripe: '#f2a542', drink: '#b98a5e' }, IN_A_CUP],
  ['Tea', 'hermit', 'lives in a cup of tea', { house: 'cup', stripe: '#4f9a5a', drink: '#b5651d', steam: '#e9f2ee' }, IN_A_CUP],
  ['Java Server Pages|Java Template Engine|Java Properties|JAR Manifest|Maven POM|JFlex|Jasmin', 'hermit', "lives in Java's cup of coffee", CUP, IN_A_CUP],
  ['C#', 'pufferfish', 'C sharp: sharp on every side'],
  ['F#', 'lionfish', 'F sharp: sharp spines'],
  ['Q#', 'urchin', 'Q sharp: nothing but sharp spines'],
  ['F*', 'starfish', 'say F-star'],
  ['STAR', 'starfish', 'it is in the name'],
  ['Starlark', 'starfish', 'a star'],
  ['Astro', 'starfish', 'astro means star'],
  ['Gemini', 'starfish', 'for the stars of Gemini'],
  ['Kusto', 'dolphin', 'swims with divers: Kusto is named after Jacques Cousteau'],
  ['LilyPond', 'koi', 'lives in a lily pond'],
  ['EmberScript', 'tetra', 'an ember tetra', {}, { name: 'Ember tetra' }],
  ['NEON', 'tetra', 'a neon tetra', {}, { name: 'Neon tetra' }],
  ['SPARQL', 'tetra', 'sparkles'],
  ['Glimmer JS|Glimmer TS', 'tetra', 'glimmers'],
  ['Brightscript|BrighterScript', 'tetra', 'bright and shiny'],
  ['ActionScript', 'tetra', 'a flash in the water, for Adobe Flash'],
  ['Clarity', 'tetra', 'clear as glass'],
  ['Clean|Liquid|Liquidsoap', 'jelly', 'clear as water'],
  ['Boo|Fantom', 'jelly', 'pale as a ghost'],
  ['Puppet', 'jelly', 'hangs on strings, like a puppet'],
  ['Zig', 'eel', 'swims in zigzags'],
  ['Volt', 'eel', 'there are electric ones'],
  ['Lasso', 'eel', 'as long as a rope'],
  ['Bend', 'eel', 'bends'],
  ['Gherkin|Pickle', 'eel', 'as long and smooth as a cucumber'],
  ['Slim|Lean|Lean 4', 'needlefish', 'as slim as a fish can be'],
  ['Asymptote', 'needlefish', 'straight as a line'],
  ['G-code', 'needlefish', 'as thin as a drill'],
  ['Blade', 'swordfish', 'carries a blade'],
  ['Eiffel', 'swordfish', 'as tall and pointed as the Eiffel Tower'],
  ['Sail', 'swordfish', 'a sailfish', {}, { name: 'Sailfish' }],
  ['Velocity Template Language', 'tuna', 'velocity: one of the fastest fishes'],
  ['Gentoo Ebuild|Gentoo Eclass', 'tuna', 'as fast under water as a gentoo penguin'],
  ['Apex', 'orca', 'the apex predator'],
  ['Noir', 'orca', 'black and white, like a film noir'],
  ['Ninja', 'cuttlefish', 'makes itself invisible, like a ninja'],
  ['Cypher', 'cuttlefish', 'hides in plain sight, like a cipher'],
  ['Ink', 'squid', 'writes with ink'],
  ['Opal', 'squid', 'an opalescent squid shines like an opal'],
  ['KerboScript', 'squid', 'flies with jets, like a rocket'],
  ['ColdFusion|ColdFusion CFC|Polar', 'narwhal', 'lives in the cold'],
  ['1C Enterprise', 'narwhal', 'has one tusk'],
  ['Ballerina', 'betta', 'dances in a wide skirt, like a ballerina'],
  ['Mermaid', 'betta', 'has the tail of a mermaid'],
  ['Fancy', 'goldfish', 'a fancy goldfish'],
  ['Ring', 'clownfish', 'has rings round its body'],
  ['Mask', 'butterflyfish', 'wears a mask over its eyes'],
  ['Red|Rouge', 'grouper', 'red all over', {}, { color: '#d8402f' }],
  ['Teal', 'tang', 'teal all over', {}, { color: '#12a5a0' }],
  ['Bluespec|Bluespec BH', 'tang', 'a blue tang'],
  ['Mercury', 'barracuda', 'quick and silver, like quicksilver'],
  ['Metal|Alloy|Nickel', 'barracuda', 'shines like metal'],
  ['Talon|CLIPS', 'crab', 'holds on tight with its claws'],
  ['C3|XC|nesC|CWeb|Unified Parallel C|Pro*C', 'crab', "another C: C's relative"],
  ['Carbon', 'lobster', 'follows C++'],
  ['Click', 'shrimp', 'a pistol shrimp clicks its claw', {}, { name: 'Pistol shrimp' }],
  ['CSV|Arc', 'shrimp', 'curved like a comma'],
  ['Cooklang', 'shrimp', 'on many a menu'],
  ['Skip|PogoScript', 'scallop', 'moves in hops'],
  ['Sieve', 'humpback', 'sieves its food out of the water'],
  ["Cap'n Proto", 'whale', 'what every captain looks for'],
  ['Dune', 'stingray', 'lies in the sand'],
  ['2-Dimensional Array', 'stingray', 'flat: two dimensions'],
  ['Markdown|MDX|AsciiDoc|reStructuredText|Text|Rich Text Format|PostScript|Textile|Wikitext|Creole|Typst|Roff|Roff Manpage|RUNOFF|Papyrus', 'stingray', 'as flat as a sheet of paper'],
  ['Graphviz (DOT)', 'pufferfish', 'covered in dots'],
  ['PigLatin', 'pufferfish', 'as round as a pig'],
  ['AppleScript', 'discus', 'as round as an apple'],
  ['J', 'seahorse', 'its tail is a J'],
  ['ChucK|Csound|Csound Document|Csound Score|SuperCollider|Pure Data|Max|Praat', 'seahorse', 'curled like a treble clef'],
  ['Brainfuck', 'octopus', 'has nine brains'],
  ['ARM Assembly', 'octopus', 'eight ARMs'],
  ['Common Lisp|Emacs Lisp|NewLisp|PicoLisp|Scheme|Fennel|Janet|LFE|hoon|wisp|Shen|edn|PDDL', 'octopus', 'its arms curl like round brackets'],
  ['Fortran|Fortran Free Form|ALGOL|PL/I|RPGLE|HLASM|JCL|REXX|M', 'coelacanth', 'a living fossil that still swims'],
  ['COBOL', 'coelacanth', 'a living fossil that still swims', {}, { color: '#005ca5' }],
  ['Pascal|Oxygene', 'viperfish', 'lives under high pressure, which is measured in pascals'],
  ['Nushell|Tcsh|ShellSession|ShellCheck Config|SSH Config|Elvish|Elvish Transcript|Xonsh|crontab|Procfile', 'hermit', 'lives in a shell'],
  ['DIGITAL Command Language|CLLE', 'hermit', 'lives in a shell'],

  // ---------- it is what the language does ----------
  ['SCSS|Sass|Less|Stylus|PostCSS|SugarSS|CartoCSS|QML|GtkRC|Slint', 'cuttlefish', 'changes its style in the blink of an eye'],
  ['CMake|Makefile|Meson|Just|QMake|BitBake|BuildStream|Soong|GN|Xmake|M4|M4Sugar|Earthly|Linker Script|Smithy', 'hammerhead', 'hammers programs together'],
  ['Inno Setup|NSIS|Debian Package Control File|RPM Spec|Alpine Abuild|Cabal Config|Singularity', 'boxfish', 'software in a box'],
  ['GLSL|HLSL|WGSL|WESL|ShaderLab|Slang|RenderScript|Filterscript', 'parrotfish', 'has every colour of light'],
  ['EJS|Jinja|Nunjucks|Haml|Genshi|StringTemplate|Closure Templates|Marko|Riot|Vento|MTML|templ|mdsvex|Myghty|FreeMarker|HTML+ERB|HTML+Razor|JavaScript+ERB|NetLinx+ERB|Silverstripe Templates|SRecode Template', 'angelfish', 'an angle-fish, for its angle brackets'],
  ['XML|XSLT|XQuery|XProc|XPages|XML Property List|COLLADA|HXML|Web Ontology Language', 'angelfish', 'an angle-fish, for its angle brackets'],
  ['AngelScript', 'angelfish', 'it is in the name'],
  ['HolyC', 'angelfish', 'as holy as an angel'],
  ['Ada', 'angelfish', 'as graceful as Lady Ada Lovelace'],
  ['Assembly|Unix Assembly|Motorola 68K Assembly|IL Assembly|Smali|GCC Machine Description|ObjDump|C-ObjDump|Cpp-ObjDump|D-ObjDump|DTrace|Redcode', 'anglerfish', 'works in the deep, close to the machine, and brings its own light'],
  ['CodeQL|CQL|EdgeQL|SurrealQL|OverpassQL|Power Query|DAX|jq|Tree-sitter Query', 'dolphin', 'finds everything by echo'],
  ['BASIC|BBC BASIC|BlitzBasic|FreeBASIC|PureBasic|QuickBASIC|REALbasic|B4X|Visual Basic .NET|Visual Basic 6.0|VBA|VBScript|TI Program', 'goldfish', "everybody's first fish, as BASIC was everybody's first language"],
  ['Rocq Prover|Isabelle|Isabelle ROOT|Dafny|TLA|SMT|Boogie|Lambdapi|EasyCrypt|KFramework', 'turtle', 'slow and sure: it always proves right'],
  ['VHDL|Verilog|SystemVerilog|TL-Verilog|Veryl|FIRRTL|Circom|KiCad Layout|KiCad Schematic|KiCad Legacy Layout|Altium Designer|Gerber Image|LTspice Symbol|Quartus Simulation IP', 'boxfish', 'as square as a chip'],
];

// words inside a name, for the relatives of a language and for languages that do not exist yet
const WORDS = [
  [/python|\bpy\b/i, 'moray', "looks like a snake: Python's relative"],
  [/c\+\+/i, 'lobster', "C++'s relative"],
  [/typescript|javascript|\b[jt]sx?\b/i, 'boxfish', "a square with a face: JavaScript's relative"],
  [/coffee|java/i, 'hermit', "lives in Java's cup of coffee", CUP, IN_A_CUP],
  [/docker|container/i, 'whale', 'carries containers on its back', { cargo: true }],
  [/html/i, 'starfish', "HTML's relative"],
  [/css|style/i, 'cuttlefish', 'changes its style in the blink of an eye'],
  [/sql/i, 'squid', 'SQ-uid begins like SQL'],
  [/ql$|query/i, 'dolphin', 'finds everything by echo'],
  [/shell|bash|\bc?sh\b/i, 'hermit', 'lives in a shell'],
  [/json/i, 'nautilus', 'a paper nautilus is an argonaut, like the crew of Jason'],
  [/xml|template/i, 'angelfish', 'an angle-fish, for its angle brackets'],
  [/lisp|scheme/i, 'octopus', 'its arms curl like round brackets'],
  [/basic/i, 'goldfish', "everybody's first fish, as BASIC was everybody's first language"],
  [/assembl|\basm\b/i, 'anglerfish', 'works in the deep, close to the machine, and brings its own light'],
  [/make|build/i, 'hammerhead', 'hammers programs together'],
  [/verilog|\bhdl\b/i, 'boxfish', 'as square as a chip'],
  [/shader/i, 'parrotfish', 'has every colour of light'],
  [/\bgit/i, 'octopus', 'branches in every direction'],
  [/crab/i, 'crab', 'it is in the name'], [/lobster/i, 'lobster', 'it is in the name'], [/turtle/i, 'turtle', 'it is in the name'], [/shark/i, 'shark', 'it is in the name'],
  [/whale/i, 'whale', 'it is in the name'], [/octo/i, 'octopus', 'it is in the name'], [/squid/i, 'squid', 'it is in the name'], [/\bstar/i, 'starfish', 'it is in the name'],
  [/horse|pony/i, 'seahorse', 'it is in the name'], [/dragon/i, 'seadragon', 'it is in the name'], [/moon|\blun[ae]/i, 'jelly', 'a moon jellyfish', {}, { name: 'Moon jellyfish' }],
  [/snake|viper|cobra/i, 'moray', 'looks like a snake'], [/bird|hawk|falcon|eagle/i, 'flyingfish', 'has wings'], [/elephant/i, 'dumbo', 'has the ears of an elephant'],
];

// animals by their first letter; [animal, its name] where it goes by another name
const LETTERS = {
  a: ['angelfish', 'anglerfish'], b: ['barracuda', 'betta', 'boxfish', 'butterflyfish'], c: ['crab', 'cuttlefish', 'clownfish', 'catfish', 'coelacanth', 'cowfish'],
  d: ['dolphin', 'discus', 'dumbo'], e: ['eel', 'eagleray'], f: ['flyingfish'], g: ['grouper', 'goby', 'goldfish'], h: ['hermit', 'hammerhead', 'humpback'],
  i: [['moorishidol', 'Idol']], j: ['jelly'], k: ['koi', ['shrimp', 'Krill']], l: ['lobster', 'lionfish'], m: ['manta', 'moray', 'moorishidol'], n: ['nautilus', 'narwhal', 'needlefish'],
  o: ['octopus', 'orca', 'mola'], p: ['pufferfish', 'parrotfish', 'piranha'], q: [['angelfish', 'Queen angelfish']], r: [['stingray', 'Ray'], 'reef'],
  s: ['seahorse', 'squid', 'shrimp', 'starfish', 'shark', 'stingray', 'swordfish', 'scallop', 'seadragon'], t: [['turtle', 'Turtle'], 'tuna', 'tang', 'tetra'], u: [['urchin', 'Urchin']], v: ['viperfish'],
  w: ['whale'], x: [['tetra', 'X-ray tetra']], y: [['tang', 'Yellow tang']], z: ['zebrafish'],
};

const BY_NAME = new Map(CHOSEN.flatMap(([names, ...rest]) => names.split('|').map(name => [name.toLowerCase(), rest])));

/**
 * The animal of a language.
 * @param {string} language
 * @returns {{kind:string, name:string, why:string, options:object, color:string|undefined}}
 *   kind: what to draw (animals.js; 'snake': lib/snake.js); name: what it is called; color: when it is not that of the language
 */
function animalOf(language) {
  const of = (kind, why, options = {}, { color, name = NAMES[kind] } = {}) => ({ kind, name, why, options, color });
  const chosen = BY_NAME.get(language.toLowerCase());
  if (chosen) return of(...chosen);
  const word = WORDS.find(([pattern]) => pattern.test(language));
  if (word) return of(...word.slice(1));
  const letter = (language.normalize('NFD').match(/[a-z]/i) || [''])[0].toLowerCase(), list = LETTERS[letter];
  const pick = l => l[hash(language) % l.length];
  if (!list) return of(pick(['reef', 'clownfish', 'tang', 'zebrafish']), 'a fish of the reef');
  const choice = pick(list), [kind, name] = Array.isArray(choice) ? choice : [choice, NAMES[choice]];
  return of(kind, `${letter.toUpperCase()} is for ${name.replace(/^(?!X-ray|Moorish)./, c => c.toLowerCase())}`, {}, { name });
}

/** A language's colour on GitHub; one worked out from its name where GitHub has none. */
function colorOf(language) {
  const known = (LINGUIST[language] || [])[1];
  if (known) return known.toLowerCase();
  let a = (hash(language) ^ 0x5bd1e995) >>> 0;
  const rnd = () => {                                          // mulberry32
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const h = rnd() * 12, s = .42 + rnd() * .3, l = .46 + rnd() * .14;
  return hex([0, 8, 4].map(n => { const k = (n + h) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }));
}

module.exports = { animalOf, colorOf, NAMES, CHOSEN, WORDS, LETTERS };
