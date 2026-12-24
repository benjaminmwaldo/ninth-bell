# Before the Ninth Bell

A co-op, turn-based RPG with real-time parries, for one to four players in the browser. An original world, cast, art and score.

Host a party, send friends the invite link, and split four heroes between you. The host's browser runs the game, so keep that tab open. Progress saves in the host's browser whenever the party is on the road.

- **Space or left click:** hit a beat, or parry
- **Shift or right click:** dodge
- **1 to 9:** play a card. **E:** end turn. **F:** draught. **C:** the Chord. **Tab:** change target

Each hero fights from their own deck. After a fight, every hero is offered three cards from four rarities; the ones you choose go into the deck and stay in your binder for good.

## Working on it
- `node tools/serve.js` then open http://localhost:8177
- `node scripts/sim.js` plays whole campaigns headless and checks the rules
- `shared/cards.js` holds every card, rarity odds and starting decks; `shared/data.js` the rest of the content and balance; `shared/engine.js` the rules (no DOM)
- `client/gl.js` renderer, `client/main.js` interface, `client/audio.js` synthesised score, `client/net.js` WebRTC
- `tools/art.py` and `tools/card_art.py` generate missing paintings into `art-src/`; `tools/process.py` cuts them out for the web
- `tools/bot.js` plays through the real page, for testing

![The Ninth Bell](docs/bell.png)
![Sallowmarket](docs/market.png)
