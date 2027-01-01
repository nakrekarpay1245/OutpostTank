# Grup 4 — Harita Pipeline'ı (Gemini → Claude)

## Plan
1. **Gemini Prompt 1 (aşağıda):** Outpost haritasının TAM konsepti — gerçek üretilmiş assetlerle (tank, 4 robot, boss, 13 bina, proplar) kurulu, oyun kamerasından tek görsel.
2. **Gemini Prompt 2:** Aynı kompozisyon/kamera, TÜM objeler kaldırılmış boş arazi + ek olarak dik ortografik üstten görünüm (2 görsel).
3. **Claude (ben yazarım, görseller gelince):** Boş arazi görselleri (+isteğe bağlı dolu konsept) + prosedürel harita promptu — code-only v3 formatı (3 dosya): grid/zaman yerleşim manifest'i (JSON: her ASSET id için pozisyon/rotasyon/ölçek), canvas zemin dokuları (toprak/çatlak/çakıl/beton + yol), küp placeholder modu, mobil performans. Gerçek modeller sonra küplerin yerine oturur.

## Zemin doku stilleri (promptlara gömüldü; TEX-* görselleri Claude'a gönderilmez)
- Kuru toprak: kum-kahve #A08A6C baz, alçak frekans lekeler, küçük boyalı çakıllar, düşük kontrast, tekrarlanabilir
- Çatlak toprak: aynı baz + ince koyu çatlak ağları (yumuşak uçlu)
- Çakıl: gri-bej, orta benek yoğunluğu, tekerlek izleri
- Beton ped: #B8AE9A, kalıp ek yerleri + form-tie noktaları, kenar kırıkları
- Yol: doğal toprakla aynı ton, kenarları yumuşak, tekerlek izi çift çizgi

---

## GEMINI PROMPT 1 — Dolu harita konsepti

```
You are the map art director for "Outpost Tank", a stylized low-poly mobile AND web game, Death's Door-inspired. Compose ONE full-map concept image of the player outpost and its surrounding battlefield, built from the REAL generated assets from this project (use the asset images provided: player tank, 4 robot enemies D1 saw / D2 box / D3 turtle / D4 rocket, boss robot tank, the 13 buildings ENV-WALL-01/02, ENV-FENCE-01, ENV-GATE-01, ENV-TOWER-01, ENV-BUNKER-01, ENV-BARRACK-01, ENV-HANGAR-01, ENV-TERM-01, ENV-FUEL-01, ENV-RADAR-01, ENV-UTIL-01, ENV-CAMO-01, and the props: sandbags, jersey barriers, hedgehogs, containers, crates, boxes, barrels, tires, trees, bushes, rocks, gold, loot chest). Keep every asset's established silhouette, proportion, palette and painted-texture character — do not redesign anything.

MAP LAYOUT RULES (follow them; small adjustments allowed but keep relations):
- Outpost perimeter: rectangle about 80 x 60 m assembled from ENV-WALL-01 straight segments with ENV-WALL-02 corners; ENV-FENCE-01 runs just outside the walls; ENV-GATE-01 at the SOUTH center with sandbag lines and jersey barriers inside and outside, hedgehogs scattered in front of it.
- ENV-HANGAR-01 sits center-south facing the gate road (player park bay); ENV-TERM-01 next to it; ENV-FUEL-01 near the SE inside; ENV-BARRACK-01 NW; ENV-BUNKER-01 north center; ENV-TOWER-01 at the NE and SW corners; ENV-RADAR-01 and ENV-UTIL-01 along the EAST edge; ENV-CAMO-01 at the NE outside as a forward lookout.
- Supply yard west-center: shipping containers (red + blue + green + grey, one stacked pair), crate stacks, cardboard boxes, barrel clusters, tire stack, scrap pile, toolbox.
- Outside the perimeter W and E: robot camp clusters on bare dirt patches (mixed D1/D2/D3/D4 groups), a broken fence gap on the W where robots pour in, boss staging area far N.
- Ground: dusty steppe — dry dirt base, cracked-earth patches, gravel aprons around buildings, dry grass tufts, bushes and rocks scattered, pine / leafy / dead trees outside the walls.
- Roads: main dirt road from the south gate to the hangar, secondary paths to the supply yard and the north.
- Camera: slightly elevated three-quarter game-camera view showing the whole outpost; warm key light from upper left, long soft shadows, muted dusty palette, readable silhouettes.
- No text, no labels, no UI, no watermark. Single image.
```

## GEMINI PROMPT 2 — Boş arazi (iki görsel)

```
Same project, same map: take the outpost map concept you just composed and REMOVE every object — all buildings, walls, fence, gate, props, vehicles, robots, boss, trees, bushes and rocks. Deliver the EMPTY TERRAIN ONLY, keeping the exact same layout skeleton: the main dirt road from the south to the center, secondary paths, the dirt patches where robot camps were, the gravel aprons around former building spots, cracked-earth zones, dry-grass areas and the overall ground tint variation of the dusty steppe. Keep the same camera, framing and lighting as before.
Deliver TWO images:
1) The empty terrain in the SAME three-quarter camera as the concept.
2) The same empty terrain as a STRICT TOP-DOWN ORTHOGRAPHIC view, north up, square framing, even lighting, no shadows direction bias — this is the layout sheet for the procedural build.
No text, no labels, no grid lines, no watermark.
```
