# Customs of the past

How life was lived in about 60 cultures of the past: what was usual, accepted, frowned upon or against the law, who people
were (ranks and roles, with how many of each), and what a life of each rank was like. Used by "What's normal to me"
(v0.96.0) and "Customs of the past" (v0.97.0). One file per part of the world, `past/*.json`. The levels and the rules of
writing are those of `../README.md`; what differs is here.

```jsonc
{
  "cultures": [
    {
      // "few": true for a culture known only from digging (the Indus, Cahokia): fewer levels and notes are asked of it
      "id": "athens",                          // lowercase, hyphens
      "name": { "en": "Classical Athens", "es": "La Atenas clásica" },
      "icon": "🏺",
      "profiles": ["greek-city-states"],       // ids of Life in the past (scripts/data/lifepast/past/*.json) it belongs to
      "from": -480, "to": -323,                // the years it tells of; BC negative
      "at": [23.73, 37.97],                    // [lon, lat]
      "place": { "en": "Athens and Attica", "es": "Atenas y el Ática" },
      "intro": { "en": "...", "es": "..." },   // what kind of world this was, in 2 sentences (up to 260 characters)
      "v": { "shoes": "f", "hand": "u", "slavery": "u", "...": "..." },   // levels of the subjects below; leave out what is not known
      "notes": { "slavery": { "en": "...", "es": "..." } },               // 10 to 16 of them, the most telling ones (up to 180 characters)
      "roles": [                               // 6 to 9, from the most to the least favoured; the shares add up to 1000
        {
          "id": "citizen-farmer", "icon": "🌾", "kind": "peasant",
          // kind: ruler noble priest warrior official merchant artisan peasant herder hunter fisher healer servant unfree outcast other
          "name": { "en": "Citizen farmer", "es": "Campesino ciudadano" },
          "per1000": 380,                      // of 1000 people born there, children and women included: how many were born to it
          "free": true,                        // false for the enslaved, serfs tied to the land, debt bondsmen
          "born": "birth",                     // birth (born to it), chosen (a calling, training), taken (captured, sold), either
          // "only": "woman" or "man": a rank the other sex could not hold (Inca chosen girls, palace eunuchs)
          "life": { "en": "...", "es": "..." },        // an ordinary life: work, home, food, dangers (up to 330 characters)
          "her": { "en": "...", "es": "..." }          // how it was for a woman or a girl of this rank (up to 240 characters)
        }
      ],
      "estimate": { "en": "...", "es": "..." },        // where the shares come from and how sure they are (up to 200 characters)
      "aspects": {                             // each up to 330 characters
        "marriage": { "en": "...", "es": "..." },      // who chose, at what age, what was paid, divorce, several spouses
        "childhood": { "en": "...", "es": "..." },     // birth, naming, unwanted babies, work, school, coming of age
        "strangers": { "en": "...", "es": "..." },     // how a foreigner was seen and treated: guest, trader, enemy, slave
        "gender": { "en": "...", "es": "..." },        // women's lives, same-sex love, people who were neither man nor woman
        "belief": { "en": "...", "es": "..." },        // gods, offerings, sacrifice (of what or whom, how often), the unbeliever
        "order": { "en": "...", "es": "..." }          // who ruled, how rank showed, how a crime was punished
      },
      "surprise": [ { "en": "...", "es": "..." } ],    // 3 to 5 things that would surprise a visitor from today (up to 200 characters each)
      "sources": ["Author, Title (year)", "..."]       // 3 to 6 books or papers, not Wikipedia
    }
  ]
}
```

## The subjects

Of today's 33: `shoes hand left alcohol pork dog greeting kiss mixed affection haggle hat shoulders hair veil beach arranged
cousin polygamy cohabit divorce young foreigner gay gender womanfree childwork smack faith ruler`. `hair` is about a married
or grown woman; `shoulders` about bare shoulders or legs in the street, `beach` about nakedness when bathing or working,
`foreigner` about marrying someone from another people, `cannabis`, `paper` and `tip` are left out.

And eight that only the past knew as usual somewhere (today every country's law forbids the first five):

| id | What it is |
|---|---|
| `slavery` | Owning other people |
| `sacrifice` | Killing people for the gods, or to go with a dead ruler |
| `expose` | Leaving an unwanted newborn to die, or giving it to whoever finds it |
| `feud` | Avenging a killing yourself |
| `torture` | Torture to get the truth from someone accused |
| `rank` | A rank you are born to and can hardly leave (caste, estate, nobility) |
| `execution` | Watching an execution as a public event |
| `bride` | Paying for a wife, or giving goods with her (bride price or dowry) |

`x` when the culture's own law or custom punished it (`xu` when many did it all the same); `f` when it was thought wrong.

The new ones' names and icons are in `subjects.json` here. Check a file with `node scripts/data/customs/build-past.mjs --lint --only FILE.json`.

## Writing

- Everything a reader may not know is one sentence of plain words. Say what is known and what is guessed: "graves show",
  "the law codes say", "only its enemies wrote this". Enemy accounts (sacrifice above all) are said to be so.
- Harm plainly: who suffered it, how many if there is an estimate, who opposed it. Never "savage", "primitive", "barbaric" or
  "ahead of its time"; no comparison with today's people of the same place.
- The peoples who live on (Maori, Lakota, Inuit...) are not of the past: say "before the Europeans came" or the years, and use
  the past tense for the time told, not for the people.
- The shares are orders of magnitude: round to tens (units under 20). Slaves, serfs, children and women count. The ruler's
  family is 1 per 1000 or less (write 1). A tribe without ranks has the roles people did (hunter, healer, elder, weaver).
- Same limits, quotes and Spanish as `../README.md`.
