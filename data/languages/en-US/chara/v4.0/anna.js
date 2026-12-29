"use strict";

window.WUWA_LANGUAGES.extend("en-US", {
  "data": {
    "chars": {
      "anna": {
        "name": "Anna",
        "weaponTypeName": "Rectifier",
        "resources": [
          {
            "label": "Gluttony"
          },
          {
            "label": "Blood Frenzy"
          },
          {
            "label": "Bloodthirst"
          }
        ],
        "skills": [
          {
            "name": "Crimson Banquet - Basic Attack - Thornrose Prelude Stage 1 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Thornrose Prelude Stage 2 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Thornrose Prelude Stage 3 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Thornrose Prelude: Efflorescent DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz Stage 1 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz Stage 2 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz Stage 3 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz Stage 4 DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz: Overture DMG"
          },
          {
            "name": "Crimson Banquet - Basic Attack - Crescent Moon Waltz: Finale DMG"
          },
          {
            "name": "Crimson Banquet - Mid-air Attack - Rosed Silverthorn DMG"
          },
          {
            "name": "Crimson Banquet - Dodge Counter - Rosed Silverthorn DMG"
          },
          {
            "name": "Crimson Banquet - Mid-air Attack - Eclipse Phantom DMG"
          },
          {
            "name": "Crimson Banquet - Dodge Counter - Eclipse Phantom DMG"
          },
          {
            "name": "Rosette Voracity - Resonance Skill - Rosette Voracity DMG"
          },
          {
            "name": "Rosette Voracity - Resonance Skill - Voracity: Thorncage DMG"
          },
          {
            "name": "Moonlit Kiss - Skill DMG"
          },
          {
            "name": "Thornrose Bloodrite - Skill DMG"
          },
          {
            "name": "Bloodmoon Elegy - Resonance Skill - Pyre of Desire DMG"
          },
          {
            "name": "Bloodmoon Elegy - Resonance Skill - Voracity: Eclipse DMG"
          },
          {
            "name": "Bloodmoon Elegy - Tune Rupture Response - Bloom of Voracity DMG"
          },
          {
            "name": "Bloodmoon Elegy - Tune Concord Response - Bloom of Voracity DMG"
          },
          {
            "name": "Bloodmoon Elegy - Resonance Skill - Voracity: Evernight DMG"
          }
        ],
        "combatStates": [
          {
            "label": "Resonance Mode",
            "entry": "Moonlit Kiss grants 40 Bloodthirst. A team member's Tune Concord or Tune Rupture Response grants 2 or 10 stacks respectively.",
            "effects": "Enter Bloodthirst before consumption. Crescent Moon Waltz Stage 4 consumes up to 40 stacks, Finale consumes none, and Eclipse consumes up to 100.",
            "options": [
              {
                "label": "Tune Concord"
              },
              {
                "label": "Tune Rupture"
              }
            ]
          },
          {
            "label": "Form",
            "entry": "Intro Skill grants 70 Gluttony and Rosette Voracity grants 30. Cast Pyre of Desire with 100 Gluttony to enter Eclipse Phantom.",
            "effects": "Casting Intro Skill or holding Resonance Liberation ends Eclipse Phantom and clears Gluttony and Blood Frenzy.",
            "options": [
              {
                "label": "Rosed Silverthorn"
              },
              {
                "label": "Eclipse Phantom"
              }
            ]
          },
          {
            "label": "Bud of Desire",
            "entry": "Enter after Thornrose Prelude Stage 3 or when casting Rosette Voracity.",
            "effects": "Press Normal Attack on the ground to cast Efflorescent. Efflorescent and Pyre of Desire end this state.",
            "options": [
              {
                "label": "Bud of Desire"
              }
            ]
          },
          {
            "label": "Voracity: Eclipse",
            "entry": "Eclipse has a 25s cooldown.",
            "effects": "At 100 Blood Frenzy, Thorncage becomes Eclipse, or Evernight if Eclipse is on cooldown.",
            "options": [
              {
                "label": "On cooldown"
              }
            ]
          },
          {
            "label": "Tune Concord",
            "entry": "Intro Skill, Crescent Moon Waltz Stage 3 or 4, Pyre of Desire, Thorncage, Eclipse, Evernight, and Resonance Liberation inflict Shifting for 25s on hit.",
            "effects": "When the team removes a stack of Interfered, Anna responds with DMG that ignores DEF, once per target per second.",
            "options": [
              {
                "label": "Tune Concord - Shifting"
              },
              {
                "label": "Tune Concord - Interfered"
              }
            ]
          },
          {
            "label": "Tune Rupture",
            "entry": "Intro Skill, Crescent Moon Waltz Stage 3 or 4, Pyre of Desire, Thorncage, Eclipse, Evernight, and Resonance Liberation inflict Shifting for 25s on hit.",
            "effects": "Anna responds when Tune Break inflicts Interfered, once per target every 8s.",
            "options": [
              {
                "label": "Tune Rupture - Shifting"
              },
              {
                "label": "Tune Rupture - Interfered"
              }
            ]
          }
        ],
        "buffs": [
          {
            "source": "Abloom",
            "label": "Tune Break Boost",
            "trigger": "Cast Moonlit Kiss during Eclipse Phantom or first enter Eclipse Phantom within 8s of Moonlit Kiss",
            "excerpt": "Cast Moonlit Kiss in Eclipse Phantom or enter it within 8s after casting to gain 40 Tune Break Boost",
            "desc": "When Anna casts Resonance Liberation - Moonlit Kiss:\n- If Anna is in the Rosed Silverthorn form and enters the Eclipse Phantom form for the first time within 8s, she gains 40 Tune Break Boost for 30s and 40% Basic Attack DMG Bonus for 8s. This effect ends immediately if Anna is switched out.\n- If Anna is in the Eclipse Phantom form, she gains 40 Tune Break Boost for 30s and 40% Basic Attack DMG Bonus for 8s. This effect ends immediately if Anna is switched out.\n- Buffs obtained through the above two ways do not stack."
          },
          {
            "source": "Abloom",
            "label": "Basic Attack DMG Bonus",
            "trigger": "Cast Moonlit Kiss during Eclipse Phantom or first enter Eclipse Phantom within 8s of Moonlit Kiss",
            "excerpt": "Cast Moonlit Kiss in Eclipse Phantom or enter it within 8s after casting for 40% Basic Attack DMG Bonus",
            "desc": "When Anna casts Resonance Liberation - Moonlit Kiss:\n- If Anna is in the Rosed Silverthorn form and enters the Eclipse Phantom form for the first time within 8s, she gains 40 Tune Break Boost for 30s and 40% Basic Attack DMG Bonus for 8s. This effect ends immediately if Anna is switched out.\n- If Anna is in the Eclipse Phantom form, she gains 40 Tune Break Boost for 30s and 40% Basic Attack DMG Bonus for 8s. This effect ends immediately if Anna is switched out.\n- Buffs obtained through the above two ways do not stack."
          },
          {
            "source": "Bloodmoon Elegy",
            "label": "DMG Bonus",
            "trigger": "Cast Voracity: Eclipse",
            "excerpt": "Each Bloodthirst stack consumed grants Eclipse 2% DMG Bonus, up to 100 stacks",
            "desc": "Casting Resonance Skill - Voracity: Eclipse consumes up to 100 stacks of Bloodthirst, and each stack of Bloodthirst consumed grants that skill 2% DMG Bonus. This effect is removed after casting the skill."
          },
          {
            "source": "Bloodmoon Elegy",
            "label": "DMG Bonus",
            "trigger": "Cast the first Outro Skill within 8s of consuming Bloodthirst with Crescent Moon Waltz Stage 4",
            "excerpt": "First Outro within 8s of Stage 4 grants the next Resonator 1% DMG Bonus per Bloodthirst stack spent, up to 40%",
            "desc": "Casting Basic Attack - Crescent Moon Waltz Stage 4 consumes up to 40 stacks of Bloodthirst. For the next 8s, the first Outro Skill cast grants the incoming Resonator Bloodbathed for 16s. Each stack of Bloodthirst consumed grants them 1% DMG Bonus, up to 40%. Bloodbathed ends immediately when the Resonator is switched out."
          },
          {
            "source": "Bloodmoon Elegy",
            "label": "Tune Break Boost",
            "trigger": "First inflict Tune Concord - Shifting during Bloodbathed",
            "excerpt": "First Tune Concord - Shifting during Bloodbathed grants 8 per 10% Off-Tune Buildup Rate above 100%, up to 40",
            "desc": "While Anna is in Resonance Mode - Tune Concord, after a Resonator with Bloodbathed inflicts Tune Concord - Shifting for the first time during Bloodbathed, their Tune Break Boost is increased by 8 points for every 10% of their Off-Tune Buildup Rate exceeding 100%, up to 40 points. This effect lasts for 30s.\nWhile Bloodbathed is active, once Anna switches Resonance Mode, that Resonator can no longer gain the Tune Break Boost increase."
          },
          {
            "source": "Bloodmoon Elegy",
            "label": "Tune Break Boost",
            "trigger": "First inflict Tune Rupture - Shifting during Bloodbathed",
            "excerpt": "First Tune Rupture - Shifting during Bloodbathed grants 8 per 10% Off-Tune Buildup Rate above 100%, up to 40",
            "desc": "While Anna is in Resonance Mode - Tune Rupture, after a Resonator with Bloodbathed inflicts Tune Rupture - Shifting for the first time during Bloodbathed, their Tune Break Boost is increased by 8 points for every 10% of their Off-Tune Buildup Rate exceeding 100%, up to 40 points. This effect lasts for 30s.\nWhile Bloodbathed is active, once Anna switches Resonance Mode, that Resonator can no longer gain the Tune Break Boost increase."
          },
          {
            "source": "Lingering Scent",
            "label": "All DMG Amplification",
            "trigger": "Cast Outro Skill in Tune Concord mode",
            "excerpt": "The incoming Resonator gains 15% All DMG Amplification",
            "desc": "While in Resonance Mode - Tune Concord, the incoming Resonator gains 15% All DMG Amplification and 25% Basic Attack DMG Amplification for 16s.\nThis effect ends early if the Resonator is switched out or Anna switches Resonance Mode."
          },
          {
            "source": "Lingering Scent",
            "label": "Basic Attack DMG Amplification",
            "trigger": "Cast Outro Skill in Tune Concord mode",
            "excerpt": "The incoming Resonator gains 25% Basic Attack DMG Amplification",
            "desc": "While in Resonance Mode - Tune Concord, the incoming Resonator gains 15% All DMG Amplification and 25% Basic Attack DMG Amplification for 16s.\nThis effect ends early if the Resonator is switched out or Anna switches Resonance Mode."
          },
          {
            "source": "Lingering Scent",
            "label": "All DMG Amplification",
            "trigger": "Cast Outro Skill in Tune Rupture mode",
            "excerpt": "Gain 15% All DMG Amplification before inflicting Tune Rupture - Shifting",
            "desc": "While in Resonance Mode - Tune Rupture, the incoming Resonator gains 15% All DMG Amplification for 16s.\nWhile this effect is active, after that Resonator inflicts Tune Rupture - Shifting, the All DMG Amplification gained is increased to 40%.\nThis effect ends early if the Resonator is switched out or Anna switches Resonance Mode."
          },
          {
            "source": "Lingering Scent",
            "label": "All DMG Amplification",
            "trigger": "The incoming Resonator inflicts Tune Rupture - Shifting during Lingering Scent",
            "excerpt": "After inflicting Tune Rupture - Shifting, All DMG Amplification increases from 15% to 40%",
            "desc": "While in Resonance Mode - Tune Rupture, the incoming Resonator gains 15% All DMG Amplification for 16s.\nWhile this effect is active, after that Resonator inflicts Tune Rupture - Shifting, the All DMG Amplification gained is increased to 40%.\nThis effect ends early if the Resonator is switched out or Anna switches Resonance Mode."
          }
        ],
        "chain": [
          {
            "name": "Scarlet Verdict",
            "desc": "The DMG Multiplier of Basic Attack - Crescent Moon Waltz is increased by 100%.\nBasic Attack - Crescent Moon Waltz Stage 3 and Basic Attack - Crescent Moon Waltz Stage 4 are immune to interruption.\nBasic Attack - Crescent Moon Waltz Stage 3 can pull in targets within range.",
            "buffs": [
              {
                "label": "DMG Multiplier",
                "trigger": "Cast Crescent Moon Waltz",
                "excerpt": "Crescent Moon Waltz gains 100% DMG Multiplier"
              }
            ]
          },
          {
            "name": "New Moon Eclipsed",
            "desc": "Resonators in the Bloodbathed state additionally gain the following effects based on Anna's Resonance Mode:\n- While Anna is in Resonance Mode - Tune Concord, after they inflict Tune Concord - Shifting for the first time during Bloodbathed, their Tune Break Boost is increased by an additional 12 points for every 10% of their Off-Tune Buildup Rate exceeding 100%, up to 60 points. This effect lasts for 30s. While Bloodbathed is active, if Anna switches Resonance Mode, the Resonator cannot gain the Tune Break Boost bonus.\n- While Anna is in Resonance Mode - Tune Rupture, for every 1 stack of Bloodthirst consumed by casting Basic Attack - Crescent Moon Waltz Stage 4, they gain an additional 1% DMG Bonus, up to 40%. This effect lasts for 16s, or until Anna switches Resonance Mode.",
            "buffs": [
              {
                "label": "Tune Break Boost",
                "trigger": "First inflict Tune Concord - Shifting during Bloodbathed",
                "excerpt": "Gain 12 more Tune Break Boost per 10% Off-Tune Buildup Rate above 100%, up to 60"
              },
              {
                "label": "DMG Bonus",
                "trigger": "Grant Bloodbathed in Tune Rupture mode",
                "excerpt": "Each Bloodthirst stack consumed adds 1% DMG Bonus, up to 40%"
              }
            ]
          },
          {
            "name": "Full Moon Crowned",
            "desc": "The DMG Multipliers of Resonance Skill - Voracity: Eclipse and Resonance Skill - Voracity: Evernight are increased by 80%.\nCasting Basic Attack - Crescent Moon Waltz: Finale grants 20 stack of Bloodthirst.",
            "buffs": [
              {
                "label": "DMG Multiplier",
                "trigger": "Cast Eclipse or Evernight",
                "excerpt": "Eclipse and Evernight gain 80% DMG Multiplier"
              }
            ]
          },
          {
            "name": "Beyond the Sun, Within the Shade",
            "desc": "Anna's ATK is increased by 20%.",
            "buffs": [
              {
                "label": "ATK",
                "trigger": "Always active",
                "excerpt": "Anna gains 20% ATK"
              }
            ]
          },
          {
            "name": "Flawed Justice",
            "desc": "The DMG Multiplier of Resonance Liberation - Moonlit Kiss is increased by 50%.",
            "buffs": [
              {
                "label": "DMG Multiplier",
                "trigger": "Cast Resonance Liberation",
                "excerpt": "Moonlit Kiss gains 50% DMG Multiplier"
              }
            ]
          },
          {
            "name": "Evernight Revelry",
            "desc": "When Anna casts Outro Skill and grants Bloodbathed to the incoming Resonator, that Resonator gains 25% All DMG Amplification for 16s. This effect ends immediately if the Resonator is switched out.\n\nFor every 1 stacks of Bloodthirst consumed when casting Resonance Skill - Voracity: Eclipse, the skill gains an additional 2% DMG Bonus. This effect is removed after casting the skill.\n\nWhen Anna casts Resonance Skill - Pyre of Desire, she gains the following enhancement, triggered once every 25s:\nFor 8s, the Crit. DMG of Basic Attack - Crescent Moon Waltz and Resonance Skill - Voracity: Eclipse is increased by 300%.",
            "buffs": [
              {
                "label": "All DMG Amplification",
                "trigger": "Grant Bloodbathed with Outro Skill",
                "excerpt": "The incoming Resonator gains 25% All DMG Amplification"
              },
              {
                "label": "DMG Bonus",
                "trigger": "Cast Voracity: Eclipse",
                "excerpt": "Each Bloodthirst stack consumed adds 2% DMG Bonus to Eclipse, up to 100 stacks"
              },
              {
                "label": "Crit. DMG",
                "trigger": "Within 8s of Pyre of Desire, once every 25s",
                "excerpt": "After Pyre of Desire triggers the enhancement, Crescent Moon Waltz and Eclipse gain 300% Crit. DMG"
              }
            ]
          }
        ]
      }
    }
  }
});
