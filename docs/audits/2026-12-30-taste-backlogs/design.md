# Do other series help interpret a delay?

A viewer has seen the first two episodes. Two more releases are overdue. Is it useful to know whether the viewer is still keeping up with all their other series?

## Protocol

Keep this diagnostic separate from the frozen card and row benchmark. Run the same code on two independent panels without adjusting it between runs. Each panel has 24 fictional viewers, each with 80 consecutive five-week windows. Generate a different family for every series. Ten shows in each window have two prior dated watches followed by two ordinary episodes that the person had a chance to watch. Supply four controls with a release gap, delayed access, special episodes or insufficient dated history. Pass the generated observations through the application's PostgreSQL backlog calculation. Check that two outstanding releases have strength 0.5, a current show has no backlog and the four controls never enter the denominator.

All windows end before the next series begin. No series has a later watch supplied after its prediction date. Holding a series out of the peer count prevents the outcome from measuring itself. The fictional world contains isolated delays, periods of widespread time pressure, groups of simultaneously less appealing titles and partial tracking outages. A gap indicator catches three quarters of the simulated outages. It represents hypothetical reliable sync diagnostics. The original cause is available to the grader only, never to the fit.

Fit the first 48 periods per viewer. Score the final 32 once. Estimate each outcome independently with logistic regression on a constant, the earlier star rating and one of these signals.

- **Earlier** uses only the rating.
- **Raw** adds a backlog indicator.
- **Other week** weakens the backlog using the previous block of other series as a control.
- **Concurrent** uses the nine other active titles in the same window. Measure how much their late share exceeds this person's prior average, as a fraction of the remaining distance to one. Shrink this fraction by three neutral observations. A wider interruption can reduce evidence from a delay. It can never turn missing watches into praise.
- **Observable** also ignores a delay during a reported loss of tracking. An absent report cannot distinguish a real interruption from missing observations.

The candidate signals are fitted separately for four stars or better, five stars, at most 2½ stars, starting the next release, continuing later and intentionally returning. The existing pair evaluator measures ordering within a viewer. Report Brier error and positive outcomes forecast below one half. These are estimated event probabilities in this diagnostic. They do not redefine the public match.

The study checks whether contemporary evidence can help under specified conditions. It does not observe what is happening in anyone's life, prove a cause or grant a production change. The same week can have many unappealing shows. The test includes this case deliberately.
