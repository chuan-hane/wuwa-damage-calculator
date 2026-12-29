"use strict";

WUWA.register({
  "id": "anna",
  "aliases": [],
  "debut": 4.0,
  "element": "fusion",
  "weaponType": 5,
  "quality": 5,
  "signatureWeaponId": "nightmares_desire",
  "portrait": "",
  "base": {
    "hp": 12237,
    "attack": 375,
    "defense": 1197,
    "critRate": 5,
    "critDamage": 150,
    "energyRegen": 100,
    "discordEff": 100,
    "breakAmp": 10,
    "tree": {
      "critRate": 8,
      "attackPct": 12
    }
  },
  "resources": [
    {
      "id": "gluttony",
      "min": 0,
      "max": 100,
      "defaultValue": 0
    },
    {
      "id": "blood_frenzy",
      "min": 0,
      "max": 100,
      "defaultValue": 0
    },
    {
      "id": "bloodthirst",
      "min": 0,
      "max": 100,
      "defaultValue": 0
    }
  ],
  "skills": [
    {
      "id": "na1",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 38.3,
      "formula": "38.30%",
      "multiplierByLevel": [19.26,20.84,22.42,24.63,26.21,28.03,30.56,33.08,35.61,38.3],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "na2",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 118.34,
      "formula": "47.34% + 35.50% × 2",
      "multiplierByLevel": [59.53,64.43,69.3,76.13,81,86.63,94.43,102.24,110.06,118.34],
      "segmentsByLevel": [[[23.81,1],[17.86,2]],[[25.77,1],[19.33,2]],[[27.72,1],[20.79,2]],[[30.45,1],[22.84,2]],[[32.4,1],[24.3,2]],[[34.65,1],[25.99,2]],[[37.77,1],[28.33,2]],[[40.9,1],[30.67,2]],[[44.02,1],[33.02,2]],[[47.34,1],[35.5,2]]],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "na3",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 358,
      "formula": "17.90% × 20",
      "multiplierByLevel": [180,194.8,209.6,230.2,245,262,285.6,309.2,332.8,358],
      "segmentsByLevel": [[[9,20]],[[9.74,20]],[[10.48,20]],[[11.51,20]],[[12.25,20]],[[13.1,20]],[[14.28,20]],[[15.46,20]],[[16.64,20]],[[17.9,20]]],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "efflorescent",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 145.68,
      "formula": "10.93% × 4 + 101.96%",
      "multiplierByLevel": [73.29,79.29,85.3,93.7,99.71,106.63,116.23,125.84,135.45,145.68],
      "segmentsByLevel": [[[5.5,4],[51.29,1]],[[5.95,4],[55.49,1]],[[6.4,4],[59.7,1]],[[7.03,4],[65.58,1]],[[7.48,4],[69.79,1]],[[8,4],[74.63,1]],[[8.72,4],[81.35,1]],[[9.44,4],[88.08,1]],[[10.16,4],[94.81,1]],[[10.93,4],[101.96,1]]],
      "requiresState": ["bud_of_desire","eclipse_phantom"]
    },
    {
      "id": "waltz_na1",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 59.05,
      "formula": "59.05%",
      "multiplierByLevel": [29.7,32.14,34.58,37.99,40.42,43.22,47.12,51.01,54.91,59.05],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "waltz_na2",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 129.44,
      "formula": "38.83% + 38.83% + 25.89% × 2",
      "multiplierByLevel": [65.1,70.46,75.8,83.26,88.6,94.74,103.3,111.84,120.38,129.44],
      "segmentsByLevel": [[[19.53,1],[19.53,1],[13.02,2]],[[21.14,1],[21.14,1],[14.09,2]],[[22.74,1],[22.74,1],[15.16,2]],[[24.98,1],[24.98,1],[16.65,2]],[[26.58,1],[26.58,1],[17.72,2]],[[28.42,1],[28.42,1],[18.95,2]],[[30.99,1],[30.99,1],[20.66,2]],[[33.55,1],[33.55,1],[22.37,2]],[[36.11,1],[36.11,1],[24.08,2]],[[38.83,1],[38.83,1],[25.89,2]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "waltz_na3",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 109.77,
      "formula": "10.98% + 10.98% + 10.98% + 10.98% + 65.85%",
      "multiplierByLevel": [55.2,59.76,64.28,70.6,75.15,80.36,87.58,94.85,102.07,109.77],
      "segmentsByLevel": [[[5.52,1],[5.52,1],[5.52,1],[5.52,1],[33.12,1]],[[5.98,1],[5.98,1],[5.98,1],[5.98,1],[35.84,1]],[[6.43,1],[6.43,1],[6.43,1],[6.43,1],[38.56,1]],[[7.06,1],[7.06,1],[7.06,1],[7.06,1],[42.36,1]],[[7.52,1],[7.52,1],[7.52,1],[7.52,1],[45.07,1]],[[8.04,1],[8.04,1],[8.04,1],[8.04,1],[48.2,1]],[[8.76,1],[8.76,1],[8.76,1],[8.76,1],[52.54,1]],[[9.49,1],[9.49,1],[9.49,1],[9.49,1],[56.89,1]],[[10.21,1],[10.21,1],[10.21,1],[10.21,1],[61.23,1]],[[10.98,1],[10.98,1],[10.98,1],[10.98,1],[65.85,1]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "waltz_na4",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 119.92,
      "formula": "9.00% × 4 + 83.92%",
      "multiplierByLevel": [60.33,65.28,70.22,77.14,82.08,87.78,95.68,103.58,111.52,119.92],
      "segmentsByLevel": [[[4.53,4],[42.21,1]],[[4.9,4],[45.68,1]],[[5.27,4],[49.14,1]],[[5.79,4],[53.98,1]],[[6.16,4],[57.44,1]],[[6.59,4],[61.42,1]],[[7.18,4],[66.96,1]],[[7.77,4],[72.5,1]],[[8.37,4],[78.04,1]],[[9,4],[83.92,1]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "waltz_overture",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 130.77,
      "formula": "7.85% × 5 + 91.52%",
      "multiplierByLevel": [65.79,71.16,76.59,84.12,89.5,95.74,104.33,112.96,121.6,130.77],
      "segmentsByLevel": [[[3.95,5],[46.04,1]],[[4.27,5],[49.81,1]],[[4.6,5],[53.59,1]],[[5.05,5],[58.87,1]],[[5.37,5],[62.65,1]],[[5.75,5],[66.99,1]],[[6.26,5],[73.03,1]],[[6.78,5],[79.06,1]],[[7.3,5],[85.1,1]],[[7.85,5],[91.52,1]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "waltz_finale",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 149,
      "formula": "44.70% + 44.70% + 59.60%",
      "multiplierByLevel": [74.96,81.1,87.24,95.84,102,109.06,118.9,128.73,138.56,149],
      "segmentsByLevel": [[[22.49,1],[22.49,1],[29.98,1]],[[24.33,1],[24.33,1],[32.44,1]],[[26.17,1],[26.17,1],[34.9,1]],[[28.75,1],[28.75,1],[38.34,1]],[[30.6,1],[30.6,1],[40.8,1]],[[32.72,1],[32.72,1],[43.62,1]],[[35.67,1],[35.67,1],[47.56,1]],[[38.62,1],[38.62,1],[51.49,1]],[[41.57,1],[41.57,1],[55.42,1]],[[44.7,1],[44.7,1],[59.6,1]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "air",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 101.52,
      "formula": "101.52%",
      "multiplierByLevel": [51.06,55.25,59.44,65.3,69.49,74.3,81,87.7,94.4,101.52],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "dodge",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 189.93,
      "formula": "75.97% + 56.98% × 2",
      "multiplierByLevel": [95.53,103.37,111.2,122.17,130,139,151.53,164.07,176.6,189.93],
      "segmentsByLevel": [[[38.21,1],[28.66,2]],[[41.35,1],[31.01,2]],[[44.48,1],[33.36,2]],[[48.87,1],[36.65,2]],[[52,1],[39,2]],[[55.6,1],[41.7,2]],[[60.61,1],[45.46,2]],[[65.63,1],[49.22,2]],[[70.64,1],[52.98,2]],[[75.97,1],[56.98,2]]],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "phantom_air",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 200.58,
      "formula": "200.58%",
      "multiplierByLevel": [100.89,109.17,117.44,129.02,137.3,146.81,160.05,173.28,186.52,200.58],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "phantom_dodge",
      "category": "basicAttack",
      "damageType": "basic",
      "multiplier": 301.5,
      "formula": "90.45% + 90.45% + 60.30% × 2",
      "multiplierByLevel": [151.66,164.1,176.54,193.94,206.38,220.68,240.58,260.48,280.38,301.5],
      "segmentsByLevel": [[[45.5,1],[45.5,1],[30.33,2]],[[49.23,1],[49.23,1],[32.82,2]],[[52.96,1],[52.96,1],[35.31,2]],[[58.18,1],[58.18,1],[38.79,2]],[[61.91,1],[61.91,1],[41.28,2]],[[66.2,1],[66.2,1],[44.14,2]],[[72.17,1],[72.17,1],[48.12,2]],[[78.14,1],[78.14,1],[52.1,2]],[[84.11,1],[84.11,1],[56.08,2]],[[90.45,1],[90.45,1],[60.3,2]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "skill",
      "category": "resonanceSkill",
      "damageType": "resonanceSkill",
      "multiplier": 116.39,
      "formula": "46.56% + 69.83%",
      "multiplierByLevel": [58.55,63.35,68.15,74.87,79.67,85.19,92.87,100.55,108.22,116.39],
      "segmentsByLevel": [[[23.42,1],[35.13,1]],[[25.34,1],[38.01,1]],[[27.26,1],[40.89,1]],[[29.95,1],[44.92,1]],[[31.87,1],[47.8,1]],[[34.08,1],[51.11,1]],[[37.15,1],[55.72,1]],[[40.22,1],[60.33,1]],[[43.29,1],[64.93,1]],[[46.56,1],[69.83,1]]],
      "impliedStates": ["rosed_silverthorn"]
    },
    {
      "id": "thorncage",
      "category": "resonanceSkill",
      "damageType": "resonanceSkill",
      "multiplier": 109.04,
      "formula": "14.54% × 3 + 65.42%",
      "multiplierByLevel": [54.87,59.37,63.87,70.16,74.66,79.8,87,94.2,101.39,109.04],
      "segmentsByLevel": [[[7.32,3],[32.91,1]],[[7.92,3],[35.61,1]],[[8.52,3],[38.31,1]],[[9.36,3],[42.08,1]],[[9.96,3],[44.78,1]],[[10.64,3],[47.88,1]],[[11.6,3],[52.2,1]],[[12.56,3],[56.52,1]],[[13.52,3],[60.83,1]],[[14.54,3],[65.42,1]]],
      "impliedStates": ["eclipse_phantom"]
    },
    {
      "id": "lib",
      "category": "resonanceLiberation",
      "damageType": "resonanceLiberation",
      "multiplier": 954.29,
      "formula": "954.29%",
      "multiplierByLevel": [480,519.36,558.72,613.83,653.19,698.45,761.43,824.4,887.38,954.29]
    },
    {
      "id": "intro",
      "category": "introSkill",
      "damageType": "introSkill",
      "multiplier": 133.73,
      "formula": "10.03% × 4 + 93.61%",
      "multiplierByLevel": [67.29,72.79,78.33,86.05,91.55,97.91,106.73,115.55,124.37,133.73],
      "segmentsByLevel": [[[5.05,4],[47.09,1]],[[5.46,4],[50.95,1]],[[5.88,4],[54.81,1]],[[6.46,4],[60.21,1]],[[6.87,4],[64.07,1]],[[7.35,4],[68.51,1]],[[8.01,4],[74.69,1]],[[8.67,4],[80.87,1]],[[9.33,4],[87.05,1]],[[10.03,4],[93.61,1]]]
    },
    {
      "id": "forte_pyre",
      "category": "forteCircuit",
      "damageType": "resonanceSkill",
      "multiplier": 214.75,
      "formula": "21.48% + 3.07% × 7 + 171.78%",
      "multiplierByLevel": [108.05,116.87,125.75,138.17,146.98,157.2,171.35,185.5,199.72,214.75],
      "segmentsByLevel": [[[10.8,1],[1.55,7],[86.4,1]],[[11.69,1],[1.67,7],[93.49,1]],[[12.58,1],[1.8,7],[100.57,1]],[[13.82,1],[1.98,7],[110.49,1]],[[14.7,1],[2.1,7],[117.58,1]],[[15.72,1],[2.25,7],[125.73,1]],[[17.14,1],[2.45,7],[137.06,1]],[[18.55,1],[2.65,7],[148.4,1]],[[19.97,1],[2.86,7],[159.73,1]],[[21.48,1],[3.07,7],[171.78,1]]],
      "impliedStates": ["rosed_silverthorn"],
      "triggerEvents": ["castResonanceSkill"],
      "requiresResourceFull": "gluttony",
      "fallbackSkillId": "skill"
    },
    {
      "id": "forte_eclipse",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 1272.4,
      "formula": "63.62% × 4 + 63.62% × 4 + 763.44%",
      "multiplierByLevel": [640,692.53,744.98,818.5,870.95,931.32,1015.3,1099.2,1183.19,1272.4],
      "segmentsByLevel": [[[32,4],[32,4],[384,1]],[[34.63,4],[34.63,4],[415.49,1]],[[37.25,4],[37.25,4],[446.98,1]],[[40.93,4],[40.93,4],[491.06,1]],[[43.55,4],[43.55,4],[522.55,1]],[[46.57,4],[46.57,4],[558.76,1]],[[50.77,4],[50.77,4],[609.14,1]],[[54.96,4],[54.96,4],[659.52,1]],[[59.16,4],[59.16,4],[709.91,1]],[[63.62,4],[63.62,4],[763.44,1]]],
      "impliedStates": ["eclipse_phantom"],
      "triggerEvents": ["castResonanceSkill"],
      "requiresResourceFull": "blood_frenzy",
      "fallbackSkillId": "thorncage",
      "excludesState": ["eclipse_cooldown"]
    },
    {
      "id": "tune_rupture",
      "category": "forteCircuit",
      "damageType": "tuneRupture",
      "multiplier": 2258.94,
      "formula": "2258.94%",
      "multiplierByLevel": [1136.23,1229.41,1322.58,1453.02,1546.19,1653.33,1802.41,1951.48,2100.55,2258.94],
      "damageTags": ["tuneRuptureDmg"],
      "triggeredDamage": true,
      "requiresState": "tune_rupture_interfered",
      "requiresAllStates": ["tune_rupture"]
    },
    {
      "id": "tune_concord",
      "category": "forteCircuit",
      "damageType": "tuneConcord",
      "multiplier": 198.81,
      "formula": "198.81%",
      "multiplierByLevel": [100,108.2,116.4,127.88,136.08,145.51,158.63,171.75,184.87,198.81],
      "damageTags": ["tuneConcordDmg"],
      "triggeredDamage": true,
      "requiresState": "tune_concord_interfered",
      "requiresAllStates": ["tune_concord"]
    },
    {
      "id": "forte_evernight",
      "category": "forteCircuit",
      "damageType": "basic",
      "multiplier": 318.14,
      "formula": "15.91% × 4 + 15.91% × 4 + 190.86%",
      "multiplierByLevel": [160,173.16,186.31,204.69,217.76,232.89,253.89,274.8,295.8,318.14],
      "segmentsByLevel": [[[8,4],[8,4],[96,1]],[[8.66,4],[8.66,4],[103.88,1]],[[9.32,4],[9.32,4],[111.75,1]],[[10.24,4],[10.24,4],[122.77,1]],[[10.89,4],[10.89,4],[130.64,1]],[[11.65,4],[11.65,4],[139.69,1]],[[12.7,4],[12.7,4],[152.29,1]],[[13.74,4],[13.74,4],[164.88,1]],[[14.79,4],[14.79,4],[177.48,1]],[[15.91,4],[15.91,4],[190.86,1]]],
      "impliedStates": ["eclipse_phantom"],
      "triggerEvents": ["castResonanceSkill"],
      "requiresResourceFull": "blood_frenzy",
      "fallbackSkillId": "thorncage",
      "requiresState": "eclipse_cooldown"
    }
  ],
  "skillEvents": [
    {
      "skills": ["intro","waltz_na3","waltz_na4","forte_pyre","thorncage","forte_eclipse","forte_evernight","lib"],
      "requiresState": "tune_concord",
      "event": "applyTuneConcordShifting",
      "duration": 25
    },
    {
      "skills": ["intro","waltz_na3","waltz_na4","forte_pyre","thorncage","forte_eclipse","forte_evernight","lib"],
      "requiresState": "tune_rupture",
      "event": "applyTuneRuptureShifting",
      "duration": 25
    }
  ],
  "defaultSkillId": "lib",
  "echoSet": 360239,
  "echoLead": "360239:polemos",
  "validSubs": ["atkFlat","critRate","critDamage","elem","basicDmg"],
  "combatStates": [
    {
      "id": "resonance_mode",
      "kind": "mode",
      "resetOnChange": {
        "buffs": ["b_bloodbathed", "b_bloodbathed_concord", "b_bloodbathed_rupture", "b_outro_concord", "b_outro_rupture", "b_outro_rupture_shifted"]
      },
      "required": true,
      "defaultValue": "tune_concord",
      "options": [
        {
          "value": "tune_concord"
        },
        {
          "value": "tune_rupture"
        }
      ]
    },
    {
      "id": "form",
      "kind": "form",
      "required": true,
      "defaultValue": "rosed_silverthorn",
      "options": [
        {
          "value": "rosed_silverthorn"
        },
        {
          "value": "eclipse_phantom"
        }
      ]
    },
    {
      "id": "bud",
      "kind": "status",
      "requiresState": "rosed_silverthorn",
      "options": [
        {
          "value": "bud_of_desire"
        }
      ]
    },
    {
      "id": "voracity_eclipse",
      "kind": "mechanic",
      "requiresState": "eclipse_phantom",
      "options": [
        {
          "value": "eclipse_cooldown"
        }
      ]
    },
    {
      "id": "tune_concord_target",
      "kind": "target",
      "requiresState": "tune_concord",
      "options": [
        {
          "value": "tune_concord_shifting"
        },
        {
          "value": "tune_concord_interfered"
        }
      ]
    },
    {
      "id": "tune_rupture_target",
      "kind": "target",
      "requiresState": "tune_rupture",
      "options": [
        {
          "value": "tune_rupture_shifting"
        },
        {
          "value": "tune_rupture_interfered"
        }
      ]
    }
  ],
  "buffs": [
    {
      "id": "b_abloom_break",
      "zone": "breakAmp",
      "value": 40,
      "scope": "self",
      "duration": 30,
      "defaultActive": false,
      "triggerRules": [
        {
          "skills": ["lib"],
          "requiresState": "eclipse_phantom"
        }
      ]
    },
    {
      "id": "b_abloom_basic",
      "zone": "typeBonus",
      "value": 40,
      "scope": "self",
      "damageType": "basic",
      "duration": 8,
      "defaultActive": false
    },
    {
      "id": "b_eclipse",
      "zone": "damageBonus",
      "value": 200,
      "scope": "self",
      "skills": ["forte_eclipse"],
      "requiresState": "eclipse_phantom",
      "maxStacks": 100,
      "stackResource": "bloodthirst",
      "requiresResourceAtLeast": {
        "id": "bloodthirst",
        "value": 1
      }
    },
    {
      "id": "b_bloodbathed",
      "zone": "damageBonus",
      "value": 40,
      "scope": "team",
      "duration": 16,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresResourceAtLeast": {
        "id": "bloodthirst",
        "value": 1
      },
      "confirmGroup": "bloodbathed",
      "maxStacks": 40,
      "stackResource": "bloodthirst"
    },
    {
      "id": "b_bloodbathed_concord",
      "zone": "breakAmp",
      "scope": "team",
      "duration": 30,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresResourceAtLeast": {
        "id": "bloodthirst",
        "value": 1
      },
      "requiresState": "tune_concord",
      "confirmGroup": "bloodbathed_tune_concord",
      "scaleBy": {
        "stat": "discordEff",
        "target": "output",
        "threshold": 100,
        "step": 10,
        "perStep": 8,
        "cap": 40,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_bloodbathed_rupture",
      "zone": "breakAmp",
      "scope": "team",
      "duration": 30,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresResourceAtLeast": {
        "id": "bloodthirst",
        "value": 1
      },
      "requiresState": "tune_rupture",
      "confirmGroup": "bloodbathed_tune_rupture",
      "scaleBy": {
        "stat": "discordEff",
        "target": "output",
        "threshold": 100,
        "step": 10,
        "perStep": 8,
        "cap": 40,
        "includeActiveBuffs": true
      }
    },
    {
      "id": "b_outro_concord",
      "zone": "amplify",
      "value": 15,
      "scope": "team",
      "duration": 16,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresState": "tune_concord",
      "confirmGroup": "lingering_scent_concord"
    },
    {
      "id": "b_outro_concord_basic",
      "zone": "amplify",
      "value": 25,
      "scope": "team",
      "duration": 16,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresState": "tune_concord",
      "confirmGroup": "lingering_scent_concord",
      "damageType": "basic"
    },
    {
      "id": "b_outro_rupture",
      "zone": "amplify",
      "value": 15,
      "scope": "team",
      "duration": 16,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresState": "tune_rupture",
      "exclusiveGroup": "lingering_scent_rupture"
    },
    {
      "id": "b_outro_rupture_shifted",
      "zone": "amplify",
      "value": 40,
      "scope": "team",
      "duration": 16,
      "triggerOutro": true,
      "defaultActive": false,
      "confirmForRecipient": true,
      "requiresState": "tune_rupture",
      "exclusiveGroup": "lingering_scent_rupture"
    }
  ],
  "chain": [
    {
      "seq": 1,
      "buffs": [
        {
          "id": "k1_waltz",
          "zone": "skillMultBonus",
          "value": 100,
          "scope": "self",
          "skills": ["waltz_na1","waltz_na2","waltz_na3","waltz_na4","waltz_overture","waltz_finale"],
          "requiresState": "eclipse_phantom"
        }
      ]
    },
    {
      "seq": 2,
      "buffs": [
        {
          "id": "k2_bloodbathed_concord",
          "zone": "breakAmp",
          "scope": "team",
          "duration": 30,
          "triggerOutro": true,
          "defaultActive": false,
          "confirmForRecipient": true,
          "requiresResourceAtLeast": {
            "id": "bloodthirst",
            "value": 1
          },
          "requiresState": "tune_concord",
          "confirmGroup": "bloodbathed_tune_concord",
          "scaleBy": {
            "stat": "discordEff",
            "target": "output",
            "threshold": 100,
            "step": 10,
            "perStep": 12,
            "cap": 60,
            "includeActiveBuffs": true
          }
        },
        {
          "id": "k2_bloodbathed_rupture",
          "zone": "damageBonus",
          "value": 40,
          "scope": "team",
          "duration": 16,
          "triggerOutro": true,
          "defaultActive": false,
          "confirmForRecipient": true,
          "requiresResourceAtLeast": {
            "id": "bloodthirst",
            "value": 1
          },
          "confirmGroup": "bloodbathed",
          "maxStacks": 40,
          "stackResource": "bloodthirst",
          "requiresState": "tune_rupture"
        }
      ]
    },
    {
      "seq": 3,
      "buffs": [
        {
          "id": "k3_voracity",
          "zone": "skillMultBonus",
          "value": 80,
          "scope": "self",
          "skills": ["forte_eclipse","forte_evernight"],
          "requiresState": "eclipse_phantom"
        }
      ]
    },
    {
      "seq": 4,
      "buffs": [
        {
          "id": "k4_atk",
          "zone": "attackPercent",
          "value": 20,
          "scope": "self"
        }
      ]
    },
    {
      "seq": 5,
      "buffs": [
        {
          "id": "k5_lib",
          "zone": "skillMultBonus",
          "value": 50,
          "scope": "self",
          "skills": ["lib"]
        }
      ]
    },
    {
      "seq": 6,
      "buffs": [
        {
          "id": "k6_bloodbathed",
          "zone": "amplify",
          "value": 25,
          "scope": "team",
          "duration": 16,
          "triggerOutro": true,
          "defaultActive": false,
          "confirmForRecipient": true,
          "requiresResourceAtLeast": {
            "id": "bloodthirst",
            "value": 1
          },
          "confirmGroup": "bloodbathed"
        },
        {
          "id": "k6_eclipse",
          "zone": "damageBonus",
          "value": 200,
          "scope": "self",
          "skills": ["forte_eclipse"],
          "requiresState": "eclipse_phantom",
          "maxStacks": 100,
          "stackResource": "bloodthirst",
          "requiresResourceAtLeast": {
            "id": "bloodthirst",
            "value": 1
          }
        },
        {
          "id": "k6_pyre",
          "zone": "critDamage",
          "value": 300,
          "scope": "self",
          "skills": ["waltz_na1","waltz_na2","waltz_na3","waltz_na4","waltz_overture","waltz_finale","forte_eclipse"],
          "requiresState": "eclipse_phantom",
          "duration": 8,
          "defaultActive": false
        }
      ]
    }
  ],
  "modes": null
});
