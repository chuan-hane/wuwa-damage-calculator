"use strict";

window.WUWA_SETTLEMENT = (() => {
  function create({ state, ch, wp, echoStats, weaponBuffs, sonataBuffs, esc, targetContext, targetGameplay }) {
    const {
      SEC_ZONE, skillMultValue, skillValueAtLevel, num, zeros, EFFECT_DEFS, EFFECT_ORDER, effectKeyOf, buffToggleKey,
    } = window.WUWA_RULES;
    const L = window.WUWA_LANGUAGES;
    const resolveTarget = (damageElement, damageContext) => targetContext
      ? targetContext(damageElement, damageContext)
      : {
          enemyLevel: state.enemy.enemyLevel,
          resistance: state.enemy.res,
          resistances: Object.fromEntries(window.WUWA_RULES.ELEMENTS.map((element) => [element, state.enemy.res])),
          damageElement,
        };
    const resolveGameplay = (context, outputIdx = state.outputIdx) => targetGameplay
      ? targetGameplay(context, buffRecipientKey(outputIdx))
      : { sources: {} };

    const pushUniq = (arr, v) => { if (v && !arr.includes(v)) arr.push(v); };
    const asList = (v) => Array.isArray(v) ? v : (v ? [v] : []);
    const EFFECT_DEEPEN_ZONES = new Set(["amplify", "vulnerability"]);
    const EFFECT_DEFENSE_ZONES = new Set(["resShred", "defShred", "defIgnore"]);
    const EFFECT_SKILL_ZONES = new Set(["amplify", "vulnerability", "finalDmg", "skillMultBonus", ...EFFECT_DEFENSE_ZONES]);
    const statConversionPath = new Set();
    const HARMONY_RESPONSE_DAMAGE_TYPES = new Set(["tuneBreak", "tuneBreakDmg", "offTune", "offTuneDmg", "hackDmg", "tuneRupture", "tuneRuptureDmg", "tuneConcord", "tuneConcordDmg"]);
    const HARMONY_RESPONSE_IGNORED_ZONES = new Set(["attackPercent", "attackFlat", "hpPercent", "defensePercent", "critRate", "critDamage", "damageBonus", "typeBonus"]);
    const HARMONY_RESPONSE_EXPLICIT_ZONES = new Set(["skillMultBonus", "amplify", "vulnerability", "finalDmg"]);
    const HARMONY_RESPONSE_DEFENSE_ZONES = new Set(["resShred", "defShred", "defIgnore"]);
    const STATE_SKILL_FILTER_KINDS = new Set(["mode", "form", "phase"]);
    const OFFSET_STATE_KINDS = new Set(["target"]);
    const OFFSET_STATE_RE = /偏移|恒谐.*干涉|干涉.*恒谐|震谐.*干涉|干涉.*震谐|集谐.*干涉|干涉.*集谐|骇破.*干涉|干涉.*骇破|谐度.*干涉|干涉.*谐度|Off-?Tune|Interference|Interfered|Shifting|Hack|Tune Strain|Tune Rupture|Tune Concord|Offset/i;
    const TUNE_BREAK_LEVEL_RATE = 1600;
    const EFFECT_EVENT_BY_KEY = {
      fusion: "applyFusionBurst",
      electro: "applyElectroFlare",
      frost: "applyGlacioChafe",
      lightNoise: "applySpectroFrazzle",
      windErosion: "applyAeroErosion",
      havocBane: "applyHavocBane",
    };

    function slotBuffs(slot) {
      const c = ch(slot.char);
      if (!c) return [];
      const own = (c.buffs || []).map((b) => ({ ...b, provider: "技能树" }));
      const chain = (c.chain || []).flatMap((node) =>
        (node.buffs || []).map((b) => ({ ...b, seq: node.seq, source: `链${node.seq}·${node.name}`, desc: b.desc || node.desc, provider: "共鸣链" }))
      );
      const weapon = weaponBuffs(slot.weapon, slot.rank).map((b) => ({ ...b, provider: "武器" }));
      const sonata = sonataBuffs(slot).map((b) => ({ ...b, provider: "声骸" }));
      return [...own, ...chain, ...weapon, ...sonata].filter((buff) => buffCompatibleWithSelectedCombatStateFilters(slot, buff));
    }

    function buffSourcePart(slot, buff, value, extra = {}) {
      return {
        charId: slot.char,
        provider: buff.provider || "",
        source: buff.source || "",
        label: buff.label || "",
        zone: buff.zone || "",
        type: buff.type,
        damageType: buff.damageType,
        effect: buff.effect,
        value,
        suffix: buff.zone === "attackFlat" ? "" : "%",
        signed: true,
        ...extra,
      };
    }

    function addBuffSource(sources, key, slot, buff, value, extra = {}) {
      if (!sources[key]) sources[key] = [];
      sources[key].push(buffSourcePart(slot, buff, value, extra));
    }

    function mergeAggregate(target, extra) {
      Object.entries(extra || {}).forEach(([key, value]) => {
        if (key === "sources" || typeof value !== "number" || typeof target[key] !== "number") return;
        target[key] += value;
      });
      Object.entries(extra?.sources || {}).forEach(([key, parts]) => {
        target.sources[key] = [...(target.sources[key] || []), ...asList(parts)];
      });
      return target;
    }

    function skillUnlocked(slot, sk) {
      if (!sk) return true;
      if (sk.seq && num(slot.seq) < num(sk.seq)) return false;
      if (sk.maxSeq != null && num(slot.seq) > num(sk.maxSeq)) return false;
      return true;
    }

    function manuallySelectedStateReady(slot, stateName) {
      const def = combatStateDefFor(slot, stateName);
      if (def) return stateValueMatches(configuredCombatStateValue(slot, def), stateName, def);
      return slot.toggles[stateKey(stateName)] === true;
    }

    function manualStateRequirementReady(slot, requirement) {
      const states = asList(requirement);
      return !states.length || states.some((stateName) => manuallySelectedStateReady(slot, stateName));
    }

    function manualAllStateRequirementsReady(slot, requirement) {
      const states = asList(requirement);
      return !states.length || states.every((stateName) => manuallySelectedStateReady(slot, stateName));
    }

    function skillMatchesSelectedCombatStates(slot, sk) {
      if (!manualStateRequirementReady(slot, sk?.requiresState)) return false;
      if (!manualAllStateRequirementsReady(slot, sk?.requiresAllStates)) return false;
      if (asList(sk?.excludesState).some((stateName) => manuallySelectedStateReady(slot, stateName))) return false;
      return asList(sk?.impliedStates).every((stateName) => {
        const def = combatStateDefFor(slot, stateName);
        if (!def) return true;
        const choice = configuredCombatStateValue(slot, def);
        if (combatStateFiltersSkills(def)) return !!choice && stateValueMatches(choice, stateName, def);
        return !choice || stateValueMatches(choice, stateName, def);
      });
    }

    function skillMatchesCurrentStateChoice(slot, sk) {
      return [...asList(sk?.requiresState), ...asList(sk?.impliedStates)].some((stateName) => manuallySelectedStateReady(slot, stateName));
    }

    function stateCompatibleSkills(slot) {
      const c = ch(slot.char);
      if (!c) return [];
      return (c.skills || []).filter((sk) => skillUnlocked(slot, sk) && skillMatchesSelectedCombatStates(slot, sk));
    }

    function fallbackSkillInState(sk, skills) {
      if (!sk?.fallbackSkillId) return null;
      return skills.find((item) => skillIdMatches(item, sk.fallbackSkillId)) || null;
    }

    function visibleFallbackSkill(slot, sk, skills, seen = new Set()) {
      if (!sk?.fallbackSkillId || seen.has(sk.id)) return null;
      if (skillResourceReady(slot, sk) && skillMatchesSelectedCombatStates(slot, sk)) return null;
      const fallback = fallbackSkillInState(sk, skills);
      if (!fallback) return null;
      return visibleFallbackSkill(slot, fallback, skills, new Set([...seen, sk.id])) || fallback;
    }

    function readyReplacementSkill(slot, sk, skills) {
      return skills.find((item) => {
        if (!item.fallbackSkillId || !skillResourceReady(slot, item)) return false;
        return skillIdMatches(sk, item.fallbackSkillId);
      }) || null;
    }

    function skillHiddenByResource(slot, sk, skills) {
      if (visibleFallbackSkill(slot, sk, skills)) return true;
      return !!readyReplacementSkill(slot, sk, skills);
    }

    function availableSkills(slot) {
      const skills = stateCompatibleSkills(slot);
      return skills.filter((sk) => !skillHiddenByResource(slot, sk, skills));
    }

    function selectedSkill(slot) {
      const c = ch(slot.char);
      if (!c) return null;
      const skills = availableSkills(slot);
      const stateSkills = stateCompatibleSkills(slot);
      const defaultSkillId = defaultSkillIdForSlot(slot, c);
      const rawSelected = skillById(slot, slot.skill);
      const selectedReplacement = rawSelected && readyReplacementSkill(slot, rawSelected, stateSkills);
      const selectedFallback = rawSelected && visibleFallbackSkill(slot, rawSelected, stateSkills);
      return skills.find((s) => skillIdMatches(s, slot.skill))
        || (selectedReplacement && skills.includes(selectedReplacement) ? selectedReplacement : null)
        || (selectedFallback && skills.includes(selectedFallback) ? selectedFallback : null)
        || skills.find((s) => skillIdMatches(s, defaultSkillId))
        || skills.find((s) => skillMatchesCurrentStateChoice(slot, s))
        || skills[0]
        || null;
    }

    function defaultSkillIdForSlot(slot, c) {
      let id = c.defaultSkillId;
      asList(c.defaultSkillIdBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) id = rule.id;
      });
      return id;
    }

    const resourceKey = (label) => "res_" + label;

    function manualResourceReady(slot, item) {
      const id = typeof item === "string" ? item : item?.requiresResource || item?.id;
      const labels = typeof item === "string" ? [] : [item?.requiresResourceLabel, item?.resourceLabel, item?.label];
      const explicit = [id, ...labels].filter(Boolean)
        .map((key) => slot.toggles[resourceKey(key)])
        .find((value) => typeof value === "boolean");
      if (explicit != null) return explicit;
      return typeof item === "object" ? item.defaultResourceActive !== false : true;
    }

    function characterResourceDefs(slot) {
      return asList(ch(slot.char)?.resources);
    }

    function characterResourceDef(slot, idOrLabel) {
      return characterResourceDefs(slot).find((resource) => resource.id === idOrLabel || resource.label === idOrLabel) || null;
    }

    function unisonResponder(slot) {
      const config = ch(slot?.char)?.unison;
      return !!config && manualStateRequirementReady(slot, config.requiresState);
    }

    function unisonReceiverReady(slot) {
      if (!unisonResponder(slot)) return false;
      const config = ch(slot.char).unison;
      const clearedBy = config.boonClearedByBuff;
      if (!clearedBy || slot.toggles[clearedBy] !== true) return true;
      const buff = slotBuffs(slot).find((item) => item.id === clearedBy);
      const action = stateCompatibleSkills(slot).find((sk) => skillIdMatches(sk, slot.skill));
      return skillRefsMatch(action, buff?.clearedBySkills);
    }

    function unisonBoonCap() {
      const providers = new Map();
      state.slots.filter(unisonResponder).forEach((slot) => {
        const config = ch(slot.char).unison;
        let bonus = num(config.capBonus);
        let contribution = 1 + num(config.bonusContribution);
        asList(config.capBonusBySeq).forEach((rule) => { if (num(slot.seq) >= num(rule.seq)) bonus += num(rule.value); });
        asList(config.bonusContributionBySeq).forEach((rule) => { if (num(slot.seq) >= num(rule.seq)) contribution += num(rule.value); });
        const previous = providers.get(slot.char);
        providers.set(slot.char, { bonus: Math.max(bonus, previous?.bonus || 0), contribution: Math.max(contribution, previous?.contribution || 0) });
      });
      const totals = [...providers.values()].reduce((sum, item) => ({ bonus: sum.bonus + item.bonus, contribution: sum.contribution + item.contribution }), { bonus: 0, contribution: 0 });
      return Math.min(2 + totals.bonus, totals.contribution);
    }

    function characterResourceCap(slot, resource) {
      if (resource.shared === "unison") return unisonReceiverReady(slot) ? unisonBoonCap() : 0;
      let cap = num(resource.max ?? resource.cap ?? 0);
      asList(resource.maxBySeq || resource.capBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) cap = num(rule.max ?? rule.cap);
      });
      asList(resource.maxByState || resource.capByState).forEach((rule) => {
        if (stateRequirementReady(slot, rule.state || rule.requiresState)) cap = num(rule.max ?? rule.cap);
      });
      return cap;
    }

    function characterResourceMin(resource) {
      return num(resource.min ?? 0);
    }

    function characterResourceDefault(slot, resource) {
      const cap = characterResourceCap(slot, resource);
      const min = characterResourceMin(resource);
      const raw = resource.defaultValue ?? resource.default;
      if (raw === "max") return cap;
      if (raw == null) return min;
      return Math.min(Math.max(num(raw), min), cap);
    }

    function characterResourceRawValue(slot, resource) {
      const cap = characterResourceCap(slot, resource);
      const min = characterResourceMin(resource);
      const raw = slot.resources?.[resource.id];
      const value = raw == null ? characterResourceDefault(slot, resource) : num(raw);
      return Math.min(Math.max(value, min), cap);
    }

    function characterResourceGroupMax(slot, resource) {
      if (!resource?.group) return null;
      let max = num(resource.groupMax ?? resource.sharedMax ?? resource.max);
      asList(resource.groupMaxByResource).forEach((rule) => {
        const source = characterResourceDef(slot, rule.id || rule.resource);
        if (!source) return;
        const value = characterResourceRawValue(slot, source);
        if (rule.min != null && value < num(rule.min)) return;
        if (rule.maxExclusive != null && value >= num(rule.maxExclusive)) return;
        max = num(rule.groupMax ?? rule.max ?? rule.value, max);
      });
      return max;
    }

    function normalizedCharacterResourceValues(slot) {
      const remaining = {};
      const values = {};
      characterResourceDefs(slot).forEach((resource) => {
        const raw = characterResourceRawValue(slot, resource);
        if (!resource.group) {
          values[resource.id] = raw;
          return;
        }
        if (remaining[resource.group] == null) remaining[resource.group] = characterResourceGroupMax(slot, resource);
        const value = Math.min(raw, Math.max(0, remaining[resource.group]));
        values[resource.id] = value;
        remaining[resource.group] -= value;
      });
      return values;
    }

    function characterResourceValue(slot, idOrLabel) {
      const resource = characterResourceDef(slot, idOrLabel);
      if (!resource) return null;
      return normalizedCharacterResourceValues(slot)[resource.id];
    }

    function setCharacterResourceValue(slot, id, value) {
      const resource = characterResourceDef(slot, id);
      if (!resource) return;
      const bounded = Math.min(Math.max(num(value), characterResourceMin(resource)), characterResourceCap(slot, resource));
      const receivers = resource.shared === "unison" ? state.slots : [slot];
      receivers.forEach((receiver) => {
        const own = characterResourceDef(receiver, id);
        if (!own) return;
        receiver.resources = receiver.resources || {};
        const cap = characterResourceCap(receiver, own);
        receiver.resources[id] = Math.min(bounded, cap);
        if (own.activateStateAtCap && receiver.resources[id] === cap) activateSingleStateRequirement(receiver, own.activateStateAtCap);
        for (const def of combatStateDefs(receiver)) {
          const option = combatStateOptionForValue(def, combatStateStoredValue(receiver, def));
          if (option?.requiresResourceAtLeast?.id !== id || stateOptionReady(receiver, option)) continue;
          setCombatStateChoice(receiver, def.id, combatStateDefaultValue(def));
        }
      });
    }

    function characterResourceControlMax(slot, resource, values) {
      const cap = characterResourceCap(slot, resource);
      if (!resource.group) return cap;
      const groupUsedByOthers = characterResourceDefs(slot)
        .filter((other) => other.group === resource.group && other.id !== resource.id)
        .reduce((total, other) => total + num(values[other.id]), 0);
      return Math.min(cap, Math.max(characterResourceMin(resource), characterResourceGroupMax(slot, resource) - groupUsedByOthers));
    }

    function resourceRequirementValue(slot, resource, req) {
      if (req?.fractionOfCap != null) return characterResourceCap(slot, resource) * num(req.fractionOfCap);
      return num(req?.value);
    }

    function resourceAlternateStateReady(slot, stateName) {
      const def = combatStateDefFor(slot, stateName);
      if (def) return stateValueMatches(configuredCombatStateValue(slot, def), stateName, def);
      return slot.toggles[stateKey(stateName)] === true;
    }

    function resourceRequirementReady(slot, req, candidate = null) {
      if (asList(req?.alternateStates).some((stateName) => resourceAlternateStateReady(slot, stateName))) return true;
      if (candidate && asList(req?.alternateEvents).some((event) => asList(ch(slot.char)?.skillEvents).some((rule) => (rule.event || rule.name || rule.value) === event && skillEventNameForSlot(slot, candidate, rule) === event))) return true;
      const resource = characterResourceDef(slot, req?.id || req?.label);
      if (!resource) return false;
      return characterResourceValue(slot, resource.id) >= resourceRequirementValue(slot, resource, req);
    }

    function resourceBelowRequirementReady(slot, req) {
      const resource = characterResourceDef(slot, req?.id || req?.label);
      if (!resource) return false;
      return characterResourceValue(slot, resource.id) < resourceRequirementValue(slot, resource, req);
    }

    function buffResourceHolder(slot, target, outputIdx, id) {
      const output = state.slots[outputIdx];
      if (target === "output") return output;
      if (target !== "team") return slot;
      // Another team member can still hold the shared stacks after the output loses them.
      return state.slots.reduce((holder, member) => {
        return num(characterResourceValue(member, id)) > num(characterResourceValue(holder, id)) ? member : holder;
      }, output);
    }

    function buffResourceGateReason(slot, buff, outputIdx) {
      const req = buff.requiresResourceAtLeast;
      const receiver = buffResourceHolder(slot, req?.target, outputIdx, req?.id || req?.label);
      if (req && !resourceRequirementReady(receiver, req)) {
        const resource = characterResourceDef(receiver, req.id || req.label);
        const label = resource?.label || req.label || req.id;
        const threshold = resource ? resourceRequirementValue(receiver, resource, req) : num(req.value);
        return `需${label}达到${threshold}`;
      }
      const below = buff.requiresResourceBelow;
      if (!below || resourceBelowRequirementReady(slot, below)) return null;
      const resource = characterResourceDef(slot, below.id || below.label);
      const label = resource?.label || below.label || below.id;
      const threshold = resource ? resourceRequirementValue(slot, resource, below) : num(below.value);
      return `需${label}低于${threshold}`;
    }

    function characterResourceControlsForSlot(slot) {
      const values = normalizedCharacterResourceValues(slot);
      return characterResourceDefs(slot).filter((resource) => resource.shared !== "unison" || unisonReceiverReady(slot)).map((resource) => ({
        kind: "value",
        id: resource.id,
        label: resource.label,
        min: characterResourceMin(resource),
        max: characterResourceControlMax(slot, resource, values),
        value: values[resource.id],
      }));
    }

    function skillResourceReady(slot, sk) {
      if (!sk) return true;
      if (sk.requiresUnison && !unisonReceiverReady(slot)) return false;
      if (sk.requiresResourceBelow && !resourceBelowRequirementReady(slot, sk.requiresResourceBelow)) return false;
      if (sk.requiresResourceSumAtLeast) {
        const req = sk.requiresResourceSumAtLeast;
        const total = asList(req.ids || req.resources).reduce((sum, id) => sum + num(characterResourceValue(slot, id)), 0);
        return total >= num(req.value);
      }
      const allResourceReqs = asList(sk.requiresAllResourcesAtLeast);
      if (allResourceReqs.length) {
        return allResourceReqs.every((req) => resourceRequirementReady(slot, req, sk));
      }
      if (sk.requiresResourceFull) {
        const resource = characterResourceDef(slot, sk.requiresResourceFull);
        if (!resource) return false;
        return characterResourceValue(slot, resource.id) >= characterResourceCap(slot, resource);
      }
      if (sk.requiresResourceAtLeast) {
        return resourceRequirementReady(slot, sk.requiresResourceAtLeast, sk);
      }
      const resource = characterResourceDef(slot, sk.requiresResource);
      if (resource) return characterResourceValue(slot, resource.id) > characterResourceMin(resource);
      return !sk.requiresResource || manualResourceReady(slot, sk);
    }

    function skillById(slot, id) {
      const c = ch(slot.char);
      return asList(c?.skills).find((s) => skillUnlocked(slot, s) && skillIdMatches(s, id)) || null;
    }

    function skillIdMatches(sk, id) {
      return !!sk && !!id && (sk.id === id || asList(sk.legacyIds).includes(id));
    }

    function skillRefMatches(sk, ref) {
      return !!sk && !!ref && (skillIdMatches(sk, ref) || sk.name === ref);
    }

    function skillRefsMatch(sk, refs) {
      return !!sk && asList(refs).some((ref) => skillRefMatches(sk, ref));
    }

    function skillRefLabel(slot, ref) {
      const c = ch(slot.char);
      const sk = asList(c?.skills).find((item) => skillRefMatches(item, ref));
      return sk ? L.skillName(sk) : L.text(ref);
    }

    function skillRefsLabel(slot, refs) {
      return asList(refs).map((ref) => skillRefLabel(slot, ref)).join("/");
    }

    function manualResourceLabel(item) {
      return item?.requiresResourceLabel || item?.resourceLabel || item?.requiresResource || item?.id || "";
    }

    function resourceControlsForSlot(slot) {
      const controls = characterResourceControlsForSlot(slot);
      const seen = new Set();
      const add = (item) => {
        const id = item?.requiresResource || item?.id;
        const label = manualResourceLabel(item);
        if (!id || seen.has(id)) return;
        if (characterResourceDef(slot, id)) return;
        seen.add(id);
        controls.push({ kind: "manual", id, label: label || id, ready: manualResourceReady(slot, item) });
      };
      const skills = stateCompatibleSkills(slot);
      skills.forEach((sk) => {
        if (!sk.requiresResourceFull && !sk.requiresResourceAtLeast && !sk.requiresAllResourcesAtLeast && !sk.requiresResourceSumAtLeast && sk.requiresResource && fallbackSkillInState(sk, skills)) add(sk);
      });
      const selected = selectedSkill(slot);
      if (selected?.requiresResource && !selected.requiresResourceFull && !selected.requiresResourceAtLeast && !selected.requiresAllResourcesAtLeast && !selected.requiresResourceSumAtLeast) add(selected);
      asList(ch(slot.char)?.skillEvents).forEach((event) => {
        if (!event.requiresResource) return;
        if (event.skills && !skills.some((sk) => skillRefsMatch(sk, event.skills))) return;
        if (!manualStateRequirementReady(slot, event.requiresState)) return;
        add(event);
      });
      return controls;
    }

    function resolveSkillResource(slot, sk, seen = new Set()) {
      if (!sk || skillResourceReady(slot, sk)) return sk;
      if (!sk.fallbackSkillId || seen.has(sk.id)) return null;
      return resolveSkillResource(slot, skillById(slot, sk.fallbackSkillId), new Set([...seen, sk.id]));
    }

    function resolvedSkill(slot) {
      return resolveSkillResource(slot, selectedSkill(slot));
    }

    const stateKey = (label) => "state_" + label;
    const stateChoiceKey = (label) => "stateChoice_" + label;
    const CATEGORY_EVENT = {
      basicAttack: "castBasicAttack",
      resonanceSkill: "castResonanceSkill",
      resonanceLiberation: "castResonanceLiberation",
      forteCircuit: "castForteCircuit",
      introSkill: "castIntroSkill",
      outroSkill: "castOutroSkill",
      echoSkill: "castEchoSkill",
      resonanceChain: "castResonanceChain",
    };
    const EVENT_ALIAS = {
      introEntry: "introEntry", "变奏入场": "introEntry", "角色登场": "introEntry",
      castBasicAttack: "castBasicAttack", "施放普攻": "castBasicAttack", "施放常态攻击": "castBasicAttack",
      castResonanceSkill: "castResonanceSkill", "施放共鸣技能": "castResonanceSkill",
      castResonanceLiberation: "castResonanceLiberation", "施放共鸣解放": "castResonanceLiberation",
      castForteCircuit: "castForteCircuit", "施放共鸣回路": "castForteCircuit",
      castIntroSkill: "castIntroSkill", "施放变奏技能": "castIntroSkill",
      castOutroSkill: "castOutroSkill", "施放延奏技能": "castOutroSkill",
      castEchoSkill: "castEchoSkill", "施放声骸技能": "castEchoSkill",
      castResonanceChain: "castResonanceChain", "施放共鸣链": "castResonanceChain",
      shield: "shield", 护盾: "shield", 获得护盾: "shield",
      heal: "heal", 治疗: "heal",
      consumeConcerto: "consumeConcerto", 消耗协奏能量: "consumeConcerto",
      applyAeroErosion: "applyAeroErosion", 附加风蚀效应: "applyAeroErosion",
      applySpectroFrazzle: "applySpectroFrazzle", 附加光噪效应: "applySpectroFrazzle",
      applyGlacioChafe: "applyGlacioChafe", 附加霜渐效应: "applyGlacioChafe",
      applyElectroFlare: "applyElectroFlare", 附加电磁效应: "applyElectroFlare",
      applyFusionBurst: "applyFusionBurst", 附加聚爆效应: "applyFusionBurst",
      applyHavocBane: "applyHavocBane", 附加虚湮效应: "applyHavocBane",
      applyPhotochromicFlux: "applyPhotochromicFlux", 附加光致变染: "applyPhotochromicFlux",
      applyObservationMark: "applyObservationMark", 附加观测标记: "applyObservationMark",
      enterReincarnation: "enterReincarnation", 进入重世状态: "enterReincarnation",
      gainLesserYang: "gainLesserYang", 获得少阳: "gainLesserYang",
    };
    const CATEGORY_LEGACY_KEYS = {
      basicAttack: ["常态攻击"],
      resonanceSkill: ["共鸣技能"],
      resonanceLiberation: ["共鸣解放"],
      forteCircuit: ["共鸣回路"],
      introSkill: ["变奏技能"],
      outroSkill: ["延奏技能"],
      echoSkill: ["声骸技能"],
      resonanceChain: ["共鸣链"],
    };

    function skillLevelFor(slot, category) {
      if (!category) return 10;
      const levels = slot.skillLevels || {};
      if (levels[category] != null) return levels[category];
      const legacy = (CATEGORY_LEGACY_KEYS[category] || []).find((key) => levels[key] != null);
      return legacy ? levels[legacy] : 10;
    }

    function skillLevelCategory(sk) {
      return sk?.levelCategory || sk?.category || "";
    }

    function skillLevelForSkill(slot, sk) {
      return sk?.fixedLevel ? 10 : skillLevelFor(slot, skillLevelCategory(sk));
    }

    function eventKeyOf(eventName) {
      return EVENT_ALIAS[eventName] || eventName;
    }

    function pushEvent(arr, eventName) {
      pushUniq(arr, eventKeyOf(eventName));
    }

    function isIntroSkill(sk) {
      return !!sk && (sk.category === "introSkill" || sk.damageType === "introSkill");
    }

    function actionEventsForSlot(slot, sk = resolvedSkill(slot)) {
      const c = ch(slot.char);
      const events = [];
      asList(c.skillEvents).forEach((eventDef) => pushEvent(events, skillEventNameForSlot(slot, sk, eventDef)));
      asList(sk?.triggerEvents).forEach((eventName) => pushEvent(events, eventName));
      if (sk?.category && !sk.triggeredDamage) pushEvent(events, CATEGORY_EVENT[sk.category] || ("cast:" + sk.category));
      if (isIntroSkill(sk)) {
        ["introEntry", "castIntroSkill"].forEach((eventName) => pushEvent(events, eventName));
      }
      return events;
    }

    function skillEventNameForSlot(slot, sk, eventDef) {
      if (typeof eventDef === "string") return eventDef;
      if (!eventDef || typeof eventDef !== "object") return null;
      if (eventDef.seq && num(slot.seq) < num(eventDef.seq)) return null;
      if (eventDef.requiresUnison && !unisonReceiverReady(slot)) return null;
      if (eventDef.skills && !skillRefsMatch(sk, eventDef.skills)) return null;
      if (eventDef.damageTypes && !asList(eventDef.damageTypes).some((type) => damageTypesForSkill(sk).includes(type))) return null;
      if (!stateRequirementReady(slot, eventDef.requiresState)) return null;
      if (!allStateRequirementsReady(slot, eventDef.requiresAllStates)) return null;
      if (eventDef.requiresResourceAtLeast && !resourceRequirementReady(slot, eventDef.requiresResourceAtLeast)) return null;
      if (eventDef.requiresResource && !manualResourceReady(slot, eventDef)) return null;
      return eventDef.event || eventDef.name || eventDef.value || null;
    }

    function currentActionEffectStacks(effectKey, outputIdx = state.outputIdx, cap = null) {
      const key = effectKeyOf(effectKey);
      const expectedEvent = EFFECT_EVENT_BY_KEY[key];
      const slot = state.slots[outputIdx];
      const c = ch(slot?.char);
      const sk = slot && resolvedSkill(slot);
      if (!expectedEvent || !c || !sk) return null;
      let total = 0;
      let matched = false;
      let setToCap = false;
      asList(c.skillEvents).forEach((eventDef) => {
        if (!eventDef || typeof eventDef !== "object") return;
        if (skillEventNameForSlot(slot, sk, eventDef) !== expectedEvent) return;
        matched = true;
        if (eventDef.stacks === "max") {
          setToCap = true;
          return;
        }
        const stacks = num(eventDef.stacks, NaN);
        if (Number.isFinite(stacks)) total += stacks;
      });
      if (!matched) return null;
      return setToCap && cap != null ? cap : total;
    }

    function skillImpliesState(slot, stateName) {
      const implied = asList(resolvedSkill(slot)?.impliedStates);
      return implied.some((s) => {
        const def = combatStateDefFor(slot, stateName);
        return def ? stateValueMatches(s, stateName, def) : s === stateName;
      });
    }

    function combatStateDefs(slot) {
      return asList(ch(slot.char).combatStates);
    }

    function combatStateFiltersSkills(def) {
      return !!def && (def.filterSkills === true || def.skillFilter === true || STATE_SKILL_FILTER_KINDS.has(def.kind));
    }

    function combatStateDefaultValue(def) {
      const options = asList(def?.options);
      if (def?.defaultValue != null) return def.defaultValue;
      if (def?.required) return (options[0] && options[0].value) || "";
      return "";
    }

    function stateOptionReady(slot, option) {
      return !option?.requiresResourceAtLeast || resourceRequirementReady(slot, option.requiresResourceAtLeast);
    }

    function configuredCombatStateValue(slot, def) {
      const stored = combatStateStoredValue(slot, def);
      const value = normalizeCombatStateStoredValue(stored, def);
      return value && stateOptionReady(slot, combatStateOptionForValue(def, value)) ? value : combatStateDefaultValue(def);
    }

    function setCombatStateChoice(slot, id, value) {
      const def = combatStateDefFor(slot, id);
      if (!def || !stateOptionReady(slot, combatStateOptionForValue(def, value))) return;
      const reset = def.resetOnChange;
      if (reset && configuredCombatStateValue(slot, def) !== value) resetStateEffects(slot, reset);
      slot.toggles[stateChoiceKey(def.id)] = value;
    }

    function resetStateEffects(slot, reset) {
      const c = ch(slot.char);
      const buffs = [...asList(c.buffs), ...asList(c.chain).flatMap((node) => asList(node.buffs))];
      for (const buff of buffs) {
        if (!reset.buffs.includes(buff.id)) continue;
        delete slot.toggles[buffToggleKey(buff)];
        delete slot.toggles[buffStackStorageKey(buff)];
      }
      for (const id of asList(reset.resources)) slot.resources[id] = 0;
      for (const id of asList(reset.manualResources)) delete slot.toggles[resourceKey(id)];
      for (const id of asList(reset.states)) delete slot.toggles[stateChoiceKey(id)];
    }

    function combatStateStoredValue(slot, def) {
      const toggles = slot?.toggles || {};
      return toggles[stateChoiceKey(def.id)] ?? toggles[stateChoiceKey(def.label)] ?? toggles[stateChoiceKey(def.idLabel)];
    }

    function normalizeCombatStateStoredValue(value, def) {
      if (!value) return "";
      const opt = asList(def.options).find((item) =>
        value === item.value || value === item.label || value === item.valueLabel || value === item.title
      );
      if (opt) return opt.value;
      if (value === def.id || value === def.label || value === def.idLabel) return def.id;
      return value;
    }

    function combatStateDefAvailable(slot, def) {
      if (def.seq && num(slot.seq) < num(def.seq)) return false;
      return manualStateRequirementReady(slot, def.requiresState) && manualAllStateRequirementsReady(slot, def.requiresAllStates);
    }

    function combatStateDefFor(slot, stateName) {
      return combatStateDefs(slot).find((def) => {
        if (def.id === stateName) return true;
        return asList(def.options).some((opt) => opt.value === stateName);
      }) || null;
    }

    function impliedCombatStateValue(slot, def) {
      const implied = asList(resolvedSkill(slot)?.impliedStates);
      return implied.find((stateName) => stateValueBelongsToDef(stateName, def)) || "";
    }

    function selectedCombatStateValue(slot, def) {
      if (combatStateFiltersSkills(def)) return configuredCombatStateValue(slot, def);
      return impliedCombatStateValue(slot, def) || configuredCombatStateValue(slot, def);
    }

    function stateValueMatches(value, stateName, def) {
      if (!value) return false;
      if (stateName === def.id) return stateValueBelongsToDef(value, def);
      return value === stateName;
    }

    function stateValueBelongsToDef(value, def) {
      return value === def.id || asList(def.options).some((opt) => opt.value === value);
    }

    function combatStateOptionForValue(def, value) {
      return asList(def?.options).find((opt) => opt.value === value) || null;
    }

    function combatStateReady(slot, stateName) {
      const def = combatStateDefFor(slot, stateName);
      if (def) return stateValueMatches(selectedCombatStateValue(slot, def), stateName, def);
      return skillImpliesState(slot, stateName) || slot.toggles[stateKey(stateName)] === true;
    }

    function stateRequirementCompatibleWithSelectedFilters(slot, requirement, mode) {
      const states = asList(requirement);
      if (!states.length) return true;
      const matches = states.map((stateName) => {
        const def = combatStateDefFor(slot, stateName);
        if (!combatStateFiltersSkills(def)) return true;
        const choice = configuredCombatStateValue(slot, def);
        return !choice || stateValueMatches(choice, stateName, def);
      });
      return mode === "all" ? matches.every(Boolean) : matches.some(Boolean);
    }

    function buffCompatibleWithSelectedCombatStateFilters(slot, buff) {
      // A previous hit must be possible in this mode. The player still confirms its timing.
      if (buff.requiresSourceEvents && !asList(ch(slot.char)?.skillEvents).some((rule) =>
        buff.requiresSourceEvents.includes(rule.event) && manualStateRequirementReady(slot, rule.requiresState)
      )) return false;
      if (!stateRequirementCompatibleWithSelectedFilters(slot, buff.requiresState, "any")) return false;
      return stateRequirementCompatibleWithSelectedFilters(slot, buff.requiresAllStates, "all");
    }

    function stateLabel(slot, stateName) {
      const def = combatStateDefFor(slot, stateName);
      if (!def) return L.text(stateName);
      const opt = combatStateOptionForValue(def, stateName);
      if (opt) return L.combatOptionLabel(opt);
      return L.combatStateLabel(def);
    }

    function stateRequirementReady(slot, requirement) {
      const states = asList(requirement);
      return !states.length || states.some((stateName) => combatStateReady(slot, stateName));
    }

    function allStateRequirementsReady(slot, requirement) {
      const states = asList(requirement);
      return !states.length || states.every((stateName) => combatStateReady(slot, stateName));
    }

    function buffStateRequirementsReady(slot, buff) {
      return stateRequirementReady(slot, buff.requiresState) && allStateRequirementsReady(slot, buff.requiresAllStates);
    }

    function stateRequirementLabel(requirement) {
      return asList(requirement).map((stateName) => stateLabel(state.slots[state.outputIdx], stateName)).join("/");
    }

    function allStateRequirementLabel(requirement) {
      return asList(requirement).map((stateName) => stateLabel(state.slots[state.outputIdx], stateName)).join(" + ");
    }

    function buffStateRequirementLabelForSlot(slot, buff) {
      const labels = [];
      if (buff.requiresState) labels.push(asList(buff.requiresState).map((stateName) => stateLabel(slot, stateName)).join("/"));
      if (buff.requiresAllStates) labels.push(asList(buff.requiresAllStates).map((stateName) => stateLabel(slot, stateName)).join(" + "));
      return labels.join(" + ");
    }

    function buffStateRequirementLabel(buff) {
      return buffStateRequirementLabelForSlot(state.slots[state.outputIdx], buff);
    }

    function activateSingleStateRequirement(slot, stateName) {
      if (!stateName) return;
      const def = combatStateDefFor(slot, stateName);
      if (!def) {
        slot.toggles[stateKey(stateName)] = true;
        return;
      }
      const options = asList(def.options);
      const value = stateName === def.id ? (options[0] && options[0].value) || def.id : stateName;
      setCombatStateChoice(slot, def.id, value);
    }

    function activateStateRequirement(slot, requirement) {
      if (stateRequirementReady(slot, requirement)) return;
      activateSingleStateRequirement(slot, asList(requirement)[0]);
    }

    function activateAllStateRequirements(slot, requirement) {
      asList(requirement).forEach((stateName) => {
        if (!combatStateReady(slot, stateName)) activateSingleStateRequirement(slot, stateName);
      });
    }

    function activateBuffStateRequirements(slot, buff) {
      activateStateRequirement(slot, buff.requiresState);
      activateAllStateRequirements(slot, buff.requiresAllStates);
    }

    function requiredStatesForSlot(slot) {
      const names = [];
      slotBuffs(slot).forEach((buff) => {
        if (buff.seq && slot.seq < buff.seq) return;
        asList(buff.requiresState).forEach((name) => { if (!names.includes(name)) names.push(name); });
        asList(buff.requiresAllStates).forEach((name) => { if (!names.includes(name)) names.push(name); });
      });
      return names;
    }

    function stateControlsHTML(slot, idx) {
      const used = new Set();
      const visibleStateDef = (def) => combatStateDefAvailable(slot, def) && !offsetStateControlDef(def);
      const knownStates = combatStateDefs(slot).filter(visibleStateDef).map((def) => {
        used.add(def.id);
        return combatStateSelectHTML(slot, idx, def);
      }).join("");
      const legacyStates = requiredStatesForSlot(slot).map((stateName) => {
        const def = combatStateDefFor(slot, stateName);
        if (!def) return legacyStateToggleHTML(slot, idx, stateName);
        if (!visibleStateDef(def)) return "";
        if (used.has(def.id)) return "";
        used.add(def.id);
        return combatStateSelectHTML(slot, idx, def);
      }).join("");
      return knownStates + legacyStates;
    }

    function offsetStateControlDef(def) {
      if (!def || !OFFSET_STATE_KINDS.has(def.kind)) return false;
      return asList(def.options).some((opt) => OFFSET_STATE_RE.test(offsetStateOptionText(def, opt)));
    }

    function offsetStateOptionText(def, opt) {
      return [def.id, def.label, L.combatStateLabel(def), opt?.value, opt?.label, L.combatOptionLabel(opt), opt?.formulaKind].join(" ");
    }

    function legacyStateToggleHTML(slot, idx, stateName) {
      const implied = skillImpliesState(slot, stateName);
      const checked = combatStateReady(slot, stateName) ? "checked" : "";
      const disabled = implied ? "disabled" : "";
      return `<div class="field toggle-field"><label class="buff toggle-card resource-toggle"><input type="checkbox" data-act="state" data-slot="${idx}" data-key="${esc(stateName)}" ${checked} ${disabled} /> ${esc(L.inText(L.text(stateName)))}</label></div>`;
    }

    function combatStateSelectHTML(slot, idx, def) {
      const implied = combatStateFiltersSkills(def) ? "" : impliedCombatStateValue(slot, def);
      const value = selectedCombatStateValue(slot, def);
      const disabled = implied ? "disabled" : "";
      const kindStatusText = {
        target: L.text("按当前目标状态/标记选择"),
        field: L.text("按当前场地效果选择"),
        mode: L.text("按当前模式选择"),
        form: L.text("按当前形态选择"),
        phase: L.text("按当前阶段选择"),
        buff: L.text("按当前增益选择"),
        mechanic: L.text("按当前机制选择"),
      };
      const manualStatus = kindStatusText[def.kind] || L.text("按当前战斗状态选择");
      const status = implied ? L.text("当前技能决定") : manualStatus;
      const inactiveLabel = def.inactiveLabel || "未处于" + def.label;
      const inactiveShortByKind = {
        target: L.text("目标无"),
        field: L.text("未展开"),
        mode: L.text("未确认"),
        form: L.text("未确认"),
        phase: L.text("未确认"),
        buff: L.text("未获得"),
        mechanic: L.text("未确认"),
      };
      const inactiveShort = String(inactiveLabel).startsWith("未确认") ? L.text("未确认") : (inactiveShortByKind[def.kind] || L.text("未处于"));
      const choices = def.required ? asList(def.options) : [{ value: "", label: inactiveShort, title: inactiveLabel }, ...asList(def.options)];
      const options = choices.map((opt) =>
        `<button type="button" class="design-segment state-seg${opt.value === value ? " on" : ""}" data-act="state-choice" data-slot="${idx}" data-key="${esc(def.id)}" data-value="${esc(opt.value)}" title="${esc(L.text(opt.title || opt.label))}" ${stateOptionReady(slot, opt) ? disabled : "disabled"}>${esc(L.text(opt.label))}</button>`
      ).join("");
      const hintText = `${L.text(def.entry || "")}${def.entry && def.effects ? " " : ""}${L.text(def.effects || "")}`;
      return `<div class="field state-field">
    <label>${esc(L.combatStateLabel(def))}</label>
    <div class="state-choice-row" role="group" aria-label="${esc(L.combatStateLabel(def))}">${options}</div>
    <details class="rulehint" name="state-hints" data-act="state-hint">
      <summary aria-label="${esc(L.combatStateLabel(def))} · ${esc(status)}">?</summary>
      <div><strong>${esc(status)}</strong> ${esc(hintText)}</div>
    </details>
  </div>`;
    }

    function damageTypesForSkill(sk) {
      return sk ? [sk.damageType, ...asList(sk.damageTags)].filter(Boolean) : [];
    }

    function damageRequirementMatches(ctx, requirement) {
      const requirements = asList(requirement);
      if (!requirements.length) return true;
      const types = ctx.damageTypes || (ctx.damageType ? [ctx.damageType] : []);
      return requirements.some((type) => types.includes(type));
    }

    function effectBuffMatchesSkill(buff, ctx) {
      if (!buff.effect || !EFFECT_SKILL_ZONES.has(buff.zone)) return false;
      return (ctx.damageTypes || []).some((type) => effectKeyOf(type) !== "none" && effectRequirementMatches(buff.effect, effectKeyOf(type)));
    }

    function isHarmonyResponseContext(ctx) {
      const types = ctx.damageTypes || (ctx.damageType ? [ctx.damageType] : []);
      return types.some((type) => HARMONY_RESPONSE_DAMAGE_TYPES.has(type));
    }

    function buffExplicitlyTargetsCurrentSkill(buff, ctx) {
      const type = buff.type || buff.damageType;
      if (type && damageRequirementMatches(ctx, type)) return true;
      return skillRefsMatch(ctx.skill, buff.skills);
    }

    function isTuneConcord(types) {
      return types.includes("tuneConcord") || types.includes("tuneConcordDmg");
    }

    function harmonyResponseBuffGateReason(buff, ctx) {
      if (!isHarmonyResponseContext(ctx)) return null;
      if ((buff.zone === "defShred" || buff.zone === "defIgnore") && isTuneConcord(ctx.damageTypes)) {
        return L.text("恒谐伤害无视防御");
      }
      if (HARMONY_RESPONSE_IGNORED_ZONES.has(buff.zone)) {
        return buff.zone === "critRate" || buff.zone === "critDamage"
          ? "谐度响应伤害不暴击"
          : "谐度响应伤害不吃攻击/普通伤害加成";
      }
      if (HARMONY_RESPONSE_EXPLICIT_ZONES.has(buff.zone) && !buffExplicitlyTargetsCurrentSkill(buff, ctx)) {
        return "需明确作用于谐度响应伤害";
      }
      return null;
    }

    function dpsContext(outputIdx = state.outputIdx, skillOverride = null) {
      const s1 = state.slots[outputIdx];
      const c = ch(s1.char);
      const sk = skillOverride || resolvedSkill(s1);
      return { element: sk?.damageElement || sk?.element || c?.element, damageType: sk ? sk.damageType : null, damageTypes: damageTypesForSkill(sk), skillName: sk ? sk.name : null, skillId: sk ? sk.id : null, skill: sk };
    }

    function currentSkillTriggersBuff(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      if (idx !== outputIdx) return false;
      const ctx = ctxOverride || dpsContext(outputIdx);
      return skillRefsMatch(ctx.skill, buff.triggerSkills);
    }

    function currentDamageTypeTriggersBuff(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      if (idx !== outputIdx) return false;
      const types = (ctxOverride || dpsContext(outputIdx)).damageTypes || [];
      return asList(buff.triggerDamageTypes).some((type) => types.includes(type));
    }

    function currentEventTriggersBuff(slot, idx, buff, outputIdx, ctxOverride) {
      if (idx !== outputIdx) return false;
      const events = actionEventsForSlot(slot, ctxOverride?.skill || undefined);
      return asList(buff.triggerEvents).some((eventName) => events.includes(eventKeyOf(eventName)));
    }

    function triggerRuleSatisfied(slot, idx, rule, outputIdx = state.outputIdx, ctxOverride = null) {
      if (idx !== outputIdx || !rule) return false;
      if (rule.seq && num(slot.seq) < rule.seq) return false;
      if (rule.requiresResourceAtLeast && !resourceRequirementReady(slot, rule.requiresResourceAtLeast)) return false;
      if (rule.requiresState && !stateRequirementReady(slot, rule.requiresState)) return false;
      if (rule.requiresAllStates && !allStateRequirementsReady(slot, rule.requiresAllStates)) return false;
      const ctx = ctxOverride || dpsContext(outputIdx);
      const checks = [];
      if (rule.skills) checks.push(skillRefsMatch(ctx.skill, rule.skills));
      if (rule.damageTypes) checks.push(asList(rule.damageTypes).some((type) => (ctx.damageTypes || []).includes(type)));
      if (rule.events) {
        const events = actionEventsForSlot(slot, ctx.skill || undefined);
        checks.push(asList(rule.events).some((eventName) => events.includes(eventKeyOf(eventName))));
      }
      return checks.length > 0 && checks.some(Boolean);
    }

    function satisfiedTriggerRule(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      return asList(buff.triggerRules).find((rule) => triggerRuleSatisfied(slot, idx, rule, outputIdx, ctxOverride)) || null;
    }

    function isSupportOutroBuff(slot, idx, buff, outputIdx = state.outputIdx) {
      return idx !== outputIdx && buff.triggerOutro === true;
    }

    function affectsOwnOutroAction(buff, ctx) {
      return buff.scope === "self" && buff.skills && skillRefsMatch(ctx.skill, buff.skills);
    }

    function hasOwnToggle(slot, key) {
      return Object.prototype.hasOwnProperty.call(slot.toggles || {}, key);
    }

    function buffRecipientKey(outputIdx) {
      return `${outputIdx}:${state.slots[outputIdx].char}`;
    }

    function explicitBuffToggle(slot, buff, outputIdx) {
      const key = buffToggleKey(buff);
      if (!hasOwnToggle(slot, key)) return null;
      const value = slot.toggles[key];
      return buff.confirmForRecipient ? value?.[buffRecipientKey(outputIdx)] ?? null : value;
    }

    function exclusiveBuffGroup(slot, buff) {
      if (!buff.exclusiveGroup) return [];
      return slotBuffs(slot).filter((other) => other.exclusiveGroup === buff.exclusiveGroup && buffSeqUnlocked(slot, other));
    }

    function buffToggleOn(slot, buff, defaultOn = true, outputIdx = state.outputIdx) {
      const own = explicitBuffToggle(slot, buff, outputIdx);
      if (own != null) return own === true;
      if (!buff.exclusiveGroup) return defaultOn;
      const group = exclusiveBuffGroup(slot, buff);
      const selected = group.find((other) => explicitBuffToggle(slot, other, outputIdx) === true);
      if (selected) return selected.id === buff.id;
      if (group.some((other) => explicitBuffToggle(slot, other, outputIdx) != null)) return false;
      return defaultOn && group[0]?.id === buff.id;
    }

    function buffSeqUnlocked(slot, buff) {
      if (buff.seq && num(slot.seq) < num(buff.seq)) return false;
      if (buff.maxSeq != null && num(slot.seq) > num(buff.maxSeq)) return false;
      return true;
    }

    function directTriggerInfo(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      const rule = satisfiedTriggerRule(slot, idx, buff, outputIdx, ctxOverride);
      const triggered = !!rule
        || currentSkillTriggersBuff(slot, idx, buff, outputIdx, ctxOverride)
        || currentDamageTypeTriggersBuff(slot, idx, buff, outputIdx, ctxOverride)
        || currentEventTriggersBuff(slot, idx, buff, outputIdx, ctxOverride);
      return { triggered, stacks: rule?.stacks ?? triggerStacksByTeamElement(slot, buff) ?? triggerStacksBySeq(slot, buff) };
    }

    function triggerStacksBySeq(slot, buff) {
      let stacks = buff.triggerStacks;
      asList(buff.triggerStacksBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) stacks = rule.stacks ?? rule.value;
      });
      return stacks;
    }

    function triggerStacksByTeamElement(slot, buff) {
      const req = buff.triggerStacksByTeamElement;
      if (!req) return null;
      const provider = ch(slot.char);
      const element = req.element || provider?.element;
      const matching = state.slots.filter((teamSlot) => ch(teamSlot.char)?.element === element).length;
      const selfMatches = provider?.element === element ? 1 : 0;
      const otherMatching = Math.max(0, matching - (req.excludeSelf === false ? 0 : selfMatches));
      let stacks = num(req.base ?? req.baseStacks);
      stacks += otherMatching * num(req.perOther ?? req.perOtherMember);
      stacks += matching * num(req.perMember);
      asList(req.bonuses || req.thresholdBonuses).forEach((bonus) => {
        const min = bonus.min ?? bonus.minMatching ?? bonus.count;
        const minOther = bonus.minOther ?? bonus.minOtherMatching;
        if (min != null && matching < num(min)) return;
        if (minOther != null && otherMatching < num(minOther)) return;
        stacks += num(bonus.stacks ?? bonus.value);
      });
      return Math.max(0, Math.round(stacks));
    }

    function stackGroupTriggerInfo(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      if (!buff.stackGroup) return { triggered: false, stacks: null };
      return slotBuffs(slot).reduce((found, other) => {
        if (other.stackGroup !== buff.stackGroup || !buffSeqUnlocked(slot, other)) return found;
        const info = directTriggerInfo(slot, idx, other, outputIdx, ctxOverride);
        if (!info.triggered) return found;
        const stacks = info.stacks == null ? found.stacks : Math.max(num(found.stacks), num(info.stacks));
        return { triggered: true, stacks };
      }, { triggered: false, stacks: null });
    }

    function buffTriggerSatisfied(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      const own = directTriggerInfo(slot, idx, buff, outputIdx, ctxOverride);
      const group = stackGroupTriggerInfo(slot, idx, buff, outputIdx, ctxOverride);
      const triggered = own.triggered || group.triggered;
      const hasTriggeredStacks = own.stacks != null || group.stacks != null;
      if (!triggered) return false;
      if (buff.maxStacks && buff.defaultStacks === 0 && !hasTriggeredStacks) return false;
      return true;
    }

    function supportStateNeedsConfirmation(slot, idx, buff, outputIdx = state.outputIdx) {
      return idx !== outputIdx
        && buff.scope === "team"
        && (buff.requiresState || buff.requiresAllStates)
        && !buffStateRequirementsReady(slot, buff);
    }

    function buffNeedsPrecondition(slot, idx, buff, outputIdx = state.outputIdx, ctxOverride = null) {
      return supportStateNeedsConfirmation(slot, idx, buff, outputIdx)
        || !!buff.requiresResource
        || (buff.requiresEffectStacks && !effectStackRequirementReady(buff))
        || (buff.requiresAnyEffectStacks && !anyEffectStackRequirementReady(buff))
        || ((buff.defaultActive === false || isSupportOutroBuff(slot, idx, buff, outputIdx)) && !buffTriggerSatisfied(slot, idx, buff, outputIdx, ctxOverride));
    }

    function effectStackRequirement(buff) {
      const req = buff.requiresEffectStacks;
      if (!req) return null;
      const key = effectKeyOf(req.effect || req.key);
      if (key === "none") return null;
      return { key, stacks: Math.max(0, Math.round(num(req.stacks ?? req.min))) };
    }

    function effectStackRequirementReady(buff) {
      const req = effectStackRequirement(buff);
      if (!req) return true;
      return activeEffectStacks(req.key) >= req.stacks;
    }

    function effectStackRequirementReadyForBuff(buff) {
      return effectStackRequirementReady(buff);
    }

    function effectStackRequirementLabel(rawReq) {
      const key = effectKeyOf(rawReq?.effect || rawReq?.key);
      const label = (EFFECT_DEFS[key] && EFFECT_DEFS[key].label) || key;
      return `${label}${Math.max(0, Math.round(num(rawReq?.stacks ?? rawReq?.min)))}层`;
    }

    function syncEffectStackRequirement(buff) {
      const req = effectStackRequirement(buff);
      if (!req) return;
      state.effectCalc = state.effectCalc || {};
      const previousKey = effectKeyOf(state.effectCalc.key);
      state.effectCalc.key = req.key;
      state.effectCalc.stacks = previousKey === req.key ? Math.max(num(state.effectCalc.stacks), req.stacks) : req.stacks;
      state.effectCalc.stackMode = "manual";
      const currentProvider = Math.round(num(state.effectCalc.providerIdx, -1));
      if (state.slots[currentProvider] && slotProvidesEffect(state.slots[currentProvider], req.key)) return;
      const found = state.slots.findIndex((slot) => slotProvidesEffect(slot, req.key));
      state.effectCalc.providerIdx = found >= 0 ? found : null;
    }

    function buffStackStorageKey(buff) {
      return "stk_" + (buff.stackGroup || buff.id);
    }

    function buffStackCap(slot, buff) {
      let cap = buff.stackMax ?? buff.groupMax ?? buff.maxStacks ?? 0;
      asList(buff.stackMaxBySeq || buff.stackGroupMaxBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) cap = rule.max ?? rule.stacks ?? rule.value;
      });
      return Math.max(0, Math.round(num(cap)));
    }

    function linkedStackBuffs(slot, buff) {
      return buff.stackGroup
        ? slotBuffs(slot).filter((other) => other.stackGroup === buff.stackGroup && buffSeqUnlocked(slot, other))
        : [buff];
    }

    function buffStackStep(slot, buff, linked = linkedStackBuffs(slot, buff)) {
      const rules = linked.find((other) => other.stackStepBySeq)?.stackStepBySeq || [];
      let step = 1;
      for (const rule of rules) {
        if (num(slot.seq) >= rule.seq) step = rule.step;
      }
      return step;
    }

    function buffHasDrivenStackSource(buff) {
      return !!buff.stackResource
        || buff.triggerStacks != null
        || !!buff.triggerStacksByTeamElement
        || asList(buff.triggerStacksBySeq).length > 0
        || asList(buff.triggerRules).some((rule) => rule.stacks != null);
    }

    function drivenBuffStackFallback(slot, buff, idx, outputIdx, ctxOverride = null) {
      if (!buffHasDrivenStackSource(buff)) return null;
      if (buff.stackResource) {
        const receiver = buffResourceHolder(slot, buff.stackResourceTarget, outputIdx, buff.stackResource);
        const value = characterResourceValue(receiver, buff.stackResource);
        if (value != null) return Math.floor(value / Math.max(1, num(buff.stackResourceStep, 1)));
      }
      const info = directTriggerInfo(slot, idx, buff, outputIdx, ctxOverride);
      if (info.triggered && info.stacks != null) return num(info.stacks);
      if (buff.provider === "共鸣链" && buffToggleOn(slot, buff, true, outputIdx)) return null;
      if (buff.defaultActive === false && explicitBuffToggle(slot, buff, outputIdx) === true) return null;
      return num(buff.defaultStacks);
    }

    function manualBuffStackFallback(slot, buff, outputIdx) {
      if (buff.defaultStacks != null) return num(buff.defaultStacks);
      if (buff.maxStacks && buffToggleOn(slot, buff, true, outputIdx)) return buffStackCap(slot, buff) || buff.maxStacks;
      return num(buff.maxStacks);
    }

    function tuneStrainStackCap() {
      const providers = new Set();
      return 1 + state.slots.reduce((total, slot) => {
        const c = ch(slot.char);
        if (!c?.tuneStrainCapBonus || providers.has(c.id)) return total;
        if (!stateRequirementReady(slot, c.tuneStrainCapRequiresState)) return total;
        providers.add(c.id);
        return total + num(c.tuneStrainCapBonus);
      }, 0);
    }

    function stateStackInfo(slot, stateValue) {
      const def = combatStateDefFor(slot, stateValue);
      const opt = combatStateOptionForValue(def, stateValue);
      const cap = opt?.formulaKind === "coherenceInterference"
        ? tuneStrainStackCap()
        : Math.max(0, Math.round(num(opt?.maxStacks)));
      const calc = state.offsetCalc || {};
      const idx = state.slots.indexOf(slot);
      const selected = calc.key === "state" && calc.stateId === def?.id && calc.stateValue === stateValue
        && (calc.providerIdx == null || calc.providerIdx === idx);
      const value = (selected ? calc.stacks : null) ?? slot.toggles["stk_" + stateValue];
      const stacks = Math.min(Math.max(0, Math.round(num(value))), cap);
      let bonusStacks = 0;
      asList(opt?.bonusStacksBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) bonusStacks = num(rule.stacks);
      });
      if (!stacks) bonusStacks = 0;
      return { stacks, stackCap: cap, bonusStacks, effectiveStacks: stacks + bonusStacks };
    }

    function buffStackCount(slot, buff, idx = state.slots.indexOf(slot), outputIdx = state.outputIdx, ctxOverride = null) {
      if (buff.stackResource) {
        const receiver = buffResourceHolder(slot, buff.stackResourceTarget, outputIdx, buff.stackResource);
        const value = characterResourceValue(receiver, buff.stackResource);
        const stacks = Math.floor(num(value) / Math.max(1, num(buff.stackResourceStep, 1)));
        return Math.min(Math.max(0, stacks), buffStackCap(slot, buff));
      }
      if (buff.stackState) return stateStackInfo(slot, buff.stackState).effectiveStacks;
      const key = buffStackStorageKey(buff);
      const linked = linkedStackBuffs(slot, buff);
      const driven = linked
        .map((other) => drivenBuffStackFallback(slot, other, idx, outputIdx, ctxOverride))
        .filter((value) => value != null);
      const fallback = driven.length
        ? Math.max(...driven)
        : Math.max(...linked.map((other) => manualBuffStackFallback(slot, other, outputIdx)));
      const value = num(slot.toggles[key] ?? fallback);
      const cap = buffStackCap(slot, buff);
      const bounded = cap ? Math.min(Math.max(0, value), cap) : Math.max(0, value);
      const step = buffStackStep(slot, buff, linked);
      return step > 1 ? Math.floor(bounded / step) * step : bounded;
    }

    function buffStackContribution(slot, buff, idx = state.slots.indexOf(slot), outputIdx = state.outputIdx, ctxOverride = null) {
      const stacks = buffStackCount(slot, buff, idx, outputIdx, ctxOverride);
      if (buff.stackStart == null && buff.stackEnd == null && !buff.stackRange) return stacks;
      const range = asList(buff.stackRange);
      const start = Math.max(1, Math.round(num(buff.stackStart ?? range[0] ?? 1)));
      const end = Math.max(start, Math.round(num(buff.stackEnd ?? range[1] ?? buff.maxStacks)));
      return Math.max(0, Math.min(stacks, end) - start + 1);
    }

    function buffStackRangeLabel(buff) {
      const range = asList(buff.stackRange);
      const start = Math.max(1, Math.round(num(buff.stackStart ?? range[0] ?? 1)));
      const end = Math.max(start, Math.round(num(buff.stackEnd ?? range[1] ?? buff.maxStacks)));
      return start === end ? `需层数达到第${start}层` : `需层数达到第${start}-${end}层`;
    }

    function anyEffectStackRequirementReady(buff) {
      const req = buff.requiresAnyEffectStacks;
      if (!req) return true;
      const calc = state.effectCalc || {};
      const key = effectKeyOf(calc.key);
      return key !== "none" && activeEffectStacks(key) >= Math.max(0, Math.round(num(req.stacks ?? req.min ?? 1)));
    }

    function anyEffectStackRequirementReadyForBuff(buff) {
      return anyEffectStackRequirementReady(buff);
    }

    function anyEffectStackRequirementLabel(rawReq) {
      return `任一异常效应${Math.max(0, Math.round(num(rawReq?.stacks ?? rawReq?.min ?? 1)))}层`;
    }

    function buffClearedByCurrentSkill(slot, buff, ctx) {
      if (!skillRefsMatch(ctx.skill, buff.clearedBySkills)) return false;
      const exemptSeq = buff.clearExemptSeq == null ? Infinity : num(buff.clearExemptSeq);
      return num(slot.seq) < exemptSeq;
    }

    function buffStackGateReason(slot, idx, buff, seen, outputIdx, ctx) {
      const req = buff.requiresBuffStacks;
      if (!req) return null;
      const ref = slotBuffs(slot).find((b) => b.id === req.id);
      const refStatus = ref && !seen.has(buff.id) ? buffStatus(slot, idx, ref, new Set([...seen, buff.id]), outputIdx, ctx) : null;
      const stacks = ref ? buffStackCount(slot, ref, idx, outputIdx, ctx) : 0;
      const ready = refStatus && (refStatus.applies || (req.allowOffField && refStatus.gated === "仅自身输出时生效" && refStatus.toggleOn));
      return (!ref || !ready || stacks < req.stacks) ? `需${req.label || ref?.label || req.id}${req.stacks}层` : null;
    }

    function sourceActiveGateReason(idx, buff) {
      if (buff.requiresSourceActive === true && idx !== state.outputIdx) return "需装备者登场";
      if (buff.requiresSourceActive === false && idx === state.outputIdx) return "需提供者离场";
      return null;
    }

    function buffGateReason(slot, idx, buff, seen, outputIdx, ctx, isDps) {
      const harmonyGate = harmonyResponseBuffGateReason(buff, ctx);
      if (buff.effect && !effectBuffMatchesSkill(buff, ctx) && buff.defaultActive !== false && !isSupportOutroBuff(slot, idx, buff, outputIdx) && !supportStateNeedsConfirmation(slot, idx, buff, outputIdx)) return "仅效应伤害";
      if (buff.seq && slot.seq < buff.seq) return `需 ${buff.seq} 链`;
      if (buff.maxSeq != null && slot.seq > buff.maxSeq) return `已被高链效果替换`;
      if (buff.requiresUnison && !unisonReceiverReady(state.slots[outputIdx])) return "需可响应同奏";
      if (buff.requiresUnisonResponder && !unisonResponder(state.slots[outputIdx])) return "需可响应同奏";
      const sourceGate = sourceActiveGateReason(idx, buff);
      if (sourceGate) return sourceGate;
      if (buff.requiresTeamChar && !state.slots.some((member) => asList(buff.requiresTeamChar).includes(member.char))) return "需指定队友";
      if (buff.zone === "effectCapBonus") {
        const effect = EFFECT_DEFS[effectKeyOf(state.effectCalc?.key)];
        if (effect && effect.kind !== "none" && !effectCapTargetMatches(buff.effects, effect)) return `不适用于${L.effect(effect)}`;
      }
      if (!buffStateRequirementsReady(slot, buff) && !supportStateNeedsConfirmation(slot, idx, buff, outputIdx)) return `需处于${buffStateRequirementLabelForSlot(slot, buff)}`;
      const resourceGate = buffResourceGateReason(slot, buff, outputIdx);
      if (resourceGate) return resourceGate;
      if (!sourceStatRequirementReady(slot, buff, outputIdx)) return `需${sourceStatRequirementLabel(buff.requiresSourceStat)}`;
      if (!sourceCharRequirementReady(slot, buff)) return `需${sourceCharRequirementLabel(buff)}`;
      if (!activeCharRequirementReady(buff)) return `需${activeCharRequirementLabel(buff)}为登场角色`;
      if (buff.maxStacks && (buff.stackStart != null || buff.stackEnd != null || buff.stackRange) && buffTriggerSatisfied(slot, idx, buff, outputIdx, ctx) && buffStackContribution(slot, buff, idx, outputIdx, ctx) <= 0) return buffStackRangeLabel(buff);
      if (buff.requiresEffectStacks && !effectStackRequirementReadyForBuff(buff) && buffToggleOn(slot, buff, true, outputIdx)) return `需${effectStackRequirementLabel(buff.requiresEffectStacks)}`;
      if (buff.requiresAnyEffectStacks && !anyEffectStackRequirementReadyForBuff(buff) && buffToggleOn(slot, buff, true, outputIdx)) return `需${anyEffectStackRequirementLabel(buff.requiresAnyEffectStacks)}`;
      if (buffClearedByCurrentSkill(slot, buff, ctx)) return "被当前技能清除";
      if (!isDps && buff.scope !== "team") return "仅自身输出时生效";
      if (isDps && buff.triggerOutro === true && !affectsOwnOutroAction(buff, ctx)) return "延奏不给自己";
      if (buff.skills && !skillRefsMatch(ctx.skill, buff.skills)) return "仅 " + skillRefsLabel(slot, buff.skills);
      if (buff.element && buff.element !== ctx.element) return "需输出位为" + L.element(buff.element);
      if (buff.damageType && !damageRequirementMatches(ctx, buff.damageType)) return "需当前技能为" + asList(buff.damageType).map(L.damageType).join("/");
      if (harmonyGate) return harmonyGate;
      return buffStackGateReason(slot, idx, buff, seen, outputIdx, ctx);
    }

    function buffStatus(slot, idx, buff, seen = new Set(), outputIdx = state.outputIdx, ctxOverride = null) {
      const ctx = ctxOverride || dpsContext(outputIdx);
      const isDps = idx === outputIdx;
      const gated = buffGateReason(slot, idx, buff, seen, outputIdx, ctx, isDps);
      const precondition = buffNeedsPrecondition(slot, idx, buff, outputIdx, ctx);
      const toggleOn = precondition ? buffToggleOn(slot, buff, false, outputIdx) : true;
      return { gated, precondition, toggleOn, applies: !gated && toggleOn };
    }

    function writeBuffToggle(slot, buff, checked) {
      const key = buffToggleKey(buff);
      slot.toggles[key] = buff.confirmForRecipient
        ? { ...slot.toggles[key], [buffRecipientKey(state.outputIdx)]: checked }
        : checked;
    }

    function setBuffToggle(slot, idx, buffId, checked) {
      const buff = slotBuffs(slot).find((b) => b.id === buffId);
      if (checked && buff && supportStateNeedsConfirmation(slot, idx, buff)) {
        activateBuffStateRequirements(slot, buff);
        syncEffectStackRequirement(buff);
      }
      if (checked && buff && buff.exclusiveGroup) {
        slotBuffs(slot).forEach((other) => {
          if (other.id === buff.id || other.exclusiveGroup !== buff.exclusiveGroup) return;
          writeBuffToggle(slot, other, false);
          if (other.requiresResource) slot.toggles[resourceKey(other.requiresResource)] = false;
        });
      }
      if (buff && buff.requiresResource) {
        slot.toggles[resourceKey(buff.requiresResource)] = checked;
      }
      if (checked && buff) syncEffectStackRequirement(buff);
      writeBuffToggle(slot, buff || { id: buffId }, checked);
      if (checked && ch(slot.char)?.unison?.boonClearedByBuff === buffId) {
        slot.resources = slot.resources || {};
        slot.resources.unison_boon = 0;
      }
    }

    const SOURCE_STAT_ALIAS = {
      energyRegen: "energyRegen", 共鸣效率: "energyRegen",
      critRate: "critRate", crit: "critRate", 暴击: "critRate", 暴击率: "critRate",
      critDamage: "critDamage", 暴击伤害: "critDamage",
      attack: "attack", atk: "attack", 攻击: "attack",
      hp: "hp", 生命: "hp",
      defense: "defense", def: "defense", 防御: "defense",
      attackPercent: "attackPercent", 攻击百分比: "attackPercent", 攻击百分比加成: "attackPercent",
      hpPercent: "hpPercent", 生命百分比: "hpPercent",
      defensePercent: "defensePercent", 防御百分比: "defensePercent",
      healingBonus: "healingBonus", 治疗效果加成: "healingBonus",
      breakAmp: "breakAmp", 谐度破坏增幅: "breakAmp",
      discordEff: "discordEff", 偏谐值累积效率: "discordEff",
    };
    const SOURCE_STAT_LABEL = {
      energyRegen: "共鸣效率", critRate: "暴击", critDamage: "暴击伤害",
      attack: "攻击", hp: "生命", defense: "防御",
      attackPercent: "攻击%", hpPercent: "生命%", defensePercent: "防御%",
      healingBonus: "治疗效果加成", breakAmp: "谐度破坏增幅", discordEff: "偏谐值累积效率",
    };
    function sourceStatKey(stat) {
      return SOURCE_STAT_ALIAS[stat] || stat;
    }

    function skillStatKey(stat) {
      const key = sourceStatKey(stat || "attack");
      return key === "hp" || key === "defense" ? key : "attack";
    }

    function fixedCharacterStat(c, key) {
      const value = c?.fixedStats?.[key];
      return value == null ? null : num(value);
    }

    const SOURCE_STAT_ZONE = {
      energyRegen: "energyRegen",
      critRate: "critRate",
      critDamage: "critDamage",
      attackPercent: "attackPercent",
      hpPercent: "hpPercent",
      defensePercent: "defensePercent",
      healingBonus: "healingBonus",
      breakAmp: "breakAmp",
      discordEff: "discordEff",
    };

    function weaponSecondaryValue(slot, zone) {
      const w = wp(slot.weapon);
      return w && SEC_ZONE[w.secondaryStat] === zone ? num(w.secondary90) : 0;
    }

    function sourceStatBuffValue(slot, key) {
      const zone = SOURCE_STAT_ZONE[key];
      if (!zone) return 0;
      const idx = state.slots.indexOf(slot);
      return slotBuffs(slot).reduce((total, buff) => {
        if (buff.provider !== "声骸" || buff.zone !== zone || buff.scaleBy || buff.multAddByStat || buff.requiresSourceStat) return total;
        if (!buffStatus(slot, idx, buff, new Set(), idx).applies) return total;
        return total + buffValue(slot, buff, idx, idx);
      }, 0);
    }

    function sourceStatValue(slot, stat) {
      const c = ch(slot.char);
      if (!c) return 0;
      const key = sourceStatKey(stat);
      const fixed = fixedCharacterStat(c, key);
      if (fixed != null) return fixed;
      const tree = c.base.tree || {};
      const w = wp(slot.weapon);
      const es = echoStats(slot);
      if (key === "energyRegen") return (c.base.energyRegen ?? 100) + (tree.energyRegen || 0) + weaponSecondaryValue(slot, "energyRegen") + es.energyRegen + sourceStatBuffValue(slot, key);
      if (key === "critRate") return c.base.critRate + (tree.critRate || 0) + weaponSecondaryValue(slot, "critRate") + es.critRate + sourceStatBuffValue(slot, key);
      if (key === "critDamage") return c.base.critDamage + (tree.critDamage || 0) + weaponSecondaryValue(slot, "critDamage") + es.critDamage + sourceStatBuffValue(slot, key);
      if (key === "attackPercent") return (tree.attackPct || 0) + weaponSecondaryValue(slot, "attackPercent") + es.attackPercent + sourceStatBuffValue(slot, key);
      if (key === "hpPercent") return (tree.hpPct || 0) + weaponSecondaryValue(slot, "hpPercent") + es.hpPercent + sourceStatBuffValue(slot, key);
      if (key === "defensePercent") return (tree.defPct || 0) + weaponSecondaryValue(slot, "defensePercent") + es.defensePercent + sourceStatBuffValue(slot, key);
      if (key === "healingBonus") return (tree.healingBonus || 0) + es.healingBonus + sourceStatBuffValue(slot, key);
      if (key === "breakAmp") return outputBreakAmp(state.slots.indexOf(slot));
      if (key === "discordEff") return (c.base.discordEff ?? 100) + (tree.discordEff || 0) + es.discordEff + sourceStatBuffValue(slot, key);
      if (key === "attack") {
        const baseAtk = c.base.attack + (w ? num(w.attack90) : 0);
        return baseAtk * (1 + sourceStatValue(slot, "attackPercent") / 100) + es.flatAtk;
      }
      if (key === "hp") return c.base.hp * (1 + sourceStatValue(slot, "hpPercent") / 100) + es.flatHp;
      if (key === "defense") return c.base.defense * (1 + sourceStatValue(slot, "defensePercent") / 100) + es.flatDef;
      return 0;
    }

    function activeBuffZoneValue(slot, zone) {
      const outputIdx = state.slots.indexOf(slot);
      return state.slots.reduce((sum, providerSlot, providerIdx) => {
        return sum + slotBuffs(providerSlot).reduce((total, buff) => {
          if (buff.id === "w_sec" || buff.zone !== zone || statConversionPath.has(`${providerIdx}:${buff.id}`)) return total;
          if (providerSlot === slot && buff.provider === "声骸" && !buff.scaleBy && !buff.multAddByStat && !buff.requiresSourceStat) return total;
          if (!buffStatus(providerSlot, providerIdx, buff, new Set(), outputIdx).applies) return total;
          if (!strongestBuffApplies(providerSlot, providerIdx, buff, outputIdx)) return total;
          return total + buffValue(providerSlot, buff, providerIdx, outputIdx);
        }, 0);
      }, 0);
    }

    function activeSourceStatBuffValue(slot, key) {
      const zone = SOURCE_STAT_ZONE[key];
      if (!zone) return 0;
      return activeBuffZoneValue(slot, zone);
    }

    function activeCompositeStatBuffValue(slot, key) {
      const c = ch(slot.char);
      if (!c) return 0;
      if (fixedCharacterStat(c, key) != null) return 0;
      if (key === "hp") return c.base.hp * activeSourceStatBuffValue(slot, "hpPercent") / 100;
      if (key === "defense") return c.base.defense * activeSourceStatBuffValue(slot, "defensePercent") / 100;
      if (key !== "attack") return activeSourceStatBuffValue(slot, key);
      const w = wp(slot.weapon);
      const baseAtk = c.base.attack + (w ? num(w.attack90) : 0);
      return baseAtk * activeSourceStatBuffValue(slot, "attackPercent") / 100
        + activeBuffZoneValue(slot, "attackFlat");
    }

    function scaleLevelValue(slot, scale, key, fallback) {
      const values = asList(scale?.[key + "ByLevel"]);
      if (!values.length) return num(scale?.[key] ?? fallback);
      const sk = resolvedSkill(slot);
      const level = skillLevelFor(slot, scale.levelCategory || skillLevelCategory(sk));
      const index = Math.min(Math.max(Math.round(level), 1), values.length) - 1;
      return num(values[index]);
    }

    function sourceStatRequirementReady(slot, buff, outputIdx) {
      const req = buff.requiresSourceStat;
      if (!req) return true;
      const key = sourceStatKey(req.stat);
      const scale = buff.scaleBy || buff.multAddByStat;
      const usesSameSource = scale?.includeActiveBuffs && sourceStatKey(scale.stat) === key
        && scaleBySourceSlot(slot, scale, outputIdx) === slot;
      const value = usesSameSource ? scaleByInfo(slot, buff, outputIdx).base : sourceStatValue(slot, key);
      if (req.min != null && value < num(req.min)) return false;
      if (req.max != null && value > num(req.max)) return false;
      return true;
    }

    function sourceStatRequirementLabel(req) {
      const label = req.label || SOURCE_STAT_LABEL[sourceStatKey(req.stat)] || req.stat;
      if (req.min != null) return `${label}至少${num(req.min)}%`;
      if (req.max != null) return `${label}不高于${num(req.max)}%`;
      return label;
    }

    function sourceCharRequirementReady(slot, buff) {
      const required = asList(buff.requiresChar || buff.requiresSourceChar);
      if (!required.length) return true;
      const c = ch(slot.char);
      const names = [c?.id, c?.name, window.WUWA_LANGUAGES?.officialName?.("chars", c?.id), ...asList(c?.aliases)].filter(Boolean);
      return required.some((name) => names.includes(name));
    }

    function sourceCharRequirementLabel(buff) {
      return asList(buff.requiresChar || buff.requiresSourceChar)
        .map((id) => ch(id) ? L.charName(ch(id)) : L.text(id))
        .join("/");
    }

    function activeCharRequirementReady(buff) {
      const required = asList(buff.requiresActiveChar);
      if (!required.length) return true;
      const active = ch(state.slots[state.outputIdx]?.char);
      const names = [active?.id, active?.name, window.WUWA_LANGUAGES?.officialName?.("chars", active?.id), ...asList(active?.aliases)].filter(Boolean);
      return required.some((name) => names.includes(name));
    }

    function activeCharRequirementLabel(buff) {
      return asList(buff.requiresActiveChar)
        .map((id) => ch(id) ? L.charName(ch(id)) : L.text(id))
        .join("/");
    }

    function effectTypeStateRequirementReady(slot, key) {
      const c = ch(slot.char);
      const requirements = c?.effectTypeRequiresState || c?.effectTypeRequirements || {};
      const raw = Object.entries(requirements).find(([effect]) => effectKeyOf(effect) === key)?.[1];
      if (!raw) return true;
      if (typeof raw === "string" || Array.isArray(raw)) return stateRequirementReady(slot, raw);
      return stateRequirementReady(slot, raw.requiresState) && allStateRequirementsReady(slot, raw.requiresAllStates);
    }

    function explicitEffectKeysForSlot(slot) {
      const c = ch(slot.char);
      if (!c) return [];
      const keys = new Set(asList(c.effectTypes)
        .map(effectKeyOf)
        .filter((key) => key !== "none" && effectTypeStateRequirementReady(slot, key)));
      const buffs = [
        ...(c.buffs || []),
        ...(c.chain || []).flatMap((node) => (node.buffs || []).map((buff) => ({ ...buff, seq: buff.seq ?? node.seq }))),
      ];
      buffs.forEach((buff) => {
        if (buff.seq && slot.seq < buff.seq) return;
        if (!buffStateRequirementsReady(slot, buff)) return;
        const key = effectKeyOf(buff.effect);
        if (key !== "none" && key !== "all") keys.add(key);
      });
      return [...keys];
    }

    function slotProvidesEffect(slot, effectKey) {
      return explicitEffectKeysForSlot(slot).includes(effectKey);
    }

    function teamProvidesEffect(effectKey) {
      return state.slots.some((slot) => slotProvidesEffect(slot, effectKey));
    }

    function availableEffectKeys() {
      const keys = new Set(state.slots.flatMap(explicitEffectKeysForSlot));
      return EFFECT_ORDER.filter((key) => key !== "none" && keys.has(key));
    }

    function syncEffectSelection() {
      const keys = availableEffectKeys();
      if (!keys.length) return;
      const calc = state.effectCalc || (state.effectCalc = {});
      const currentKey = effectKeyOf(calc.key);
      if (keys.includes(currentKey)) {
        const providerSlot = state.slots[calc.providerIdx];
        calc.providerIdx = providerSlot && slotProvidesEffect(providerSlot, currentKey)
          ? calc.providerIdx
          : state.slots.findIndex((slot) => slotProvidesEffect(slot, currentKey));
        return;
      }
      const key = keys[0];
      const def = EFFECT_DEFS[key];
      calc.key = key;
      calc.providerIdx = state.slots.findIndex((slot) => slotProvidesEffect(slot, key));
      calc.stacks = def.defaultStacks ?? 0;
      calc.stackMode = "auto";
      calc.electroRageStacks = 0;
    }

    function effectProviderIndex(effectKey) {
      const requested = Math.round(num(state.effectCalc?.providerIdx, -1));
      if (state.slots[requested] && slotProvidesEffect(state.slots[requested], effectKey)) return requested;
      const found = state.slots.findIndex((slot) => slotProvidesEffect(slot, effectKey));
      return found >= 0 ? found : state.outputIdx;
    }

    function attackInfoForSlot(idx) {
      const slot = state.slots[idx];
      const c = ch(slot && slot.char);
      if (!c) return { value: 0, sources: {} };
      const w = wp(slot.weapon);
      const b = aggregate(idx);
      const es = echoStats(slot);
      const tree = c.base.tree || {};
      const baseAtk = c.base.attack + (w ? num(w.attack90) : 0);
      const atkPct = (tree.attackPct || 0) + b.attackPercent + es.attackPercent;
      return {
        value: baseAtk * (1 + atkPct / 100) + es.flatAtk + b.attackFlat,
        sources: b.sources,
      };
    }

    function scaleBySourceSlot(slot, scale, outputIdx = state.outputIdx) {
      if (scale.target === "output" || scale.source === "output" || scale.from === "output") return state.slots[outputIdx] || slot;
      return slot;
    }

    function scaleByInfo(slot, buff, outputIdx = state.outputIdx) {
      const scale = buff.scaleBy || buff.multAddByStat;
      if (!scale) return null;
      const pathKey = `${state.slots.indexOf(slot)}:${buff.id}`;
      statConversionPath.add(pathKey);
      try {
        return scaleBySourceInfo(slot, scale, outputIdx);
      } finally {
        statConversionPath.delete(pathKey);
      }
    }

    function scaleBySourceInfo(slot, scale, outputIdx) {
      const sourceSlot = scaleBySourceSlot(slot, scale, outputIdx);
      const key = sourceStatKey(scale.stat);
      const base = sourceStatValue(sourceSlot, key) + (scale.includeActiveBuffs ? activeCompositeStatBuffValue(sourceSlot, key) : 0);
      const source = base + num(scale.statBonus);
      const threshold = num(scale.threshold);
      const step = num(scale.step);
      const scaledSource = Math.max(0, source - threshold);
      // Subtraction can put an exact threshold such as 100.8% one step below its tier.
      const steps = step > 0 ? Math.floor(scaledSource / step + 1e-10) : scaledSource;
      const unitRate = step > 0
        ? scaleLevelValue(sourceSlot, scale, "perStep", scale.rate)
        : scaleLevelValue(sourceSlot, scale, "rate", scale.perStep);
      const raw = steps * unitRate;
      const derivedCap = scale.maxSteps == null ? null : num(scale.maxSteps) * unitRate;
      return {
        key,
        label: SOURCE_STAT_LABEL[key] || scale.stat,
        base,
        source,
        raw,
        threshold,
        step,
        steps,
        min: scale.min == null ? null : num(scale.min),
        cap: scale.cap == null ? derivedCap : num(scale.cap),
      };
    }

    function buffValue(slot, buff, idx = state.slots.indexOf(slot), outputIdx = state.outputIdx, ctxOverride = null) {
      let v = num(buff.value);
      if (buff.multAddByResource || buff.multScaleAddByResource) {
        const scale = buff.multAddByResource || buff.multScaleAddByResource;
        const value = characterResourceValue(slot, scale.id || scale.resource);
        v = num(value) * num(scale.rate ?? scale.perPoint);
        if (scale.cap != null) v = Math.min(v, num(scale.cap));
      }
      if (buff.scaleBy || buff.multAddByStat) {
        const info = scaleByInfo(slot, buff, outputIdx);
        v = info.raw;
        if (info.min != null) v = Math.max(v, info.min);
        if (info.cap != null) v = Math.min(v, info.cap);
      }
      if (buff.maxStacks) {
        const st = buffStackContribution(slot, buff, idx, outputIdx, ctxOverride);
        v = (v * st) / buff.maxStacks;
      }
      return v;
    }

    function strongestBuffApplies(slot, idx, buff, outputIdx, effectKey = null, effectDef = null) {
      if (!buff.nonStackingKey) return true;
      const value = buffValue(slot, buff, idx, outputIdx);
      return !state.slots.some((otherSlot, otherIdx) => slotBuffs(otherSlot).some((other) => {
        if (other.nonStackingKey !== buff.nonStackingKey || (otherIdx === idx && other.id === buff.id)) return false;
        const status = effectKey
          ? effectBuffStatus(otherSlot, otherIdx, other, effectKey, effectDef, new Set(), outputIdx)
          : buffStatus(otherSlot, otherIdx, other, new Set(), outputIdx);
        if (!status.applies) return false;
        const otherValue = buffValue(otherSlot, other, otherIdx, outputIdx);
        return otherValue > value || (otherValue === value && otherIdx < idx);
      }));
    }

    function aggregate(outputIdx = state.outputIdx) {
      const t = zeros();
      t.sources = {};
      const ctx = dpsContext(outputIdx);
      state.slots.forEach((slot, idx) => {
        slotBuffs(slot).forEach((buff) => {
          if (buff.effect && !effectBuffMatchesSkill(buff, ctx)) return;
          const type = buff.type || buff.damageType;
          if (buff.zone === "typeBonus" && !damageRequirementMatches(ctx, type)) return;
          if (!buffStatus(slot, idx, buff, new Set(), outputIdx).applies || t[buff.zone] === undefined) return;
          if (!strongestBuffApplies(slot, idx, buff, outputIdx)) return;
          const value = buffValue(slot, buff, idx, outputIdx);
          t[buff.zone] += value;
          addBuffSource(t.sources, buff.zone, slot, buff, value);
        });
      });
      return t;
    }

    function outputBreakAmpInfo(outputIdx = state.outputIdx, ctx = null) {
      const slot = state.slots[outputIdx];
      const c = ch(slot.char);
      if (!c) return { value: 0, sources: [] };
      const tree = c.base.tree || {};
      const base = c.base.breakAmp ?? 0;
      const treeValue = tree.breakAmp || 0;
      let total = base + treeValue;
      const sources = [];
      if (base) sources.push({ source: "角色基础", label: "谐度破坏增幅", value: base, suffix: "%", signed: false });
      if (treeValue) sources.push({ source: "属性树", label: "谐度破坏增幅", value: treeValue, suffix: "%", signed: true });
      state.slots.forEach((providerSlot, providerIdx) => {
        slotBuffs(providerSlot).forEach((buff) => {
          if (buff.zone !== "breakAmp") return;
          if (!buffStatus(providerSlot, providerIdx, buff, new Set(), outputIdx, ctx).applies) return;
          const value = buffValue(providerSlot, buff, providerIdx, outputIdx, ctx);
          total += value;
          sources.push(buffSourcePart(providerSlot, buff, value));
        });
      });
      return { value: total, sources };
    }

    function outputBreakAmp(outputIdx = state.outputIdx) {
      return outputBreakAmpInfo(outputIdx).value;
    }

    function harmonyResponseAggregate(outputIdx, ctx) {
      const breakAmp = outputBreakAmpInfo(outputIdx, ctx);
      const t = {
        breakAmp: breakAmp.value,
        skillMultBonus: 0, amplify: 0, vulnerability: 0, finalDmg: 0,
        resShred: 0, defShred: 0, defIgnore: 0,
        fixedCritRate: null, fixedCritDamage: null,
        sources: { breakAmp: breakAmp.sources },
      };
      state.slots.forEach((slot, idx) => {
        slotBuffs(slot).forEach((buff) => {
          if (!buffStatus(slot, idx, buff, new Set(), outputIdx, ctx).applies) return;
          if (buff.zone === "fixedCrit" && buffExplicitlyTargetsCurrentSkill(buff, ctx)) {
            t.fixedCritRate = Math.max(num(t.fixedCritRate), num(buff.critRate));
            t.fixedCritDamage = Math.max(num(t.fixedCritDamage), num(buff.critDamage));
            addBuffSource(t.sources, "fixedCrit", slot, buff, 0, { critRate: num(buff.critRate), critDamage: num(buff.critDamage), signed: false });
            return;
          }
          const v = buffValue(slot, buff, idx, outputIdx, ctx);
          if (HARMONY_RESPONSE_DEFENSE_ZONES.has(buff.zone)) {
            t[buff.zone] += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
          }
          if (HARMONY_RESPONSE_EXPLICIT_ZONES.has(buff.zone) && buffExplicitlyTargetsCurrentSkill(buff, ctx)) {
            t[buff.zone] += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
          }
        });
      });
      mergeAggregate(t, resolveGameplay({
        resultMode: "offset",
        damageElement: ctx.element,
        damageTypes: ctx.damageTypes,
      }, outputIdx));
      return t;
    }

    function resistanceFactor(resPct) {
      const r = resPct / 100;
      if (r < 0) return 1 - r / 2;
      if (r < 0.8) return 1 - r;
      return 1 / (1 + 5 * r);
    }

    function effectCapTargetMatches(targets, def) {
      const effects = asList(targets).map(effectKeyOf).filter((key) => key !== "none");
      return !effects.length || effects.includes(def.key);
    }

    function effectCapBonus(def, outputIdx = state.outputIdx) {
      if (!def.supportsCapBonus) return { value: 0, sources: [], parts: [] };
      let value = 0;
      const sources = [];
      const parts = [];
      state.slots.forEach((slot) => {
        const c = ch(slot.char);
        const bonus = c && c.effectCapBonus;
        if (bonus && effectCapTargetMatches(bonus.effects, def)) {
          const v = num(bonus.value);
          if (v > 0) {
            value += v;
            sources.push(c.name);
            parts.push({ source: c.name, value: v });
          }
        }
        slotBuffs(slot).forEach((buff) => {
          if (buff.zone !== "effectCapBonus") return;
          if (!effectCapTargetMatches(buff.effects, def)) return;
          const idx = state.slots.indexOf(slot);
          if (!buffStatus(slot, idx, buff, new Set(), outputIdx).applies) return;
          const v = buffValue(slot, buff, idx, outputIdx);
          if (v <= 0) return;
          const source = `${c.name}·${buff.source}`;
          value += v;
          sources.push(source);
          parts.push({ source, value: v });
        });
      });
      return { value, sources, parts };
    }

    function providerEffectBaseCap(def, providerIdx) {
      const c = ch(state.slots[providerIdx] && state.slots[providerIdx].char);
      const caps = c && (c.effectBaseCaps || c.effectCaps);
      const ownCap = caps && (caps[def.key] ?? caps[def.label] ?? caps[def.shortLabel]);
      return Math.max(0, Math.round(num(ownCap ?? def.baseCap ?? def.maxStacks ?? 0)));
    }

    function effectCap(def, providerIdx, outputIdx = state.outputIdx) {
      const base = providerEffectBaseCap(def, providerIdx);
      const bonus = effectCapBonus(def, outputIdx);
      return { base, value: Math.min(def.maxStacks ?? base + bonus.value, base + bonus.value), bonus };
    }

    function activeEffectStacks(effectKey) {
      const calc = state.effectCalc || {};
      const key = effectKeyOf(calc.key);
      if (key !== effectKey || key === "none" || !teamProvidesEffect(key)) return 0;
      const def = EFFECT_DEFS[key] || EFFECT_DEFS.none;
      const providerIdx = effectProviderIndex(key);
      const cap = effectCap(def, providerIdx).value;
      const actionStacks = providerIdx === state.outputIdx && calc.stackMode !== "manual"
        ? currentActionEffectStacks(key, providerIdx, cap)
        : null;
      return clampStacks(actionStacks ?? calc.stacks, def, cap);
    }

    function clampStacks(value, def, cap, fallbackOverride) {
      const fallback = fallbackOverride ?? def.defaultStacks ?? cap;
      const n = Math.round(num(value, fallback));
      return Math.min(Math.max(n, 0), cap);
    }

    function fixedEffectValue(def, stacks) {
      if (stacks <= 0) return 0;
      if (def.fixedFormula === "lightNoise") return 208 + 896 * stacks;
      if (def.fixedFormula === "windErosion") return stacks <= 1 ? 1653 : 4133 * (stacks - 1);
      return null;
    }

    function effectRate(def, stacks) {
      const rate = num(def.rates && def.rates[stacks], NaN);
      return Number.isFinite(rate) ? rate : null;
    }

    function effectRageRate(def, stacks) {
      if (!def.rageRates || stacks <= 0) return 0;
      if (def.rageRates === "same") return effectRate(def, stacks) ?? 0;
      return num(def.rageRates[stacks], 0);
    }

    function effectBaseInfo(def, stacks, totalAtk, rageStacks = 0, extraRate = 0, multiplierBonus = 0) {
      if (def.kind === "fixed") {
        return { valid: true, base: fixedEffectValue(def, stacks), source: "fixed" };
      }
      if (def.kind !== "attack") return { valid: false };
      const baseRate = stacks <= 0 ? 0 : effectRate(def, stacks);
      if (baseRate == null) return { valid: false, rate: null, source: "attack" };
      const rageRate = effectRageRate(def, rageStacks);
      const rate = (baseRate + rageRate) * (1 + multiplierBonus / 100) + num(extraRate);
      return { valid: true, base: totalAtk * rate / 100, rate, baseRate, rageRate, multiplierBonus, extraRate: num(extraRate), rageStacks, attack: totalAtk, source: "attack" };
    }

    function effectRequirementMatches(effect, effectKey) {
      const raw = String(effect ?? "").replace(/[【】]/g, "").trim();
      if (!raw) return true;
      if (["all", "全部", "异常效应", "全部异常效应"].includes(raw)) return true;
      return effectKeyOf(raw) === effectKey;
    }

    function effectBuffStatus(slot, idx, buff, effectKey, def, seen = new Set(), outputIdx = state.outputIdx) {
      const ctx = dpsContext(outputIdx);
      const isDps = idx === outputIdx;
      const sourceGate = sourceActiveGateReason(idx, buff);
      let gated = null;
      if (buff.effect && !effectRequirementMatches(buff.effect, effectKey)) gated = `仅${buff.effect}伤害`;
      else if (buff.seq && slot.seq < buff.seq) gated = `需 ${buff.seq} 链`;
      else if (buff.maxSeq != null && slot.seq > buff.maxSeq) gated = "已被高链效果替换";
      else if (sourceGate) gated = sourceGate;
      else if (!buffStateRequirementsReady(slot, buff) && !supportStateNeedsConfirmation(slot, idx, buff, outputIdx)) gated = `需处于${buffStateRequirementLabel(buff)}`;
      else if (!sourceStatRequirementReady(slot, buff, outputIdx)) gated = `需${sourceStatRequirementLabel(buff.requiresSourceStat)}`;
      else if (!sourceCharRequirementReady(slot, buff)) gated = `需${sourceCharRequirementLabel(buff)}`;
      else if (!activeCharRequirementReady(buff)) gated = `需${activeCharRequirementLabel(buff)}为登场角色`;
      else if (!isDps && buff.scope !== "team") gated = "仅自身输出时生效";
      else if (isDps && buff.triggerOutro === true && !affectsOwnOutroAction(buff, ctx)) gated = "延奏不给自己";
      else if (buff.skills && !skillRefsMatch(ctx.skill, buff.skills)) gated = "仅 " + skillRefsLabel(slot, buff.skills);
      else if (buff.element && buff.element !== def.element) gated = "需目标效应为" + L.element(buff.element);
      else if (buff.damageType && !damageRequirementMatches(ctx, buff.damageType)) gated = "需当前技能为" + asList(buff.damageType).map(L.damageType).join("/");
      else if (buff.requiresBuffStacks) {
        const req = buff.requiresBuffStacks;
        const ref = slotBuffs(slot).find((b) => b.id === req.id);
        const refStatus = ref && !seen.has(buff.id) ? effectBuffStatus(slot, idx, ref, effectKey, def, new Set([...seen, buff.id]), outputIdx) : null;
        const stacks = ref ? buffStackCount(slot, ref, idx, outputIdx) : 0;
        const refReady = refStatus && (refStatus.applies || (refStatus.gated === "仅自身输出时生效" && refStatus.toggleOn));
        if (!ref || !refReady || stacks < req.stacks) gated = `需${req.label || req.id}${req.stacks}层`;
      }
      const precondition = buffNeedsPrecondition(slot, idx, buff, outputIdx);
      const toggleOn = precondition ? buffToggleOn(slot, buff, false, outputIdx) : true;
      return { gated, precondition, toggleOn, applies: !gated && toggleOn };
    }

    function effectAggregate(effectKey, def, outputIdx = state.outputIdx) {
      const effectContext = { element: def.element, damageType: effectKey, damageTypes: [effectKey], skill: null };
      const t = {
        deepen: num(state.effectCalc?.deepen), manualDeepen: num(state.effectCalc?.deepen), buffDeepen: 0,
        finalDmg: 0, buffFinalDmg: 0, extraRate: 0, extraParts: [], multiplierBonus: 0,
        resShred: 0, defShred: 0, defIgnore: 0,
        fixedCritRate: null, fixedCritDamage: null,
        sources: {},
      };
      state.slots.forEach((slot, idx) => {
        slotBuffs(slot).forEach((buff) => {
          const effectSpecific = !!buff.effect;
          const defenseDebuff = !effectSpecific && EFFECT_DEFENSE_ZONES.has(buff.zone);
          if (!effectSpecific && !defenseDebuff) return;
          const st = effectSpecific ? effectBuffStatus(slot, idx, buff, effectKey, def, new Set(), outputIdx) : buffStatus(slot, idx, buff, new Set(), outputIdx, effectContext);
          if (!st.applies) return;
          if (!strongestBuffApplies(slot, idx, buff, outputIdx, effectKey, def)) return;
          const v = buffValue(slot, buff, idx, outputIdx);
          if (effectSpecific && EFFECT_DEEPEN_ZONES.has(buff.zone)) {
            t.deepen += v;
            t.buffDeepen += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
            return;
          }
          if (effectSpecific && buff.zone === "finalDmg") {
            t.finalDmg += v;
            t.buffFinalDmg += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
            return;
          }
          if (effectSpecific && buff.zone === "effectExtraRate") {
            if (buff.effectSource === "self") {
              t.extraParts.push({ providerIdx: idx, rate: v, source: buffSourcePart(slot, buff, v) });
              return;
            }
            t.extraRate += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
            return;
          }
          if (effectSpecific && buff.zone === "skillMultBonus") {
            t.multiplierBonus += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
            return;
          }
          if (effectSpecific && buff.zone === "fixedCrit") {
            t.fixedCritRate = Math.max(num(t.fixedCritRate), num(buff.critRate));
            t.fixedCritDamage = Math.max(num(t.fixedCritDamage), num(buff.critDamage));
            addBuffSource(t.sources, buff.zone, slot, buff, 0, { critRate: num(buff.critRate), critDamage: num(buff.critDamage), signed: false });
            return;
          }
          if (EFFECT_DEFENSE_ZONES.has(buff.zone)) {
            t[buff.zone] += v;
            addBuffSource(t.sources, buff.zone, slot, buff, v);
          }
        });
      });
      const gameplay = resolveGameplay({ resultMode: "effect", effectKey, damageElement: def.element, damageTypes: [effectKey] }, outputIdx);
      t.deepen += num(gameplay.amplify) + num(gameplay.vulnerability);
      t.buffDeepen += num(gameplay.amplify) + num(gameplay.vulnerability);
      t.finalDmg += num(gameplay.finalDmg);
      t.buffFinalDmg += num(gameplay.finalDmg);
      for (const zone of EFFECT_DEFENSE_ZONES) t[zone] += num(gameplay[zone]);
      Object.entries(gameplay.sources || {}).forEach(([key, parts]) => {
        t.sources[key] = [...(t.sources[key] || []), ...asList(parts)];
      });
      return t;
    }

    function teamEffectDefinition(key) {
      const base = EFFECT_DEFS[key] || EFFECT_DEFS.none;
      const conversion = state.slots.map((slot) => ch(slot.char)?.effectConversions?.[key]).find(Boolean);
      return conversion ? { ...base, variant: conversion.id, damageAtCap: conversion.damageAtCap } : base;
    }

    function effectDamageComponent(key, def, providerIdx, b, stacks, applications, rageStacks = 0, fixedRate = null) {
      const providerChar = ch(state.slots[providerIdx]?.char);
      const attackInfo = attackInfoForSlot(providerIdx);
      const effectAtk = attackInfo.value;
      const fixedMultiplier = fixedRate == null ? null : fixedRate * (1 + b.multiplierBonus / 100);
      const baseInfo = fixedRate == null
        ? effectBaseInfo(def, stacks, effectAtk, rageStacks, b.extraRate, b.multiplierBonus)
        : { valid: true, base: effectAtk * fixedMultiplier / 100, rate: fixedMultiplier, baseRate: fixedRate, extraRate: 0, attack: effectAtk };
      const target = resolveTarget(def.element, { resultMode: "effect", effectKey: key, damageTypes: [key] });
      const defReduction = Math.min(Math.max((state.enemy.defShred + b.defShred) / 100, 0), 0.95);
      const defIgnore = Math.min(Math.max((state.enemy.defIgnore + b.defIgnore) / 100, 0), 0.95);
      const res = target.resistance - state.enemy.resShred - b.resShred;
      const levelTerm = 800 + 8 * state.enemy.charLevel;
      const enemyDef = (8 * target.enemyLevel + 792) * (1 - defReduction);
      const defFactor = levelTerm / (levelTerm + enemyDef * (1 - defIgnore));
      const resFactor = resistanceFactor(res);
      const deepenFactor = Math.max(0, 1 + b.deepen / 100);
      const finalDmgFactor = Math.max(0, 1 + b.finalDmg / 100);
      const raw = baseInfo.valid ? baseInfo.base * applications * deepenFactor * defFactor * resFactor * finalDmgFactor : null;
      const cr = b.fixedCritRate == null ? 0 : Math.min(Math.max(num(b.fixedCritRate) / 100, 0), 1);
      const cd = b.fixedCritDamage == null ? 1 : Math.max(num(b.fixedCritDamage) / 100, 1);
      const normal = raw == null ? null : Math.floor(raw);
      const critHit = raw == null ? null : Math.floor(raw * cd);
      const expected = raw == null ? null : Math.floor(raw * (cr * cd + (1 - cr)));
      return {
        enabled: true, key, def, kind: def.kind, providerIdx, providerName: providerChar ? providerChar.name : "",
        stacks, applications, additional: fixedRate != null, rageStacks,
        base: baseInfo.base ?? null, rate: baseInfo.rate, baseRate: baseInfo.baseRate,
        rageRate: baseInfo.rageRate, extraRate: baseInfo.extraRate || 0, multiplierBonus: b.multiplierBonus, attack: baseInfo.attack,
        valid: baseInfo.valid, deepen: b.deepen, manualDeepen: b.manualDeepen, buffDeepen: b.buffDeepen,
        finalDmg: b.finalDmg, buffFinalDmg: b.buffFinalDmg, finalDmgFactor,
        sources: b.sources, attackSources: attackInfo.sources,
        defFactor, resFactor, res, raw, normal, critHit, expected, damage: expected, target,
        fixedCritRate: b.fixedCritRate, fixedCritDamage: b.fixedCritDamage, cr, cd, note: def.note,
        charLevel: state.enemy.charLevel, enemyLevel: target.enemyLevel,
        manualDefShred: state.enemy.defShred, buffDefShred: b.defShred,
        manualDefIgnore: state.enemy.defIgnore, buffDefIgnore: b.defIgnore,
        manualRes: target.resistance, manualResShred: state.enemy.resShred, buffResShred: b.resShred,
        defReduction: defReduction * 100, defIgnore: defIgnore * 100,
      };
    }

    function computeEffect() {
      const calc = state.effectCalc || {};
      const key = effectKeyOf(calc.key);
      const def = teamEffectDefinition(key);
      if (def.kind === "none" || !teamProvidesEffect(key)) return { enabled: false, key: "none", def: EFFECT_DEFS.none };
      const providerIdx = effectProviderIndex(key);
      const capInfo = effectCap(def, providerIdx);
      const cap = capInfo.value;
      const actionStacks = providerIdx === state.outputIdx && (def.damageAtCap || calc.stackMode !== "manual")
        ? currentActionEffectStacks(key, providerIdx, cap) : null;
      const applications = def.damageAtCap ? Math.max(0, Math.round(num(actionStacks ?? calc.applications, 1))) : 1;
      const stacks = def.damageAtCap ? (applications ? cap : 0) : clampStacks(actionStacks ?? calc.stacks, def, cap);
      const meta = { stacks, actionStacks, applications, cap, capBase: capInfo.base, capBonus: capInfo.bonus, rageCap: def.rageRates ? cap : null };
      if (def.kind === "defShred") return {
        enabled: true, key, def, kind: def.kind, providerIdx, providerName: ch(state.slots[providerIdx]?.char)?.name || "",
        ...meta, defShred: stacks * num(def.valuePerStack), note: def.note,
      };
      const rageStacks = def.rageRates ? clampStacks(calc.electroRageStacks, def, cap, 0) : 0;
      const b = effectAggregate(key, def, providerIdx);
      const main = effectDamageComponent(key, def, providerIdx, b, stacks, applications, rageStacks);
      const extras = new Map();
      b.extraParts.forEach((part) => {
        const group = extras.get(part.providerIdx) || { rate: 0, sources: [] };
        group.rate += part.rate;
        group.sources.push(part.source);
        extras.set(part.providerIdx, group);
      });
      const components = [main, ...Array.from(extras, ([ownerIdx, group]) => {
        const buffs = effectAggregate(key, def, ownerIdx);
        buffs.sources.effectExtraRate = group.sources;
        return effectDamageComponent(key, def, ownerIdx, buffs, stacks, applications, 0, group.rate);
      })];
      const valid = components.every((part) => part.valid);
      const raw = valid ? components.reduce((sum, part) => sum + part.raw, 0) : null;
      const critRaw = valid ? components.reduce((sum, part) => sum + part.raw * part.cd, 0) : null;
      const expectedRaw = valid ? components.reduce((sum, part) => sum + part.raw * (part.cr * part.cd + 1 - part.cr), 0) : null;
      return {
        ...main, ...meta, valid, raw,
        normal: raw == null ? null : Math.floor(raw), critHit: critRaw == null ? null : Math.floor(critRaw),
        expected: expectedRaw == null ? null : Math.floor(expectedRaw), damage: expectedRaw == null ? null : Math.floor(expectedRaw),
        extraRate: b.extraRate + b.extraParts.reduce((sum, part) => sum + part.rate, 0),
        components: components.length > 1 ? components : null,
      };
    }

    function offsetOptionValue(entry) {
      if (!entry || entry.kind === "none") return "none";
      if (entry.kind === "tuneBreak") return "tuneBreak";
      if (entry.kind === "response") return `response|${entry.providerIdx}|${entry.skillId}`;
      if (entry.kind === "state") return `state|${entry.providerIdx}|${entry.stateId}|${entry.stateValue}`;
      return "none";
    }

    function stateDefAvailableForRequirement(slot, requirement) {
      const states = asList(requirement);
      return !states.length || states.some((stateName) => {
        const def = combatStateDefFor(slot, stateName);
        return !def || combatStateDefAvailable(slot, def);
      });
    }

    function offsetDamageSkills(slot) {
      const c = ch(slot.char);
      if (!c) return [];
      return asList(c.skills).filter((sk) =>
        skillUnlocked(slot, sk)
        && isHarmonyResponseContext({ damageType: sk.damageType, damageTypes: damageTypesForSkill(sk) })
        && stateDefAvailableForRequirement(slot, sk.requiresState)
        && manualAllStateRequirementsReady(slot, sk.requiresAllStates)
      );
    }

    function offsetStateEntriesForSlot(slot, idx) {
      const c = ch(slot.char);
      if (!c) return [];
      return combatStateDefs(slot).flatMap((def) => {
        if (!OFFSET_STATE_KINDS.has(def.kind)) return [];
        if (!combatStateDefAvailable(slot, def)) return [];
        return asList(def.options)
          .filter((opt) => OFFSET_STATE_RE.test(offsetStateOptionText(def, opt)))
          .filter((opt) => offsetStateFormulaKind(opt.value, opt) !== "state")
          .map((opt) => ({
            kind: "state",
            stateId: def.id,
            stateValue: opt.value,
            label: L.combatOptionLabel(opt),
            providerIdx: idx,
            providerName: c.name,
            stateLabel: L.combatStateLabel(def),
          }));
      });
    }

    function slotProvidesOffset(slot) {
      if (!ch(slot.char)) return false;
      if (offsetDamageSkills(slot).length) return true;
      return offsetStateEntriesForSlot(slot, state.slots.indexOf(slot)).length > 0;
    }

    function teamOffsetEntries() {
      const entries = [{ kind: "tuneBreak", label: "谐度破坏伤害" }];
      const seen = new Set(entries.map(offsetOptionValue));
      state.slots.forEach((slot, idx) => {
        const c = ch(slot.char);
        if (!c) return;
        offsetDamageSkills(slot).forEach((sk) => {
          const entry = {
            kind: "response",
            skillId: sk.id,
            label: sk.name,
            damageType: sk.damageType,
            providerIdx: idx,
            providerName: c.name,
          };
          const key = offsetOptionValue(entry);
          if (seen.has(key)) return;
          entries.push(entry);
          seen.add(key);
        });
        offsetStateEntriesForSlot(slot, idx).forEach((entry) => {
          const key = offsetOptionValue(entry);
          if (seen.has(key)) return;
          entries.push(entry);
          seen.add(key);
        });
      });
      return entries.map((entry) => ({ ...entry, optionValue: offsetOptionValue(entry) }));
    }

    function offsetProviderMatchesEntry(slot, entry) {
      if (!slot || !ch(slot.char) || !entry) return false;
      if (entry.kind === "tuneBreak") return true;
      if (entry.kind === "response") return offsetDamageSkills(slot).some((sk) => skillIdMatches(sk, entry.skillId));
      if (entry.kind !== "state") return false;
      return combatStateDefs(slot).some((def) =>
        combatStateDefAvailable(slot, def) && def.id === entry.stateId && asList(def.options).some((opt) => opt.value === entry.stateValue)
      );
    }

    function offsetProvidersForEntry(entry) {
      return state.slots.map((slot, idx) => ({ slot, idx, c: ch(slot.char) }))
        .filter((item) => item.c && offsetProviderMatchesEntry(item.slot, entry))
        .map((item) => ({ idx: item.idx, name: item.c.name }));
    }

    function offsetResponseFormulaKind(sk, fallbackType) {
      const types = damageTypesForSkill(sk);
      if (fallbackType) types.push(fallbackType);
      if (isTuneConcord(types)) return "tuneConcord";
      if (types.includes("hackDmg")) return "hackBreak";
      if (types.includes("tuneRupture") || types.includes("tuneRuptureDmg")) return "tuneRupture";
      return "harmonyResponse";
    }

    function offsetStateFormulaKind(stateValue, opt = null) {
      if (opt?.formulaKind) return opt.formulaKind;
      const text = String(stateValue || "");
      return text.includes("集谐") && text.includes("干涉") ? "coherenceInterference" : "state";
    }

    function selectedOffsetEntry(entries) {
      const calc = state.offsetCalc || {};
      if (calc.key === "tuneBreak") return entries.find((entry) => entry.kind === "tuneBreak") || null;
      const matches = entries.filter((entry) => calc.key === "response"
        ? entry.kind === "response" && entry.skillId === calc.skillId
        : calc.key === "state" && entry.kind === "state" && entry.stateId === calc.stateId && entry.stateValue === calc.stateValue);
      if (matches.length) return matches.find((entry) => entry.providerIdx === calc.providerIdx)
        || matches.find((entry) => entry.providerIdx === state.outputIdx) || matches[0];
      return entries.find((entry) => entry.kind === "tuneBreak") || null;
    }

    function offsetProviderIndex(entry) {
      if (!entry) return state.outputIdx;
      if (entry.kind === "tuneBreak") return state.outputIdx;
      if (entry.providerIdx != null && offsetProviderMatchesEntry(state.slots[entry.providerIdx], entry)) return entry.providerIdx;
      const providers = offsetProvidersForEntry(entry);
      const requested = Math.round(num(state.offsetCalc?.providerIdx, -1));
      if (providers.some((provider) => provider.idx === requested)) return requested;
      return providers[0]?.idx ?? state.outputIdx;
    }

    function offsetTargetFactors(extra, context, usesResistance = true) {
      const target = resolveTarget(context.damageElement, context);
      const targetModifiers = {
        defShred: num(extra.defShred),
        defIgnore: num(extra.defIgnore),
        finalDmg: num(extra.finalDmg),
        vulnerability: num(extra.vulnerability),
        dmgReduction: 0,
      };
      if (usesResistance) targetModifiers.resShred = num(extra.resShred);
      const ignoresDefense = isTuneConcord(context.damageTypes);
      const defReduction = ignoresDefense ? 0 : Math.min(Math.max((state.enemy.defShred + targetModifiers.defShred) / 100, 0), 0.95);
      const defIgnore = ignoresDefense ? 1 : Math.min(Math.max((state.enemy.defIgnore + targetModifiers.defIgnore) / 100, 0), 0.95);
      const levelTerm = 800 + 8 * state.enemy.charLevel;
      const enemyDef = (8 * target.enemyLevel + 792) * (1 - defReduction);
      const defFactor = levelTerm / (levelTerm + enemyDef * (1 - defIgnore));
      const res = target.resistance - state.enemy.resShred - num(extra.resShred);
      const { vulnerability: enemyVulnerability, dmgReduction: enemyDmgReduction } = state.enemy;
      const buffDeepen = num(extra.amplify) + targetModifiers.vulnerability;
      const deepen = enemyVulnerability - enemyDmgReduction + buffDeepen;
      const deepenFactor = Math.max(0, 1 + deepen / 100);
      const finalDmg = Math.max(0, 1 + (state.enemy.finalDmg + targetModifiers.finalDmg) / 100);
      return {
        target, targetModifiers, ignoresDefense, defFactor, res, resFactor: resistanceFactor(res),
        defReduction: defReduction * 100, defIgnore: defIgnore * 100,
        enemyVulnerability, enemyDmgReduction, buffDeepen, deepen, deepenFactor, finalDmg,
      };
    }

    function computeOffsetTuneBreak(entry, entries) {
      const providerIdx = offsetProviderIndex(entry);
      const providers = offsetProvidersForEntry(entry);
      const providerChar = ch(state.slots[providerIdx]?.char);
      const harmonyBase = Math.max(0, num(state.enemy.harmonyBase, 10027));
      const tuneBreakRate = TUNE_BREAK_LEVEL_RATE;
      const breakAmpInfo = outputBreakAmpInfo(providerIdx);
      const breakAmp = breakAmpInfo.value;
      const breakAmpFactor = Math.max(0, 1 + breakAmp / 100);
      const context = { resultMode: "offset", damageElement: providerChar?.element, damageTypes: ["tuneBreak", "tuneBreakDmg"] };
      const gameplay = resolveGameplay(context, providerIdx);
      const factors = offsetTargetFactors(gameplay, context, false);
      const fixedFactor = 0.8;
      const raw = harmonyBase * tuneBreakRate / 100 * breakAmpFactor * factors.defFactor * factors.deepenFactor * factors.finalDmg * fixedFactor;
      return {
        available: true, enabled: true, valid: true, kind: "tuneBreak", key: "tuneBreak", formulaKind: "tuneBreak",
        entries, providers, providerIdx, providerName: providerChar?.name || "", label: "谐度破坏伤害",
        harmonyBase, multiplier: tuneBreakRate, breakAmp, breakAmpFactor,
        sources: { breakAmp: breakAmpInfo.sources, ...(gameplay.sources || {}) },
        fixedFactor, raw, damage: Math.floor(raw), ...factors,
      };
    }

    function computeHarmonyResponse(providerIdx, sk) {
      const providerSlot = state.slots[providerIdx];
      const harmonyBase = Math.max(0, num(state.enemy.harmonyBase, 10027));
      const skLevel = skillLevelForSkill(providerSlot, sk);
      const layers = skillLayersForSlot(providerSlot, sk);
      const stackMult = skillValueAtLevel(sk, "perStack", skLevel) * layers;
      const baseMult = skillMultValue(skillValueAtLevel(sk, "multiplier", skLevel) + stackMult);
      const ctx = dpsContext(providerIdx, sk);
      const harmony = harmonyResponseAggregate(providerIdx, ctx);
      const skillMultBonus = harmony.skillMultBonus || 0;
      const multiplier = baseMult * (1 + skillMultBonus / 100);
      const breakAmp = harmony.breakAmp;
      const breakAmpFactor = Math.max(0, 1 + breakAmp / 100);
      const damageElement = ctx.element;
      const factors = offsetTargetFactors(harmony, { resultMode: "offset", damageElement, damageTypes: ctx.damageTypes });
      const valid = !!sk && skillMatchesSelectedCombatStates(providerSlot, sk) && skillResourceReady(providerSlot, sk);
      const damageScalar = harmonyBase * (1 + skillMultBonus / 100) / 100
        * breakAmpFactor * factors.deepenFactor * factors.defFactor * factors.resFactor * factors.finalDmg;
      const raw = valid ? damageScalar * baseMult : null;
      const cr = harmony.fixedCritRate == null ? 0 : Math.min(Math.max(num(harmony.fixedCritRate) / 100, 0), 1);
      const cd = harmony.fixedCritDamage == null ? 1 : Math.max(num(harmony.fixedCritDamage) / 100, 1);
      const normal = raw == null ? null : Math.floor(raw);
      const critHit = raw == null ? null : Math.floor(raw * cd);
      const expected = raw == null ? null : Math.floor(raw * (cr * cd + (1 - cr)));
      return {
        valid, harmony, damageElement, skLevel, layers, harmonyBase, baseMult, multiplier,
        skillMultBonus, breakAmp, breakAmpFactor, sources: harmony.sources,
        damageScalar, raw, normal, critHit, expected,
        fixedCritRate: harmony.fixedCritRate, fixedCritDamage: harmony.fixedCritDamage, cr, cd, ...factors,
      };
    }

    function computeOffsetResponse(entry, entries) {
      const providerIdx = offsetProviderIndex(entry);
      const providers = offsetProvidersForEntry(entry);
      const providerSlot = state.slots[providerIdx];
      const providerChar = ch(providerSlot?.char);
      const sk = asList(providerChar?.skills).find((skill) => skillIdMatches(skill, entry.skillId));
      const response = computeHarmonyResponse(providerIdx, sk);
      return {
        ...response, available: true, enabled: true, kind: "response", key: "response",
        formulaKind: offsetResponseFormulaKind(sk, entry.damageType),
        entries, providers, providerIdx, providerName: providerChar?.name || "", label: sk?.name || entry.label,
        skill: sk, damageType: sk?.damageType || entry.damageType, damage: response.expected,
        requiredState: sk ? buffStateRequirementLabelForSlot(providerSlot, sk) : "",
      };
    }

    function computeOffsetState(entry, entries) {
      const providerIdx = offsetProviderIndex(entry);
      const providers = offsetProvidersForEntry(entry);
      const providerSlot = state.slots[providerIdx];
      const providerChar = ch(providerSlot?.char);
      const def = combatStateDefs(providerSlot).find((stateDef) => stateDef.id === entry.stateId);
      const current = def ? selectedCombatStateValue(providerSlot, def) : "";
      const confirmed = def ? stateValueMatches(current, entry.stateValue, def) : false;
      const expectedOpt = combatStateOptionForValue(def, entry.stateValue);
      const currentOpt = combatStateOptionForValue(def, current);
      const { stacks, stackCap, bonusStacks, effectiveStacks } = stateStackInfo(providerSlot, entry.stateValue);
      const breakAmpInfo = outputBreakAmpInfo(providerIdx);
      const breakAmp = breakAmpInfo.value;
      const formulaKind = offsetStateFormulaKind(entry.stateValue, expectedOpt);
      let perStackRate = formulaKind === "coherenceInterference" ? num(expectedOpt?.perStackRate, 0.12) : 0;
      asList(expectedOpt?.perStackRateBySeq).forEach((rule) => {
        if (num(providerSlot?.seq) >= num(rule.seq)) perStackRate = num(rule.rate ?? rule.value, perStackRate);
      });
      const finalDmgGain = effectiveStacks * breakAmp * perStackRate;
      return {
        available: true, enabled: true, valid: confirmed, kind: "state", key: "state", formulaKind,
        entries, providers, providerIdx, providerName: providerChar?.name || "", label: entry.label,
        stateId: entry.stateId, stateLabel: entry.stateLabel, stateValue: entry.stateValue, currentState: current,
        stateValueLabel: expectedOpt ? L.combatOptionLabel(expectedOpt) : L.text(entry.label || entry.stateValue),
        currentStateLabel: currentOpt ? L.combatOptionLabel(currentOpt) : L.text(current || "未确认"),
        stacks, stackCap, bonusStacks, effectiveStacks, breakAmp, perStackRate, finalDmgGain, sources: { breakAmp: breakAmpInfo.sources }, status: confirmed ? "已确认" : "未确认",
      };
    }

    function computeOffset() {
      const entries = teamOffsetEntries();
      if (!entries.length) return { available: false, enabled: false, entries: [] };
      const entry = selectedOffsetEntry(entries);
      const tuneBreakEntry = entries.find((item) => item.kind === "tuneBreak");
      if (!entry) return computeOffsetTuneBreak(tuneBreakEntry, entries);
      if (entry.kind === "tuneBreak") return computeOffsetTuneBreak(entry, entries);
      if (entry.kind === "response") return computeOffsetResponse(entry, entries);
      if (entry.kind === "state") return computeOffsetState(entry, entries);
      return computeOffsetTuneBreak(tuneBreakEntry, entries);
    }

    function compute() {
      syncEffectSelection();
      const s1 = state.slots[state.outputIdx];
      const c = ch(s1.char);
      const w = wp(s1.weapon);
      const selectedSk = selectedSkill(s1);
      const sk = resolvedSkill(s1);
      const damageElement = sk?.damageElement || sk?.element || c.element;
      const damageContext = {
        resultMode: "skill",
        damageElement,
        damageTypes: damageTypesForSkill(sk),
      };
      const b = mergeAggregate(aggregate(), resolveGameplay(damageContext));
      const es = echoStats(s1);
      const tree = c.base.tree || {};

      const baseAtk = c.base.attack + (w ? num(w.attack90) : 0);
      const atkPct = (tree.attackPct || 0) + b.attackPercent + es.attackPercent;
      const totalAtk = baseAtk * (1 + atkPct / 100) + es.flatAtk + b.attackFlat;
      const totalHp = c.base.hp * (1 + ((tree.hpPct || 0) + b.hpPercent + es.hpPercent) / 100) + es.flatHp;
      const fixedDefense = fixedCharacterStat(c, "defense");
      const totalDef = fixedDefense == null
        ? c.base.defense * (1 + ((tree.defPct || 0) + b.defensePercent + es.defensePercent) / 100) + es.flatDef
        : fixedDefense;
      const displayAtk = Math.floor(totalAtk);
      const displayHp = Math.floor(totalHp);
      const displayDef = Math.floor(totalDef);
      const critRate = c.base.critRate + (tree.critRate || 0) + b.critRate + es.critRate;
      const critDamage = c.base.critDamage + (tree.critDamage || 0) + b.critDamage + es.critDamage;
      const effect = computeEffect();
      const offset = computeOffset();
      const isFixedDamage = Number.isFinite(Number(sk?.fixedDamage));
      const response = sk && !isFixedDamage && isHarmonyResponseContext(damageContext)
        ? computeHarmonyResponse(state.outputIdx, sk)
        : null;

      const stat = skillStatKey(sk && sk.stat);
      const statBase = stat === "hp" ? totalHp : stat === "defense" ? totalDef : totalAtk;
      const harmonyBase = response?.harmonyBase ?? Math.max(0, num(state.enemy.harmonyBase, 10027));

      const layers = response?.layers ?? skillLayersForSlot(s1, sk);
      const levelSkill = selectedSk || sk;
      const skLevel = response?.skLevel ?? skillLevelForSkill(s1, levelSkill);
      const resourceReady = skillResourceReady(s1, selectedSk);
      const resourceBlocked = !!selectedSk && !resourceReady && !sk;
      const stackMult = skillValueAtLevel(sk, "perStack", skLevel) * layers;
      const levelMult = response?.baseMult ?? (sk ? skillMultValue(skillValueAtLevel(sk, "multiplier", skLevel) + stackMult) : 0);
      let multAdd = 0;
      const multAddSources = [];
      if (!response) {
        state.slots.forEach((slot, idx) => slotBuffs(slot).forEach((buff) => {
          if (!buffStatus(slot, idx, buff).applies) return;
          let value = 0;
          if (buff.multAdd) value += num(buff.multAdd);
          if (buff.multAddByResource) value += buffValue(slot, buff, idx);
          if (buff.multAddByStat) value += buffValue(slot, buff, idx);
          if (buff.multScaleAdd) value += skillMultValue(levelMult * num(buff.multScaleAdd) / 100, 1);
          if (buff.multScaleAddByResource) value += skillMultValue(levelMult * buffValue(slot, buff, idx) / 100, 1);
          if (!value) return;
          multAdd += value;
          multAddSources.push(buffSourcePart(slot, buff, value, { multAdd: value }));
        }));
      }
      const baseMult = levelMult + multAdd;
      const formulaTotals = response ? { ...b, ...response.harmony, damageBonus: 0, typeBonus: 0, critRate: 0, critDamage: 0, resIgnore: 0 } : b;
      const formulaSources = {
        ...(formulaTotals.sources || {}),
        multAdd: multAddSources,
      };
      const skillMultBonus = formulaTotals.skillMultBonus || 0;
      const skillMult = (baseMult * (1 + skillMultBonus / 100)) / 100;

      const skType = sk ? sk.damageType : null;
      const target = response?.target ?? resolveTarget(damageElement, damageContext);
      const treeElemBonus = damageElement === c.element ? tree.elemBonus || 0 : 0;
      const typeBonus = b.typeBonus + (skType ? es.type[skType] || 0 : 0);
      const scaledTypeBonus = typeBonus * (1 + num(b.typeBonusScale) / 100);
      const echoBonus = treeElemBonus + (es.elem[damageElement] || 0);
      const bonus = response ? 1 : 1 + (b.damageBonus + scaledTypeBonus + echoBonus) / 100;
      const amplify = response?.deepenFactor ?? (1 + b.amplify / 100);
      const vuln = response
        ? 1
        : Math.max(0, 1 - state.enemy.dmgReduction / 100 + (state.enemy.vulnerability + b.vulnerability) / 100);

      const effectDefShred = !response && effect.enabled && effect.kind === "defShred" ? effect.defShred : 0;
      const totalDefShred = state.enemy.defShred + formulaTotals.defShred + effectDefShred;
      const totalDefIgnore = state.enemy.defIgnore + formulaTotals.defIgnore;
      const defReduction = Math.min(Math.max(totalDefShred / 100, 0), 0.95);
      const defIgnore = Math.min(Math.max(totalDefIgnore / 100, 0), 0.95);
      const res = target.resistance - state.enemy.resShred - formulaTotals.resShred - num(formulaTotals.resIgnore);
      const levelTerm = 800 + 8 * state.enemy.charLevel;
      const enemyDef = (8 * target.enemyLevel + 792) * (1 - defReduction);
      const defFactor = response?.defFactor ?? levelTerm / (levelTerm + enemyDef * (1 - defIgnore));
      const resFactor = response?.resFactor ?? resistanceFactor(res);

      const cr = isFixedDamage ? 0 : response?.cr ?? Math.min(Math.max(critRate / 100, 0), 1);
      const cd = isFixedDamage ? 1 : response?.cd ?? Math.max(critDamage / 100, 1);
      const finalDmg = response?.finalDmg ?? (1 + (state.enemy.finalDmg + formulaTotals.finalDmg) / 100);
      const breakAmp = response?.breakAmp ?? 0;
      const breakAmpFactor = response?.breakAmpFactor ?? 1;
      const damageScalar = response?.damageScalar
        ?? statBase * bonus * amplify * vuln * defFactor * resFactor * finalDmg * (1 + skillMultBonus / 100) / 100;
      const base = damageScalar * baseMult;
      const fixedDamage = isFixedDamage ? Math.max(0, num(sk.fixedDamage)) : null;
      const normal = response ? response.normal : Math.floor(isFixedDamage ? fixedDamage : base);
      const critHit = response ? response.critHit : Math.floor(isFixedDamage ? fixedDamage : base * cd);
      const expected = response ? response.expected : Math.floor(isFixedDamage ? fixedDamage : base * (cr * cd + (1 - cr)));

      return {
        panel: { stat, totalAtk, totalHp, totalDef, displayAtk, displayHp, displayDef, critRate, critDamage, baseMult, skillMult },
        totals: formulaTotals, rawTotals: b, sources: formulaSources, es, defFactor, resFactor, bonus, typeBonus, scaledTypeBonus, amplify, vuln, finalDmg, cr, cd,
        defense: {
          manualDefShred: state.enemy.defShred,
          buffDefShred: formulaTotals.defShred,
          effectDefShred,
          totalDefShred,
          manualDefIgnore: state.enemy.defIgnore,
          buffDefIgnore: formulaTotals.defIgnore,
          totalDefIgnore,
        },
        damageModel: isFixedDamage ? "fixed" : response ? "harmonyResponse" : "normal", damageElement, target, breakAmp, breakAmpFactor, harmonyBase, fixedDamage,
        harmonyResponse: response,
        normal, expected, critHit, sk, selectedSk, layers, skLevel, multAdd, resourceReady, resourceBlocked, damageScalar, effect, offset,
      };
    }

    function skillDefaultLayers(slot, sk) {
      if (!sk) return 0;
      if (sk.stackResource) {
        const value = characterResourceValue(slot, sk.stackResource);
        if (value != null) return sk.stackMax == null ? value : Math.min(value, num(sk.stackMax));
      }
      let layers = sk.defaultLayers ?? sk.stackMax ?? 0;
      asList(sk.defaultLayersBySeq).forEach((rule) => {
        if (num(slot.seq) >= num(rule.seq)) layers = rule.layers;
      });
      return layers;
    }

    function skillLayersForSlot(slot, sk) {
      if (!sk) return 0;
      if (sk.stackResource) return skillDefaultLayers(slot, sk);
      return slot.layers == null ? skillDefaultLayers(slot, sk) : slot.layers;
    }

    return {
      slotBuffs, availableSkills, selectedSkill, resourceKey, resourceControlsForSlot, setCharacterResourceValue, resolvedSkill, skillLayersForSlot,
      stateKey, stateChoiceKey, setCombatStateChoice, stateControlsHTML,
      buffRecipientKey, buffStackCount, buffStackStep, buffStatus, setBuffToggle, scaleByInfo, buffValue, teamEffectDefinition, compute,
    };
  }

  return { create };
})();
