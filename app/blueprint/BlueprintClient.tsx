"use client";

import { useState } from "react";
import {
  Card,
  Formula,
  GradeRange,
  Lookup,
  LookupPair,
  Section,
  TermDialog,
} from "./BlueprintComponents";
import type { Term } from "./game-terms";
import styles from "./blueprint.module.css";
import ManagerPreferenceChart from "./ManagerPreferenceChart";
import Image from "next/image";

export default function BlueprintClient() {
  const [term, setTerm] = useState<Term | null>(null);

  return (
    <main className={styles.page} id="blueprint-onepager">
      <div className={styles.container}>
        <header className={styles.hero}>
          <h1>NPFC Blueprint</h1>

          <nav className={styles.anchorNav} aria-label="On this page">
            <a href="#players">Players</a>
            <a href="#training">Cards & Combos</a>
            <a href="#types">Player Types</a>
            <a href="#movements">Player Movements</a>
            <a href="#teams">Teams</a>
            <a href="#match">Match</a>
          </nav>
          <Image
            src="/flag.gif"
            alt="Flag"
            width={50}
            height={50}
            unoptimized
            className={styles.heroFlag}
          />
        </header>

        <Section id="players" index="01" title="Players">
          <Card title="Ten skills and six levels">
            <p>
              Every original player has ten skills. Each starts at a level from{" "}
              <GradeRange /> and corresponds to a fixed number of points. The
              game combines ten internal skill-point values into seven displayed
              attributes.
            </p>

            <Lookup id="internal-skills" />
            <Lookup id="attribute-groups" />
            <Lookup id="attribute-thresholds" />
          </Card>

          <Card title="Player development">
            <p>
              <strong>Potential Curve</strong>
            </p>

            <p>
              Every player has a unique development timeline based on a
              potential curve with <strong>33 points spanning 8 seasons</strong>
              , which determines how quickly they improve through training.
            </p>
            <p>
              A player&apos;s development normally progresses by one week at a
              time, but injury recovery can move the curve{" "}
              <strong>4–16 weeks forward</strong>, while All-Star events can
              move it <strong>24–48 weeks backward</strong>.
            </p>

            <p>
              <strong>Recovery</strong>
            </p>

            <Formula onTerm={setTerm}>
              {`Recovery = (skill_04 + 2 × skill_08) / 3`}
            </Formula>

            <Lookup id="recovery" spacious />
          </Card>

          <Card title="Match abilities">
            <p>
              <strong>Consistency</strong>
            </p>

            <p>
              An individual player attribute ranging from <GradeRange /> that
              influences AI player selection. A universal performance bonus
              based on consistency has not been confirmed.
            </p>

            <p>
              <strong>Position Experience</strong>
            </p>

            <p>
              Each player has individual Position Experience for four position
              groups: Goalkeeper, Defence, Midfield, and Forward. Playing a full
              competitive match grants 20 experience points, while other
              eligible matches grant 6 points, with substitutions halving the
              gain and multiple positions sharing it equally. Playing as a
              goalkeeper reduces outfield experience, while playing outfield
              reduces goalkeeper experience.
            </p>

            <p>
              <strong>Action Skills</strong>
            </p>

            <p>
              Each player has five Action Skills:{" "}
              <strong>
                Shooting, Long Passing, Through Passing, Dribbling, and Direct
                Passing
              </strong>
              , each rated from <GradeRange />. Action Skills improve through
              performing the corresponding actions during matches, with
              experience gains depending on the action type and the
              player&apos;s development curve. Higher effective Action Skill
              levels improve action execution, influencing accuracy, random
              deviations, and action-specific probabilities in the match engine.
            </p>

            <p>
              <strong>Action Learning</strong>
            </p>

            <p>
              An individual attribute ranging from <GradeRange /> that
              determines how quickly a player gains experience in the five
              Action Skills through match actions.
            </p>

            <Formula onTerm={setTerm}>
              {"XP gain = Base XP × Multiplier / 16"}
            </Formula>

            <Lookup id="action-learning" spacious />
          </Card>

          <Card title="Match Actions">
            <p>
              Match Actions are special abilities unlocked permanently by
              completing specific training combos, enabling unique movements,
              techniques, and goal celebrations during matches. They are stored
              as individual ability flags rather than skill levels, meaning that
              learning the same Match Action multiple times does not increase
              its effectiveness.
            </p>

            <Lookup id="match-actions" />
          </Card>
        </Section>

        <Section id="training" index="02" title="Cards and Combos">
          <Card title="Cards and combinations">
            <p>
              There are <strong>32 training cards</strong> and{" "}
              <strong>132 special combinations</strong> (61 pairs and 71
              three-card combos).
            </p>
            <p>
              <strong>Training skill effects</strong>
            </p>
            <p>
              The numbers on a card first become skill changes. Positive gains
              are then affected by career growth.
            </p>

            <Formula onTerm={setTerm}>
              {`[[skilldelta|Prepared effect]] = 3 × clamp([[rawskill|raw card effect]], -30, 30)
If effect is positive:
  gain = trunc(effect × [[growth|growth %]] / 100)
If negative:
  gain = effect`}
            </Formula>

            <p className={styles.small}>
              Some high skills share positive gains with other skills in the
              same attribute group. Stored skill points stay between 0 and 1100.
            </p>
          </Card>

          <Card title="Training fatigue">
            <p>
              Training fatigue is determined by the original ingredient cards,
              even when a special combo replaces their training effects. Add the
              raw effects of the <strong>first nine skills</strong> of each
              ingredient card. The tenth skill, potential changes, extra
              attributes and random training effects do not contribute to
              fatigue.
            </p>

            <Formula onTerm={setTerm}>
              {`S = [[sumraw|sum of ingredient skill effects 1–9]]
1 card:  [[tiredness|fatigue gained]] = max(0, 10 × S)
2 cards: fatigue gained = max(0, trunc(20 × S / 3))
3 cards: fatigue gained = max(0, 5 × S)
New fatigue = min(1000, current fatigue + fatigue gained)`}
            </Formula>

            <p>
              Combining two cards reduces their combined fatigue cost by
              approximately 33%, while combining three cards reduces it by 50%
              compared to using them individually. Fatigue is independent of the
              player&apos;s actual skill gains and cannot be reduced through
              card training. Oil Therapy generates no fatigue on its own.
            </p>

            <Lookup id="training-fatigue-states" />
          </Card>

          <Card title="Fatigue and injuries">
            <p>
              Fatigue increases the probability of injuries, particularly
              between 400 and 700 fatigue points. The risk ranges from 0% at
              0–35 fatigue to 6% at maximum fatigue, with an injury check
              performed during the weekly update or match processing.
            </p>

            <Formula onTerm={setTerm}>
              {"Injury probability = InjuryTable[floor(fatigue / 4)] / 1000"}
            </Formula>

            <p>
              Fatigue also determines injury severity: players below 400 fatigue
              can suffer injuries lasting 2–4 weeks, while players with 400 or
              more fatigue can suffer injuries lasting up to 12 weeks. Fatigue
              is reset to zero when a fatigue-related injury occurs.
            </p>

            <Lookup id="injury-duration" />
          </Card>
        </Section>

        <Section id="types" index="03" title="Player Types">
          <Card title="How the type is calculated" span>
            <p>
              Four weighted balances turn the twelve potentials into an X/Y
              position. The game then reads the type at that position from its
              fixed chart.
            </p>

            <Formula onTerm={setTerm}>
              {`a = [[balance|weighted balance]](potentials, 0, 240)
b = weighted balance(potentials, 1, max(0, 30+a))
c = weighted balance(potentials, 2, max(0, 30-a))
d = weighted balance(potentials, 3, 50)
[[typex|X]] = clamp(50+a, 0, 100)
[[typey|Y]] = clamp(50+b+c+d, 0, 100)
[[typeid|Type]] = TypeChart[Y][X]`}
            </Formula>

            <p className={styles.small}>
              Click “weighted balance” for the arithmetic. The 12×4 table gives
              the weights. Each value is capped at 100 before calculation.
            </p>

            <Lookup id="type-weights" spacious />
          </Card>
        </Section>

        <Section id="movements" index="03" title="Player Movements">
          <Card title="Match impact">
            <p>
              Every player has two hidden movement attributes:{" "}
              <strong>Defensive Movement</strong> and{" "}
              <strong>Offensive Movement</strong>, both ranging from 0 to 100.
              These attributes are separate from regular skills and the twelve
              attributes that influence Player Type.
            </p>

            <p>
              Training increases movement attributes by twice the corresponding
              raw card or special combo effect. Movement gains are not affected
              by the player&apos;s development curve.
            </p>

            <Formula onTerm={setTerm}>
              {`New movement = clamp(current movement + 2 × raw effect, 0, 100)`}
            </Formula>
          </Card>

          <Card title="Defensive Movement">
            <p>
              Defensive Movement influences how quickly a player responds to
              opposing attacks, how closely he tracks opponents and how he
              positions himself between an opponent and his own goal.
            </p>

            <p>
              Higher values reduce hesitation during defensive movements and
              allow players to close down opponents more effectively. At 80 or
              above, the hesitation probability of the affected defensive
              movement pattern reaches zero.
            </p>
          </Card>

          <Card title="Offensive Movement">
            <p>
              Offensive Movement influences attacking target positions during
              off-the-ball movement. Higher values allow players to advance
              further towards the opposing goal in the corresponding attacking
              movement pattern. The final target position also depends on the
              current match situation and opposing players.
            </p>

            <Formula onTerm={setTerm}>
              {`Target Y = 7168 + trunc(3072 × offensive movement / 100)`}
            </Formula>
          </Card>
        </Section>

        <Section id="teams" index="04" title="Opponent Teams">
          <Card title="Team strength and budgets">
            <p>
              Opponent strength has nine tiers (0–8). The game&apos;s
              squad-budget lookup uses the tier to choose an amount.
            </p>

            <Formula onTerm={setTerm}>
              {
                "[[budget|Displayed squad budget]] = BudgetTable[ [[strength|strength tier]] ] × 10"
              }
            </Formula>

            <Lookup id="budget-table-b" />
          </Card>

          <Card title="Opponent squad size">
            <p>
              Normal opponents use a fixed squad target depending on team group
              and strength.
            </p>

            <Lookup id="squad-size" />

            <p className={styles.small}>
              Special-event teams are handled separately.
            </p>
          </Card>
          <Card title="Player Skill Boost">
            <p>
              Each opponent team has seven Player Skill Boost values that modify
              the ten base skills of its players. These values are converted
              into additional skill levels rather than applied as percentage
              multipliers.
            </p>

            <Formula onTerm={setTerm}>
              {`Initial boost = trunc((trunc(12 × team boost / N) + 50) / 100)

N = number of skills affected by the team boost

Final skill = clamp(base skill + adjusted boost, 0, 5)`}
            </Formula>

            <p>
              The game redistributes some of the boost points from stronger
              skills to weaker skills based on the player&apos;s natural
              position. Goalkeepers receive additional priority for skill 9,
              while forwards receive additional priority for skills 2 and 7.
            </p>

            <p>
              As a result, players belonging to the same team can receive
              different individual skill boosts, even though they share the same
              team boost values.
            </p>
          </Card>

          <Card title="Sport Caravela">
            <p>
              Depending on the country selected when creating a save file, Sport
              Caravela replaces a specific European Challenge Cup opponent team
              to prevent the player from facing a club representing their own
              country.
            </p>

            <Lookup id="sport-caravela" />
          </Card>

          <Card title="Manager Preferences" span>
            <div className={styles.preferenceSection}>
              <h4>Play Style</h4>

              <p className={styles.preferenceRange}>
                Defensive (0) ↔ Offensive (100)
              </p>

              <p>
                The game uses four internal tactical profiles with reference
                values of 0, 50, 80 and 100. Before a match, one of these
                profiles is randomly selected based on the manager&apos;s Play
                Style.
              </p>

              <p>
                The selection weight of each tactical profile is calculated as
                follows:
              </p>

              <Formula onTerm={setTerm}>
                {"Weight = max(0, 100 - 2 × abs(PlayStyle - Profile))"}
              </Formula>

              <ManagerPreferenceChart type="play-style" />

              <p>An additional variable offensive level is calculated:</p>

              <Formula onTerm={setTerm}>
                {"OffensiveLevel = clamp(floor(0.8 × P) + 20 - R, 0, 100)"}
              </Formula>

              <p>
                R is a random integer between 0 and 39. Certain match
                configurations add another 20 points to the offensive value.
              </p>

              <p className={styles.small}>
                The profile weights determine the relative likelihood of
                selecting each tactical profile and are not direct percentages.
              </p>
            </div>

            <div className={styles.preferenceSection}>
              <h4>Discipline</h4>

              <p className={styles.preferenceRange}>
                Flexible (0) ↔ Strict (100)
              </p>

              <p>
                Discipline determines how strictly the AI follows its original
                tactical setup instead of adapting individually to the opponent.
              </p>

              <p>
                Before a match, the probability of selecting the opposing
                captain as a special marking target is calculated as follows:
              </p>

              <Formula onTerm={setTerm}>
                {"Captain marking probability (%) = 100 - Discipline"}
              </Formula>

              <p>
                During the match, the AI also evaluates dangerous opposing
                players and selects up to three special marking targets. Higher
                discipline requires a higher evaluation score before a player is
                selected.
              </p>

              <p>
                Position-group changes associated with substitutions are also
                restricted by the current match minute.
              </p>

              <Formula onTerm={setTerm}>
                {"MinimumMinute = 35 + floor(Discipline / 2)"}
              </Formula>

              <Lookup id="manager-discipline" />

              <p className={styles.small}>
                Higher discipline reduces tactical flexibility in these
                routines. It does not directly reduce fouls or yellow cards.
              </p>
            </div>

            <div className={styles.preferenceSection}>
              <h4>Substitution</h4>

              <p className={styles.preferenceRange}>
                Reactive (0) ↔ Proactive (100)
              </p>

              <p>
                This preference determines how much weaker a substitute may be
                than the current player while still being considered for a
                substitution.
              </p>

              <p>
                The following bonus is added to the substitute&apos;s internal
                evaluation:
              </p>

              <Formula onTerm={setTerm}>
                {"SubstitutionBonus = 10 + floor(Substitution / 2)"}
              </Formula>

              <Lookup id="manager-substitution" />

              <p>
                Higher values make it easier for substitutes to satisfy the
                required rating condition. The actual decision also considers
                the remaining stamina of the current player, position group,
                scoreline and substitutions already used.
              </p>

              <p className={styles.small}>
                This value is not a direct substitution probability.
              </p>
            </div>

            <div className={styles.preferenceSection}>
              <h4>Player Selection</h4>

              <p className={styles.preferenceRange}>
                Reliable (0) ↔ Spontaneous (100)
              </p>

              <p>
                This preference influences which players are selected for the
                starting lineup. The AI first calculates a position-specific
                rating using the ten internal player skills and then subtracts a
                fatigue penalty.
              </p>

              <Formula onTerm={setTerm}>
                {`FatiguePenalty = floor(4 × Fatigue × Selection / 100)
Rating = PositionSkillScore - FatiguePenalty`}
              </Formula>

              <ManagerPreferenceChart type="player-selection" />

              <p>
                <strong>Reliable:</strong> Prioritises stronger players, even
                when they are fatigued.
              </p>

              <p>
                <strong>Spontaneous:</strong> Prioritises fresher players and is
                therefore more likely to rotate the starting lineup.
              </p>

              <p className={styles.small}>
                Player Selection also influences the evaluation of substitutes
                during matches, although a different rating formula is used in
                that routine.
              </p>
            </div>
          </Card>
        </Section>

        <Section id="match" index="05" title="Inside a Match">
          <Card title="Shot parameters">
            <p>
              The shooting engine has separate six-level values for accuracy and
              ball speed. These are inputs,{" "}
              <strong>not scoring percentages</strong>.
            </p>

            <Formula onTerm={setTerm}>
              {`[[accuracy|Accuracy value]] = AccuracyTable[ [[shotgrade|skill_01 level]] ]
[[shotspeed|Shot speed]] = ShotSpeedTable[ skill_02 level ]`}
            </Formula>

            <LookupPair ids={["shot-accuracy", "shot-power"]} />
          </Card>
          <Card title="Default crowd level">
            <p>
              For a normal opponent match, team strength determines the default
              crowd level. Special matches can override it.
            </p>

            <Formula onTerm={setTerm}>
              {`[[crowd|Crowd level]] = CrowdTable[ [[strength|team strength]] ]
[[pressure|Pressure factor]] = PressureTable[ Crowd level ]`}
            </Formula>

            <LookupPair ids={["stadium-crowd", "pressure-factors"]} />

            <p className={styles.small}>
              The pressure factor is not a fixed deduction from every skill.
            </p>
          </Card>
          <Card title="Match stamina">
            <p>
              Stamina gives each player a reserve. Once match fatigue exceeds
              it, a lookup table reduces movement speed.
            </p>

            <Formula onTerm={setTerm}>
              {`[[reserve|Stamina reserve]] = StaminaTable[ [[staminagrade|skill_04 level]] ] × 240
[[fatigueindex|Fatigue index]] = min(64, floor(max(0, [[matchfatigue|match fatigue]] - Stamina reserve) × 64 / 3600))
[[speed|skill_03 %]] = FatigueSpeedTable[Fatigue index]`}
            </Formula>

            <LookupPair ids={["stamina-reserve", "fatigue-speed"]} />
          </Card>
          <Card title="Halftime recovery">
            <p>At halftime, part of accumulated match fatigue is removed.</p>

            <Formula onTerm={setTerm}>
              {"[[matchfatigue|Match fatigue]] = max(0, match fatigue - 1200)"}
            </Formula>
          </Card>
          <Card title="Random decisions">
            <p>
              Match actions and some training effects use the game&apos;s own
              seeded random number generator.
            </p>

            <Formula onTerm={setTerm}>
              {`New [[seed|random state]] = (old state × 771 + 129) mod 2^32
[[random|Random choice]] = rotate16(new state) mod numberOfChoices`}
            </Formula>

            <p className={styles.small}>
              Two actions can produce different results because the random state
              changes.
            </p>
          </Card>
          <Card title="Match Forecast">
            <p>
              The pre-match forecast calculates the probability of a win, draw
              or defeat based on the offensive and defensive strength of both
              teams, their overall league ranking and home advantage. Team
              strength is determined by the ten individual player skills of the
              starting eleven and the three highest-rated substitutes for each
              strength category.
            </p>

            <Formula onTerm={setTerm}>
              {`Power = max(0, 50 + own attack - opposing defence)
Home power = min(150, trunc(1.5 × Power))
Rank bonus = 25 + 5 × (32 - overall rank)
Strength = Rank bonus + 3 × Power`}
            </Formula>

            <Formula onTerm={setTerm}>
              {`S1 = own team strength
S2 = opposing team strength
T = S1 + S2

Draw base = max(5, 35 - trunc(abs(S1 - S2) / 6))
W = 100 - Draw base - (T mod 10)

Win = trunc(S1 × W / T)
Defeat = trunc(S2 × W / T)
Draw = 100 - Win - Defeat`}
            </Formula>

            <p>
              Fatigue, condition, action skills, position experience and
              movement attributes are not directly included in the forecast. The
              displayed probabilities are a strength-based prediction rather
              than a simulation of the actual match.
            </p>
          </Card>
          <Card title="Movement Behaviour">
            <p>
              The twelve potentials determine which off-the-ball movements a
              player prefers. Potentials 1–5 represent defensive movements,
              while potentials 6–12 represent offensive movements.
            </p>

            <Formula onTerm={setTerm}>
              {`P = min(100, potential)
Weight = P - lowest active positive potential + 20
Probability (%) = 100 × Weight / sum of active weights`}
            </Formula>

            <p>
              Movements that are unavailable in the current match situation are
              excluded before the weighted random selection.
            </p>
          </Card>
          <Card title="Offensive Orientation">
            <p>
              The twelve potentials also determine a player&apos;s individual
              defensive or offensive orientation.
            </p>

            <Formula onTerm={setTerm}>
              {`D = sum(pot_01 to pot_05)
O = sum(pot_06 to pot_12)

If D + O < 30:
  Orientation = 50
Otherwise:
  Orientation = floor(100 × O / (O + floor(7 × D / 5)))`}
            </Formula>

            <Lookup id="offensive-orientation" />
          </Card>
          <Card title="Zone Position">
            <p>
              Zone Position shifts the team&apos;s tactical base position
              towards its own or the opposing goal.
            </p>

            <Formula onTerm={setTerm}>
              {`Zone position = 0–100
Base Y = floor(7168 × zone position / 100) - 9216`}
            </Formula>

            <p>
              The pitch extends from -12288 at the own goal to +12288 at the
              opposing goal, with 0 representing the halfway line. The final
              zone also depends on ball position, possession and the active
              tactical mode.
            </p>
          </Card>
          <Card title="Zone Size">
            <p>
              Zone Size influences the longitudinal distance between players and
              formation lines. Smaller zones shorten passing distances but
              increase fatigue consumption.
            </p>

            <Formula onTerm={setTerm}>
              {`Formation Y = (grid Y - 12) × 1024
Target Y = zone base + trunc(zone scale × (Formation Y + 8192) × 6 / 800)`}
            </Formula>

            <p>
              The internal zone scale controls longitudinal formation spacing in
              this calculation, without directly scaling horizontal positions or
              granting skill bonuses.
            </p>
          </Card>
          <Card title="Players to Watch">
            <p>
              Up to three opponents can be selected for special marking. Watched
              players receive higher priority when defensive marking assignments
              are distributed.
            </p>

            <Formula onTerm={setTerm}>
              {`Priority = -formation slot - (watched ? 100 : 0)
Base marking distance = 584
Distance in formation tiles = 584 / 1024 ≈ 0.57
Position prediction = up to 10 simulation ticks`}
            </Formula>

            <p>
              Special marking removes an additional variable marking distance
              and can override normal defensive movement decisions, binding the
              defender more closely to the selected opponent.
            </p>
          </Card>
          <Card title="Physical Collisions">
            <p>
              Players can physically collide within approximately 328 coordinate
              units. The internal skill_08 level determines how quickly each
              player recovers from the collision.
            </p>

            <Formula onTerm={setTerm}>
              {`CollisionTable = [5, 8, 12, 16, 20, 24]

A = CollisionTable[player A skill_08 level]
B = CollisionTable[player B skill_08 level]

Difference = trunc((A - B) / 2)
Recovery A = 12 - Difference
Recovery B = 12 + Difference`}
            </Formula>

            <p>
              Stronger players recover faster after a collision. Certain height
              differences replace the calculated difference with a fixed value
              of 7. Collision recovery does not directly determine ball
              possession.
            </p>
          </Card>
          <Card title="Shot Deviation">
            <p>
              Shooting accuracy reduces the random directional deviation of a
              shot. The game uses different error ranges depending on the
              shooting situation.
            </p>

            <Formula onTerm={setTerm}>
              {`AccuracyTable = [30, 45, 55, 70, 80, 90]
A = AccuracyTable[skill_01 level]

Favourable conditions:
  Error range = clamp(20 - floor(A / 4), 1, 100)

Other conditions:
  Error range = clamp(100 - A, 1, 100)`}
            </Formula>

            <p>
              Two random values are averaged to select an entry from the
              directional deviation table. Situational modifiers can further
              alter the error range.
            </p>
          </Card>
          <Card title="Ball Physics">
            <p>
              The ball has three-dimensional coordinates and velocity. Its
              trajectory is updated every simulation tick.
            </p>

            <Formula onTerm={setTerm}>
              {`X = X + velocityX
Y = Y + velocityY
Z = Z + velocityZ

Gravity:
  velocityZ = velocityZ - 1

Air resistance (every 16 ticks):
  velocityX = trunc(velocityX × 31 / 32)
  velocityY = trunc(velocityY × 31 / 32)

Ground bounce:
  velocityZ = -trunc(velocityZ / 3)`}
            </Formula>

            <p>
              Ground friction is applied every 16 ticks, while spin can change
              the horizontal direction every 8 ticks. The shooting engine can
              predict the ball trajectory up to 180 simulation ticks ahead.
            </p>

            <Formula onTerm={setTerm}>
              {`Nominal goal line = ±12288
Goal prediction line = ±12206
Goal width boundaries = ±1453
Maximum ball height at goal = 987`}
            </Formula>
          </Card>
          <Card title="Ball Control">
            <p>
              The ball-control calculation uses two velocity thresholds to
              distinguish between easier and more difficult ball reception
              situations.
            </p>

            <Formula onTerm={setTerm}>
              {`ControlTable = [40, 50, 60, 70, 80, 100]

Control = ControlTable[control level]
Easy threshold = floor(Control / 2) + 30
Difficult threshold = Control + 30`}
            </Formula>

            <p>
              Higher control levels allow players to handle faster incoming
              balls. These thresholds also apply to goalkeeper ball-control
              calculations and are not success percentages.
            </p>
          </Card>
          <Card title="Penalty Reaction">
            <p>
              A goalkeeper&apos;s reaction delay during a penalty depends on the
              combined levels of two internal skills and an additional random
              delay.
            </p>

            <Formula onTerm={setTerm}>
              {`ReactionTable = [20, 19, 18, 17, 15, 13, 12, 11, 9, 8, 7]

S = skill_05 level + skill_06 level
Delay = floor(ReactionTable[S] / 2)

If random(100) >= 40:
  Delay = Delay + 30`}
            </Formula>

            <p>
              The goalkeeper has a 60% chance of receiving the additional delay,
              regardless of skill level. This delay is not equivalent to the
              probability of conceding a goal.
            </p>
          </Card>
          <Card title="Extreme Match Fatigue">
            <p>
              Match fatigue accumulates through player movement. Once fatigue
              exceeds the stamina reserve by more than 3600 points, additional
              movement restrictions apply.
            </p>

            <Formula onTerm={setTerm}>
              {`Fatigue = min(21600, fatigue + movement duration)

Extreme fatigue:
  Fatigue > stamina reserve + 3600

Restricted movement speed = 16
Exhaustion reaction chance = 1 / 20 = 5%`}
            </Formula>

            <p>
              Certain movements receive a fixed speed of 16, while eligible
              movement decisions can trigger a heavy-breathing animation lasting
              80 simulation ticks.
            </p>
          </Card>
          <Card title="Away Penalty">
            <p>
              Mental strength reduces the potential loss of effective Action
              Skill levels caused by playing away from home. The penalty also
              depends on the match&apos;s pressure factor.
            </p>

            <Formula onTerm={setTerm}>
              {`PenaltyTable = [55, 40, 33, 25, 18, 10]
FactorTable = [0, 1, 1, 1, 2, 2, 3, 3]

P = PenaltyTable[skill_10]
F = FactorTable[pressure index]

Range = floor(P × F / 3)
Penalty = min(3, floor(random(Range) / 10))
Effective action level = clamp(action level - Penalty, 0, 5)`}
            </Formula>

            <Lookup id="away-penalty" />
          </Card>
          <Card title="Manager Backing">
            <p>
              Manager Backing starts at 700 (70%) and ranges from 0 to 1000.
              Match results change backing depending on the relative league
              ranking of both teams.
            </p>

            <Formula onTerm={setTerm}>
              {`Initial backing = 700
Displayed backing (%) = backing / 10

Base change:
  Win = +40
  Draw = -10
  Defeat = -50

Rank score = 25 + 5 × (32 - overall rank)
International rank score = 185

Correction = clamp(trunc((opponent rank score - own rank score) / 2), -40, 50)

Change = base change + correction`}
            </Formula>

            <p>
              Winning with less than 30% backing grants an additional recovery
              bonus.
            </p>

            <Formula onTerm={setTerm}>
              {`Recovery bonus = floor(max(0, 300 - backing) × 4 / 10)

New backing = clamp(backing + change + recovery bonus, 0, 1000)`}
            </Formula>

            <p>
              The recovery bonus only applies to wins. Additional rules apply to
              the highest division, season objectives and certain special
              matches.
            </p>
          </Card>
        </Section>
      </div>

      {term && <TermDialog term={term} onClose={() => setTerm(null)} />}
    </main>
  );
}
