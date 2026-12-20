# Minifolk Meteor Mines

*a tidy little rock-breaking outfit*

**Play it:** https://octopushaberdashery.github.io/minifolk-meteor-mines/

A pixel-art mining game set in the Minifolk universe, out in the belt beyond the Moon. Every rock is a grid of
cells with real weight and spin. Lasers cut cells loose, the loose chunks really drift, and a rock cut right
through comes apart into pieces that keep the motion they had.

The best rocks turn slowly in the deep belt. Tap one and send Tugs for it: one Tug can only crawl with a big rock,
several together bring it home far sooner. Scouts show what is inside, Borers drill off the Hard Husk that later
rocks wear, and Poppers crack a rock into pieces.

Haulers work the yard heap by heap rather than chasing single chunks, and give up on a chunk they cannot reach. In
Crew, each Hauler can be told what to fetch first: the nearest chunks, whatever the goal still needs, or one ore.

Plain canvas JavaScript, no libraries and no asset files: every picture is drawn in code.

## Run it

Serve the `web` folder and open it in a browser:

    python -m http.server 8780 --directory web

Add `?dev=8` to the address to run the belt eight times faster.

## Files

| File | What is in it |
| --- | --- |
| `web/js/data.js` | The numbers: ores, level goals, crew, Workshop prices, the Belt Beacon |
| `web/js/sim.js` | The belt: rocks, splitting, bumps, chunks, pods, money, saving. Touches nothing on the page, so it runs headless |
| `web/js/art.js` | Rocks, pods, the station, icons and the sky, drawn pixel by pixel |
| `web/js/render.js` | Camera and the low-resolution picture |
| `web/js/audio.js` | Sound, made on the spot |
| `web/js/ui.js` | Title, top bar, panels, pointing at rocks |
| `web/js/main.js` | Boot and the main loop |

## Testing

    node dev/run-bot.js 14     # the autoplayer plays up to 14 game hours and reports when each level fell
    node dev/cut-test.js       # cut lines split rocks; a save loads back the same
    node dev/feature-test.js   # towing speeds, Hard Husk, Pops, saves old and new
    node dev/haul-test.js      # how fast four Haulers clear a strewn yard, and whether any get stuck
    node dev/diag.js 4         # plays to hour 4, then reports what every pod spends its time on

The bot never rests, so read its hours as a floor for a person.

## iPhone and iPad

    python pwa/build.py        # writes pwa/build/: one page, manifest, icons, service worker

    bash pwa/publish.sh        # builds, then replaces the gh-pages branch that GitHub Pages serves

Open the address above in Safari and choose Add to Home Screen.
