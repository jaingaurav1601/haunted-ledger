# Run Pact: design

New `run.js`. Pure model `Run.model(target)`: `{steps, gap, caught, escaped}`, `step()`, `tick(dtSec)`. Overlay draws it on a canvas. Results live in localStorage `hl_runs` keyed by pact id. haunt.js `buildPact` gets a `run` field and `buildProof` gets a `run` result. pacts.js stores `run` on the owner and witness records and renders the run line. Completion path: escape clicks the real soul checkbox, so the existing proof dialog and credit refund run unchanged.
