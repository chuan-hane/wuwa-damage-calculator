"use strict";

WUWA.register({
  "id": "lucielle",
  "aliases": [],
  "debut": 4.0,
  "element": "spectro",
  "weaponType": 3,
  "quality": 5,
  "signatureWeaponId": "meow",
  "portrait": "",
  "base": {
    "hp": 16712,
    "attack": 287,
    "defense": 1099,
    "critRate": 5,
    "critDamage": 150,
    "energyRegen": 100,
    "discordEff": 100,
    "breakAmp": 10,
    "tree": {
      "hpPct": 12,
      "healingBonus": 12
    }
  },
  "resources": [
    {
      "id": "tacetite_forge_energy",
      "activateStateAtCap": "simulated_storm_season",
      "min": 0,
      "max": 100,
      "defaultValue": 0
    },
    {
      "id": "heartforge",
      "min": 0,
      "max": 4,
      "defaultValue": 0
    }
  ],
  "skills": [
    {
      "id": "na1",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 78.23,
      "formula": "39.11% + 19.56% × 2",
      "multiplierByLevel": [39.35,42.59,45.8,50.32,53.55,57.27,62.43,67.59,72.75,78.23],
      "segmentsByLevel": [[[19.67,1],[9.84,2]],[[21.29,1],[10.65,2]],[[22.9,1],[11.45,2]],[[25.16,1],[12.58,2]],[[26.77,1],[13.39,2]],[[28.63,1],[14.32,2]],[[31.21,1],[15.61,2]],[[33.79,1],[16.9,2]],[[36.37,1],[18.19,2]],[[39.11,1],[19.56,2]]],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "na2",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 110.52,
      "formula": "27.63% + 27.63% + 27.63% + 27.63%",
      "multiplierByLevel": [55.6,60.16,64.72,71.12,75.64,80.88,88.2,95.48,102.76,110.52],
      "segmentsByLevel": [[[13.9,1],[13.9,1],[13.9,1],[13.9,1]],[[15.04,1],[15.04,1],[15.04,1],[15.04,1]],[[16.18,1],[16.18,1],[16.18,1],[16.18,1]],[[17.78,1],[17.78,1],[17.78,1],[17.78,1]],[[18.91,1],[18.91,1],[18.91,1],[18.91,1]],[[20.22,1],[20.22,1],[20.22,1],[20.22,1]],[[22.05,1],[22.05,1],[22.05,1],[22.05,1]],[[23.87,1],[23.87,1],[23.87,1],[23.87,1]],[[25.69,1],[25.69,1],[25.69,1],[25.69,1]],[[27.63,1],[27.63,1],[27.63,1],[27.63,1]]],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "na3",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 135.84,
      "formula": "16.98% × 4 + 67.92%",
      "multiplierByLevel": [68.32,73.97,79.57,87.41,93.01,99.43,108.39,117.35,126.32,135.84],
      "segmentsByLevel": [[[8.54,4],[34.16,1]],[[9.25,4],[36.97,1]],[[9.95,4],[39.77,1]],[[10.93,4],[43.69,1]],[[11.63,4],[46.49,1]],[[12.43,4],[49.71,1]],[[13.55,4],[54.19,1]],[[14.67,4],[58.67,1]],[[15.79,4],[63.16,1]],[[16.98,4],[67.92,1]]],
      "impliedStates": ["rod_technique"],
      "triggerEvents": ["heal"]
    },
    {
      "id": "heavy_flash",
      "category": "basicAttack",
      "damageType": "heavy",
      "multiplier": 122.47,
      "formula": "122.47%",
      "multiplierByLevel": [61.6,66.66,71.71,78.78,83.83,89.64,97.72,105.8,113.88,122.47],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "heavy_perfect",
      "category": "basicAttack",
      "damageType": "heavy",
      "multiplier": 612.39,
      "formula": "244.94% + 73.49% × 5",
      "multiplierByLevel": [308,333.31,358.56,393.9,419.16,448.22,488.59,529,569.41,612.39],
      "segmentsByLevel": [[[123.2,1],[36.96,5]],[[133.31,1],[40,5]],[[143.41,1],[43.03,5]],[[157.55,1],[47.27,5]],[[167.66,1],[50.3,5]],[[179.27,1],[53.79,5]],[[195.44,1],[58.63,5]],[[211.6,1],[63.48,5]],[[227.76,1],[68.33,5]],[[244.94,1],[73.49,5]]],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "heavy_overcharge",
      "category": "basicAttack",
      "damageType": "heavy",
      "multiplier": 306.22,
      "formula": "122.47% + 36.75% × 5",
      "multiplierByLevel": [154,166.66,179.31,196.98,209.58,224.14,244.32,264.5,284.73,306.22],
      "segmentsByLevel": [[[61.6,1],[18.48,5]],[[66.66,1],[20,5]],[[71.71,1],[21.52,5]],[[78.78,1],[23.64,5]],[[83.83,1],[25.15,5]],[[89.64,1],[26.9,5]],[[97.72,1],[29.32,5]],[[105.8,1],[31.74,5]],[[113.88,1],[34.17,5]],[[122.47,1],[36.75,5]]],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "air",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 88.88,
      "formula": "88.88%",
      "multiplierByLevel": [44.71,48.37,52.04,57.17,60.84,65.05,70.92,76.78,82.65,88.88],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "dodge",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 194.04,
      "formula": "48.51% + 48.51% + 48.51% + 48.51%",
      "multiplierByLevel": [97.6,105.6,113.6,124.8,132.8,142,154.8,167.6,180.44,194.04],
      "segmentsByLevel": [[[24.4,1],[24.4,1],[24.4,1],[24.4,1]],[[26.4,1],[26.4,1],[26.4,1],[26.4,1]],[[28.4,1],[28.4,1],[28.4,1],[28.4,1]],[[31.2,1],[31.2,1],[31.2,1],[31.2,1]],[[33.2,1],[33.2,1],[33.2,1],[33.2,1]],[[35.5,1],[35.5,1],[35.5,1],[35.5,1]],[[38.7,1],[38.7,1],[38.7,1],[38.7,1]],[[41.9,1],[41.9,1],[41.9,1],[41.9,1]],[[45.11,1],[45.11,1],[45.11,1],[45.11,1]],[[48.51,1],[48.51,1],[48.51,1],[48.51,1]]],
      "impliedStates": ["rod_technique"]
    },
    {
      "id": "skill",
      "category": "resonanceSkill",
      "damageType": "resonanceSkill",
      "multiplier": 249.49,
      "formula": "12.48% × 6 + 174.61%",
      "multiplierByLevel": [125.51,135.77,146.09,160.5,170.76,182.58,199.08,215.52,231.97,249.49],
      "segmentsByLevel": [[[6.28,6],[87.83,1]],[[6.79,6],[95.03,1]],[[7.31,6],[102.23,1]],[[8.03,6],[112.32,1]],[[8.54,6],[119.52,1]],[[9.13,6],[127.8,1]],[[9.96,6],[139.32,1]],[[10.78,6],[150.84,1]],[[11.6,6],[162.37,1]],[[12.48,6],[174.61,1]]],
      "impliedStates": ["rod_technique"],
      "triggerEvents": ["heal"]
    },
    {
      "id": "lib",
      "category": "resonanceLiberation",
      "damageType": "resonanceLiberation",
      "multiplier": 43.51,
      "formula": "5.44% × 4 + 21.75%",
      "multiplierByLevel": [21.9,23.68,25.5,27.99,29.81,31.84,34.72,37.59,40.47,43.51],
      "segmentsByLevel": [[[2.74,4],[10.94,1]],[[2.96,4],[11.84,1]],[[3.19,4],[12.74,1]],[[3.5,4],[13.99,1]],[[3.73,4],[14.89,1]],[[3.98,4],[15.92,1]],[[4.34,4],[17.36,1]],[[4.7,4],[18.79,1]],[[5.06,4],[20.23,1]],[[5.44,4],[21.75,1]]],
      "stat": "hp"
    },
    {
      "id": "intro",
      "category": "introSkill",
      "damageType": "introSkill",
      "multiplier": 103.68,
      "formula": "51.84% + 25.92% × 2",
      "multiplierByLevel": [52.16,56.44,60.72,66.71,70.99,75.91,82.75,89.59,96.43,103.68],
      "segmentsByLevel": [[[26.08,1],[13.04,2]],[[28.22,1],[14.11,2]],[[30.36,1],[15.18,2]],[[33.35,1],[16.68,2]],[[35.49,1],[17.75,2]],[[37.95,1],[18.98,2]],[[41.37,1],[20.69,2]],[[44.79,1],[22.4,2]],[[48.21,1],[24.11,2]],[[51.84,1],[25.92,2]]],
      "impliedStates": ["rod_technique"],
      "triggerEvents": ["heal"]
    },
    {
      "id": "wave_na1",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 6.48,
      "formula": "0.81% × 4 + 3.24%",
      "multiplierByLevel": [3.27,3.52,3.82,4.16,4.46,4.77,5.18,5.6,6.05,6.48],
      "segmentsByLevel": [[[0.41,4],[1.63,1]],[[0.44,4],[1.76,1]],[[0.48,4],[1.9,1]],[[0.52,4],[2.08,1]],[[0.56,4],[2.22,1]],[[0.6,4],[2.37,1]],[[0.65,4],[2.58,1]],[[0.7,4],[2.8,1]],[[0.76,4],[3.01,1]],[[0.81,4],[3.24,1]]],
      "stat": "hp",
      "requiresAllResourcesAtLeast": [
        {
          "id": "tacetite_forge_energy",
          "value": 1
        },
        {
          "id": "tacetite_forge_energy",
          "value": 100,
          "alternateStates": ["simulated_storm_season","wave_chaser"]
        }
      ],
      "fallbackSkillId": "skill",
      "triggerEvents": ["castBasicAttack"]
    },
    {
      "id": "wave_na2",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 8.5,
      "formula": "1.70% × 5",
      "multiplierByLevel": [4.3,4.65,5,5.45,5.8,6.2,6.8,7.35,7.9,8.5],
      "segmentsByLevel": [[[0.86,5]],[[0.93,5]],[[1,5]],[[1.09,5]],[[1.16,5]],[[1.24,5]],[[1.36,5]],[[1.47,5]],[[1.58,5]],[[1.7,5]]],
      "stat": "hp",
      "impliedStates": ["wave_chaser"],
      "requiresResourceAtLeast": {
        "id": "tacetite_forge_energy",
        "value": 1
      },
      "triggerEvents": ["castBasicAttack"]
    },
    {
      "id": "wave_na3",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 15.27,
      "formula": "1.53% × 5 + 7.62%",
      "multiplierByLevel": [7.69,8.3,8.97,9.86,10.47,11.18,12.18,13.19,14.19,15.27],
      "segmentsByLevel": [[[0.77,5],[3.84,1]],[[0.83,5],[4.15,1]],[[0.9,5],[4.47,1]],[[0.99,5],[4.91,1]],[[1.05,5],[5.22,1]],[[1.12,5],[5.58,1]],[[1.22,5],[6.08,1]],[[1.32,5],[6.59,1]],[[1.42,5],[7.09,1]],[[1.53,5],[7.62,1]]],
      "stat": "hp",
      "impliedStates": ["wave_chaser"],
      "requiresResourceAtLeast": {
        "id": "tacetite_forge_energy",
        "value": 1
      },
      "triggerEvents": ["castBasicAttack"]
    },
    {
      "id": "forte_aid",
      "category": "forteCircuit",
      "damageType": "outroSkill",
      "multiplier": 19.89,
      "formula": "19.89%",
      "multiplierByLevel": [10,10.82,11.64,12.79,13.61,14.56,15.87,17.18,18.49,19.89],
      "triggeredDamage": true,
      "requiresState": "moby_jrs_aid_active"
    },
    {
      "id": "forte_shock",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 69.6,
      "formula": "13.92% × 5",
      "multiplierByLevel": [35,37.9,40.75,44.8,47.65,50.95,55.55,60.15,64.75,69.6],
      "segmentsByLevel": [[[7,5]],[[7.58,5]],[[8.15,5]],[[8.96,5]],[[9.53,5]],[[10.19,5]],[[11.11,5]],[[12.03,5]],[[12.95,5]],[[13.92,5]]],
      "impliedStates": ["wave_chaser"],
      "requiresResourceAtLeast": {
        "id": "tacetite_forge_energy",
        "value": 1
      },
      "triggerEvents": ["castBasicAttack"]
    },
    {
      "id": "rupture_chambered_round",
      "category": "forteCircuit",
      "damageType": "tuneRupture",
      "multiplier": 298.22,
      "formula": "298.22%",
      "multiplierByLevel": [150,162.3,174.6,191.82,204.12,218.27,237.95,257.63,277.31,298.22],
      "triggeredDamage": true,
      "damageTags": ["tuneRuptureDmg"],
      "requiresState": "tune_rupture_interfered"
    },
    {
      "id": "concord_chambered_round",
      "category": "forteCircuit",
      "damageType": "tuneConcord",
      "multiplier": 29.83,
      "formula": "29.83%",
      "multiplierByLevel": [15,16.23,17.46,19.19,20.42,21.83,23.8,25.77,27.74,29.83],
      "triggeredDamage": true,
      "damageTags": ["tuneConcordDmg"],
      "requiresState": "tune_concord_interfered"
    },
    {
      "id": "c1_quick_draw",
      "category": "resonanceChain",
      "damageType": "tuneRupture",
      "damageTags": ["tuneRuptureDmg"],
      "seq": 1,
      "fixedLevel": true,
      "multiplier": 1450,
      "formula": "1450%",
      "triggeredDamage": true,
      "requiresAllStates": ["rod_technique","quick_draw_ready"]
    }
  ],
  "defaultSkillId": "lib",
  "echoSet": 360240,
  "echoLead": "360240:reminiscence_satoris",
  "validSubs": ["atkFlat","critRate","critDamage","energyRegen","heal"],
  "combatStates": [
    {
      "id": "form",
      "kind": "form",
      "required": true,
      "defaultValue": "rod_technique",
      "options": [
        {
          "value": "rod_technique"
        },
        {
          "value": "wave_chaser",
          "requiresResourceAtLeast": { "id": "tacetite_forge_energy", "value": 1 }
        }
      ]
    },
    {
      "id": "storm",
      "kind": "field",
      "requiresState": "rod_technique",
      "options": [
        {
          "value": "simulated_storm_season",
          "requiresResourceAtLeast": { "id": "tacetite_forge_energy", "value": 1 }
        }
      ]
    },
    {
      "id": "moby_jrs_aid",
      "kind": "field",
      "options": [
        {
          "value": "moby_jrs_aid_active"
        }
      ]
    },
    {
      "id": "quick_draw_duel",
      "kind": "mechanic",
      "seq": 1,
      "requiresState": "rod_technique",
      "options": [
        {
          "value": "quick_draw_ready"
        }
      ]
    },
    {
      "id": "a_watch_at_storms_end",
      "kind": "mechanic",
      "seq": 3,
      "options": [
        {
          "value": "heartforge_ready"
        }
      ]
    },
    {
      "id": "target",
      "kind": "target",
      "options": [
        {
          "value": "tune_rupture_interfered"
        },
        {
          "value": "tune_concord_interfered"
        }
      ]
    }
  ],
  "buffs": [
    {
      "id": "b_lib_crit_rate",
      "zone": "critRate",
      "scope": "self",
      "skills": ["lib"],
      "scaleBy": {
        "stat": "energyRegen",
        "threshold": 100,
        "step": 1,
        "perStep": 0.5,
        "cap": 80,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_lib_spectro",
      "zone": "damageBonus",
      "scope": "self",
      "element": "spectro",
      "skills": ["lib"],
      "scaleBy": {
        "stat": "energyRegen",
        "threshold": 100,
        "step": 1,
        "perStep": 0.75,
        "cap": 120,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_reel_in_ready",
      "zone": "discordEff",
      "value": 50,
      "scope": "team",
      "duration": 30,
      "maxStacks": 1,
      "defaultStacks": 1,
      "defaultActive": false,
      "triggerRules": [
        {
          "skills": ["lib"],
          "requiresResourceAtLeast": {
            "id": "heartforge",
            "value": 4
          }
        },
        {
          "skills": ["lib"],
          "seq": 3,
          "requiresState": "heartforge_ready"
        }
      ]
    },
    {
      "id": "b_synchrony",
      "zone": "attackPercent",
      "scope": "team",
      "duration": 30,
      "maxSeq": 0,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresBuffStacks": {
        "id": "b_reel_in_ready",
        "stacks": 1
      },
      "scaleBy": {
        "stat": "energyRegen",
        "threshold": 100,
        "step": 0.8,
        "perStep": 0.1,
        "cap": 20,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_pursuit",
      "zone": "attackPercent",
      "scope": "team",
      "duration": 30,
      "maxSeq": 0,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresBuffStacks": {
        "id": "b_reel_in_ready",
        "stacks": 1
      },
      "scaleBy": {
        "stat": "energyRegen",
        "threshold": 100,
        "step": 0.8,
        "perStep": 0.1,
        "cap": 20,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_outro_amp",
      "zone": "amplify",
      "value": 25,
      "scope": "team",
      "duration": 30,
      "triggerOutro": true,
      "defaultActive": false
    }
  ],
  "chain": [
    {
      "seq": 1,
      "buffs": [
        {
          "id": "k1_synchrony",
          "zone": "attackPercent",
          "scope": "team",
          "duration": 30,
          "requiresBuffStacks": {
            "id": "b_reel_in_ready",
            "stacks": 1
          },
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 0.8,
            "perStep": 0.1,
            "cap": 20,
            "includeActiveBuffs": true
          }
        },
        {
          "id": "k1_pursuit",
          "zone": "attackPercent",
          "scope": "team",
          "duration": 30,
          "requiresBuffStacks": {
            "id": "b_reel_in_ready",
            "stacks": 1
          },
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 0.8,
            "perStep": 0.1,
            "cap": 20,
            "includeActiveBuffs": true
          }
        }
      ]
    },
    {
      "seq": 2,
      "buffs": [
        {
          "id": "k2_ambush_buildup",
          "zone": "discordEff",
          "scope": "team",
          "duration": 30,
          "defaultActive": false,
          "confirmGroup": "heartforge_ambush",
          "confirmForRecipient": true,
          "triggerSkills": ["intro","lib"],
          "requiresBuffStacks": {
            "id": "b_reel_in_ready",
            "stacks": 1
          },
          "value": 20
        },
        {
          "id": "k2_ambush_crit_damage",
          "zone": "critDamage",
          "scope": "team",
          "duration": 30,
          "defaultActive": false,
          "confirmGroup": "heartforge_ambush",
          "confirmForRecipient": true,
          "triggerSkills": ["intro","lib"],
          "requiresBuffStacks": {
            "id": "b_reel_in_ready",
            "stacks": 1
          },
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 1,
            "perStep": 0.25,
            "cap": 40,
            "includeActiveBuffs": true
          }
        }
      ]
    },
    {
      "seq": 3,
      "buffs": []
    },
    {
      "seq": 4,
      "buffs": [
        {
          "id": "k4_quick_draw",
          "zone": "skillMultBonus",
          "scope": "self",
          "skills": ["c1_quick_draw"],
          "value": 30
        }
      ]
    },
    {
      "seq": 5,
      "buffs": [
        {
          "id": "k5_wave_crit_rate",
          "zone": "critRate",
          "scope": "self",
          "skills": ["wave_na1","wave_na2","wave_na3"],
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 1,
            "perStep": 0.5,
            "cap": 80,
            "includeActiveBuffs": true
          }
        },
        {
          "id": "k5_wave_spectro",
          "zone": "damageBonus",
          "scope": "self",
          "element": "spectro",
          "skills": ["wave_na1","wave_na2","wave_na3"],
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 1,
            "perStep": 0.25,
            "cap": 40,
            "includeActiveBuffs": true
          }
        }
      ]
    },
    {
      "seq": 6,
      "buffs": [
        {
          "id": "k6_lib_multiplier",
          "zone": "skillMultBonus",
          "scope": "self",
          "skills": ["lib"],
          "value": 40
        },
        {
          "id": "k6_lib_crit_damage",
          "zone": "critDamage",
          "scope": "self",
          "skills": ["lib"],
          "scaleBy": {
            "stat": "energyRegen",
            "threshold": 100,
            "step": 1,
            "perStep": 3.125,
            "cap": 500,
            "includeActiveBuffs": true
          }
        }
      ]
    }
  ],
  "modes": null
});
