# Minifolk Meteor Mines

*a tidy little rock-breaking outfit*

**Play it:** https://octopushaberdashery.github.io/minifolk-meteor-mines/

A pixel-art mining game set in the Minifolk universe, in two legs that play quite differently: first on foot on the
Moon, then by pod out in the belt beyond it.

**On the Moon** a new outfit sets up at the foot of Dragonmelon Dome, and everything is walked to. Minifolk in space
suits, a bubble helmet over each produce head, come out of the airlock and bounce off across the dust to the boulders
that lie about the plain. Diggers break them up with picks, Carriers sack up the nuggets and walk them back to the
Depot, Rover Drivers fetch them by the trailer-load from the far diggings, and Prospectors sweep the far plain with a
bleeper and dig up buried lodes. Everyone works on a tank of air and walks home through the airlock for another. You
are Foreman Fig, in the yellow helmet: tap a boulder and Fig walks over and sets about it with the hammer, and the
flag on it tells the crew to take that one first. Meteors keep the plain stocked. Three levels in, the crew build a
ship on the pad from what is in the hold, in four stages. A stage that has been paid for is raised by hand, the way
buildings go up in Minifolk Meadows: everyone on foot fetches hull plates from the Depot and hammers them on, and the
stage rises piece by piece from the ground up inside scaffolding, with a hoist on the gantry, a stack of plates that
goes down and a sign that says how far along it is. More hands make shorter work, and Fig lends one when you tap the
ship.

**Launch it** and the whole outfit moves out to the belt at level 4. Everyone gets a pod for the job they did on foot
(a Digger becomes a Cutter, a Carrier a Hauler, a Rover Driver a Tug, a Prospector a Scout) and keeps their rank,
every tool is refitted for space level for level, and the coins and the hold come along.

**In the belt** nothing stands still. Every rock is a grid of cells with real weight and spin. Lasers cut cells
loose, the loose chunks really drift, and a rock cut right through comes apart into pieces that keep the motion they
had.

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
| `web/js/sim.js` | The belt: rocks, splitting, bumps, chunks, pods. And what both legs share: money, levels, the ship and its launch, the Smelter, stamps, saving. Touches nothing on the page, so it runs headless |
| `web/js/moon.js` | The Moon, on foot: boulders, nuggets, meteors, the walking crew and their air, rovers, lodes, Foreman Fig. Headless too |
| `web/js/art.js` | Rocks, pods, the station, the pad and the ship on it, the Dome, the Moon's ground, icons and the sky, drawn pixel by pixel |
| `web/js/moonart.js` | Minifolk in suits and their walk, boulders, the rover, the Depot and the Rover Garage |
| `web/js/render.js` | Camera and the low-resolution picture of the belt |
| `web/js/moonview.js` | The picture of the Moon, drawn back to front, liftoff included |
| `web/js/audio.js` | Sound, made on the spot |
| `web/js/ui.js` | Title, top bar, panels, pointing at rocks |
| `web/js/main.js` | Boot and the main loop |

## Testing

    node dev/run-bot.js 14     # the autoplayer plays up to 14 game hours, from the Moon on, and reports when each level fell
    node dev/moon-test.js      # the Moon: walking, digging, carrying, air, Fig, rovers, lodes, meteors, raising the ship, the launch, older saves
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
