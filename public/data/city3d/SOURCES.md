# Cities of the past in 3D

Built by `scripts/data/city3d/pompeii/extract.mjs` (OpenStreetMap's map of the ruins) and `build.mjs` (the town in AD 79 and its ruins today), with the 2D geometry in `scripts/data/city3d/geom.mjs` and the meshes in `mesh.mjs`.

| File | What | Source |
|---|---|---|
| `pompeii/crossroads.json` | Pompeii around the crossroads of Via dell’Abbondanza and Via Stabiana (v0.82.0): the streets, the houses, shops and workshops with their archaeological addresses, what each was and what is left of it | OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0): its walls, buildings, kerbs and streets of the excavations; texts written for the app (`scripts/data/city3d/pompeii/places.json`) |
| `pompeii/crossroads.bin` | The meshes (gzipped): the town in AD 79 and its ruins today, each part marked with how sure we are of it | Computed from the plan above by rules about Roman towns: shop fronts along the main streets, houses with an atrium and a garden, two storeys on the busy streets, tiled roofs, the colours of Pompeian walls |

**How sure we are**: what survives today, what was excavated and recorded, what is reconstructed from other buildings of the time and what is imagined, after the London Charter and the Seville Principles. The walls OpenStreetMap maps are drawn where they are; the rest is filled in by the rules and marked as imagined. The plan and the meshes are derived from OpenStreetMap and so are under the ODbL too.
