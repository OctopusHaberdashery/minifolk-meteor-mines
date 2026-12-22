# Minifolk Meteor Mines

*a tidy little rock-breaking outfit*

**Play it:** https://octopushaberdashery.github.io/minifolk-meteor-mines/

A pixel-art mining game set in the Minifolk universe, on the Moon and then out in the belt beyond it. Every rock is
a grid of cells with real weight and spin. Lasers cut cells loose, the loose chunks really drift, and a rock cut
right through comes apart into pieces that keep the motion they had.

A new outfit starts on the Moon, on the plain outside Dragonmelon Dome. It is the same work on the ground: rocks lie
where they fell, a meteor brings a fresh one now and then, and Tugs drag the big ones in from across the plain to the
stands by the pad. Three levels in, the crew build a ship on the pad from what is in the hold, in four stages. Launch
it and the whole outfit, crew and ranks and tools and coins and hold, moves out to the belt at level 4.

The best rocks turn slowly in the deep belt. Tap one and send Tugs for it: one Tug can only crawl with a big rock,
several together bring it home far sooner. Scouts show what is inside, Borers drill off the Hard Husk that later
rocks wear, and Poppers crack a rock into pieces.

Haulers work the yard heap by heap rather than chasing single chunks, and give up on a chunk they cannot reach. In
Crew, each Hauler can be told what to fetch first: the nearest chunks, whatever the goal still needs, or one ore.

Minifolk get better at the job by doing it: a Greenhorn becomes a Steady Hand, an Old Hand and at last a Belt Legend,
each a little quicker or stronger, with gold pips over the pod to show it. From level 4 the Hold can build a Smelter
on the station roof, which presses chunks (and a few Plain Pebbles for grit) into bars worth half as much again. The
Logbook, behind the goal at the top, collects a stamp for each feat and remembers the biggest rocks moored by name.

Plain canvas JavaScript, no libraries and no asset files: every picture is drawn in code.

## Run it

Serve the `web` folder and open it in a browser:

    python -m http.server 8780 --directory web

Add `?dev=8` to the address to run the game eight times faster.

## Files

| File | What is in it |
| --- | --- |
| `web/js/data.js` | The numbers: ores, level goals, the Moon and the ship, crew and their ranks, Workshop prices, the Smelter, the stamps, the Belt Beacon |
| `web/js/sim.js` | The Moon and the belt: rocks, meteors, splitting, bumps, chunks, pods, money, the ship and its launch, the Smelter, stamps, saving. Touches nothing on the page, so it runs headless |
| `web/js/art.js` | Rocks, pods, the station, the pad and the ship on it, the Dome, the Moon's ground, icons and the sky, drawn pixel by pixel |
| `web/js/render.js` | Camera and the low-resolution picture, liftoff included |
| `web/js/audio.js` | Sound, made on the spot |
| `web/js/ui.js` | Title, top bar, panels, pointing at rocks |
| `web/js/main.js` | Boot and the main loop |

## Testing

    node dev/run-bot.js 14     # the autoplayer plays up to 14 game hours, from the Moon on, and reports when each level fell
    node dev/moon-test.js      # the Moon: still rocks, meteors, the stands, the ship, the launch, saves from before it
    node dev/cut-test.js       # cut lines split rocks; a save loads back the same
    node dev/feature-test.js   # towing speeds, Hard Husk, Pops, saves old and new
    node dev/haul-test.js      # how fast four Haulers clear a strewn yard, and whether any get stuck
    node dev/grow-test.js      # ranks, the Smelter, stamps and the hall of fame, and saves from before them
    node dev/diag.js 4         # plays to hour 4, then reports what every pod spends its time on

The bot never rests, so read its hours as a floor for a person.

## iPhone and iPad

    python pwa/build.py        # writes pwa/build/: one page, manifest, icons, service worker

    bash pwa/publish.sh        # builds, then replaces the gh-pages branch that GitHub Pages serves

Open the address above in Safari and choose Add to Home Screen.
