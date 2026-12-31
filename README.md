# Mariglia

**Install:** open https://mpenja.github.io/mariglia/ in Safari, tap Share, then Add to Home Screen.

Sardinia's partnership trick-taking game: you and a computer partner against two opponents, with table talk. In English and Italian, and it works offline. A sister of [Pizzico](https://github.com/Mpenja/pizzico), [Cirulla](https://github.com/Mpenja/cirulla) and [Cicera](https://github.com/Mpenja/cicera).

- `src/engine.ts` the rules, `src/talk.ts` what may be said and the true answers, `src/know.ts` what a seat can work out, `src/ai.ts` the computer players (they are handed a copy of the game with everyone else's cards taken out), `src/main.ts` the screens, `src/guide.ts` the guided first hand
- `npm run dev` to try it, `npm test` for the rules, talk and players, `npm run build && CHROME=/path/to/chrome npm run e2e` for whole matches in a browser
- `tools/pack_art.py` shrinks the finished artwork to what the app needs

Rules follow [pagat.com](https://www.pagat.com/manille/mariglia.html) and Zach Smith's 2020 article. If your table plays differently, please [open an issue](https://github.com/Mpenja/mariglia/issues).

## License

The code is GPL-3.0, see `LICENSE`. **The card art is not:** each deck in `public/decks` keeps its own terms, and some allow non-commercial use only.

| Folder | From | Terms |
| --- | --- | --- |
| `genovesi1875`, `backs/scozzese` | Daveluy, Bruges, about 1875 to 1880. Source [gallica.bnf.fr](https://gallica.bnf.fr/ark:/12148/btv1b10532624j.item) / Bibliothèque nationale de France | Non-commercial reuse, with this credit |
| `napoletane1875`, `backs/reale` | Luigi Pignalosa, Naples, before 1875. [© The Trustees of the British Museum](https://www.britishmuseum.org/collection/object/P_1875-1211-172-211). Shared under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0) licence | CC BY-NC-SA 4.0, these cleaned versions too |
| `sarde1810` | Engraved and published by José Martínez de Castro, Madrid, 1810. From the facsimile by Heraclio Fournier, Vitoria, scanned by [Atlas de Naipes](https://en.atlasdenaipes.com/2026/07/fournier-baraja-neoclasica-1810.html) | No terms given: ask Atlas de Naipes before reusing |
| `sarde` | [GattoFigaro](https://commons.wikimedia.org/wiki/File:Carte_sarde.jpg), via [briscola-godot](https://github.com/mvisosky/briscola-godot) | CC BY-SA 4.0 |
| `genovesi` | Abjiklam, [Chkobba](https://commons.wikimedia.org/wiki/Category:Chkobba) | Courts CC BY-SA 4.0, number cards CC0 |
| `napoletane` | [Florixc](https://commons.wikimedia.org/wiki/File:Carte_napoletane_al_completo.jpg), via [MLTavolo](https://github.com/marco90-cyber/mltavolo) | Public domain |

The icon is a new drawing after the arms of the Province of Sassari; the app has no connection with the Province. Typefaces: SIL Open Font License.
