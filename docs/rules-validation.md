# CPL rules validation — direct Help Center review, 2026-12-07

Current articles were retrieved directly with freshness tolerance 0 on 2026-12-07. Publication/revision dates are not exposed. The homepage reports S17 D29. Older indexed copies and the historical project manual are not authoritative for these changes. "Documented" means stated by the current official article, not tested in the live engine. Do not ship the draft V2 engine until discrepancies below are implemented and tested.

## Confirmed in current documentation
- Players: https://www.cplmanager.com/cpl/helpcenter/manuals/19
  - Natural cap 100; effective cap 110, including external boosts. Previous 120 claim superseded.
  - Normal decay in SP/day: age 28–33: 0.2*(age-27); age >=34: 0.2*1.4**(age-28). Tryhard +25%. Short/long lived onset 26/30; exact exponential adjustment not specified.
  - Retirement on birthday at 40 (38/42 with short/long lived).
  - Leadership points per official match: league 24, tournament 12, ladder 7. Leader trait +25%. Only lineup position 1.
  - XP by age brackets 20–24,25–29,30–36,37–42: league 30/26/22/12; ladder 10/8/6/4; tournament 15/14/12/10. Level thresholds not yet verified.
- Training: https://www.cplmanager.com/cpl/helpcenter/manuals/9
  - SP/day = .12*(coach*.5 + hardware + ageModifier + skillModifier + activeAnalysis*(analyst*2 + (screen-1)*5))*(prodigy?1.25:1), only if player in training slot.
  - Coach/analyst 0–5, hardware/screen 1–3. Age modifiers <18:3,18–23:2,24–28:1.5,29–35:1,36+:0. Skill modifiers <30:2,30–60:1,61–89:.5,90+:0.
  - Max analysis boost 2.4 SP/day. Prodigy applies to base and boost. One active analysis, session 7 days, two sessions per player per season; boundary quota attribution not specified.
  - Performance Review is separate: .2*analyst level SP per day, ONE randomly selected eligible senior player who played previous day and has room in at least one skill. Not per player.
  - Article gives conflicting training resolve times 01:30 CET and 00:30. Confirm rollover; do not assume.
- Abilities: https://www.cplmanager.com/cpl/helpcenter/reference/special-abilities
  - Hearts use professional points, NOT necessarily match counts. Small 50/.005, Medium 100/.01, Big 200/.03, Golden 400/.05, Platinum 600/.06, Diamond 800/.08. Fire permanent .06, no team attachment. Loyal threshold 25% sooner, Antisocial 25% more games. Exact professional point earning and rounding still to verify. Preserve imported heart observations.
  - Pusher (new): +.5% self and random teammate per consecutive lost round, up to 5; reset on win. Toxic counterpart negative. Do not model these as unconditional rating boosts. Fragger, Tryhard, Choker, Famous as documented.
- Skills: https://www.cplmanager.com/cpl/helpcenter/manuals/38
  - Official nonlinear tables and role-dependent effects for all 8 skills; use for explanatory marginal metrics, not invented official scalar rating. Retain legacy weights as user preference until separately validated.
- Academy: https://www.cplmanager.com/cpl/helpcenter/manuals/12
  - Regular tryouts 13–17, rare elite age 15 at .27%; hidden attributes; each birthday after signing +1 chosen limit; graduation at 20 with 14-day window and no academy gains while waiting. Academy Overview /13 still states age 15: prioritize dedicated updated Tryouts article. Academy daily training formula not given.
- Gear: https://www.cplmanager.com/cpl/helpcenter/manuals/37
  - Enabled gear consumes one use per match except EOS, scrims and custom competitions. Special daily rotating items bought once.
- Salary: https://www.cplmanager.com/cpl/helpcenter/manuals/36
  - Base 0.8*total skill +3.5*XP level +10*leadership level +20*fame; traits approx +/-6% excluding Cheap/Greedy/Fragger/Tryhard; Cheap .8, Greedy 1.2; team multiplier min(1.75,1+max(0,points-15)/80), round final. Exact trait classification/stacking needs confirmation.

## Preview — NOT live
- https://www.cplmanager.com/cpl/helpcenter/reference/talents explicitly labels reworked talent set a preview not currently in game. Version separately; no activation without official release. Skill article references preview talents in examples, so individual mechanics may require live confirmation.

## Implementation status
The V2 RC implements the documented S17 training, decay, heart and leadership constants; skill curves are normalized proxies with common estimated weights. The exact XP level thresholds, academy training formula, heart professional point award mechanics, trait-shifted exponential decay, active talent mechanics and stacking of boosts remain unverified. These are isolated as assumptions or missing values rather than asserted as official. Expected Performance Review uses a two-pass estimate across eligible players, and simulated training discards unused focus progress at a cap. No automation of game actions, no AI commentary, no main branch changes.

## Follow-up verification during finalization — 7 December 2026

All ten requested Help Center pages were reviewed directly in the signed-in browser, together with the homepage and current news. S17 D29 agrees with the calendar anchor. The talent reference still explicitly marks its rework as a preview. The latest patch announcement at https://www.cplmanager.com/cpl/news/81 lists changes planned for 30 November (including VIP auto-equip); announcement timing alone is not evidence that every feature is deployed, and no automatic equipment replacement is simulated. The mentor announcement at https://www.cplmanager.com/cpl/news/76 concerns managers helping managers, not an extra player training multiplier.

The regular shop at https://www.cplmanager.com/cpl/office/shop was also reviewed directly. All sixteen standard item's displayed stat values were checked against their skill icons. Mintaka was corrected from the legacy +1 Determination to the current **+2 Determination, +2 Movement**. Regular prices were recorded as a dated snapshot. Unknown owned durability is deliberately left unknown rather than replaced by the full durability of a new purchase. Simulated suffix combinations describe hypothetical specials, not currently available daily stock or guaranteed prices.

The normal training/decline/retirement constants remain confirmed. The Skill article describes interactions and skill-dependent situations but does not publish a single scalar rating. The Companion's curve interpolation, weights and complementarity term are separately documented in `rating.md` as estimates. Current talent effects, professional-point earning, exact XP level thresholds, bonus stacking and the academy's exact daily gain formula remain unverified. Conditional abilities are not made unconditional permanent rating boosts.

Supplementary current articles reviewed during final QA: [Team Overview](https://www.cplmanager.com/cpl/helpcenter/manuals/7), [Combat](https://www.cplmanager.com/cpl/helpcenter/manuals/25), [Target Selection](https://www.cplmanager.com/cpl/helpcenter/manuals/35), and [Armor/Range](https://www.cplmanager.com/cpl/helpcenter/manuals/34). They reinforce that impact depends on engagement geometry, damage/armor and teammate targeting. The target-selection article explicitly gives Gamesense/Awareness 80/20 influence for advanced threat evaluation, capped at 90%, without a complete scalar skill-to-win model. These context mechanics are not claimed to be fully simulated by the index.
