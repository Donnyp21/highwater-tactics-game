# HIGHWATER

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600) [![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Donnyp21/highwater-tactics-game/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600) [![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Donnyp21/highwater-tactics-game/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

**The sea takes one row every round. Push them in before it takes you.**

A turn-based tactics game on a drowning coast. Five heroes hold the north
shore against raiders, eel-hounds and three bosses — but every round the
southernmost dry row floods (the orange row is warned a full round ahead),
units caught in it take damage and scramble for dry ground, and hills and
shrines are the only tiles that never go under. Shoving a foe into the sea
deals 10 extra damage, so positioning against the waterline is the weapon.

## How to play

- Units act in **initiative order** (the strip at the top, fastest first).
  On a hero's turn: click a **blue tile** to move (terrain costs apply —
  mangrove and high ground cost 2), then click a **red foe** in weapon
  range to attack, or attack first and skip the move.
- Hovering a foe shows the **forecast**: damage, hit %, crit %, whether it
  kills, whether the shove lands them in the sea, and their counterattack.
- Mangrove gives cover (−20 to be hit), high ground extends range, shrines
  mend whoever ends the round on them.
- `Q` uses the hero's skill, `E` waits, arrows/WASD + Enter play by
  keyboard, `R` restarts the map, `M` mutes.

## The five heroes (5 skills)

- **Mara, Captain** ⚑ Rally — all heroes +3 ATK for 2 rounds
- **Ivo, Archer** ➶ Volley — 6 damage to a 3×3 area at range 3 (range 2–3)
- **Petra, Lancer** ↗ Shove — push a foe 2 tiles; her normal attacks push 1
- **Sela, Tidecaller** ≈ Surge — push every adjacent foe; mends adjacent allies
- **Jun, Scout** ➤ Dash — move again; 25% crit, fastest on the field

## What's in the water

- **6 campaign maps** — Saltmarsh Landing, the Sunken Causeway, Mangrove
  Ambush, Bellrock Shrine, Eelwater Deep, Throne of the Drowned King
- **14 unit types** — 5 heroes, 6 foe types (raiders, eel-hounds, crossbows,
  brutes too heavy to shove far, healing shamans, drowners who drag you
  south) and **3 bosses**: Captain Vex, the Mother of Eels, the Drowned King
- Enemy AI scores every reachable tile: it values kills, finishing wounded
  heroes, cover, high ground — and getting out of the flood-warning row
- Heroes level up between maps; campaign progress saves to localStorage
- Procedural WebAudio (sea wash, splashes, hits, victory bells), canvas art
  drawn entirely from code, no assets and no network

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

or open `game/index.html` in any desktop browser. Screenshot scenes are
built in: `?shot=cover|title|boss|victory`.
