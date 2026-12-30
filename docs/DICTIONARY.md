# Vocabulary review

The baseline at commit `402290b` had 26,409 distinct words. This revision removes 299 entries and adds 98 for **26,208 distinct words**. There were no duplicate rows. The live server still loads only the bundled TSV.

| Letters | Before | After |
| --- | ---: | ---: |
| 3 | 499 | 467 |
| 4 | 1,964 | 1,924 |
| 5 | 3,659 | 3,646 |
| 6 | 5,628 | 5,617 |
| 7 | 7,297 | 7,253 |
| 8 | 7,362 | 7,301 |

## Review method

Start with the same [SCOWL English, American and British lists](../server/data/SCOWL-Copyright.txt). Inspect all three- and four-letter entries. For longer words use low counts, unusual suffixes and unsuitable word families to identify candidates. The offline reference was [Possibly Wrong's Google Books frequency list](https://github.com/possibly-wrong/word-frequency), using column three for the [20200217 English corpus](https://books.google.com/ngrams). The reference file SHA-256 was `2329df5a524b09440a7f6a8b90ff0f29dc21b716defa70d961bf33c0ffd6da92`. See the [reference notices](../server/data/Frequency-notices.md).

Frequency informed review only. A high count can reflect an abbreviation or surname. A low count can reflect an everyday inflection or a recent object such as a gamepad. No frequency values or corpus files ship with the game. The review removed fragments such as HES and SHES, shorthand such as PROF and SECS, historical forms such as THOU, offensive terms and unusual forms such as GEED and SHUCKSES. It added PIP, TRAM, LYNX, SOY, SOYA, YOGHURT, EMOJIS and TEXTING. Familiar words with other uses as names, such as ROSE and MAY, remain valid. Editorial filtering cannot guarantee that every dialect or interpretation is covered.

For `_E_`, TEE is a golf term and GEE is a familiar interjection. Both remain valid. JEE and MEE were absent from the baseline and remain invalid. A matching spelling alone never suffices. The validator checks exact lowercase membership.

## Maintaining the list

The headerless TSV has one lowercase ASCII word of three to eight letters and one tab-separated tier per row. Retained words keep their original metadata. The loader counts tiers 10 and 20 as common. Hand additions use tier 40 conservatively so they do not increase the common-answer count.

Maintain the reviewed [exclusions](../scripts/casual-exclude.txt) and [additions](../scripts/casual-include.txt) alongside the existing safety filter. Regenerate with `npm run dictionary`, or `npm run dictionary -- --offline` with the original pinned SCOWL archive cached. Commit the generated TSV. Run `npm test` and `npm run build` to check eligibility, answer counts, pool diversity and asset copying. No frequency dataset is needed for regeneration.

| Level | Example | Answers | Common | Eligible patterns at level |
| --- | --- | ---: | ---: | ---: |
| Easy | `_E_` | 60 | 33 | 176 |
| Easy | `_AM_` | 20 | 10 | 176 |
| Medium | `A___E` | 32 | 19 | 1,658 |
| Hard | `PLA____` | 28 | 11 | 10,897 |
