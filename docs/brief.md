# The brief

This file and [`/pack.json`](https://www.ambrosevannier.com/pack.json) are a starter kit for whatever gets built next: a racing game, a new site, some other experiment.

- **The pack** is the content, as data: who Ambrose is, the projects, the posts, what matters, the colors and fonts, and the island's ideas (lost words, games, wardrobe, islanders, people out walking) with the island's coordinates taken out. Every link in it is absolute, and [`/pack.schema.json`](https://www.ambrosevannier.com/pack.schema.json) describes its exact shape.
- **This brief** is everything that doesn't fit in JSON: the taste, the voice, the rules, and the ideas already built that are worth borrowing.

## How to use it

**Starting a project with Claude Code**, paste something like this as the first message:

> Read https://github.com/avan36/Website/blob/main/docs/brief.md and https://www.ambrosevannier.com/pack.json first. They describe me, my work and my taste. I want to build [the idea]. Use the pack for all content (don't retype or invent any), and follow the brief's voice and rules.

**Using the data in code:** fetch the pack at build time, or keep a copy of the file in the new project:

```sh
curl -o pack.json https://www.ambrosevannier.com/pack.json
curl -o pack.schema.json https://www.ambrosevannier.com/pack.schema.json
```

Check it against the schema when you load it, so a change on this site can't quietly break the new one. Updates flow one way: edit the content here, and every project that fetches the pack picks it up.

**What's where in the pack:**

| Key | What it is |
| --- | --- |
| `person` | Name, role, intro, education, links |
| `name` | The story of the name, told the way Etymon tells a word's: an immortal basket-maker |
| `cares` | Four beliefs, each tied to the work that shows it |
| `path` | Milestones in order, each with a color |
| `projects` | Everything made: headline, blurb, body, tags, colors, screenshots, links, and the `landmark` that stands for it on the island |
| `posts` | The blog, newest first |
| `life` | The journal word count and the film and TV shelf |
| `style` | Every color token (light and dark) and the font stacks |
| `play` | Lost words, the eight mini-games, the wardrobe, the islanders with everything they say, and the people out walking (real people: they only ever say what's true of any visit) |
| `site.world` | A link to `/world.json`, if you do want the island too |

## What matters

These are the four beliefs from the About page (`cares` in the pack). They make good design rules.

1. **Your life is yours.** middle place keeps a journal on the device and in the person's own iCloud: no accounts, no tracking, nothing sold. The privacy research measured whether 11,000+ websites honor a request not to sell data. For new things: collect nothing you don't need, and keep what's private private.
2. **Show where things come from.** Etymon traces words back through every language they passed through; Map of Evolution does it for life. Origins, journeys and lineage show up everywhere, down to the About page's name card.
3. **Judgment is the scarce thing.** "The scarce thing was never the code. It was the judgment about what to build, and the people who showed up to use it." Choose carefully what to make, and make it for the people who'll use it.
4. **Learning should answer back.** QuizMate gives feedback the moment it's needed. Things should respond to people, quickly and kindly.

## Voice

- **Warm, brief, plain.** Short sentences, everyday words. Second person ("you") when talking to a visitor; Ambrose speaks as "I".
- **No em dashes.** Commas, colons and full stops do the work. The tests on this site check for them.
- **Small, gentle jokes.** Juniper keeps secrets "in the woodpile, but that's a different system". Never at anyone's expense.
- **Names keep their case.** middle place and busy beer are lowercase, even at the start of a sentence. Etymon, QuizMate, eQoScan and Map of Evolution are as written.
- **Never invent facts.** Made-up characters only repeat what a project's own page says. Demos say what's real and what's scripted: the crawler toy's 11,000+ is real and its dots aren't; the journal chat is scripted, not real model output; the packaging scanner shows no invented numbers; the word journeys are copied from Etymon's sources.
- **Placeholders never ship.** Anything unwritten is marked as a draft and stays hidden until it's real.

## Look

The colors and fonts are in `style` in the pack, read straight from `src/styles/tokens.css`.

- **Two rooms, two palettes, never pure white or black.** The island is "Sun on sand": cream backgrounds (`#fbf6ec`) and warm ink (`#1d1a16`), with a warm dark mode that follows the device. The letter (every other page) is near-white (`#f8f8f9`), near-black ink (`#16171d`) and one blue (`#2b43f0`), and always light.
- **Every project has its own color**, used everywhere it appears: on its building, its page, its links and its dot on the timeline. On the island the accent for everything else is a burnt orange (`#d9461f`). In the letter it's the blue, and there's very little of it: the full stop, and whatever you point at.
- **Its own typeface.** The letter is set in Fullstop, made for this site from Ysabeau: light, humanist letters with one big round dot for every full stop. The island has Bricolage Grotesque for headings and interface, Newsreader for reading.
- **Soft and rounded.** Rounded corners, soft warm shadows, springy but quick motion.
- **Readable.** Text meets contrast guidelines (the faintest text is 5.2:1 on the background).

## How things get built

Patterns from this site that are worth carrying into anything new:

- **Content is data, and views are separate.** The island is one world in JSON, drawn four ways: 3D, a pixel map, a text adventure and a plain list. Nothing in the data knows about pixels. A new idea is one more view of the same data.
- **Mistakes fail loudly, in a sentence.** The data is checked when the site builds, and a broken world stops the build with something like `"contact" can't be reached from "plaza": add a route to it.`
- **Everything has a plain fallback.** No WebGL gets the map, reduced motion gets the list, and the list works without JavaScript. The fancy version is never the only way in.
- **Phones are first-class.** Every game and toy works with a finger, and nothing scrolls sideways on a narrow screen.
- **Progress travels.** Switch views mid-walk and you're standing in the same spot with the same pockets: found words, best scores, what you're wearing.
- **Rules are pure and tested.** Game logic, the race course and the timetable are plain functions tested without a browser, with a small browser test suite on top.
- **Private stays private.** No journal content ever goes in the code (only a word count), and guestbook notes are never published without approval.

## Ideas already built

Things that worked here and could be borrowed, remixed or taken further:

- **A calm front door.** The home page is a letter: one large line, "Hi, I'm Ambrose.", ending in a blue full stop, then the writing, the projects and a signature. No header. The island is one link away at the foot, at `/island`.
- **One letter, everywhere.** Every page but the island shares the home page's look (writing, projects, about, contact, the adventure, the blueprint, the colophon and the 404): a large light title that ends in a full stop, grey labels on the left, the words on the right, hairlines between. Posts end signed.
- **A full stop in color.** It's the site's one mark. It's blue, and on a project's page it's the project's own color, like the band under it. Point at a row, a name or a step and it gets one of its own.
- **My name as an entry in Etymon.** On the about page each older form of my name is set larger than the one before, until it's the name I answer to.
- **A signature that writes itself.** Traced from the font into a pen path, so it's written stroke by stroke, in order, when you reach it. Tap it to watch again.
- **Words you can tap.** In the line about me, software retypes itself, developer gets braces, product bursts into every project's color, manager alphabetizes itself, tools tighten, apps get a badge, care floats a heart.
- **Something in every corner.** An ink ring where you press, rows that drift in, links that wave, an envelope over "here", a boat on "The island", letters that give like keys, "." to call the full stop, phones that lift in their band.
- **The full stop arrives.** In "Hi, I'm Ambrose." the full stop comes in by itself, with real physics, like a tiny beach ball off the real shapes of the letters, a different way each visit. There are ten: onto the b, skipping along the tops, leaping from the i, headed along by the letters, swinging in on a thread, off the b like a backboard, off the A like a trampoline, tossed in from the left, stuck until two letters shrug, or juggled by the e. Press it to see the next.
- **A portfolio you can walk.** Every project is a building: the journal is a cabin, the taste app a taproom, the etymology site an old library, the privacy research a lighthouse, the classroom app a schoolhouse, the packaging scanner a recycling depot, the tree of life an ancient tree (`landmark` in the pack).
- **Hidden lost words.** Eight words English dropped, from Etymon's museum, tucked into the scenery where they belong. Find them all and night falls.
- **Fishing for posts.** Cast off the pier and what bites is a blog post.
- **A portal between views.** Step through on the 3D island and you come out on the pixel map, then in the text adventure, standing in the same place.
- **A boat race** round the island against the clock and a ghost of your best lap.
- **Eight mini-games:** crab boop (whack-a-mole) on the island's beach, skipping stones (timing) and crate stack (precision) out on Wesleyan Isle, four over footbridges on two islets that each teach something true about a project: Ask the bartender (busy beer), Spot the dark pattern (privacy), Etymology race (Etymon) and Sort the tree of life (Map of Evolution), and Speak corporate, the badge desk at a gate. All eight are in the pack.
- **A gate you talk your way through.** On the long bridge from Boardwalk Isle out to Synergy Isle a turnstile stays shut until you pick the corporate way to say plain things ("Let's talk later." becomes "Let's circle back and take this offline."). Pass and it opens for good, in every view. In the data it's one word on the bridge naming the game that opens it, and the islet stands far enough out that nobody can swim round it.
- **A wardrobe** you earn by visiting places: a scarf from the cabin, a hard hat from the taproom, reading glasses from the library.
- **Islanders** in every building: a caretaker, a barkeep, a librarian, a lighthouse keeper, a teacher, a sorter, in the mall a fry cook and a shopper, at No. 12 a listener, and in the glass tower a Head of Vibes who only speaks in jargon, each with a few things to talk about.
- **Rooms you walk into**, built as a dollhouse in 3D and a pixel room on the map.
- **Real time.** The island keeps the clock of the place it was made in: morning light, dusk, lit windows after dark, and a Caltrain that goes round its loop all day, stopping at the platform each lap, and sleeps there in the small hours.
- **A table-top look.** One pass over the picture: tilt-shift blur so the island reads as a model, bloom for sun glints and lit windows, and a grade that's warm by day and cool by night. It steps itself down on slow devices, so it never costs a smooth frame.
- **Islets and bridges.** The island grew two islets off its west coast, joined to it by footbridges with railings: Root Isle for where words and living things come from, Boardwalk Isle with a beach bar and a pushy cookie-banner billboard. Further out past Boardwalk Isle, a long bridge with a badge gate leads to Synergy Isle, all big business: a glass tower so tall it has its own weather, two smaller glass blocks, and a lobby with a kombucha tap and a ping-pong table nobody uses. Off the north-east coast, another footbridge goes out to Wesleyan Isle, with the lighthouse and the recycling depot, both from Wesleyan, where Ambrose studied. Off the east end, Tower Bridge runs from the quay out to Little London, where a red London bus drives round and round the islet on its own little road, pulling in at the stop every lap and waiting for anyone standing in the road. The bus and the train are both solid: you walk round them, not through.
- **A hill with its name on it.** The lighthouse stands on Foss Hill, the high ground of Wesleyan Isle, and FOSS HILL is spelled out below it in big standing letters, like the Hollywood sign, facing back across the water to the island. A small pink, purple and blue flag waves on the hilltop. In the data they're `signs` and `flags` in the geography.
- **People out walking.** Friends and family stroll the island in their own scarves and coats: Pushkar, Jeremy, Eugene, Abdu and the protector, who walks a slow, wide patrol, on the main island, with Tati hurrying round the plaza in a frayed denim mini skirt, saying her catchphrases, and Dad, Mom, Lucia, Andrew and Isaac on Little London. They stop as you come up and say a few small, true-of-any-visit things in turn: hello, the weather, the way to somewhere. Where they are is a function of the time, so every view agrees.
- **A quiet room.** Along from the mall on Little London, a townhouse with a green door and a brass plate that only says ROOMS. Inside: two armchairs facing each other, a box of tissues within reach, a clock only one chair can see, a calm painting and a plant, and Wren, who asks how you are and says "Take your time." It never says what it is.
- **A memory you can walk into.** Not everything on the island is work. Westfield, over Tower Bridge, is a building with a room and no page, with Five Guys inside, and one line in Ambrose's words: "I spent a lot of time here growing up, with my dad." In the data it's a place of kind `memory`. The glass tower is the same shape of thing made up for fun, a place of kind `folly`.
- **A toy on every project page:** a journal chat that types itself out, a five-axis taste match, a tree of life that grows, a word that morphs through its history, a lighthouse beam over 11,000 dots, a barcode scan, a pop quiz.
- **A name card** told the way Etymon tells a word's story.
- **A word jar** that counts up from the number a returning visitor last saw.
- **An adventure away from the island.** `/adventure` holds chapters of my life you can drive. Chapter 3 is Wesleyan's campus, traced from the visitor map, with Usdan, Fayerweather, Olin and Exley modelled after the real buildings. You race two laps through gates in order, landmarks show a card as you pass, and a flat map drawn from the same data stands in without 3D.

### Sketch: a racing game from the pack

To show how the pieces fit:

- Each project becomes a checkpoint or a stretch of track, in its own color, themed by its `landmark` (round the lighthouse, through the library).
- Lost words are pickups along the track, and collecting one shows its `story`.
- Islanders are the commentators, speaking in their own voices, and the outfits become unlockable cosmetics.
- Best laps are kept the way the boat race keeps them, and there's a plain fallback for phones and reduced motion.

## Keeping it current

The pack is rebuilt from this site's own files every time it deploys, so there's nothing to keep in sync by hand:

| To change | Edit |
| --- | --- |
| Projects, intro, education | `src/data/projects.ts` |
| Name story, beliefs, milestones | `src/data/about.ts` |
| Word jar, shelf | `src/data/life.ts` |
| Posts | `posts/*.md` (or `/admin`) |
| Lost words, games, wardrobe, islanders, people out walking | `src/world/world.ts` |
| Colors and fonts | `src/styles/tokens.css` |

Edit this brief whenever the taste changes. It's the part a computer can't work out from the code.
