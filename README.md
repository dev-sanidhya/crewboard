# crewboard

Turn a product idea into briefs for four AI agents, review each handoff against acceptance checks, and keep the launch gate shut until every stage is approved.

- Builds a plan for planning, design, build and marketing agents, each with deliverables and acceptance checks.
- A stage can only be reviewed once the one before it is approved.
- Failing a check needs a reason, which goes into the agent's rework brief.
- Shows readiness and exactly what blocks the launch gate.

## Run it

Open `index.html`. No build step, nothing leaves the browser.

## Tests

```bash
node test.js
```

The tests cover plan shape, gating order, validation, immutability, rework briefs, and the launch gate closing again if an early check is failed.

## Scope

The plan templates are fixed. The point is the review discipline, not text generation.
