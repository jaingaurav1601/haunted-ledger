# Run Pact: requirements

A Blood Pact can be a **run pact**: the owner seals a target step count and a deadline. The task counts as done only when an escaped Ghost Chase run reaches the target. Missing the deadline breaks the pact and fires every penalty already in v4 (soul credits drain, pledge, opt-in shame link).

- R1 Pact dialog has `#pact-kind` (Task or Run) and `#pact-steps` (10 to 500, default 30, visible only for Run). The signed pact carries `run: {steps}`.
- R2 A run pact row shows a Run button (`.run-btn`). Ticking its checkbox without an escaped run opens the game instead of completing.
- R3 Ghost Chase (`#run-overlay`, canvas `#run-canvas`): a ghost starts 6 steps behind and gains 1.5 steps per second. Each step opens one step of gap. Reach the target before the gap hits 0 to escape. Caught: retry.
- R4 Step sources: Manual (button `#run-tap`, Space, alternating arrow keys), default. Phone motion (DeviceMotion, iOS permission prompt) on request. Mode is always recorded.
- R5 Escape stores `{steps, mode, escaped}` and completes the task. The signed proof carries it.
- R6 Witness sees "ran N steps (target T), escaped, manual taps" or "phone-reported". A proof with no escaped run shows "no escaped run, not verified".
- R7 `window.Run.simulate(pactId, steps, mode)` is a test hook with mode `simulated`.
- R8 Honest labels in the overlay: "Steps are phone-reported or manual taps. The signature proves the proof was not edited, not that you moved. No money moves."
- R9 Reduced motion: no screen shake; game still works.
