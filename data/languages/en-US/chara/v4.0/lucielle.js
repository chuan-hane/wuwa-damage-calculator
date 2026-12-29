"use strict";

window.WUWA_LANGUAGES.extend("en-US", {
  "data": {
    "chars": {
      "lucielle": {
        "name": "Lucielle",
        "weaponTypeName": "Pistols",
        "resources": [
          {
            "label": "Tacetite Forge Energy"
          },
          {
            "label": "Heartforge"
          }
        ],
        "skills": [
          {
            "name": "Take the Bait - Basic Attack - Rod Technique Stage 1 DMG"
          },
          {
            "name": "Take the Bait - Basic Attack - Rod Technique Stage 2 DMG"
          },
          {
            "name": "Take the Bait - Basic Attack - Rod Technique Stage 3 DMG"
          },
          {
            "name": "Take the Bait - Quick Draw - Flash DMG"
          },
          {
            "name": "Take the Bait - Quick Draw - Perfect DMG"
          },
          {
            "name": "Take the Bait - Quick Draw - Overcharge DMG"
          },
          {
            "name": "Take the Bait - Mid-air Attack - Rod Technique DMG"
          },
          {
            "name": "Take the Bait - Dodge Counter - Rod Technique DMG"
          },
          {
            "name": "Duel Technique - Resonance Skill - Rod Technique DMG"
          },
          {
            "name": "Reel in the Big One - Skill DMG"
          },
          {
            "name": "High Noon - Skill DMG"
          },
          {
            "name": "Stormfront - Basic Attack - Wave Chaser Stage 1 DMG"
          },
          {
            "name": "Stormfront - Basic Attack - Wave Chaser Stage 2 DMG"
          },
          {
            "name": "Stormfront - Basic Attack - Wave Chaser Stage 3 DMG"
          },
          {
            "name": "Stormfront - Moby Jr. Coordinated Attack DMG"
          },
          {
            "name": "Stormfront - Basic Attack - Moby Jr.'s Shock DMG"
          },
          {
            "name": "Stormfront - Tune Rupture Response - Chambered Round DMG"
          },
          {
            "name": "Stormfront - Tune Concord Response - Chambered Round DMG"
          },
          {
            "name": "Quick-Draw Duel - Quick Draw - Perfect Additional Tune Rupture DMG"
          }
        ],
        "combatStates": [
          {
            "label": "Form",
            "entry": "Start in Rod Technique. During Simulated Storm Season, jump or use Resonance Skill to enter Wave Chaser.",
            "effects": "Wave Chaser ends at 0 Tacetite Forge Energy or after Wave Chaser Stage 3 or Moby Jr.'s Shock.",
            "options": [
              {
                "label": "Rod Technique"
              },
              {
                "label": "Wave Chaser"
              }
            ]
          },
          {
            "label": "Simulated Storm Season",
            "entry": "Activates at 100 Tacetite Forge Energy and ends at 0.",
            "effects": "In Rod Technique, Resonance Skill becomes Wave Chaser Stage 1.",
            "options": [
              {
                "label": "Simulated Storm Season active"
              }
            ]
          },
          {
            "label": "Moby Jr.'s Aid",
            "entry": "After the Outro Skill, another active Resonator deals DMG. If Lucielle stays off-field, the attack can repeat every 4s for 10s.",
            "effects": "Up to 8 attacks in 30s, each considered Outro Skill DMG.",
            "options": [
              {
                "label": "An ally triggered Moby Jr.'s Aid"
              }
            ]
          },
          {
            "label": "Quick-Draw Duel",
            "entry": "After leaving combat or reviving, remain out of combat for 4s and land the last hit of the next Quick Draw - Perfect. At Sequence 4, spending Quick Charge also qualifies.",
            "effects": "Deals additional Tune Rupture DMG without requiring Tune Rupture - Interfered.",
            "options": [
              {
                "label": "Quick Draw - Perfect triggered extra DMG"
              }
            ]
          },
          {
            "label": "Resonance Liberation after combat",
            "entry": "Remain out of combat for 4s after leaving combat or reviving.",
            "effects": "Reel in the Big One restores Heartforge to full before consuming it.",
            "options": [
              {
                "label": "This cast refills Heartforge"
              }
            ]
          },
          {
            "label": "Target state",
            "entry": "Respond when the team inflicts Tune Rupture - Interfered or removes a stack of Tune Concord - Interfered.",
            "effects": "Each target can take Tune Rupture Response DMG once every 8s or lose one stack of Tune Concord - Interfered per second.",
            "options": [
              {
                "label": "Tune Rupture - Interfered"
              },
              {
                "label": "Tune Concord - Interfered"
              }
            ]
          }
        ],
        "buffs": [
          {
            "source": "Reel in the Big One",
            "label": "Crit. Rate",
            "trigger": "Casting Resonance Liberation",
            "excerpt": "Each 1% Energy Regen above 100% grants Resonance Liberation 0.5% Crit. Rate, up to 80%.",
            "desc": "For every 1% of Lucielle's Energy Regen exceeding 100%, this skill gains 0.5% Crit. Rate, up to 80%, and increases its Spectro DMG by 0.75%, up to 120%."
          },
          {
            "source": "Reel in the Big One",
            "label": "Spectro DMG Bonus",
            "trigger": "Casting Resonance Liberation",
            "excerpt": "Each 1% Energy Regen above 100% grants Resonance Liberation 0.75% Spectro DMG, up to 120%.",
            "desc": "For every 1% of Lucielle's Energy Regen exceeding 100%, this skill gains 0.5% Crit. Rate, up to 80%, and increases its Spectro DMG by 0.75%, up to 120%."
          },
          {
            "source": "Reel in the Big One · Reel-In Ready",
            "label": "Off-Tune Buildup Rate",
            "trigger": "Resonance Liberation consumes 4 Heartforge",
            "excerpt": "Spend 4 Heartforge on Resonance Liberation to raise the team's Off-Tune Buildup Rate by 50%.",
            "desc": "While casting this skill, if Heartforge is at its maximum of 4 points, Lucielle consumes all Heartforge to grant Reel-In Ready to all nearby Resonators in the team for 30s. The Off-Tune Buildup Rate of Resonators with Reel-In Ready is increased by 50%."
          },
          {
            "source": "Stormfront · Heartforge - Synchrony",
            "label": "ATK",
            "trigger": "With Reel-In Ready and Heartforge - Synchrony",
            "excerpt": "With Reel-In Ready and Synchrony, gain 0.1% ATK per 0.8% of Lucielle's Energy Regen above 100%, up to 20%.",
            "desc": "When a nearby Resonator in the team inflicts Tune Rupture - Shifting or Tune Concord - Shifting on a target, Lucielle grants that Resonator Heartforge - Synchrony. If Tune Concord - Shifting is inflicted, Lucielle also grants Heartforge - Synchrony to all nearby Resonators in the team. Heartforge - Synchrony.\nHeartforge - Synchrony: Lasts for 30s. When the Resonator has Reel-In Ready, their ATK is increased by 0.1% for every 0.8% of Lucielle's Energy Regen exceeding 100%, up to 20%.",
            "requiresBuffStacks": {
              "label": "Reel-In Ready"
            }
          },
          {
            "source": "Stormfront · Heartforge - Pursuit",
            "label": "ATK",
            "trigger": "With Reel-In Ready and Heartforge - Pursuit",
            "excerpt": "With Reel-In Ready and Pursuit, gain 0.1% ATK per 0.8% of Lucielle's Energy Regen above 100%, up to 20%.",
            "desc": "When a nearby Resonator in the team inflicts Tune Rupture - Shifting or Tune Concord - Shifting on a target, Lucielle grants that Resonator Heartforge - Pursuit.\nHeartforge - Pursuit: Lasts for 30s. When the Resonator has Reel-In Ready, their ATK is increased by 0.1% for every 0.8% of Lucielle's Energy Regen exceeding 100%, up to 20%.",
            "requiresBuffStacks": {
              "label": "Reel-In Ready"
            }
          },
          {
            "source": "Justice Calls",
            "label": "All DMG Amplification",
            "trigger": "After casting Outro Skill",
            "excerpt": "Grants the team 25% All DMG Amplification.",
            "desc": "Grant all Resonators in the team 25% All DMG Amplification for 30s. Lucielle grants the other Resonators in the team 1 stack of Remnant Ward."
          }
        ],
        "chain": [
          {
            "name": "Quick-Draw Duel",
            "desc": "When Lucielle casts Resonance Liberation - Reel in the Big One, she grants Heartforge - Synchrony and Heartforge - Pursuit to all nearby Resonators in the team.\nEach time Lucielle leaves combat or is revived, once she has remained out of combat for 4s, her next Quick Draw - Perfect gains the following effect: When the final hit lands on a target, it additionally deals 1 instance of Spectro DMG equal to 1450% Tune AMP. This DMG is considered Tune Rupture DMG and is unaffected by the target's Off-Tune Level.\nEach time Heartforge is restored by hitting a target with Basic Attack - Wave Chaser, Lucielle gains 1 stack of Remnant Ward.",
            "buffs": [
              {
                "label": "ATK",
                "trigger": "With Reel-In Ready and Heartforge - Synchrony",
                "excerpt": "Resonance Liberation grants Synchrony. With Reel-In Ready, gain 0.1% ATK per 0.8% Energy Regen above 100%, up to 20%.",
                "requiresBuffStacks": {
                  "label": "Reel-In Ready"
                }
              },
              {
                "label": "ATK",
                "trigger": "With Reel-In Ready and Heartforge - Pursuit",
                "excerpt": "Resonance Liberation grants Pursuit. With Reel-In Ready, gain 0.1% ATK per 0.8% Energy Regen above 100%, up to 20%.",
                "requiresBuffStacks": {
                  "label": "Reel-In Ready"
                }
              }
            ]
          },
          {
            "name": "Mind and Heart",
            "desc": "Each time a nearby Resonator in the team inflicts Tune Concord - Shifting or Tune Rupture - Shifting on a target, Lucielle grants that Resonator Heartforge - Ambush. Lucielle gains Heartforge - Ambush when casting Intro Skill - High Noon or Resonance Liberation - Reel in the Big One.\nHeartforge - Ambush lasts for 30s. When a Resonator has both Reel-In Ready and Heartforge - Ambush, their Off-Tune Buildup Rate is increased by 20%, and their Crit. DMG is increased by 0.25% for every 1% of Lucielle's Energy Regen exceeding 100%, up to 40%.",
            "buffs": [
              {
                "label": "Off-Tune Buildup Rate",
                "trigger": "With Reel-In Ready and Heartforge - Ambush",
                "excerpt": "With Reel-In Ready and Ambush, gain 20% Off-Tune Buildup Rate.",
                "requiresBuffStacks": {
                  "label": "Reel-In Ready"
                }
              },
              {
                "label": "Crit. DMG",
                "trigger": "With Reel-In Ready and Heartforge - Ambush",
                "excerpt": "With Reel-In Ready and Ambush, gain 0.25% Crit. DMG per 1% of Lucielle's Energy Regen above 100%, up to 40%.",
                "requiresBuffStacks": {
                  "label": "Reel-In Ready"
                }
              }
            ]
          },
          {
            "name": "A Watch at Storm's End",
            "desc": "Each time Lucielle leaves combat or is revived, once she has remained out of combat for 4s, her next Resonance Liberation - Reel in the Big One gains the following effects:\n- Restore 55 points of Concerto Energy.\n- Fully restore Moby Jr.'s Watch.\n- Before Resonance Liberation - Reel in the Big One consumes Heartforge, fully restore Heartforge and record the number of points restored this time. If any points are restored, Lucielle immediately loses 15% of her Max HP after restoration, then loses the same amount every 0.5s, but her HP will not drop below 1. This HP loss triggers as many times as the number of points restored."
          },
          {
            "name": "Beyond the Sunset",
            "desc": "When Resonance Skill - Rod Technique restores HP for all nearby Resonators in the team, the healing is increased by 50%.\n\nThe DMG Multiplier of the Tune Rupture DMG added by Resonance Chain Quick-Draw Duel is increased by 30%.\nLucielle unlocks the Quick Charge effect: When casting Heavy Attack - Rod Technique with Quick Charge, the time required to charge to Quick Draw - Perfect is significantly shortened. Once charging is complete, Quick Draw - Perfect is guaranteed to trigger at the cost of Quick Charge, making the final hit of this Quick Draw - Perfect additionally deal 1 instance of Tune Rupture DMG from Resonance Chain Quick-Draw Duel on hit.\n\nQuick Charge\n\nMax 1 stack.\nWhen the Tune Rupture DMG added by Resonance Chain Quick-Draw Duel defeats a target, if Lucielle has any remaining chances to gain Quick Charge, she consumes 1 chance to gain Quick Charge, triggered up to once per second.\nEach time Lucielle leaves combat or is revived, once she has remained out of combat for 4s, she gains 2 chances to gain Quick Charge, up to 2, and loses Quick Charge.",
            "buffs": [
              {
                "label": "DMG Multiplier",
                "trigger": "When Quick-Draw Duel deals extra Tune Rupture DMG",
                "excerpt": "Quick-Draw Duel's extra Tune Rupture DMG gains 30% DMG Multiplier."
              }
            ]
          },
          {
            "name": "Unspoken Understanding",
            "desc": "Every 1% of Lucielle's Energy Regen exceeding 100% increases the Crit. Rate of Basic Attack - Wave Chaser by 0.5%, up to 80%, and increases the skill's Spectro DMG by 0.25%, up to 40%.",
            "buffs": [
              {
                "label": "Crit. Rate",
                "trigger": "Casting Basic Attack - Wave Chaser",
                "excerpt": "Each 1% Energy Regen above 100% grants Wave Chaser 0.5% Crit. Rate, up to 80%."
              },
              {
                "label": "Spectro DMG Bonus",
                "trigger": "Casting Basic Attack - Wave Chaser",
                "excerpt": "Each 1% Energy Regen above 100% grants Wave Chaser 0.25% Spectro DMG, up to 40%."
              }
            ]
          },
          {
            "name": "What I Believe In",
            "desc": "The DMG Multiplier of Resonance Liberation - Reel in the Big One is increased by 40%.\nThe Crit. DMG of Resonance Liberation - Reel in the Big One is increased by 3.125% for every 1% of Lucielle's Energy Regen exceeding 100%, up to 500%.\nEach time Lucielle leaves combat or is revived, once she has remained out of combat for 4s, she restores 10% of her Max Resonance Energy every 0.2s. This effect ends when Lucielle enters combat.",
            "buffs": [
              {
                "label": "DMG Multiplier",
                "trigger": "Casting Resonance Liberation",
                "excerpt": "Resonance Liberation gains 40% DMG Multiplier."
              },
              {
                "label": "Crit. DMG",
                "trigger": "Casting Resonance Liberation",
                "excerpt": "Each 1% Energy Regen above 100% grants Resonance Liberation 3.125% Crit. DMG, up to 500%."
              }
            ]
          }
        ]
      }
    }
  }
});
