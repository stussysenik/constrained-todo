# Reverse engineering with REA

This recreation follows the REA protocol — *reverse engineer anything with
agents* (`github.com/morluto/rea`): gather artifacts, record evidence for each
claim, reconstruct behaviour from evidence rather than memory, and state the
limitations explicitly.

REA is an MCP/CLI tool for inspecting binaries, apps, JavaScript bundles and
websites with evidence attached to every finding. Its most valuable discipline
for this task is not the disassembly: it is **provenance**. Every visual and
behavioural claim below is tied to an artifact in `.rea/evidence/`.

## What was available

| Artifact | Source | Used for |
|---|---|---|
| App Store listing (text) | `apps.apple.com/…/id6746277156` | Product premise, feature list, interaction copy, privacy claim |
| Three App Store screenshots | mzstatic image CDN, saved in `.rea/evidence/` | Layout, type scale, spacing, light/dark palette, heatmap, empty state |
| Bundle metadata | App Store listing | Version, size (864 KB), iOS 17.6+, iPad support |
| App binary (IPA) | **not available** | Would be required for exact copy, animation curves, haptics timing |
| Live device capture | **not available** | Would be required for gesture thresholds and sound/haptic details |

## Findings, with confidence

| Finding | Evidence | Confidence |
|---|---|---|
| Hard limit of five active tasks | Listing text + screenshot showing five rows and "5 tasks maximum" | High |
| Two outcomes: complete or abandon ("let go") | Listing text: "complete a task… abandon a task by sliding" | High |
| Tap the circle or slide to confirm completion | Listing text | High |
| Oversized numerals open the screen, two per header | Screenshots 1 and 2 | High |
| Pure black / pure white palette, no accent colour | Screenshots 1 and 2 | High |
| Helvetica-lineage type, regular/medium weights, tight tracking on numerals | Screenshot typography | Medium-high |
| Hairline separators between rows, generous left inset | Screenshots | High |
| Empty state: thin check, "all tasks completed", "time to relax" | Screenshot 3 | High |
| 18 × 7 contribution grid on the empty state | Screenshot 3 (counted) | High |
| Widget support | Listing text | High (not recreated; native target) |
| Widget/screen navigation model | Not visible in screenshots | Low — recreated as header actions + modal routes |
| Exact add-task affordance | Not visible in screenshots | Low — recreated as a bottom composer bar |
| Animation durations and haptic patterns | Not observable from artifacts | Low — recreated from design principles |

The three low-confidence areas are called out rather than hidden. They are the
places where a reviewer should compare against the real app.

## Reconstruction protocol used

1. Capture the listing and screenshots into `.rea/evidence/`.
2. Extract measurable facts from the screenshots: two-column stat composition,
   row height relative to type size, hairline weight, inset, grid dimensions.
   Translate them into tokens (4pt scale, type ramp, 60pt row, 24pt gutter).
3. Turn the listing's prose into state transitions and name the phases:
   composing, saving, at capacity, dragging, committing, resolved, restoring.
4. Implement the phases as machines, with the guarantees as tests.
5. Record remaining uncertainty in this file and in the README's fidelity table.

## Running the full protocol when the binary is available

On a machine with Node 22.23.4+ and the target artifact you are authorised to
inspect:

```bash
npx rea-agents@latest setup            # registers the MCP server with your agent
rea analyze-javascript-application ~/path/to/extracted/app --json
rea inspect-apk-signature ~/path/to/app.apk --json   # Android equivalent
```

For this product the useful follow-ups are:

- extract the IPA and inspect the bundled JS/asset manifest for exact strings,
  font files and animation constants;
- run a device process capture while exercising the swipe to measure the commit
  threshold and haptic timings;
- use the app's SQLite file (if exported) to confirm the history schema and
  whether abandonments store a reason.

Those steps require a legally obtained artifact and were out of scope here; the
protocol above is what the repository documents instead.

## Deliverables derived from this analysis

- `docs/prd.md` — product scope, explicitly including out-of-scope boundaries.
- `docs/state-machines.md` — the seven implicit machines, generated from code.
- `docs/design-system.md` — the reconstructed visual language as tokens.
- `docs/architecture.md` — how the reconstruction is structured and tested.
