---
description: Append a phase or step to an existing Overdrive plan
argument-hint: 'phase "Launch" | step II "Check links"'
---

Treat $ARGUMENTS as a description, not shell code. Read the current plan with
`overdrive plan display`. If disabled, stop. If no plan exists, recommend
`/ovd-plan`. Ask for missing details, particularly which phase a step belongs to.

Preview with `overdrive plan add phase "Launch"` or
`overdrive plan add step II "Check links"`, substituting the actual phase ID
and passing the title as one safely quoted literal argument. Show the proposed
ID, title and destination. Only after confirmation repeat with `--apply`.
Report the saved ID. New steps start pending; agree on scope and verification
before execution. Do not restart planning or mark existing work complete.
