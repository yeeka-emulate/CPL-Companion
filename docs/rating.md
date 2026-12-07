# Common Impact Rating

The Companion's index estimates relative development potential under a common reference context. It is not an official engine formula and not a prediction of match results. Every player uses the same model: there are no Rifler, Entry, AWP, Anchor or Support categories.

## Inputs and curves

The source of the numeric anchors is the current official [Player skills article](https://www.cplmanager.com/cpl/helpcenter/manuals/38), reviewed directly on 7 December 2026. `src/domain/rating.ts` contains the exact anchors and linear interpolation used between them.

| Skill | Proxy used | Important limitation |
|---|---|---|
| Aim | Headshot ceiling; 8/20/32 at 90/100/110 | 60–90 treated as flat; the low-skill segment approximates the documented collapse, not its complete miss formula |
| Handling | Recoil-per-shot reduction, including 10/39/60 at 90/100/110 | Not a complete magazine/weapon simulation |
| Determination | Low-HP resistance, 5/45/85 at 90/100/110 | Overswing and clutch situations are not separately simulated |
| Movement | Extra enemy miss chance, 2/6/10 at 90/100/110 | Enemy Gamesense is unknown |
| Quickness | Turn speed, 9/12.5/16 at 90/100/110 | Engagement angle and weapon mix are not known |
| Awareness | Fire-cone half-angle, 2/5/8 at 90/100/110 | Constant floor below 90; not vision range |
| Gamesense | Target convergence, 20/48/95 at 90/100/110 | Weapon and teammate context remain abstract |
| Teamplay | Stacking mitigation, 10/18/30 at 90/100/110 | No credit as an isolated duel win probability |

Each proxy is normalized by its value at 110. Absolute low-end index values include some baseline capability, so zero does not mean “no ability to play.” Undocumented interpolation is a Companion assumption.

## Common weights and interactions

Weights: Aim 1.6, Handling 1.4, Determination 1.3, Awareness 1.3, Quickness 1.2, Movement 1.0, Gamesense 0.9, Teamplay 0.7. The official guide identifies the first five as primary priorities. The selected values express a common emphasis on shooting and acquisition, while retaining team effects that a duel metric misses. They are estimates, not measured frequencies of engine events.

90% of the index is the normalized weighted arithmetic average. 10% is a deliberately small complementarity term: the average geometric utility of Aim–Handling, Quickness–Determination and Gamesense–Teamplay. These pairs reflect the guide's descriptions of shooting stability, recovery and coordinated fire. The coefficient is conservative and hypothetical; it should not be read as an official interaction coefficient. Enemy-dependent counters are not estimated from absent opponent data.

GE skills are clipped to 110 after the configured bonuses. Conditional effects such as Pusher/Toxic/Choker and weapon-dependent Tryhard are not added as permanent unconditional buffs.

## Decisions driven by the index

- Training evaluates attainable raw progress through the player's current Gear/boosts and effective cap. Its score combines 75% of the gain per point over the next seven attainable raw points with 25% of attainable-ceiling gain per remaining raw point. The second term avoids permanently ignoring threshold skills. A manual focus overrides the automatic preference until it is capped.
- Analysis compares the projected index with and without a seven-day session, respecting the shared calendar and quotas. It is a greedy sequence of locally best valid sessions, not a proof of global optimality over all seasons.
- Gear uses bounded team beam search, not independent per-player shopping. Inventory instances are exclusive and already owned items do not count as a new purchase cost. Observed catalog items with no imported inventory record can remain on their current owner; they are not invented as free stock for other players. The valid current team loadout is retained as a fallback if bounded search would reduce its total score.
- Recruitment compares individual trajectories; replacement scenarios separately recompute team training capacity, match lineup and known Gear consumption.
- The legacy weighted average remains available and retains personal V1 coefficients. These preferences do not change the common index.

## Validation and practical interpretation

Tests sweep all eight skills from 0 to 110 for monotonicity, verify plateaus, compare low/high Handling gains, check zero marginal value at the cap, and test that Gear saturation moves training focus to a useful skill. Fictional complete rosters, prospects, veterans, retirees, special inventory and dated replacements exercise the same score.

These tests establish consistency and useful threshold behavior. They do **not** establish empirical predictive superiority over another rating. No claim is made that a +1 index change has a fixed match-win effect. Weapon mix, engagement geometry, tactical context and talents can change the true importance of a skill.
