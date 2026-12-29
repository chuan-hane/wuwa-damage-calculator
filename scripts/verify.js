"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const dataDir = path.join(root, "data");
const charDir = path.join(dataDir, "core/chara");
const betaCoreDir = path.join(dataDir, "core/beta");
const BETA_VERSION_RE = /^Beta\d+\.\d+\.\d+$/;
const targetSync = require(path.join(root, "scripts/sync-targets.js"));
const targetFixtures = JSON.parse(fs.readFileSync(path.join(root, "scripts/fixtures/target-api-samples.json"), "utf8"));

function jsFilesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return jsFilesUnder(full);
    if (!entry.isFile() || !entry.name.endsWith(".js")) return [];
    return [path.relative(root, full)];
  });
}

const charFiles = jsFilesUnder(charDir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const betaCoreFiles = jsFilesUnder(betaCoreDir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

let loadingCharFile = null;
global.window = {};
global.WUWA = window.WUWA = {
  chars: {},
  order: [],
  register(c) {
    Object.defineProperty(c, "__file", { value: loadingCharFile, enumerable: false });
    this.chars[c.id] = c;
    this.order.push(c.id);
  },
};

require(path.join(root, "data/core/weapons.js"));
require(path.join(root, "data/core/sonatas.js"));
require(path.join(root, "data/core/targets.js"));
for (const file of betaCoreFiles.filter((file) => /\/weapons\.js$/.test(file))) require(path.join(root, file));
for (const file of betaCoreFiles.filter((file) => /\/sonatas\.js$/.test(file))) require(path.join(root, file));
for (const file of charFiles) {
  loadingCharFile = file;
  require(path.join(root, file));
  loadingCharFile = null;
}
require(path.join(root, "data/icons.js"));
require(path.join(root, "src/languages.js"));
function languageFiles(lang) {
  const dir = path.join(root, "data/languages", lang);
  const order = ["base.js", "ui.js", "terms.js", "mechanics.js"];
  const known = order.filter((file) => fs.existsSync(path.join(dir, file)));
  const rest = jsFilesUnder(dir)
    .map((file) => path.relative(dir, path.join(root, file)))
    .filter((file) => file.endsWith(".js") && !known.includes(file))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return [...known, ...rest].map((file) => path.join(dir, file));
}
const SUPPORTED_LANGS = ["zh-CN", "en-US", "ko", "ja-JP"];
for (const lang of SUPPORTED_LANGS) {
  for (const file of languageFiles(lang)) require(file);
}
window.WUWA_LANGUAGES.applyData(window.WUWA, window.WUWA_DATA, window.WUWA_SONATAS);
require(path.join(root, "src/targets.js"));
require(path.join(root, "src/rules.js"));
require(path.join(root, "src/render-helpers.js"));
require(path.join(root, "src/equipment.js"));
require(path.join(root, "src/settlement.js"));
require(path.join(root, "src/buff-view.js"));
require(path.join(root, "src/panel-view.js"));
require(path.join(root, "src/stage-view.js"));

const board = { innerHTML: "", querySelectorAll: () => [], setAttribute: () => {} };
global.document = { getElementById: () => board, onclick: null, documentElement: { lang: "" }, title: "" };

const app = fs.readFileSync(path.join(root, "src/app.js"), "utf8").replace(
  /\nrender\(\);\s*$/,
  "\nglobalThis.__T = { state, pickCharacter, compute, slotBuffs, availableSkills, resourceKey, resourceControlsForSlot, setCharacterResourceValue, resolvedSkill, buffStatus, setBuffToggle, buffStackCount, stateChoiceKey, stateControlsHTML, buffFormulaText, buffValue, scaleByInfo, render, syncOffsetFromStateChoice, ACTIONS };",
);
eval(app);

function assert(ok, message) {
  if (!ok) throw new Error(message);
}

function buff(slot, id) {
  const found = __T.slotBuffs(slot).find((b) => b.id === id);
  assert(found, `Missing buff ${id}`);
  return found;
}

function skill(c, id) {
  const found = (c.skills || []).find((s) => s.id === id || (s.legacyIds || []).includes(id));
  assert(found, `Missing skill ${c.id}.${id}`);
  return found;
}

const weapons = window.WUWA_DATA.weapons;
const sonatas = window.WUWA_SONATAS;
const validScaleStats = new Set([
  "energyRegen", "critRate", "critDamage", "attack", "hp", "defense",
  "attackPercent", "hpPercent", "defensePercent", "healingBonus", "breakAmp", "discordEff",
  "共鸣效率", "暴击", "暴击率", "暴击伤害", "攻击", "生命", "防御", "治疗效果加成", "谐度破坏增幅", "偏谐值累积效率",
]);
const validSkillStats = new Set(["attack", "hp", "defense"]);
const validSkillCategories = new Set(["basicAttack", "resonanceSkill", "resonanceLiberation", "forteCircuit", "introSkill", "outroSkill", "echoSkill", "resonanceChain"]);
const validFixedStats = new Set(["defense"]);
const validEventKeys = new Set([
  "introEntry", "castBasicAttack", "castResonanceSkill", "castResonanceLiberation",
  "castForteCircuit", "castIntroSkill", "castOutroSkill", "castEchoSkill", "castResonanceChain",
  "shield", "heal", "consumeConcerto",
  "applyAeroErosion", "applySpectroFrazzle", "applyGlacioChafe", "applyElectroFlare", "applyHavocBane", "applyFusionBurst", "applyPhotochromicFlux",
  "applyObservationMark", "enterReincarnation", "gainLesserYang",
  "applyTuneConcordShifting", "applyTuneRuptureShifting",
  "gainUnison", "unisonResponse",
]);
const validCharIds = new Set(window.WUWA.order);
const validBuffZones = new Set([...Object.keys(window.WUWA_RULES.ZONE_LABEL), "effectCapBonus"]);
const validEffectKeys = new Set(Object.keys(window.WUWA_RULES.EFFECT_DEFS).filter((key) => key !== "none"));
const validElements = new Set(window.WUWA_RULES.ELEMENTS);

function validateBuffShape(owner, b, siblingIds, bad) {
  if (b.zone && !validBuffZones.has(b.zone)) bad.push(`${owner}: zone ${b.zone} unsupported`);
  if (b.scaleBy && !validScaleStats.has(b.scaleBy.stat)) bad.push(`${owner}: scaleBy.stat ${b.scaleBy.stat} unsupported`);
  if (b.multAddByStat && !validScaleStats.has(b.multAddByStat.stat)) bad.push(`${owner}: multAddByStat.stat ${b.multAddByStat.stat} unsupported`);
  if (b.multAddByStat) {
    const scale = b.multAddByStat;
    if (!Number.isFinite(Number(scale.threshold)) || Number(scale.threshold) < 0) bad.push(`${owner}: multAddByStat.threshold invalid`);
    if (!Number.isFinite(Number(scale.step)) || Number(scale.step) <= 0) bad.push(`${owner}: multAddByStat.step invalid`);
    if (!Number.isFinite(Number(scale.perStep ?? scale.rate))) bad.push(`${owner}: multAddByStat.perStep invalid`);
    if (scale.perStepByLevel && (scale.perStepByLevel.length !== 10 || scale.perStepByLevel.some((value) => !Number.isFinite(Number(value))))) bad.push(`${owner}: multAddByStat.perStepByLevel must contain 10 numeric values`);
    if (scale.levelCategory && !validSkillCategories.has(scale.levelCategory)) bad.push(`${owner}: multAddByStat.levelCategory ${scale.levelCategory} unsupported`);
    if (scale.maxSteps != null && (!Number.isFinite(Number(scale.maxSteps)) || Number(scale.maxSteps) <= 0)) bad.push(`${owner}: multAddByStat.maxSteps invalid`);
  }
  if (b.requiresSourceStat && !validScaleStats.has(b.requiresSourceStat.stat)) bad.push(`${owner}: requiresSourceStat.stat ${b.requiresSourceStat.stat} unsupported`);
  validateEvents(`${owner}: triggerEvents`, b.triggerEvents, bad);
  validateEvents(`${owner}: requiresSourceEvents`, b.requiresSourceEvents, bad);
  for (const rule of [].concat(b.triggerRules || [])) validateEvents(`${owner}: triggerRules.events`, rule.events, bad);
  for (const charId of [].concat(b.requiresChar || [], b.requiresSourceChar || [], b.requiresActiveChar || [])) {
    if (!validCharIds.has(charId)) bad.push(`${owner}: character reference ${charId} missing`);
    if (/[\u3400-\u9fff]/.test(String(charId))) bad.push(`${owner}: character reference ${charId} must use id`);
  }
  if (b.requiresEffectStacks) {
    const key = window.WUWA_RULES.effectKeyOf(b.requiresEffectStacks.effect || b.requiresEffectStacks.key);
    if (!validEffectKeys.has(key)) bad.push(`${owner}: requiresEffectStacks.effect ${b.requiresEffectStacks.effect || b.requiresEffectStacks.key} unsupported`);
    if (!Number.isFinite(Number(b.requiresEffectStacks.stacks ?? b.requiresEffectStacks.min))) bad.push(`${owner}: requiresEffectStacks.stacks missing`);
  }
  if (b.requiresBuffStacks && siblingIds && !siblingIds.has(b.requiresBuffStacks.id)) bad.push(`${owner}: requiresBuffStacks ${b.requiresBuffStacks.id} missing`);
  if (b.triggerStacksByTeamElement) {
    const element = b.triggerStacksByTeamElement.element;
    if (element && !validElements.has(element)) bad.push(`${owner}: triggerStacksByTeamElement.element ${element} unsupported`);
    if (!Number.isFinite(Number(b.triggerStacksByTeamElement.base ?? b.triggerStacksByTeamElement.baseStacks ?? 0))) bad.push(`${owner}: triggerStacksByTeamElement.base invalid`);
  }
}

function validateEvents(owner, events, bad) {
  for (const event of [].concat(events || [])) {
    if (!validEventKeys.has(event)) bad.push(`${owner}: event ${event} unsupported`);
    if (/[\u3400-\u9fff]/.test(String(event))) bad.push(`${owner}: event ${event} must use token`);
  }
}

function allBuffs(c) {
  return [
    ...(c.buffs || []),
    ...(c.chain || []).flatMap((node) => (node.buffs || []).map((b) => ({ ...b, seq: b.seq ?? node.seq }))),
  ];
}

function findWeapon(id) {
  return weapons.find((w) => (
    w.id === id
    || w.name === id
    || window.WUWA_LANGUAGES.localeData("zh-CN", "weapons", w.id)?.name === id
    || window.WUWA_LANGUAGES.localeData("en-US", "weapons", w.id)?.name === id
  ));
}

function weaponEffect(weaponId, effectId) {
  const w = findWeapon(weaponId);
  assert(w, `Missing weapon ${weaponId}`);
  const found = (w.effects || []).find((e) => e.id === effectId);
  assert(found, `Missing weapon effect ${weaponId}.${effectId}`);
  return found;
}

function findSonata(id) {
  return sonatas.find((s) => s.id === id);
}

function resetTeam(chars = ["jinhsi", "zhezhi", "verina"]) {
  __T.state.slots.forEach((slot) => {
    slot.char = null;
    slot.weapon = null;
    slot.rank = 1;
    slot.seq = 0;
    slot.toggles = {};
    slot.resources = {};
    slot.skillLevels = {};
    slot.skill = null;
    slot.layers = null;
    slot.extraPanelRows = [];
  });
  chars.forEach((charId, idx) => __T.pickCharacter(idx, charId));
  __T.state.outputIdx = 0;
  __T.state.enemy = {
    charLevel: 90,
    enemyLevel: 90,
    harmonyBase: 10027,
    res: 10,
    resShred: 0,
    defShred: 0,
    defIgnore: 0,
    vulnerability: 0,
    dmgReduction: 0,
    finalDmg: 0,
    targetMode: "openWorld",
    targetSeasonId: null,
    targetId: null,
    targetLevelOverride: null,
    targetResistanceOverrides: {},
    targetBuffValues: {},
    targetBuffChoices: {},
  };
  window.WUWA_TARGETS.ensureSelection(__T.state.enemy);
  __T.state.showDesc = false;
  __T.state.showTargetExtras = false;
  __T.state.resultMode = "skill";
  __T.state.damageMode = "expected";
  __T.state.effectCalc = { key: "none", providerIdx: null, stacks: 10, stackMode: "auto", electroRageStacks: 0, deepen: 0 };
  __T.state.offsetCalc = { key: "tuneBreak", providerIdx: null, skillId: null, stateId: null, stateValue: null, stacks: 3, deepen: 0 };
}

function disableDefaultConfirmedBuffs(indices = null) {
  const allowed = indices == null ? null : new Set([].concat(indices));
  __T.state.slots.forEach((slot, idx) => {
    if (allowed && !allowed.has(idx)) return;
    for (const b of __T.slotBuffs(slot)) {
      const st = __T.buffStatus(slot, idx, b);
      if (st.precondition && !st.gated) __T.setBuffToggle(slot, idx, b.id, false);
    }
  });
}

function expectEqual(actual, expected, label) {
  assert(actual === expected, `${label}: expected ${expected}, got ${actual}`);
}

function visibleText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<\/(option|div|span|label|section|article|li|summary|details|p|h[1-6])>/gi, " | ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[^;]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function indexLoadsAllCharacterFiles() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert(html.includes("<title>wuwa伤害计算器</title>"), "index title should stay wuwa damage calculator");
  const scripts = [...html.matchAll(/<script\s+src="(data\/core\/chara\/[^"]+\.js)"/g)].map((m) => m[1]);
  const missing = charFiles.filter((file) => !scripts.includes(file));
  const extra = scripts.filter((file) => !charFiles.includes(file));
  assert(!missing.length, `index.html missing character scripts: ${missing.join(", ")}`);
  assert(!extra.length, `index.html has unknown character scripts: ${extra.join(", ")}`);
}

function indexLoadsAllBetaFiles() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script\s+src="([^"]+\.js)"/g)].map((m) => m[1]);
  const betaLanguageFiles = jsFilesUnder(path.join(dataDir, "languages"))
    .filter((file) => file.includes("/beta/") || /\/chara\/Beta\d+\.\d+\.\d+\//.test(file));
  const betaFiles = [
    ...betaCoreFiles,
    ...charFiles.filter((file) => /\/Beta\d+\.\d+\.\d+\//.test(file)),
    ...betaLanguageFiles,
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const missing = betaFiles.filter((file) => !scripts.includes(file));
  assert(!missing.length, `index.html missing beta scripts: ${missing.join(", ")}`);
}

function languagePacksAreSplit() {
  for (const lang of SUPPORTED_LANGS) {
    const dir = path.join(root, "data/languages", lang);
    const files = fs.readdirSync(dir).filter((file) => file.endsWith(".js")).sort();
    assert(!files.includes("index.js"), `${lang} language pack should be split into domain files, not a single index.js`);
    assert(files.length >= 2, `${lang} language pack should contain split files`);
    assert(fs.existsSync(path.join(dir, "base.js")), `${lang} language pack should include base.js`);
  }
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  for (const lang of SUPPORTED_LANGS) {
    assert(!html.includes(`data/languages/${lang}/index.js`), "index.html should load split language files, not language index.js files");
  }
}

function coreDataDoesNotContainDisplayTextFields() {
  const displayKeys = [
    "name", "weaponTypeName", "label", "source", "trigger", "excerpt", "desc",
    "entry", "inactiveLabel", "conditionText", "description", "resonanceName", "typeName", "echo",
  ];
  const pattern = new RegExp(`\"(${displayKeys.join("|")})\"\\s*:`);
  const bad = jsFilesUnder(path.join(dataDir, "core")).filter((file) => pattern.test(fs.readFileSync(path.join(root, file), "utf8")));
  assert(!bad.length, `core data should keep display text in language packs only: ${bad.join(", ")}`);
  const aliasBad = charFiles.filter((file) => !/"aliases": \[\]/.test(fs.readFileSync(path.join(root, file), "utf8")));
  assert(!aliasBad.length, `core character aliases should live in language packs only: ${aliasBad.join(", ")}`);
}

function stateAndResourceTokensAreLanguageNeutral() {
  const bad = [];
  const hasCjk = (value) => /[\u3400-\u9fff]/.test(String(value));
  const check = (owner, field, value) => {
    [].concat(value || []).forEach((item) => {
      if (hasCjk(item)) bad.push(`${owner}.${field}: ${item}`);
    });
  };
  const checkResourceRequirement = (owner, field, req) => {
    if (!req) return;
    [].concat(req).forEach((item) => {
      check(owner, `${field}.id`, item?.id);
      check(owner, `${field}.ids`, item?.ids || item?.resources);
      check(owner, `${field}.alternateStates`, item?.alternateStates);
    });
  };

  for (const c of Object.values(window.WUWA.chars)) {
    for (const resource of c.resources || []) {
      check(`${c.id}.resource`, "id", resource.id);
      check(`${c.id}.resource`, "group", resource.group);
    }
    for (const def of c.combatStates || []) {
      const owner = `${c.id}.state.${def.id}`;
      check(owner, "id", def.id);
      check(owner, "defaultValue", def.defaultValue);
      check(owner, "requiresState", def.requiresState);
      check(owner, "requiresAllStates", def.requiresAllStates);
      for (const opt of def.options || []) check(owner, "option.value", opt.value);
    }
    for (const sk of c.skills || []) {
      const owner = `${c.id}.${sk.id}`;
      check(owner, "requiresState", sk.requiresState);
      check(owner, "requiresAllStates", sk.requiresAllStates);
      check(owner, "excludesState", sk.excludesState);
      check(owner, "impliedStates", sk.impliedStates);
      check(owner, "requiresResource", sk.requiresResource);
      check(owner, "requiresResourceFull", sk.requiresResourceFull);
      check(owner, "stackResource", sk.stackResource);
      checkResourceRequirement(owner, "requiresResourceAtLeast", sk.requiresResourceAtLeast);
      checkResourceRequirement(owner, "requiresAllResourcesAtLeast", sk.requiresAllResourcesAtLeast);
      checkResourceRequirement(owner, "requiresResourceSumAtLeast", sk.requiresResourceSumAtLeast);
    }
    for (const b of allBuffs(c)) {
      const owner = `${c.id}.${b.id}`;
      check(owner, "requiresState", b.requiresState);
      check(owner, "requiresAllStates", b.requiresAllStates);
      check(owner, "requiresResource", b.requiresResource);
      check(owner, "stackGroup", b.stackGroup);
      checkResourceRequirement(owner, "multAddByResource", b.multAddByResource);
      checkResourceRequirement(owner, "multScaleAddByResource", b.multScaleAddByResource);
    }
  }
  assert(!bad.length, `state/resource tokens must be language-neutral:\n${bad.join("\n")}`);
}

function initialRenderCompletes() {
  __T.state.lang = "zh-CN";
  __T.render();
  const html = String(board.innerHTML);
  const damageIdx = html.indexOf('id="out-active"');
  const resultModeTabsIdx = html.indexOf('id="result-mode-tabs"');
  const membersIdx = html.indexOf('class="members"');
  const editorIdx = html.indexOf('id="team-editor"');
  const overviewIdx = html.indexOf('class="overview"');
  const stageGridIdx = html.indexOf('class="stage-grid"');
  const targetIdx = html.indexOf('id="target-controls"');
  const settlementIdx = html.indexOf('id="settlement-stage"');
  const panelIdx = html.indexOf('class="stage-card panel-stage"');
  const buffIdx = html.indexOf('class="stage-card buff-stage"');
  const formulaIdx = html.indexOf('id="metric-strip"');
  const skillDetailIdx = html.indexOf('<div id="dmg-type"');
  assert(html.includes("stage-shell"), "initial render did not produce the stage shell");
  assert(html.includes("<h1>wuwa伤害计算器</h1>"), "topbar title should stay wuwa damage calculator");
  assert(html.includes('class="stage-language"') && html.includes('class="stage-language-icon"') && html.includes('class="stage-language-select" data-act="language"') && html.includes('value="zh-CN"') && html.includes('value="en-US"') && html.includes('value="ko"') && html.includes('value="ja-JP"'), "topbar should render an icon language dropdown");
  assert(html.includes('class="stage-github-link"') && html.includes('class="stage-github-icon"') && html.includes("https://github.com/chuan-hane/wuwa-damage-calculator"), "topbar should link to the GitHub repository with its mark");
  assert((html.match(/data-act="echo-detail"/g) || []).length === 3 && html.includes("详细声骸模式"), "team cards should render detailed echo mode switches");
  const sentinelIdx = html.indexOf('id="damage-dock-sentinel"');
  assert(sentinelIdx > damageIdx && sentinelIdx < editorIdx, "damage dock trigger should sit at the end of the damage summary");
  const dock = html.slice(html.indexOf('id="topbar-damage-dock"'), overviewIdx);
  const members = html.slice(membersIdx, resultModeTabsIdx);
  assert((members.match(/data-act="dock-output"/g) || []).length === 3, "the banner should provide all three output buttons");
  assert(html.includes('data-act="team-toggle"') && html.includes('id="team-editor" hidden') && html.includes('data-act="reset-all"'), "team editor should be collapsed initially with edit and reset controls accessible");
  assert((dock.match(/data-act="dock-output"/g) || []).length === 3 && dock.includes("topbar-output-build") && dock.includes("topbar-output-set-icons") && dock.includes("topbar-output-lead"), "fixed damage dock should expose three output slots with build and Echo summaries");
  const formulaHeadIdx = html.indexOf('class="result-formula-head"');
  const targetStageIdx = html.indexOf('class="target-stage"');
  assert(damageIdx >= 0 && targetStageIdx > settlementIdx && targetIdx > targetStageIdx && formulaHeadIdx > targetIdx && formulaIdx > formulaHeadIdx && stageGridIdx > formulaIdx, "the gameplay target block should sit above the separate formula heading and cards");
  assert(membersIdx > overviewIdx && resultModeTabsIdx > membersIdx && damageIdx > resultModeTabsIdx && editorIdx > damageIdx, "team slots, mode tabs, damage and team settings should appear in order");
  assert(panelIdx > stageGridIdx && buffIdx > panelIdx, "the lower columns should contain the character panel and Buff list");
  assert(html.includes('class="panel-echo-box"') && html.includes('data-key="attackPct"') && html.includes('data-key="atkFlat"'), "the framed Echo column should accept both percentage and flat ATK");
  assert(html.includes('class="buff-face buff-gear"') && html.includes('data-act="resource-range"') && html.includes('data-act="char-resource"'), "equipment Buffs need source icons and resource sliders must keep direct numeric input");
  assert(overviewIdx >= 0 && formulaIdx > overviewIdx, "the unified result and formula should share the first card");
  assert(skillDetailIdx > settlementIdx && skillDetailIdx < targetIdx, "skill detail should stay in settlement before target settings");
  assert(html.includes('class="skill-control-row"') && html.indexOf('data-act="skill"') > html.indexOf('class="skill-control-row"') && html.indexOf('data-act="skilllevel"') > html.indexOf('class="skill-control-row"'), "skill and skill level controls should share one row");
  assert(!html.includes('class="mode-tabs"'), "top-right damage mode tabs should not render");
  assert(!html.includes('class="pos-num"'), "top output selector should not render slot numbers");
  assert(!html.includes("damage-formula-panel"), "old formula panel wrapper should not be rendered");
  assert(html.includes('id="result-mode-tabs"') && html.includes('data-mode="skill"') && html.includes('data-mode="effect"') && html.includes('data-mode="offset"'), "the top workbench should expose skill, effect, and offset result modes");
  assert(html.includes('class="stage-card settlement-stage"') && settlementIdx > editorIdx && !html.includes('class="damage-lower') && !html.includes("其它伤害 · 独立结算"), "settlement should render below the team editor");
  assert(html.includes('data-act="skill"') && !html.includes("result-inline-controls") && !html.includes("result-mode-parameters"), "skill mode should retain the original settlement controls without redundant mode parameters");
  assert(!html.includes("减防0%"), "compact damage formulas should not render zero defense shred");
  assert(!html.includes('data-act="offset-char-level"'), "offset calculator should not expose player level selection");
  assert(!html.includes('data-key="charLevel"'), "target controls should not expose player level input");
  assert(html.includes("team-avatar-level"), "team cards should show fixed level badge on character avatars");
  assert(!html.includes('data-act="offset-provider"'), "offset calculator should not expose provider selection");
  assert(!html.includes("<option value=\"none\">不计算</option>"), "offset calculator should not expose a no-calculation option");
  assert(!html.includes('data-act="effect-key"'), "initial non-effect team should not show the abnormal-effect calculator");
  const r = __T.compute();
  assert(r.offset.available, "base Tune Break calculator should be available for ordinary teams");
  expectEqual(r.offset.kind, "tuneBreak", "offset calculator should default to base Tune Break damage");
  assert((r.offset.entries || []).some((entry) => entry.kind === "tuneBreak"), "ordinary teams should include base Tune Break damage entry");
  __T.state.resultMode = "offset";
  __T.render();
  const offsetPage = String(board.innerHTML);
  const offsetControlsIdx = offsetPage.indexOf('id="result-inline-controls"');
  const offsetGearIdx = offsetPage.indexOf('class="gear-summary"');
  assert(offsetPage.includes('class="result-inline-controls"') && offsetPage.includes("谐度破坏伤害"), "offset mode should expose base Tune Break controls without specialist teammates");
  assert(offsetPage.includes('data-act="offset-cost"'), "offset mode should expose target Cost selection");
  assert(offsetControlsIdx > offsetPage.indexOf('id="result-mode-tabs"') && offsetGearIdx > offsetControlsIdx, "offset controls should sit below the compact result switch before the gear summary");
  assert(!offsetPage.includes('class="result-mode-parameters"') && offsetPage.includes('class="stage-card settlement-stage"') && offsetPage.includes('data-act="skill"'), "offset controls should leave the formula clean while the standalone settlement card remains visible");
  const offsetHtml = offsetPage.slice(offsetPage.indexOf('id="result-formula"'), offsetPage.indexOf("</section>", offsetPage.indexOf('id="result-formula"')));
  const offsetFormulaCardsHtml = offsetHtml.slice(offsetHtml.indexOf('class="result-formula-head"'));
  assert(!offsetFormulaCardsHtml.includes('data-act="offset-key"') && !offsetFormulaCardsHtml.includes('data-act="offset-cost"'), "offset selectors should stay outside the formula cards");
  assert(offsetHtml.includes("<span>易伤</span>") && offsetHtml.includes("<span>最终伤害提升</span>") && offsetHtml.includes("<span>固定系数</span>"), "base Tune Break formula should show every multiplier card");
  assert(!offsetHtml.includes("抗性/固定"), "base Tune Break formula should not imply RES is part of Tune Break damage");
  const offsetHeadIdx = offsetHtml.indexOf('class="result-formula-head"');
  const offsetTargetIdx = offsetHtml.indexOf('id="target-controls"');
  const offsetStripIdx = offsetHtml.indexOf('class="metric-strip formula-strip formula-strip--multiply"');
  assert(offsetTargetIdx >= 0 && offsetHeadIdx > offsetTargetIdx && offsetStripIdx > offsetHeadIdx && !offsetHtml.includes("谐度破坏伤害 ="), "offset mode should keep the gameplay target block above the formula heading");
  assert(offsetStripIdx >= 0 && !offsetHtml.includes("<b>×"), "offset formula cards should use the shared formula strip and outer multiply signs");
  assert(offsetHtml.includes('class="metric-card formula-card"') && !offsetHtml.includes("effect-mini-card"), "offset formulas should reuse the main formula card component");
  __T.state.resultMode = "skill";
}

function skillSelectorUsesSelectedLevelMultiplier() {
  resetTeam(["jinhsi"]);
  __T.state.lang = "zh-CN";
  const slot = __T.state.slots[0];
  slot.skill = "na1";
  slot.skillLevels.basicAttack = 5;
  __T.render();
  const html = String(board.innerHTML);
  const detailStart = html.indexOf('<div id="dmg-type"');
  const detailHtml = html.slice(detailStart, html.indexOf('</section>', detailStart));
  assert(html.includes('<option value="na1" selected>第一段 (45.5%)</option>'), "skill selector should show the selected level's actual multiplier");
  assert(!detailHtml.includes('class="formula"') && !detailHtml.includes("0.68452") && !detailHtml.includes("66.47% ×"), "skill detail should hide the internal level-10 conversion formula");

  resetTeam(["phrolova"]);
  __T.state.slots[0].seq = 2;
  __T.state.slots[0].toggles[__T.stateChoiceKey("mechanic_1")] = "mechanic_1_option_1";
  __T.render();
  assert(String(board.innerHTML).includes('<option value="scarlet_coda"') && String(board.innerHTML).includes(' (1815.86%)</option>'), "skill selector should apply sequence-dependent default layers to unselected skills");
}

function splitDamageRendersUnderMainDamage() {
  __T.state.lang = "zh-CN";
  resetTeam(["suisui"]);
  __T.state.damageMode = "normal";
  __T.state.slots[0].resources.cloud_breath = 0;
  __T.state.slots[0].skill = "skill_zephyr";
  __T.render();
  let html = String(board.innerHTML);
  let damageIdx = html.indexOf('id="out-active"');
  let splitIdx = html.indexOf('class="damage-split');
  let metricIdx = html.indexOf('id="metric-strip"');
  let splitHtml = html.slice(splitIdx, html.indexOf('</details>', splitIdx));
  assert(splitIdx > damageIdx && splitIdx < metricIdx, "split damage should render below the large damage number and above metric cards");
  assert(splitHtml.includes("分段伤害：") && !splitHtml.includes("分段公式：") && !splitHtml.includes("23.86% × 6"), "split damage block should not show the percentage formula row");

  __T.state.lang = "en-US";
  __T.render();
  html = String(board.innerHTML);
  splitIdx = html.indexOf('class="damage-split');
  metricIdx = html.indexOf('id="metric-strip"');
  splitHtml = html.slice(splitIdx, html.indexOf('</details>', splitIdx));
  assert(splitHtml.includes("Split DMG:") && !splitHtml.includes("Split formula:") && !splitHtml.includes("分段公式"), "split damage labels should stay localized and omit the percentage formula");
}

function englishRenderCompletes() {
  resetTeam();
  __T.state.lang = "en-US";
  __T.render();
  const html = String(board.innerHTML);
  assert(document.documentElement.lang === "en", "English render should set html lang=en");
  assert(document.title === "Wuthering Waves Damage Calculator", "English render should set the document title");
  assert(html.includes("<h1>Wuthering Waves Damage Calculator</h1>"), "topbar should render the English title");
  assert(html.includes('aria-label="Open GitHub repository"'), "English topbar should localize the GitHub repository link label");
  assert(html.includes("Resonator Panel"), "panel heading should render in English");
  assert(html.includes("Current Attack Buffs"), "buff heading should render in English");
  assert(html.includes("Final DMG") && html.includes("Skill DMG") && html.includes("Off-Tune System"), "unified result modes should use official English DMG wording");
  assert(html.includes("Jinhsi") && html.includes("Ages of Harvest"), "English render should use formal character and weapon names");
  assert(html.includes('value="zh-CN"') && html.includes('value="en-US"') && html.includes('value="ko"') && html.includes('value="ja-JP"'), "all language options should remain available");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("Tune Break DMG"), "English offset mode should use official Tune Break DMG terminology");
  __T.state.resultMode = "skill";
  __T.state.lang = "zh-CN";
  __T.render();
}

function selectSnapshotTarget(target) {
  const targets = window.WUWA_TARGETS;
  targets.selectMode(__T.state.enemy, target.mode);
  targets.selectSeason(__T.state.enemy, target.seasonId);
  targets.selectTarget(__T.state.enemy, target.id);
}

function targetSelectionInterface() {
  resetTeam(["jinhsi"]);
  __T.state.lang = "zh-CN";
  __T.render();
  let html = String(board.innerHTML);
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const appSource = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
  const targets = window.WUWA_TARGETS;
  expectEqual(targets.sortedSeasons("toa").slice(0, 3).map((item) => item.id).join(","), "42,40,39", "ToA seasons should sort newest to oldest");
  expectEqual(targets.sortedSeasons("whiwa").slice(0, 2).map((item) => item.id).join(","), "23,22", "Whiwa seasons should sort newest to oldest");
  expectEqual(targets.sortedSeasons("dpmatrix").slice(0, 2).map((item) => item.id).join(","), "9,8", "Matrix seasons should sort newest to oldest");
  const targetPickerHTML = (page) => {
    const start = page.indexOf('class="formula-target-pick ');
    const end = [page.indexOf('class="formula-target-level"', start), page.indexOf('class="formula-target-cost"', start)]
      .filter((index) => index > start)
      .sort((a, b) => a - b)[0];
    return page.slice(start, end);
  };
  const targetLevelHTML = (page) => {
    const start = page.indexOf('class="formula-target-level"');
    if (start < 0) return "";
    return page.slice(start, page.indexOf("</label>", start));
  };
  const targetChoiceToggleHTML = (page) => {
    const start = page.indexOf('class="combo-btn target-choice-trigger"');
    return page.slice(start, page.indexOf("</button>", start));
  };
  const targetPickerToggleHTML = (page) => {
    const start = page.indexOf('class="combo-btn target-picker-trigger"');
    return page.slice(start, page.indexOf("</button>", start));
  };
  assert(html.includes('data-act="target-mode"') && html.includes('data-act="target-pick"'), "target toolbar should expose linked mode and target-attribute selectors");
  assert(html.includes('class="target-stage"') && html.includes("今汐") && html.includes("衍射抗性"), "the gameplay block should summarize the active damage element and target resistance");
  assert(html.includes('class="element-icon element-icon--spectro target-summary-icon"') && html.includes('class="element-icon-image" src="assets/icons/elements/spectro.webp"'), "target summary should show the actual damage element icon through the shared component");
  assert(html.includes('class="element-badge"><span class="element-icon element-icon--spectro"'), "skill element should use the same shared component as target controls and summary");
  assert(html.includes('id="target-summary"') && appSource.includes('replaceOuterHTML("target-summary", targetSummaryHTML(r))'), "target summary should refresh immediately with target-level and resistance input changes");
  assert(css.includes(".target-stage") && css.includes(".formula-target-toggle {\n  align-self: end;"), "the gameplay block should align the selectors and More button on the same baseline");
  assert(/\.formula-target-primary\s*\{[^}]*justify-content: start;[^}]*display: flex;[^}]*flex-wrap: wrap;/.test(css), "the gameplay selectors should align at the start and wrap when necessary");
  assert(css.includes(".formula-target-primary select,\n.target-buff-controls select {\n  appearance: none;") && css.includes("background-image: linear-gradient(45deg, transparent 50%, var(--muted) 50%)"), "the gameplay selectors should reuse the standard custom caret style");
  assert(css.includes(".element-icon {") && css.includes("width: 1em;") && css.includes("height: 1em;") && css.includes(".element-icon-image {") && css.includes("filter: grayscale(1) brightness(0.55) contrast(10);") && css.includes(".element-icon--aero {") && css.includes(".element-icon--none {") && !css.includes(".target-control-icon--element") && !css.includes(".target-resistance-icon {"), "all attribute icons should share one high-contrast element treatment, including the neutral option");
  assert(html.includes("→ 目标 "), "target summary should label the text after the arrow as the target");
  assert(css.includes(".combo-btn {") && css.includes(".combo-pop {") && css.includes(".combo-search {") && css.includes(".combo-opt {") && css.includes(".target-choice.show-preview .target-choice-tooltip {") && appSource.includes("showTargetChoicePreview"), "icon target selectors should reuse the character and weapon combo component while keeping floating Buff previews");
  assert(!css.includes(".target-choice-toggle {") && !css.includes(".target-choice-pop {") && !css.includes("background: rgba(54, 54, 54, 0.82);"), "target selectors should not maintain a separate popup skin");
  const targetControls = /\.formula-target-field \.combo-btn,\s*\.target-buff-select \.combo-btn\b[^{]*\{[^}]*\bheight:\s*35px;[^}]*min-height:\s*35px;/;
  const targetIcons = /\.formula-target-field \.combo-ic,\s*\.target-buff-select \.combo-ic\s*\{[^}]*width:\s*22px;[^}]*height:\s*22px;/;
  assert(targetControls.test(css) && targetIcons.test(css), "target and Buff pickers should use 22px icons within the shared 35px controls");
  assert(html.includes('class="combo target-choice target-picker-combo"') && html.includes('class="combo-btn target-picker-trigger"') && targetPickerHTML(html).includes('class="combo-search"') && targetPickerHTML(html).includes('class="combo-list"'), "target attributes should use the complete character and weapon combo structure");
  assert(!html.includes('class="res-help') && !html.includes("目标属性抗性参考"), "the old resistance reference table should be removed");
  assert(targetLevelHTML(html).includes('data-act="target-level"') && !targetLevelHTML(html).includes("disabled") && !html.includes('data-act="target-resistance"'), "Open World enemy level should stay editable in the primary gameplay row while six-resistance overrides stay inside More");
  const openWorldTargets = targets.targetsFor("openWorld", "default");
  expectEqual(openWorldTargets.length, 7, "Open World attribute choices");
  const openWorldGroups = targets.groupedTargets("openWorld", "default");
  expectEqual(openWorldGroups.length, 1, "Open World attribute group count");
  expectEqual(openWorldGroups[0].items.map(targets.targetOptionName).join(","), "无属性,冷凝,热熔,导电,气动,衍射,湮灭", "Open World attribute labels");
  assert(targetPickerToggleHTML(html).includes('src="assets/icons/elements/physical.webp"') && targetPickerHTML(html).includes('class="combo-ic target-combo-ic element-icon--none"'), "Open World neutral attribute should use its local physical icon instead of an empty slot");
  assert(["physical", ...targets.elements()].every((name) => targetPickerHTML(html).includes(`src="assets/icons/elements/${name}.webp"`)), "every Open World attribute option should render a local icon");
  const attributeLabels = new Set(["无属性", ...targets.elements().map((element) => window.WUWA_LANGUAGES.element(element))]);
  ["toa", "dpmatrix"].forEach((mode) => targets.seasons(mode).forEach((season) => {
    targets.targetPaths(mode, season.id).forEach((targetPath) => {
      targets.groupedTargets(mode, season.id, targetPath.id).forEach((group) => {
        const labels = group.items.map((item) => targets.targetOptionName(item));
        assert(labels.every((label) => attributeLabels.has(label)), `${mode} target choices should retain their attribute names`);
        const profiles = group.items.map((item) => JSON.stringify([item.element, item.level, item.resistances, item.gameplay]));
        expectEqual(new Set(profiles).size, profiles.length, `${mode} target choices should deduplicate equal settlement profiles`);
      });
    });
  }));
  targets.seasons("whiwa").forEach((season) => targets.targetPaths("whiwa", season.id).forEach((targetPath) => {
    const choices = targets.groupedTargets("whiwa", season.id, targetPath.id).flatMap((group) => group.items);
    expectEqual(choices.map((item) => item.id).join(","), targetPath.items.map((item) => item.id).join(","), `Whiwa ${season.id} ${targetPath.id} target order`);
  }));
  assert(html.includes("目标属性") && !targetPickerHTML(html).includes("%") && !targetPickerHTML(html).includes("级") && !targetPickerHTML(html).includes("先锋幼岩") && !targetPickerHTML(html).includes("optgroup"), "Open World target picker should expose attributes without resistance values, levels, or monster names");
  const glacioTarget = openWorldTargets.find((item) => targets.targetOptionName(item) === "冷凝");
  targets.selectTarget(__T.state.enemy, glacioTarget.id);
  expectEqual(targets.context(__T.state.enemy, "glacio").resistance, 40, "Glacio target automatic matching resistance");
  expectEqual(targets.context(__T.state.enemy, "spectro").resistance, 10, "Glacio target automatic non-matching resistance");
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes("冷凝 90级") && html.includes("衍射抗性10%"), "target summary should show the selected attribute and automatically derived current resistance");
  assert(targetPickerToggleHTML(html).includes('class="combo-ic target-combo-ic element-icon--glacio"') && targetPickerToggleHTML(html).includes('class="element-icon-image" src="assets/icons/elements/glacio.webp"'), "Open World attribute selection should show its local icon through the shared combo component");
  assert(html.indexOf('class="formula-target-pick ') < html.indexOf('class="formula-target-level"') && html.indexOf('class="formula-target-level"') < html.indexOf('class="formula-target-cost"') && html.indexOf('class="formula-target-cost"') < html.indexOf('class="formula-target-toggle'), "enemy level should stay on the primary row before Cost and More");
  expectEqual((html.match(/data-act="offset-cost"/g) || []).length, 1, "skill mode gameplay Cost selector count");
  assert(html.includes('<option value="10027" selected>4C</option>'), "gameplay Cost selector should keep compact 1C/3C/4C labels");

  __T.state.enemy.targetLevelOverride = 81;
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes('data-act="target-level" value="81"') && html.includes("81级") && !targetPickerHTML(html).includes("级"), "enemy-level override should update the level control and summary without leaving a stale level in the target picker");
  targets.clearOverrides(__T.state.enemy);

  for (const mode of targets.modeOrder) {
    targets.selectMode(__T.state.enemy, mode);
    __T.render();
    html = String(board.innerHTML);
    expectEqual((html.match(/data-act="offset-cost"/g) || []).length, 1, `${mode} gameplay Cost selector count`);
    const levelHTML = targetLevelHTML(html);
    assert(mode === "openWorld"
      ? levelHTML.includes('data-act="target-level"') && !levelHTML.includes("disabled")
      : !levelHTML && !html.includes('data-act="target-level"'), `${mode} enemy-level visibility`);
  }

  __T.state.enemy.harmonyBase = 2149;
  __T.state.resultMode = "offset";
  __T.render();
  html = String(board.innerHTML);
  expectEqual((html.match(/data-act="offset-cost"/g) || []).length, 2, "linked gameplay and offset Cost selector count");
  expectEqual((html.match(/<option value="2149" selected>/g) || []).length, 2, "linked gameplay and offset 3C selection");
  __T.state.enemy.harmonyBase = 716;
  __T.render();
  html = String(board.innerHTML);
  expectEqual((html.match(/<option value="716" selected>/g) || []).length, 2, "linked gameplay and offset 1C selection");
  __T.state.resultMode = "skill";
  __T.state.enemy.harmonyBase = 10027;
  targets.selectMode(__T.state.enemy, "openWorld");

  targets.selectMode(__T.state.enemy, "toa");
  __T.render();
  html = String(board.innerHTML);
  const toaPaths = window.WUWA_TARGETS.targetPaths("toa", __T.state.enemy.targetSeasonId);
  const toaTarget = targets.target(__T.state.enemy.targetId);
  const toaTargetName = window.WUWA_LANGUAGES.localeData("zh-CN", "targetNames", toaTarget.nameId)?.name || "";
  const toaPicker = targetPickerHTML(html);
  const toaChoices = targets.groupedTargets("toa", __T.state.enemy.targetSeasonId, targets.selectedPathId(__T.state.enemy), toaTarget.id).flatMap((group) => group.items);
  expectEqual(toaPaths.length, 6, "ToA current season tower/floor choices");
  assert(html.includes('data-act="target-season"') && html.includes('data-act="target-path"') && html.includes("逆境深塔") && html.includes("残响之塔 → 4层"), "ToA should expose season and only the retained tower/floor choices in the primary row");
  assert(!targetLevelHTML(html) && !html.includes('data-act="target-level"'), "ToA should hide its fixed enemy-level control");
  const fixedToaLevel = targets.context(__T.state.enemy, "spectro").enemyLevel;
  __T.state.enemy.targetLevelOverride = fixedToaLevel + 7;
  expectEqual(targets.context(__T.state.enemy, "spectro").enemyLevel, fixedToaLevel, "ToA should ignore stale manual enemy-level overrides");
  assert(html.includes('data-act="target-buff-toggle"'), "ToA current stage controls should appear in the gameplay block");
  expectEqual(new Set(toaChoices.map(targets.targetOptionName)).size, toaChoices.length, "ToA target attributes should be deduplicated");
  assert(targetPickerToggleHTML(html).includes(`src="assets/icons/elements/${toaTarget.element}.webp"`) && (!toaTargetName || !toaPicker.includes(toaTargetName)) && !html.includes("target-gameplay-combo-ic--matrix"), "ToA should show only the selected attribute and its element icon");

  targets.selectMode(__T.state.enemy, "whiwa");
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes("9层 · 急潮") && html.includes("10层 · 狂澜") && html.includes("11层 · 海魇") && html.includes("无尽层 · 无尽湍渊"), "Whiwa target groups should identify floors 9-11 and Endless");
  assert(html.includes('data-act="target-season"') && html.includes('data-act="target-buff-choice"') && html.includes("信物"), "Whiwa should expose season and a single Token selector");
  const whiwaSelected = targets.target(__T.state.enemy.targetId);
  const whiwaTargetName = window.WUWA_LANGUAGES.localeData("zh-CN", "targetNames", whiwaSelected.nameId)?.name || "";
  const whiwaPath = targets.targetPaths("whiwa", __T.state.enemy.targetSeasonId).find((path) => path.id === targets.selectedPathId(__T.state.enemy));
  const whiwaGroups = targets.groupedTargets("whiwa", __T.state.enemy.targetSeasonId, whiwaPath.id, whiwaSelected.id);
  const whiwaChoices = whiwaGroups.flatMap((group) => group.items);
  const whiwaRenderedIds = [...targetPickerHTML(html).matchAll(/data-act="target-pick" data-value="([^"]+)"/g)].map((match) => match[1]);
  expectEqual(whiwaChoices.map((item) => item.id).join(","), whiwaPath.items.map((item) => item.id).join(","), "Whiwa target attributes should preserve source wave order");
  expectEqual(whiwaRenderedIds.join(","), whiwaPath.items.map((item) => item.id).join(","), "Whiwa target picker should render every source target in order");
  assert(whiwaGroups.some((group) => new Set(group.items.map(targets.targetOptionName)).size < group.items.length), "Whiwa target picker should retain repeated attributes within a wave");
  assert(targetPickerToggleHTML(html).includes(`src="assets/icons/elements/${whiwaSelected.element}.webp"`) && (!whiwaTargetName || !targetPickerHTML(html).includes(whiwaTargetName)), "Whiwa should show only the selected attribute and its element icon");
  assert(html.includes('class="combo target-choice"') && html.includes('class="combo-btn target-choice-trigger"') && html.includes('class="combo-search"') && html.includes('class="combo-list"') && html.includes('class="combo-opt'), "Whiwa Token selector should use the same full combo structure as character and weapon selectors");
  assert(html.includes('class="combo-group-label" role="presentation">金色信物') && html.includes('class="combo-group-label" role="presentation">紫色信物'), "Whiwa Token selector should group the gold and purple options");
  for (const name of ["眷属-珍奇契约", "镌刻者—长夜孤灯", "希冀者—长夜孤灯", "编造者—长夜孤灯", "慰藉者—长夜孤灯", "狂欢者—船长印章"]) {
    assert(html.includes(name), `Whiwa Token selector should include current purple Token ${name}`);
  }
  const whiwaTarget = whiwaSelected;
  const tokenGroup = whiwaTarget.gameplay.choiceGroups[0];
  expectEqual((html.match(/data-preview=/g) || []).length, tokenGroup.optionIds.length, "Whiwa Token options should expose floating previews before selection");
  expectEqual((html.match(/class="formula-card-tip target-choice-tooltip"/g) || []).length, 1, "Whiwa Token selector should reuse one formula-card tooltip");
  assert(tokenGroup.optionIds.every((id) => html.includes(targets.gameplayBuffDescription(targets.gameplayBuff(id)))) && !html.includes('class="target-buff-description"'), "Whiwa Token effects should live in option previews instead of a post-selection description");
  for (const qualityId of [5, 4]) {
    const tokenId = tokenGroup.optionIds.find((id) => Number(targets.gameplayBuff(id).qualityId) === qualityId);
    const token = targets.gameplayBuff(tokenId);
    targets.setGameplayChoice(__T.state.enemy, tokenGroup.id, tokenId);
    __T.render();
    html = String(board.innerHTML);
    const tokenIcon = window.WUWA_ICON_ASSETS.targetGameplay.whiwa[String(token.localeRef.itemId)];
    const qualityClass = qualityId === 5 ? "target-gameplay-combo-ic--gold" : "target-gameplay-combo-ic--purple";
    const selectedToggle = targetChoiceToggleHTML(html);
    assert(tokenIcon && selectedToggle.includes(`src="${tokenIcon}"`) && selectedToggle.includes(qualityClass), `Whiwa quality ${qualityId} Token should show its local icon and rarity treatment without changing the control height`);
  }

  targets.selectMode(__T.state.enemy, "dpmatrix");
  __T.render();
  html = String(board.innerHTML);
  const matrixPaths = window.WUWA_TARGETS.targetPaths("dpmatrix", __T.state.enemy.targetSeasonId);
  expectEqual(matrixPaths.length, 3, "Matrix current season wave choices");
  assert(html.includes('data-act="target-season"') && html.includes("终焉矩阵·奇点扩张") && html.includes("波次 1") && !html.includes("轮次 1"), "Matrix should expose season, the full Singularity Expansion name, and three player-facing wave choices");
  window.WUWA_TARGETS.selectPath(__T.state.enemy, matrixPaths[2].id);
  expectEqual(window.WUWA_TARGETS.target(__T.state.enemy.targetId).stageId, 3, "Matrix wave selector should change the active target group");
  const matrixTarget = targets.target(__T.state.enemy.targetId);
  const matrixGroup = matrixTarget.gameplay.choiceGroups[0];
  const matrixBuff = targets.gameplayBuff(matrixGroup.optionIds[0]);
  expectEqual((html.match(/data-act="target-buff-choice"/g) || []).length, matrixGroup.optionIds.length + 1, "Matrix should expose one hoverable option for every enhancement plus the unselected choice");
  expectEqual((html.match(/data-preview=/g) || []).length, matrixGroup.optionIds.length, "Matrix enhancement options should expose floating previews before selection");
  expectEqual((html.match(/class="formula-card-tip target-choice-tooltip"/g) || []).length, 1, "Matrix enhancement selector should reuse one formula-card tooltip");
  targets.setGameplayChoice(__T.state.enemy, matrixGroup.id, matrixBuff.id);
  __T.render();
  html = String(board.innerHTML);
  const matrixTargetName = window.WUWA_LANGUAGES.localeData("zh-CN", "targetNames", matrixTarget.nameId)?.name || "";
  const matrixBuffIcon = window.WUWA_ICON_ASSETS.targetGameplay.dpmatrix[String(matrixBuff.localeRef.buffId)];
  const matrixToggle = targetChoiceToggleHTML(html);
  assert(matrixBuffIcon && targetPickerToggleHTML(html).includes(`src="assets/icons/elements/${matrixTarget.element}.webp"`) && (!matrixTargetName || !targetPickerHTML(html).includes(matrixTargetName)) && matrixToggle.includes(`src="${matrixBuffIcon}"`) && matrixToggle.includes("target-gameplay-combo-ic--matrix"), "Matrix should show only the selected attribute icon and the chosen enhancement icon through the shared combo component");

  __T.state.showTargetExtras = true;
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes('data-act="target-season"') && !targetLevelHTML(html) && !html.includes('data-act="target-custom"'), "seasonal modes should hide the fixed enemy-level control without adding a custom-target mode");
  assert(html.indexOf('data-act="target-season"') < html.indexOf('class="target-summary"') && !html.includes('class="formula-target-level"'), "season should remain in the primary gameplay row without a fixed enemy-level field");
  expectEqual((html.match(/data-act="target-resistance"/g) || []).length, 6, "More should expose all six attribute resistance inputs");
  expectEqual((html.match(/target-resistance-icon/g) || []).length, 6, "More should show six resistance icons through the shared element component");
  assert(html.includes("完整六属性抗性") && html.includes("目标数据更新于") && !html.includes("target-source-parts"), "More should show the complete resistance array and update date without an extra metadata row");
  targets.selectMode(__T.state.enemy, "openWorld");
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes('data-act="target-level"') && !html.includes('data-act="target-season"') && !html.includes('data-act="target-custom"'), "Open World More should omit meaningless season and custom-target controls");
  __T.state.showTargetExtras = false;
}

function targetApiFixtureRegressions() {
  const monster = targetSync.normalizeMonsterResistance(targetFixtures.monster);
  expectEqual(monster.glacio, 10, "monster API basis-point Glacio normalization");
  expectEqual(monster.havoc, 40, "monster API basis-point Havoc normalization");

  const toaTargets = {};
  const toaIds = targetSync.buildToaSeason(targetFixtures.toa, 37, toaTargets);
  const toa = toaTargets[toaIds[0]];
  expectEqual(toa.level, 90, "ToA fixture enemy level");
  expectEqual(toa.resistances.glacio, 20, "ToA fixture percent resistance unit");
  expectEqual(toa.resistances.havoc, 60, "ToA fixture matching resistance");
  expectEqual(toa.resistances.aero, 10, "ToA fixture explicit stage resistance adjustment");
  assert(toa.resistance.sourceKind === "stageFinal" && toa.resistance.includesModeModifiers && !toa.resistance.modifiers.some((modifier) => modifier.kind === "modeBase"), "ToA final resistance should never receive another mode-base stack");
  assert(targetSync.toaSeasonCoverage(targetFixtures.toa).complete, "complete ToA fixture should be accepted");
  assert(!targetSync.toaSeasonCoverage(targetFixtures.toaIncomplete).complete, "ToA fixture without level and resistance fields should be excluded");
  assert(targetSync.toaSeasonCoverage(targetFixtures.toaCurrent).complete, "current ToA fixture should include final levels and six-attribute resistance");
  expectEqual(
    targetSync.toaCalibrationSeasonId(
      [{ id: 38 }, { id: 39 }],
      new Map([["38", targetFixtures.toaCurrent], ["39", targetFixtures.toaComposed]])
    ),
    "38",
    "ToA resistance calibration should use the latest complete stage-final season"
  );
  const currentToaTargets = {};
  const currentToaGameplay = {};
  const currentToaIds = targetSync.buildToaSeason(targetFixtures.toaCurrent, 38, currentToaTargets, [], currentToaGameplay);
  expectEqual(currentToaIds.length, 2, "current ToA fixture target count");
  const currentMultiAttribute = Object.values(currentToaTargets).find((target) => target.recordId === 415);
  expectEqual(currentMultiAttribute.level, 100, "current ToA enemy level");
  expectEqual(currentMultiAttribute.resistances.glacio, 20, "current ToA final base resistance");
  expectEqual(currentMultiAttribute.resistances.fusion, 10, "current ToA explicit resistance reduction");
  expectEqual(currentMultiAttribute.resistances.electro, 30, "current ToA explicit resistance increase");
  expectEqual(currentMultiAttribute.resistances.aero, 70, "current ToA matching resistance");
  assert(currentMultiAttribute.resistance.sourceKind === "stageFinal" && currentMultiAttribute.resistance.includesModeModifiers, "current ToA should identify stage-final resistance");
  expectEqual(currentMultiAttribute.resistance.modifiers.filter((modifier) => modifier.kind === "modeBase").length, 0, "current ToA final resistance must not receive a mode-base restack");
  const currentConditional = Object.values(currentToaTargets).find((target) => target.recordId === 417);
  expectEqual(currentConditional.resistances.glacio, 35, "current ToA conditional resistance should default active once");
  expectEqual(currentConditional.resistances.electro, 75, "current ToA conditional matching resistance should default active once");
  assert(currentConditional.gameplay.controlIds.some((id) => id.endsWith("resistance-removed")), "current ToA conditional resistance should expose a removal control");

  const composedToaLevels = targetSync.toaLevelMap(targetFixtures.toaComposedLevels, 39);
  assert(targetSync.toaLevelCoverage(targetFixtures.toaComposed, composedToaLevels).complete, "reviewed current ToA level fixture should cover every target");
  const composedToaTargets = {};
  const composedToaGameplay = {};
  const composedMonsterDetails = new Map([[targetFixtures.toaComposedMonster.Id, targetFixtures.toaComposedMonster]]);
  const composedToaIds = targetSync.buildToaSeason(targetFixtures.toaComposed, 39, composedToaTargets, [], composedToaGameplay, composedMonsterDetails, composedToaLevels);
  expectEqual(composedToaIds.length, 1, "current composed ToA fixture target count");
  const composedToa = composedToaTargets[composedToaIds[0]];
  expectEqual(composedToa.level, 90, "current composed ToA reviewed enemy level");
  expectEqual(composedToa.resistances.glacio, 20, "current composed ToA mode-base resistance");
  expectEqual(composedToa.resistances.fusion, 60, "current composed ToA matching resistance");
  expectEqual(composedToa.resistances.electro, 10, "current composed ToA explicit resistance reduction");
  assert(composedToa.resistance.sourceKind === "composed" && composedToa.resistance.includesModeModifiers, "current ToA should identify complete composed resistance");
  expectEqual(composedToa.resistance.modifiers.filter((modifier) => modifier.kind === "modeBase").length, 1, "current ToA mode base application count");
  const conditionalRecord = JSON.parse(JSON.stringify(targetFixtures.toa.sample));
  conditionalRecord.id = 400;
  conditionalRecord.areaNum = 2;
  conditionalRecord.floor = 3;
  conditionalRecord.buffs = [{ id: 92008180, desc: "敌方全属性抗性提升15%。敌方受到异常效应伤害时移除。" }];
  const conditionalExclusions = [];
  const mixedToaTargets = {};
  const mixedGameplayBuffs = {};
  const mixedToaIds = targetSync.buildToaSeason({ base: targetFixtures.toa.sample, conditional: conditionalRecord }, 37, mixedToaTargets, conditionalExclusions, mixedGameplayBuffs);
  expectEqual(mixedToaIds.length, 2, "ToA conditional resistance record should remain selectable");
  const conditionalTarget = Object.values(mixedToaTargets).find((target) => target.recordId === conditionalRecord.id);
  expectEqual(conditionalTarget.resistances.glacio, 35, "ToA conditional resistance should default to active");
  assert(conditionalTarget.gameplay.controlIds.length === 1 && conditionalExclusions.length === 0, "ToA conditional resistance should expose a removal control instead of excluding the target");

  const whiwaTargets = {};
  const whiwaGameplayBuffs = {};
  const monsterDetails = new Map([[targetFixtures.monster.Id, targetFixtures.monster]]);
  const whiwaIds = targetSync.buildWhiwaSeason(targetFixtures.whiwa, 19, whiwaTargets, monsterDetails, whiwaGameplayBuffs);
  const whiwa = whiwaTargets[whiwaIds[0]];
  expectEqual(whiwa.level, 90, "Whiwa order 9 fixture level");
  expectEqual(whiwa.resistances.glacio, 20, "Whiwa intrinsic plus mode-base resistance");
  expectEqual(whiwa.resistances.aero, 40, "Whiwa explicit attribute resistance increase");
  expectEqual(whiwa.resistances.havoc, 50, "Whiwa matching intrinsic plus mode-base resistance");
  const tokenQualities = whiwa.gameplay.choiceGroups[0].optionIds.map((id) => whiwaGameplayBuffs[id].qualityId).sort();
  expectEqual(tokenQualities.join(","), "4,4,4,4,4,4,5,5,5", "Whiwa fixture complete purple and gold Token qualities");

  const currentWhiwaTargets = {};
  const currentWhiwaGameplay = {};
  const currentWhiwaIds = targetSync.buildWhiwaSeason(targetFixtures.whiwaCurrent, 20, currentWhiwaTargets, monsterDetails, currentWhiwaGameplay);
  const currentWhiwa = currentWhiwaTargets[currentWhiwaIds[0]];
  expectEqual(currentWhiwa.level, 90, "current Whiwa order 9 fixture level");
  expectEqual(currentWhiwa.resistances.aero, 40, "current Whiwa explicit attribute resistance increase");
  expectEqual(currentWhiwa.resistance.modifiers.filter((modifier) => modifier.kind === "modeBase").length, 1, "current Whiwa mode base application count");
  const currentTokenGroup = currentWhiwa.gameplay.choiceGroups[0];
  expectEqual(currentTokenGroup.optionIds.length, 9, "current Whiwa complete Token option count");
  const currentCaptain = currentWhiwaGameplay[currentTokenGroup.optionIds.find((id) => id.includes(":71500094:"))];
  assert(currentCaptain.effects.some((effect) => effect.zone === "amplify" && effect.value === 25), "current Whiwa purple Token structure");
  const currentShuttle = currentWhiwaGameplay[currentTokenGroup.optionIds.find((id) => id.includes(":71500096:"))];
  assert(currentShuttle.effects.some((effect) => effect.effect === "fusion" && effect.value === 100), "current Whiwa Fusion Burst Token structure");

  const historicalMatrixTargets = {};
  const historicalMatrixGameplay = {};
  const historicalMatrixIds = targetSync.buildMatrixSeason(targetFixtures.dpmatrixHistorical, 6, historicalMatrixTargets, historicalMatrixGameplay);
  expectEqual(historicalMatrixIds.length, 3, "historical Matrix fixture should retain all three player-facing waves");
  expectEqual(Object.keys(historicalMatrixGameplay).length, 7, "historical Matrix fixture should retain its reviewed enhancement structure");

  const matrixTargets = {};
  const matrixGameplay = {};
  const matrixIds = targetSync.buildMatrixSeason(targetFixtures.dpmatrix, 7, matrixTargets, matrixGameplay);
  expectEqual(matrixIds.length, 15, "Matrix fixture should expose all 15 current player-facing targets");
  expectEqual(Array.from(new Set(matrixIds.map((id) => matrixTargets[id].stageId))).sort().join(","), "1,2,3", "Matrix fixture wave choices");
  expectEqual([1, 2, 3].map((round) => matrixIds.filter((id) => matrixTargets[id].stageId === round).length).join(","), "5,5,5", "Matrix fixture targets per round");
  expectEqual([1, 2, 3].map((round) => Array.from(new Set(matrixIds.filter((id) => matrixTargets[id].stageId === round).map((id) => matrixTargets[id].level))).join("/")).join(","), "100,110,120", "Matrix fixture levels per round");
  matrixIds.forEach((id) => {
    const target = matrixTargets[id];
    expectEqual(target.resistances[target.element], 40, `Matrix ${id} matching resistance`);
    targetSync.ELEMENTS.filter((element) => element !== target.element).forEach((element) => {
      expectEqual(target.resistances[element], 20, `Matrix ${id} base ${element} resistance`);
    });
  });
  expectEqual(Object.keys(matrixGameplay).length, 7, "Matrix current reviewed enhancement structure count");
  const matrixNegative = matrixGameplay["dpmatrix:7:30:enhancement"];
  const matrixEcho = matrixGameplay["dpmatrix:7:31:enhancement"];
  const matrixTune = matrixGameplay["dpmatrix:7:32:enhancement"];
  const matrixGeneral = matrixGameplay["dpmatrix:7:33:enhancement"];
  assert(matrixNegative.effects.some((effect) => effect.effect === "frost" && effect.value === 80), "Matrix Negative Status enhancement should include Glacio Chafe final DMG");
  assert(matrixEcho.effects.some((effect) => effect.damageTypes?.includes("echoSkill") && effect.value === 30) && matrixEcho.effects.some((effect) => effect.element === "havoc" && effect.value === 20) && matrixEcho.effects.some((effect) => effect.damageTypes?.includes("resonanceSkill") && effect.value === 20), "Matrix Echo Skill enhancement should retain all three fixed effects");
  assert(matrixTune.effects.length === 0 && Object.values(matrixGameplay).filter((buff) => buff.parentId === matrixTune.id).length === 2, "Matrix Tune Break enhancement should expose two independent trigger confirmations");
  assert(matrixGeneral.effects.some((effect) => !effect.damageTypes && effect.value === 20) && matrixGeneral.effects.some((effect) => effect.damageTypes?.includes("heavy") && effect.value === 20), "Matrix General enhancement should include all-DMG and Heavy Attack effects");
}

function targetSnapshotCoverage() {
  const data = window.WUWA_TARGET_DATA;
  const targets = Object.values(data.targets);
  assert(data.schemaVersion === 2 && data.snapshot.apiVersion, "target snapshot should record schema and API version");
  const snapshotText = JSON.stringify(data.snapshot);
  for (const key of ["provider", "apiBase", "docsUrl", "openapiUrl", "levelEvidenceUrl", "resistanceEvidenceId"]) {
    assert(!snapshotText.includes(`"${key}"`), `target snapshot should omit connection metadata: ${key}`);
  }
  assert(data.snapshot.syncedAt && data.snapshot.currentSeasons.toa && data.snapshot.currentSeasons.whiwa && data.snapshot.currentSeasons.dpmatrix, "target snapshot should record sync time and current seasons");
  for (const mode of ["toa", "whiwa", "dpmatrix"]) {
    expectEqual(data.snapshot.currentSeasons[mode], data.modes[mode].currentSeasonId, `${mode} snapshot metadata should match the mode default`);
  }
  assert(targets.length > 0, "target snapshot should contain targets");
  targets.forEach((target) => {
    assert(Number.isFinite(target.level), `${target.id}: target level missing`);
    targetSync.ELEMENTS.forEach((element) => assert(Number.isFinite(target.resistances[element]), `${target.id}: ${element} resistance missing`));
    assert(target.resistance && typeof target.resistance.includesModeModifiers === "boolean", `${target.id}: resistance modifier inclusion flag missing`);
  });

  const toaSeasonIds = new Set(data.modes.toa.seasons.map((season) => Number(season.id)));
  assert(Array.from(toaSeasonIds).every((id) => id >= 32), "ToA seasons without complete level and resistance data should be omitted");
  assert(toaSeasonIds.has(38) && toaSeasonIds.has(39) && toaSeasonIds.has(40) && toaSeasonIds.has(42), "current, historical, and calibration ToA seasons should be included");
  expectEqual(data.modes.toa.currentSeasonId, "42", "ToA should default to the current season");
  assert((data.snapshot.exclusions.toaSeasons || []).some((item) => Number(item.seasonId) === 31), "snapshot should record excluded incomplete ToA seasons");
  assert((data.snapshot.exclusions.toaRecords || []).every((item) => item.reason === "unparsedResistanceModifier"), "snapshot should only omit ToA records whose resistance modifier is not structurally proven");
  const toaTargets = targets.filter((target) => target.mode === "toa");
  assert(toaTargets.every((target) => (target.areaId === 1 && target.stageId === 4) || (target.areaId === 2 && [1, 2, 3, 4].includes(target.stageId)) || (target.areaId === 3 && target.stageId === 4)), "ToA snapshot should keep only left 4, middle 1-4, and right 4");
  const calibrationToaTargets = toaTargets.filter((target) => target.seasonId === "38");
  assert(calibrationToaTargets.every((target) => target.level === (target.areaId === 2 ? 100 : 90)), "ToA calibration target levels should match the stage-final data");
  assert(calibrationToaTargets.every((target) => target.resistance.sourceKind === "stageFinal" && target.resistance.includesModeModifiers), "ToA calibration targets should carry stage-final resistance metadata");
  assert(calibrationToaTargets.every((target) => !target.resistance.modifiers.some((modifier) => modifier.kind === "modeBase")), "ToA calibration resistance should not be restacked");
  const currentToaTargets = toaTargets.filter((target) => target.seasonId === "42");
  assert(currentToaTargets.length === 14, "current ToA season should retain all 14 reviewed targets");
  assert(currentToaTargets.every((target) => target.level === (target.areaId === 2 ? 100 : 90)), "current ToA target levels should retain the stage-final per-monster values");
  assert(currentToaTargets.every((target) => target.resistance.sourceKind === "stageFinal" && target.resistance.includesModeModifiers), "current ToA targets should carry complete stage-final resistance metadata");
  assert(currentToaTargets.every((target) => !target.resistance.modifiers.some((modifier) => modifier.kind === "modeBase")), "current ToA final resistance should not be restacked");
  const whiwaTargets = targets.filter((target) => target.mode === "whiwa");
  assert(whiwaTargets.every((target) => [9, 10, 11, 12].includes(target.stageOrder)), "Whiwa floors 1-8 should be omitted");
  assert(whiwaTargets.every((target) => target.level === (target.stageOrder === 12 ? 100 : 90)), "Whiwa snapshot should use level 90 for orders 9-11 and level 100 for endless");
  assert(data.modes.whiwa.seasons.some((season) => Number(season.id) === 23), "current Whiwa season should be included");
  expectEqual(data.modes.whiwa.currentSeasonId, "23", "Whiwa should default to the current season");
  const whiwaTokens = Object.values(data.gameplayBuffs).filter((buff) => buff.mode === "whiwa" && buff.control === "option");
  for (const seasonId of ["19", "20", "21", "22", "23"]) {
    const seasonalTokens = whiwaTokens.filter((buff) => buff.id.startsWith(`whiwa:${seasonId}:`));
    expectEqual(seasonalTokens.filter((buff) => buff.qualityId === 4).length, 6, `Whiwa ${seasonId} purple Token count`);
    expectEqual(seasonalTokens.filter((buff) => buff.qualityId === 5).length, 3, `Whiwa ${seasonId} gold Token count`);
  }
  expectEqual(data.snapshot.synthesis.gameplayBuffs.whiwaSelectableTokenCounts.purple, 6, "Whiwa snapshot selectable purple Token metadata");
  expectEqual(data.snapshot.synthesis.gameplayBuffs.whiwaSelectableTokenCounts.gold, 3, "Whiwa snapshot selectable gold Token metadata");
  expectEqual(data.snapshot.synthesis.toa.calibrationSeasonId, 38, "ToA composed resistance should remain calibrated against the latest complete stage-final season");
  assert(data.snapshot.synthesis.toa.calibratedTargetCount === 13, "ToA composed resistance calibration should cover all retained calibration targets");
  assert(data.snapshot.synthesis.gameplayBuffs.reviewedSeasons.toa.join(",") === "37,38,39,40,42", "reviewed ToA season metadata");
  assert(data.snapshot.synthesis.gameplayBuffs.reviewedSeasons.whiwa.join(",") === "19,20,21,22,23", "reviewed Whiwa season metadata");
  assert(data.snapshot.synthesis.gameplayBuffs.reviewedSeasons.dpmatrix.join(",") === "6,7,8,9", "reviewed Matrix season metadata");

  const currentMatrix = targets.filter((target) => target.mode === "dpmatrix" && target.seasonId === data.modes.dpmatrix.currentSeasonId && target.areaId === 18);
  expectEqual(currentMatrix.length, 15, "current Matrix season should retain all 15 visible targets");
  expectEqual(Array.from(new Set(currentMatrix.map((target) => target.stageId))).sort().join(","), "1,2,3", "current Matrix season should expose three wave choices");
  expectEqual([1, 2, 3].map((round) => currentMatrix.filter((target) => target.stageId === round).length).join(","), "5,5,5", "current Matrix season target count per wave");
  expectEqual([1, 2, 3].map((round) => Array.from(new Set(currentMatrix.filter((target) => target.stageId === round).map((target) => target.level))).join("/")).join(","), "100,110,120", "current Matrix season level per wave");
  assert(data.modes.dpmatrix.seasons.some((season) => season.id === "6" && season.current === false && season.targetIds.length === 15), "historical Matrix season 6 should remain available");
  const openWorldTargets = targets.filter((target) => target.mode === "openWorld");
  assert(openWorldTargets.every((target) => target.level === 90), "open-world targets should default to level 90");
  assert(Object.keys(data.gameplayBuffs).length > 0, "snapshot should include structured gameplay Buffs");

  for (const mode of ["toa", "whiwa", "dpmatrix"]) {
    const enemy = {};
    window.WUWA_TARGETS.ensureSelection(enemy);
    window.WUWA_TARGETS.selectMode(enemy, mode);
    expectEqual(enemy.targetSeasonId, window.WUWA_TARGETS.currentSeasonId(mode), `${mode} should default to the current season`);
  }
  const historicalEnemy = {};
  window.WUWA_TARGETS.ensureSelection(historicalEnemy);
  window.WUWA_TARGETS.selectMode(historicalEnemy, "toa");
  window.WUWA_TARGETS.selectSeason(historicalEnemy, "38");
  assert(historicalEnemy.targetSeasonId === "38" && window.WUWA_TARGETS.target(historicalEnemy.targetId)?.seasonId === "38", "historical ToA season should remain selectable");
  window.WUWA_TARGETS.selectMode(historicalEnemy, "whiwa");
  window.WUWA_TARGETS.selectSeason(historicalEnemy, "19");
  assert(historicalEnemy.targetSeasonId === "19" && window.WUWA_TARGETS.target(historicalEnemy.targetId)?.seasonId === "19", "historical Whiwa season should remain selectable");
  window.WUWA_TARGETS.selectMode(historicalEnemy, "dpmatrix");
  window.WUWA_TARGETS.selectSeason(historicalEnemy, "6");
  assert(historicalEnemy.targetSeasonId === "6" && window.WUWA_TARGETS.target(historicalEnemy.targetId)?.seasonId === "6", "historical Matrix season should remain selectable");

  const encounters = new Map();
  targets.filter((target) => target.mode !== "openWorld").forEach((target) => {
    const key = [target.mode, target.seasonId, target.areaId, target.stageId, target.waveId].join(":");
    if (!encounters.has(key)) encounters.set(key, []);
    encounters.get(key).push(target);
  });
  const multiMonster = Array.from(encounters.values()).find((items) => new Set(items.map((item) => item.monsterId)).size > 1);
  assert(multiMonster, "seasonal snapshot should include a multi-monster encounter");
  multiMonster.forEach((target) => {
    selectSnapshotTarget(target);
    expectEqual(window.WUWA_TARGETS.context(__T.state.enemy, "spectro").target.id, target.id, `multi-monster target ${target.id} should be individually selectable`);
  });
}

function targetResistanceDerivationRegressions() {
  const data = window.WUWA_TARGET_DATA;
  const charByElement = Object.fromEntries(targetSync.ELEMENTS.map((element) => [
    element,
    window.WUWA.order.find((id) => window.WUWA.chars[id].element === element),
  ]));
  const switchCase = Object.values(data.targets).flatMap((target) => targetSync.ELEMENTS.flatMap((first) =>
    targetSync.ELEMENTS.filter((second) => second !== first && target.resistances[first] !== target.resistances[second]).map((second) => ({ target, first, second }))
  )).find((item) => charByElement[item.first] && charByElement[item.second]);
  assert(switchCase, "snapshot should contain a target with distinct resistances for two playable elements");

  resetTeam([charByElement[switchCase.first], charByElement[switchCase.second]]);
  selectSnapshotTarget(switchCase.target);
  __T.state.slots.filter((slot) => slot.char).forEach((slot) => {
    const ownElement = window.WUWA.chars[slot.char].element;
    const ownSkill = __T.availableSkills(slot).find((item) => (item.damageElement || item.element || ownElement) === ownElement);
    assert(ownSkill, `${slot.char}: no own-element skill for target resistance regression`);
    slot.skill = ownSkill.id;
  });
  __T.state.outputIdx = 0;
  let first = __T.compute();
  expectEqual(first.damageElement, switchCase.first, "first output character damage element");
  expectEqual(first.target.resistance, switchCase.target.resistances[switchCase.first], "first output character target resistance");
  __T.state.outputIdx = 1;
  const second = __T.compute();
  expectEqual(second.damageElement, switchCase.second, "second output character damage element");
  expectEqual(second.target.resistance, switchCase.target.resistances[switchCase.second], "second output character target resistance");
  assert(first.target.target.id === second.target.target.id && first.resFactor !== second.resFactor, "switching output characters should keep the target and immediately change the applied resistance factor");

  resetTeam(["rover_electro"]);
  selectSnapshotTarget(data.targets["openWorld:310000430"]);
  __T.state.slots[0].skill = "na1";
  const electro = __T.compute();
  __T.state.slots[0].skill = "havoc_air1";
  const havoc = __T.compute();
  expectEqual(electro.damageElement, "electro", "Rover normal skill element");
  expectEqual(havoc.damageElement, "havoc", "skill-provided damage element should override character element");
  expectEqual(electro.target.resistance, 10, "Rover Electro target resistance");
  expectEqual(havoc.target.resistance, 40, "Rover Havoc action target resistance");

  const explicitDamageElementSkill = skill(window.WUWA.chars.rover_electro, "havoc_air1");
  explicitDamageElementSkill.damageElement = "spectro";
  const explicitDamageElement = __T.compute();
  delete explicitDamageElementSkill.damageElement;
  expectEqual(explicitDamageElement.damageElement, "spectro", "damageElement should take priority over skill element");
  expectEqual(explicitDamageElement.target.resistance, 10, "damageElement should select its own resistance entry");

  const automaticLevel = havoc.target.enemyLevel;
  const automaticResistance = havoc.target.resistance;
  __T.state.enemy.targetLevelOverride = automaticLevel + 7;
  __T.state.enemy.targetResistanceOverrides.havoc = automaticResistance + 13;
  let overridden = __T.compute();
  expectEqual(overridden.target.enemyLevel, automaticLevel + 7, "manual target level override");
  expectEqual(overridden.target.resistance, automaticResistance + 13, "manual target resistance override");
  window.WUWA_TARGETS.clearOverrides(__T.state.enemy);
  overridden = __T.compute();
  expectEqual(overridden.target.enemyLevel, automaticLevel, "reset should restore automatic target level");
  expectEqual(overridden.target.resistance, automaticResistance, "reset should restore automatic target resistance");
}

function gameplayBuffRegressions() {
  const data = window.WUWA_TARGET_DATA;
  const reviewedSeasons = { toa: "39", whiwa: "20", dpmatrix: "7" };
  const reviewedTarget = (mode, predicate = () => true) => Object.values(data.targets).find((target) =>
    target.mode === mode && target.seasonId === reviewedSeasons[mode] && predicate(target)
  );

  resetTeam(["jinhsi"]);
  const matrix = reviewedTarget("dpmatrix");
  selectSnapshotTarget(matrix);
  __T.state.slots[0].skill = "na1";
  const matrixGroup = matrix.gameplay.choiceGroups[0];
  const matrixBase = __T.compute().totals.finalDmg;
  const general = matrixGroup.optionIds.find((id) => id.includes(":33:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, matrixGroup.id, general);
  expectEqual(__T.compute().totals.finalDmg - matrixBase, 20, "Matrix General Enhancement should add its unconditional final DMG");
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, { resultMode: "skill", damageElement: "spectro", damageTypes: ["heavy"] }).finalDmg, 40, "Matrix General Enhancement should add its Heavy Attack effect independently");
  const negative = matrixGroup.optionIds.find((id) => id.includes(":30:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, matrixGroup.id, negative);
  expectEqual(__T.compute().totals.finalDmg, matrixBase, "Matrix triggered enhancement effects should default inactive");
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, { resultMode: "effect", effectKey: "frost", damageTypes: [] }).finalDmg, 80, "Matrix Negative Status enhancement should apply its fixed Glacio Chafe effect only to effect damage");
  const negativeChildren = Object.values(data.gameplayBuffs).filter((buff) => buff.parentId === negative);
  expectEqual(negativeChildren.length, 1, "Matrix Negative Status enhancement trigger count");
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, negativeChildren[0].id, true);
  expectEqual(__T.compute().totals.finalDmg - matrixBase, 25, "Matrix first confirmed trigger");
  const echoEnhancement = matrixGroup.optionIds.find((id) => id.includes(":31:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, matrixGroup.id, echoEnhancement);
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, { resultMode: "skill", damageElement: "havoc", damageTypes: ["echoSkill", "resonanceSkill"] }).finalDmg, 70, "Matrix Echo Skill enhancement should combine only its applicable fixed effects");
  const tuneEnhancement = matrixGroup.optionIds.find((id) => id.includes(":32:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, matrixGroup.id, tuneEnhancement);
  expectEqual(__T.compute().totals.finalDmg, matrixBase, "Matrix Tune Break triggers should default inactive");
  const tuneChildren = Object.values(data.gameplayBuffs).filter((buff) => buff.parentId === tuneEnhancement);
  expectEqual(tuneChildren.length, 2, "Matrix Tune Break independent trigger count");
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, tuneChildren[0].id, true);
  expectEqual(__T.compute().totals.finalDmg - matrixBase, 25, "Matrix Tunability trigger should apply independently");
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, tuneChildren[1].id, true);
  expectEqual(__T.compute().totals.finalDmg - matrixBase, 55, "Matrix Tune Strain trigger should add without merging conditions");
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, matrixGroup.id, general);
  expectEqual(__T.compute().totals.finalDmg - matrixBase, 20, "Matrix enhancement switching should not retain prior trigger effects");

  resetTeam(["jinhsi"]);
  const whiwa = reviewedTarget("whiwa", (target) => target.stageOrder === 9);
  selectSnapshotTarget(whiwa);
  const tokenGroup = whiwa.gameplay.choiceGroups[0];
  const tokenBase = __T.compute().totals.amplify;
  const captainSeal = tokenGroup.optionIds.find((id) => id.includes(":71500094:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, captainSeal);
  expectEqual(__T.compute().totals.amplify - tokenBase, 25, "Whiwa Token should apply once when selected");
  const finalDmgBase = __T.compute().totals.finalDmg;
  const hopebearer = tokenGroup.optionIds.find((id) => id.includes(":71501002:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, hopebearer);
  expectEqual(__T.compute().totals.finalDmg - finalDmgBase, 15, "Whiwa persistent purple Token should apply its unconditional effect");
  const hopebearerTrigger = Object.values(data.gameplayBuffs).find((buff) => buff.parentId === hopebearer);
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, hopebearerTrigger.id, true);
  expectEqual(__T.compute().totals.finalDmg - finalDmgBase, 30, "Whiwa persistent purple Token trigger should require confirmation");
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, captainSeal);
  expectEqual(__T.compute().totals.finalDmg, finalDmgBase, "Whiwa Token selection should not retain another Token's confirmed child effect");
  const rarePact = tokenGroup.optionIds.find((id) => id.includes(":71500011:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, rarePact);
  expectEqual(__T.compute().totals.finalDmg, finalDmgBase, "Whiwa non-formula purple Token should remain selectable without inventing a damage effect");
  const skillContext = { resultMode: "skill", damageElement: "spectro", damageTypes: ["basic"] };
  const offsetContext = { resultMode: "offset", damageElement: "spectro", damageTypes: ["tuneRupture", "tuneRuptureDmg"] };
  const inscriber = tokenGroup.optionIds.find((id) => id.includes(":71501001:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, inscriber);
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, skillContext).finalDmg, 15, "Whiwa Inscriber should apply its unconditional final DMG effect");
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, offsetContext).vulnerability, 50, "Whiwa Inscriber should scope its Tune Rupture damage-taken effect to offset damage");
  const fabricator = tokenGroup.optionIds.find((id) => id.includes(":71501003:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, tokenGroup.id, fabricator);
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, skillContext).finalDmg, 15, "Whiwa Fabricator should keep its unconditional final DMG effect");
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, { ...skillContext, damageTypes: ["echoSkill"] }).finalDmg, 40, "Whiwa Fabricator should add its Echo Skill final DMG effect only to Echo Skills");

  resetTeam(["jinhsi"]);
  const toaMiddle = reviewedTarget("toa", (target) => target.recordId === 429);
  selectSnapshotTarget(toaMiddle);
  expectEqual(window.WUWA_TARGETS.gameplayAggregate(__T.state.enemy, skillContext).finalDmg, 15, "ToA fixed stage final DMG should apply automatically");
  expectEqual(window.WUWA_TARGETS.context(__T.state.enemy, "glacio").resistance, 35, "ToA conditional All-Attribute RES should default active exactly once");
  const middleControls = toaMiddle.gameplay.controlIds.map((id) => data.gameplayBuffs[id]);
  const removal = middleControls.find((buff) => buff.id.endsWith("resistance-removed"));
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, removal.id, true);
  expectEqual(window.WUWA_TARGETS.context(__T.state.enemy, "glacio").resistance, 20, "confirming the ToA removal condition should restore stage-final RES");
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, removal.id, false);
  expectEqual(window.WUWA_TARGETS.context(__T.state.enemy, "glacio").resistance, 35, "clearing the removal confirmation should restore automatic RES");
  const ramp = middleControls.find((buff) => buff.id.endsWith("time-ramp"));
  const rampBase = __T.compute().totals.finalDmg;
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, ramp.id, 60);
  expectEqual(__T.compute().totals.finalDmg - rampBase, 60, "ToA timed stage effect should use the selected proven value");

  resetTeam(["jinhsi"]);
  const historicalWhiwa = Object.values(data.targets).find((target) => target.mode === "whiwa" && target.seasonId === "19" && target.stageOrder === 9);
  selectSnapshotTarget(historicalWhiwa);
  const historicalTokenGroup = historicalWhiwa.gameplay.choiceGroups[0];
  const historicalAmplifyBase = __T.compute().totals.amplify;
  const historicalCaptain = historicalTokenGroup.optionIds.find((id) => id.includes(":71500090:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, historicalTokenGroup.id, historicalCaptain);
  expectEqual(__T.compute().totals.amplify - historicalAmplifyBase, 25, "historical Whiwa purple Token should remain usable");
  const historicalMirror = historicalTokenGroup.optionIds.find((id) => id.includes(":71500091:"));
  window.WUWA_TARGETS.setGameplayChoice(__T.state.enemy, historicalTokenGroup.id, historicalMirror);
  const historicalMirrorBase = __T.compute().totals.finalDmg;
  const historicalMirrorTrigger = Object.values(data.gameplayBuffs).find((buff) => buff.parentId === historicalMirror);
  window.WUWA_TARGETS.setGameplayValue(__T.state.enemy, historicalMirrorTrigger.id, true);
  expectEqual(__T.compute().totals.finalDmg - historicalMirrorBase, 60, "historical Whiwa triggered Token should remain usable");
}

function targetLocalesAndOfflineRuntime() {
  const data = window.WUWA_TARGET_DATA;
  const officialModeNames = {
    "zh-CN": ["大世界", "逆境深塔", "冥歌海墟", "终焉矩阵·奇点扩张"],
    "en-US": ["Open World", "Tower of Adversity", "Whimpering Wastes", "Endstate Matrix: Singularity Expansion"],
    "ja-JP": ["オープンワールド", "逆境深塔", "死の歌が纏う海の廃墟", "終焉マトリクス・奇点拡張"],
    ko: ["오픈 월드", "역경의 탑", "죽음의 노래와 바닷속 폐허", "종말 매트릭스 · 특이점 확장"],
  };
  const bad = [];
  for (const lang of SUPPORTED_LANGS) {
    const ui = isolatedLanguagePack(lang).strings?.targets || {};
    for (const key of ["section", "mode", "target", "attribute", "attributeNone", "cost", "season", "enemyLevel", "fullResistance", "summary", "updatedAt", "endlessFloor", "towerFloor", "floorLabel", "waveLabel", "token", "tokenGold", "tokenPurple", "enhancement", "buffUnselected"]) {
      if (!ui[key]) bad.push(`${lang}: missing targets.${key}`);
    }
    window.WUWA_TARGETS.modeOrder.forEach((mode, index) => {
      const name = window.WUWA_LANGUAGES.localeData(lang, "targetModes", mode)?.name;
      if (name !== officialModeNames[lang][index]) bad.push(`${lang}: target mode ${mode} expected ${officialModeNames[lang][index]}, got ${name}`);
    });
    Object.values(data.targets).forEach((target) => {
      if (!window.WUWA_LANGUAGES.localeData(lang, "targetNames", target.nameId)?.name) bad.push(`${lang}: missing target name ${target.nameId}`);
      if (target.mode === "openWorld") return;
      if (!window.WUWA_LANGUAGES.localeData(lang, "targetSeasons", `${target.mode}:${target.seasonId}`)?.name) bad.push(`${lang}: missing target season ${target.mode}:${target.seasonId}`);
    });
    Object.keys(data.gameplayBuffs).forEach((id) => {
      const buff = window.WUWA_LANGUAGES.localeData(lang, "targetBuffs", id);
      if (!buff?.name || !buff?.desc) bad.push(`${lang}: missing target gameplay Buff ${id}`);
      if (/。。|。\s*。/.test(buff?.desc || "")) bad.push(`${lang}: malformed gameplay Buff paragraph punctuation ${id}`);
    });
    const glacioTrigger = window.WUWA_LANGUAGES.localeData(lang, "targetBuffs", "whiwa:19:71500092:glacio-chafe")?.name || "";
    if (/该信物|This Token|この贈り物|해당 증표/.test(glacioTrigger)) bad.push(`${lang}: Whiwa Token trigger label should describe the trigger instead of its usage limit`);
    const harmonyTrigger = window.WUWA_LANGUAGES.localeData(lang, "targetBuffs", "whiwa:19:71501002:concentrated-harmony")?.name || "";
    if (/^敵が受ける最終ダメージ/.test(harmonyTrigger)) bad.push(`${lang}: Whiwa conditional Token label should omit the unconditional effect`);
  }
  assert(!bad.length, `target locale coverage is incomplete:\n${bad.slice(0, 40).join("\n")}`);

  const runtimeFiles = ["index.html", ...jsFilesUnder(path.join(root, "src")), "data/core/targets.js", ...SUPPORTED_LANGS.map((lang) => `data/languages/${lang}/targets.js`)];
  const networkRuntimeFiles = runtimeFiles.filter((file) => /\bfetch\s*\(|XMLHttpRequest\s*\(/.test(fs.readFileSync(path.join(root, file), "utf8")));
  assert(!networkRuntimeFiles.length, `runtime target data should work offline without API calls: ${networkRuntimeFiles.join(", ")}`);
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert(index.includes('src="data/core/targets.js"') && SUPPORTED_LANGS.every((lang) => index.includes(`src="data/languages/${lang}/targets.js"`)) && index.includes('src="src/targets.js"'), "index should load the local target snapshot and all four target language packs");
  const syncSource = fs.readFileSync(path.join(root, "scripts/sync-targets.js"), "utf8");
  const validationIndex = syncSource.lastIndexOf("validateKnownSamples(targets, gameplayBuffs);");
  const iconSyncIndex = syncSource.lastIndexOf("await synchronizeTargetIcons(core");
  const writeIndex = syncSource.lastIndexOf("writeSnapshot(files);");
  assert(validationIndex >= 0 && validationIndex < iconSyncIndex && iconSyncIndex < writeIndex, "sync should validate data and localize every icon before replacing the previous snapshot");
}

function targetConnectionDetailsStayPrivate() {
  const pipelineFiles = [
    "data/core/targets.js",
    "data/icons.js",
    "scripts/audit-official-language-packs.js",
    "scripts/sync-icons.js",
    "scripts/rebuild-language-packs.js",
    "scripts/sync-targets.js",
    "scripts/fixtures/target-api-samples.json",
    ...SUPPORTED_LANGS.map((lang) => `data/languages/${lang}/targets.js`),
  ];
  const hardcodedConnections = pipelineFiles.filter((file) => /https?:\/\/|www\./i.test(fs.readFileSync(path.join(root, file), "utf8")));
  assert(!hardcodedConnections.length, `target data connection details should be supplied at runtime: ${hardcodedConnections.join(", ")}`);
  const syncFiles = fs.readdirSync(path.join(root, "scripts")).filter((name) => /^sync-.*targets\.js$/.test(name));
  expectEqual(syncFiles.join(","), "sync-targets.js", "target sync script should use a neutral filename");
  const fixtureFiles = fs.readdirSync(path.join(root, "scripts/fixtures")).filter((name) => /^target.*\.json$/.test(name));
  expectEqual(fixtureFiles.join(","), "target-api-samples.json", "target samples should use a neutral filename");
  const targetUiText = SUPPORTED_LANGS.map((lang) => fs.readFileSync(path.join(root, `data/languages/${lang}/ui.js`), "utf8")).join("\n");
  assert(!/sourceBreakdown|sourceMonsterIntrinsic|sourceStageFinal|sourceModeBase|sourceAttributeAdjustment|sourceManual/.test(targetUiText), "target UI packs should omit connection and derivation metadata labels");
}

function koreanRenderCompletes() {
  resetTeam();
  __T.state.lang = "ko";
  __T.render();
  const html = String(board.innerHTML);
  assert(document.documentElement.lang === "ko", "Korean render should set html lang=ko");
  assert(document.title === "명조 피해 계산기", "Korean render should set the document title");
  assert(html.includes("<h1>명조 피해 계산기</h1>"), "topbar should render the Korean title");
  assert(html.includes('aria-label="GitHub 저장소 열기"'), "Korean topbar should localize the GitHub repository link label");
  assert(html.includes("공명자 스탯"), "panel heading should render in Korean");
  assert(html.includes("이번 공격 버프"), "buff heading should render in Korean");
  assert(html.includes("최종 피해") && html.includes("스킬 피해") && html.includes("편조 시스템"), "unified result modes should render in Korean");
  assert(html.includes("금희") && html.includes("태평성대"), "Korean render should use Korean character and weapon names");
  assert(html.includes('value="zh-CN"') && html.includes('value="en-US"') && html.includes('value="ko"') && html.includes('value="ja-JP"'), "all language options should remain available");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("조화도 파괴 피해"), "Korean offset mode should render Tune Break damage");
  __T.state.resultMode = "skill";
  __T.state.lang = "zh-CN";
  __T.render();
}

function japaneseRenderCompletes() {
  resetTeam();
  __T.state.lang = "ja-JP";
  __T.render();
  const html = String(board.innerHTML);
  assert(document.documentElement.lang === "ja", "Japanese render should set html lang=ja");
  assert(document.title === "鳴潮 / Wuthering Waves Damage Calculator", "Japanese render should set the document title");
  assert(html.includes("<h1>鳴潮 / Wuthering Waves Damage Calculator</h1>"), "topbar should render the Japanese title with the full English calculator name");
  assert(html.includes('aria-label="GitHub リポジトリを開く"'), "Japanese topbar should localize the GitHub repository link label");
  assert(html.includes("共鳴者ステータス"), "panel heading should render in Japanese");
  assert(html.includes('id="panel-formula-atk"><span class="panel-entry-label">攻撃力</span>'), "Japanese ATK row must use its stat name");
  assert(html.includes("スキルツリー · 攻撃力%") && !html.includes("属性树 · 攻撃力%"), "Japanese ATK breakdown must localize the skill tree");
  assert(html.includes("今回の攻撃 Buff"), "buff heading should render in Japanese");
  assert(html.includes("最終ダメージ") && html.includes("スキルダメージ") && html.includes("オフセット体系"), "unified result modes should render in Japanese");
  assert(html.includes("今汐") && html.includes("歳華調和"), "Japanese render should use Japanese character and weapon names");
  assert(html.includes('value="zh-CN"') && html.includes('value="en-US"') && html.includes('value="ko"') && html.includes('value="ja-JP"'), "all language options should remain available");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("協和破壊ダメージ"), "Japanese offset mode should render Tune Break damage");
  __T.state.resultMode = "skill";
  __T.state.lang = "zh-CN";
  __T.render();
}

function englishVisibleTextHasNoChinese() {
  const bad = [];
  for (const id of window.WUWA.order) {
    resetTeam([id]);
    __T.state.lang = "en-US";
    __T.render();
    const text = visibleText(board.innerHTML);
    if (!/[\u3400-\u9fff]/.test(text)) continue;
    const match = text.match(/[^.!?\n。；;]*[\u3400-\u9fff][^.!?\n。；;]*/);
    bad.push(`${id}: ${(match && match[0].slice(0, 220)) || "Chinese text remains"}`);
  }
  __T.state.lang = "zh-CN";
  __T.render();
  assert(!bad.length, `English visible text should not contain Chinese:\n${bad.join("\n")}`);
}

function scanStringValues(value, owner, bad, pattern) {
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanStringValues(item, `${owner}[${idx}]`, bad, pattern));
    return;
  }
  if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => scanStringValues(item, owner ? `${owner}.${key}` : key, bad, pattern));
    return;
  }
  if (typeof value === "string" && pattern.test(value)) bad.push(`${owner}: ${value.slice(0, 220)}`);
}

function mergeLanguagePatch(target, source) {
  for (const [key, value] of Object.entries(source || {})) {
    if (value && typeof value === "object" && !Array.isArray(value)) target[key] = mergeLanguagePatch(target[key] || {}, value);
    else target[key] = value;
  }
  return target;
}

function isolatedLanguagePack(lang) {
  const ctx = {
    window: {
      WUWA_LANGUAGES: {
        packs: {},
        register(code, pack) {
          this.packs[code] = { code, ...pack };
        },
        extend(code, patch) {
          this.packs[code] = mergeLanguagePatch(this.packs[code] || { code }, patch);
        },
      },
    },
  };
  vm.createContext(ctx);
  for (const file of languageFiles(lang)) {
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  }
  return ctx.window.WUWA_LANGUAGES.packs[lang];
}

function targetLanguageFallbackPatterns() {
  return [
    ["en-US", /[\u3400-\u9fff]|DMG DMG/],
    ["ko", /目标|状态|雷之楔|雷池|集谐|震谐|骇破|偏移|干涉|韶光|焰光|黯核|聚爆效应|霜冻效应|红|蕾|模式|该用这个|身相|常世|预求|^효과$|효과 \+0|Effect \+0|jue|DMG Bonus|DMG Increase|DMG Multiplier|피해 피해/],
    ["ja-JP", /目标|状态|雷之楔|雷池|集谐|震谐|骇破|干涉|焰光|黯核|聚爆效应|霜冻效应|红|模式|该用这个|常世身|预求身|^効果$|効果 \+0|Effect \+0|효과 \+0|jue|DMG Bonus|DMG Increase|DMG Multiplier|ダメージ ダメージ/],
  ];
}

function targetLanguageDataHasNoFallbackText() {
  const bad = [];
  for (const [lang, pattern] of targetLanguageFallbackPatterns()) {
    scanStringValues(isolatedLanguagePack(lang), lang, bad, pattern);
  }
  assert(!bad.length, `target language data should not contain fallback/generated placeholder text:\n${bad.join("\n")}`);
}

function targetVisibleTextHasNoFallbackText() {
  const bad = [];
  for (const [lang, pattern] of targetLanguageFallbackPatterns().filter(([lang]) => lang !== "en-US")) {
    for (const id of window.WUWA.order) {
      resetTeam([id]);
      __T.state.lang = lang;
      __T.render();
      const text = visibleText(board.innerHTML);
      if (!pattern.test(text)) continue;
      const match = text.match(new RegExp(`[^\\n。；;]*(${pattern.source})[^\\n。；;]*`));
      bad.push(`${lang}.${id}: ${(match && match[0].slice(0, 220)) || "fallback text remains"}`);
    }
  }
  __T.state.lang = "zh-CN";
  __T.render();
  assert(!bad.length, `target visible text should not contain fallback/generated placeholder text:\n${bad.join("\n")}`);
}

function targetLanguageDataCompleteness() {
  const bad = [];
  const targets = [
    ["ko", "Korean"],
    ["ja-JP", "Japanese"],
  ];
  for (const [lang, label] of targets) {
    for (const id of window.WUWA.order) {
      const c = window.WUWA.chars[id];
      const pack = window.WUWA_LANGUAGES.localeData(lang, "chars", id);
      if (!pack?.name) bad.push(`${id}: missing ${label} character name`);
      (c.skills || []).forEach((sk, idx) => {
        if (!pack?.skills?.[idx]?.name) bad.push(`${id}.${sk.id}: missing ${label} skill name`);
      });
    }
    for (const w of weapons) {
      if (!window.WUWA_LANGUAGES.localeData(lang, "weapons", w.id)?.name) bad.push(`weapon ${w.id}: missing ${label} name`);
    }
    for (const set of sonatas) {
      const pack = window.WUWA_LANGUAGES.localeData(lang, "sonatas", set.id);
      if (!pack?.name) bad.push(`sonata ${set.id}: missing ${label} name`);
      const leads = [].concat(set.leads || [], set.lead || []);
      const targetLeads = [].concat(pack?.leads || [], pack?.lead || []);
      leads.forEach((lead, idx) => {
        const echo = targetLeads[idx]?.echo;
        if (!echo) bad.push(`sonata ${set.id}.${lead.id || idx}: missing ${label} lead echo`);
        else if (echo === lead.id || (lang !== "ja-JP" && echo === lead.echo)) bad.push(`sonata ${set.id}.${lead.id || idx}: ${label} lead echo fell back to core id ${echo}`);
      });
    }
  }
  assert(!bad.length, bad.join("\n"));
}

function targetWeaponBuffExcerptsStayConcise() {
  const bad = [];
  for (const lang of ["en-US", "ko", "ja-JP"]) {
    const weaponsPack = isolatedLanguagePack(lang)?.data?.weapons || {};
    for (const [id, weapon] of Object.entries(weaponsPack)) {
      (weapon.effects || []).forEach((effect, idx) => {
        const excerpt = String(effect.excerpt || "").trim();
        const conditionText = String(effect.conditionText || "").trim();
        if (!excerpt) bad.push(`${lang}.${id}.effects[${idx}]: missing excerpt`);
        if (excerpt.length > 120) bad.push(`${lang}.${id}.effects[${idx}]: excerpt too long: ${excerpt.slice(0, 180)}`);
        if (conditionText.length > 120 && excerpt === conditionText) bad.push(`${lang}.${id}.effects[${idx}]: excerpt duplicates full official text`);
      });
    }
  }
  assert(!bad.length, `weapon buff default excerpts should stay concise:\n${bad.join("\n")}`);
}

function sourceTextHasNoEchoTypo() {
  const typo = "声" + "骇";
  const files = [
    "README.md",
    "README.en.md",
    "README.ko.md",
    "README.ja.md",
    "scripts/verify.js",
    ...jsFilesUnder(path.join(root, "src")),
    ...jsFilesUnder(path.join(root, "data/languages")),
  ];
  const bad = files.filter((file) => fs.readFileSync(path.join(root, file), "utf8").includes(typo));
  assert(!bad.length, `Echo text typo should not appear in source files: ${bad.join(", ")}`);
}

function readmesLinkLiveSite() {
  const url = "https://wuwa-damage-calculator.chuan-hane.workers.dev";
  const readmes = [
    ["README.md", "Chinese"],
    ["README.en.md", "English"],
    ["README.ko.md", "Korean"],
    ["README.ja.md", "Japanese"],
  ];
  for (const [file, label] of readmes) {
    assert(fs.readFileSync(path.join(root, file), "utf8").includes(url), `${label} README should link to the live site`);
  }
}

function readmeLanguageNavUsesCodes() {
  const navs = [
    ["README.md", "### ZH | [EN](README.en.md) | [KO](README.ko.md) | [JA](README.ja.md)"],
    ["README.en.md", "### [ZH](README.md) | EN | [KO](README.ko.md) | [JA](README.ja.md)"],
    ["README.ko.md", "### [ZH](README.md) | [EN](README.en.md) | KO | [JA](README.ja.md)"],
    ["README.ja.md", "### [ZH](README.md) | [EN](README.en.md) | [KO](README.ko.md) | JA"],
  ];
  for (const [file, expected] of navs) {
    const firstLine = fs.readFileSync(path.join(root, file), "utf8").split(/\r?\n/, 1)[0];
    assert(firstLine === expected, `${file} should use language-code navigation`);
  }
}

function localizedReadmesUseReviewedTerminology() {
  const checks = [
    ["README.en.md", [/is aims/i, /Stat Bonus nodes/, /damage taken zone/, /final DMG increase/, /\sx\s/]],
    ["README.ko.md", [/Buff/, /고정 스탯 보너스 노드/, /받는 피해 구역/, /\sx\s/]],
    ["README.ja.md", [/固定ステータスボーナスノード/, /\sx\s/]],
  ];
  const bad = [];
  for (const [file, patterns] of checks) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    for (const pattern of patterns) {
      if (pattern.test(text)) bad.push(`${file}: ${pattern}`);
    }
  }
  assert(!bad.length, `localized README terminology should stay reviewed:\n${bad.join("\n")}`);
}

function damageMetricCritLabels() {
  resetTeam(["jinhsi"]);
  __T.state.damageMode = "crit";
  __T.render();
  let html = String(board.innerHTML);
  let metricHtml = html.slice(html.indexOf('class="metric-strip"'), html.indexOf("</section>", html.indexOf('class="metric-strip"')));
  assert(html.includes("<span>暴击伤害</span>") && !html.includes("<span>暴击区</span>"), "crit metric should be labeled as crit damage");
  assert(html.includes('<div class="topbar-damage-summary"><span>暴击</span>') && (html.match(/id="dock-out-active"/g) || []).length === 1 && !html.includes("dock-out-exp") && !html.includes("dock-out-normal"), "fixed dock should show only the selected crit result");
  assert(!metricHtml.includes("<b>×"), "metric card values should not duplicate the outer multiply sign");
  __T.state.damageMode = "expected";
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes("<span>期望修正</span>") && !html.includes("<span>暴击区</span>"), "expected metric should be labeled as expected correction");
  assert(html.includes('<div class="topbar-damage-summary"><span>期望</span>'), "fixed dock should follow the selected expected result");
  __T.state.damageMode = "normal";
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes("<span>非暴伤害</span>") && !html.includes("<span>暴击区</span>"), "normal metric should be labeled as non-crit damage");
  assert(html.includes('<div class="topbar-damage-summary"><span>非暴</span>'), "fixed dock should follow the selected non-crit result");
}

function formulaStripResponsiveCss() {
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const stageView = fs.readFileSync(path.join(root, "src/stage-view.js"), "utf8");
  const metricBaseIdx = css.indexOf(".metric-strip {\n  --formula-gap");
  const responsiveIdx = css.lastIndexOf("@container (max-width: 38rem)");
  assert(metricBaseIdx >= 0, "metric strip base style should exist");
  assert(responsiveIdx > metricBaseIdx, "metric strip responsive rules should follow the base style so they override it");
  assert(css.includes(".metric-strip {\n  --formula-gap: 16px;\n  display: flex;") && !css.includes(".effect-mini-strip"), "all wide formula strips should use the same flexible row component");
  assert(css.includes("flex: 1 1 max-content;"), "formula cards should distribute width from their rendered content length");
  assert(/\.result-mode-tabs\s*\{[^}]*display: flex;[^}]*flex-wrap: wrap;/.test(css) && css.includes(".result-mode-tab.on:after"), "the mode switch should wrap and highlight the active result");
  assert(css.includes(".result-inline-controls {") && css.includes("grid-template-columns: minmax(0, 1.55fr) minmax(92px, 0.8fr);") && css.includes(".result-inline-controls--effect {") && css.includes(".result-inline-controls--effect-rage {") && !css.includes(".result-mode-parameters") && css.includes(".result-formula {") && css.includes(".settlement-content {") && !css.includes(".damage-lower") && !css.includes(".damage-control-stack"), "effect and offset controls should share the compact result area while formulas and settlement keep their own sections");
  assert(css.includes(".formula-card {\n  position: relative;\n  min-width: 0;") && css.includes("max-width: 100%;\n  overflow-wrap: anywhere;") && !css.includes(".effect-mini-card"), "all formula modes should share one constrained card component");
  assert(stageView.includes("function formulaCardHTML") && stageView.includes("function formulaStripHTML") && !stageView.includes("miniCardHTML") && !stageView.includes("effect-mini-strip"), "skill, effect, and offset formulas should use one card renderer and one strip renderer");
  assert(/\.target-stage\s*\{[^}]*display: grid;/.test(css) && css.includes(".formula-target-fields {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;") && css.includes(".formula-target-controls .effect-field input {\n  width: 72px;\n  height: 30px;") && css.includes(".formula-target-toggle {\n  align-self: end;\n  width: auto;\n  min-width: 64px;"), "the gameplay block should use compact controls with a baseline-aligned More button");
  assert(css.includes(".formula-target-primary > .formula-target-pick") && css.includes("flex: 2 1 190px;") && css.includes("flex: 1 1 90px;"), "the target picker should get more space than the level and Cost controls");
  assert(css.includes(".formula-target-level input {\n  width: 72px;"), "enemy level should stay compact while other gameplay controls size to content");
  assert(/\.formula-target-primary > \.formula-target-cost\s*\{\s*flex: 1 1 28%;/.test(css), "the gameplay Cost selector should share the compact row");
  assert(!css.includes(".result-formula-summary"), "the formula title row should not restore the textual equation");
  assert(css.includes(".metric-card span {\n  display: block;\n  min-width: 0;") && css.includes("line-height: 1.25;\n  overflow-wrap: anywhere;"), "metric card labels should wrap inside formula cards");
  assert(css.includes(".metric-card b {\n  display: block;") && css.includes("font-variant-numeric: tabular-nums;\n  overflow-wrap: anywhere;"), "metric card values should wrap internally before the cards wrap");
  assert(css.includes(".metric-strip {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    padding-left: var(--formula-gap);"), "all wrapped formula strips should reserve room for row-start multiply signs");
  assert(!css.includes("nth-child(4n + 1)::before") && !css.includes("nth-child(odd)::before"), "wrapped formulas should keep row-start multiply signs visible");
}

function topbarSticksToViewportTop() {
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const appSrc = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
  assert(/\.stage-topbar\s*\{[^}]*position: sticky;[^}]*top: 0;/.test(css), "the topbar should stick flush to the viewport");
  assert(css.includes("--font-page-title: 17px;") && css.includes("font-size: var(--font-page-title);"), "the topbar should use the workbench title size");
  assert(/\.stage-topbar\s*\{[^}]*min-height: 60px;[^}]*border-radius: 0;/.test(css), "the topbar should sit in the page flow with square edges");
  assert(css.includes("padding: 0 var(--page-x-pad) 48px;"), "the page should have no gap above the topbar");
  assert(/\.stage-shell\s*\{[^}]*display: grid;[^}]*container-type: inline-size;/.test(css), "the workbench should retain its responsive grid");
  assert(/\.stage-grid\s*\{[^}]*margin-top: var\(--stage-gap\);[^}]*gap: var\(--stage-gap\);/.test(css), "the lower columns should use the shared gap");
  assert(/\.panel-echo-box\s*\{[^}]*box-shadow: inset 0 0 0 1px/.test(css), "the Echo input column should keep its own frame");
  assert(css.includes(".topbar-damage-dock") && css.includes(".topbar-damage-dock[hidden]") && css.includes(".topbar-output-slots") && css.includes(".topbar-output-slot.on"), "fixed topbar should expose a collapsible damage dock with selectable output slots");
  assert(css.includes(".topbar-damage-summary {\n  min-height: 42px;\n  display: flex;\n  align-items: center;") && /\.topbar-output-slot\s*\{[^}]*height:\s*42px;[^}]*min-height:\s*42px;[^}]*display:\s*flex;[^}]*align-items:\s*center;/s.test(css), "fixed damage and output summaries should share one compact aligned row");
  assert(/\.topbar-damage-summary b\s*\{[^}]*font-size:\s*28px;/s.test(css) && /\.topbar-output-avatar\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px;/s.test(css) && /\.topbar-output-identity b\s*\{[^}]*font-size:\s*var\(--font-md\);/s.test(css), "fixed damage value and compact character summaries should remain readable while scrolling");
  assert(/\.topbar-output-slots\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*flex-end;/s.test(css) && css.includes(".topbar-output-slot {\n  flex: 0 1 auto;\n  width: fit-content;"), "fixed output slots should size to their content and stay aligned to the right edge");
  assert(/\.topbar-output-identity\s*\{[^}]*flex:\s*0 0 auto;/s.test(css) && /\.topbar-output-gear\s*\{[^}]*flex:\s*1 1 auto;/s.test(css), "fixed output slots should preserve character identity before truncating gear details");
  assert(/\.stage-github-link\s*\{[^}]*height:\s*42px;/s.test(css) && /\.stage-language\s*\{[^}]*height:\s*42px;/s.test(css), "topbar actions and fixed output slots should share the same height");
  assert(/\.topbar-output-slot\s*\{[^}]*overflow:\s*visible;/s.test(css) && css.includes(".topbar-output-set-icons .echo-set-chip::after {\n  width: max-content;\n  max-width: none;\n  white-space: nowrap;\n  overflow-wrap: normal;"), "fixed Sonata icons should show their complete hover names on one horizontal line");
  assert(appSrc.includes('window.addEventListener("scroll", queueDamageDockSync') && appSrc.includes('getElementById("damage-dock-sentinel")') && appSrc.includes("source.getBoundingClientRect().top > topbarBaseBottom") && !appSrc.includes('getElementById("damage-result-source")'), "damage dock should appear when the damage summary crosses the fixed topbar");
  resetTeam(["jinhsi", "zhezhi"]);
  const nextSkill = __T.resolvedSkill(__T.state.slots[1]);
  const button = {};
  __T.ACTIONS["dock-output"](button, 1);
  button.onclick();
  expectEqual(__T.state.outputIdx, 1, "fixed output slots should switch the calculated character");
  expectEqual(__T.compute().sk?.id, nextSkill.id, "damage should use the newly selected output slot's skill");
}

function betaVersionBadgesRender() {
  resetTeam(["jinhsi"]);
  __T.state.lang = "zh-CN";
  const slot = __T.state.slots[0];
  const w = findWeapon(slot.weapon);
  const set = findSonata(slot.echo.primary);
  const choices = window.WUWA_EQUIPMENT.leadChoicesForEcho(slot.echo);
  const choice = choices.find((item) => item.key === slot.echo.lead) || choices[0];
  const leadIdx = Math.max(0, choices.indexOf(choice));
  const betaLabel = "Beta3.5.6";
  const clone = (value) => JSON.parse(JSON.stringify(value || {}));
  const originalSonataPack = clone(window.WUWA_LANGUAGES.localeData("zh-CN", "sonatas", set.id));
  const patchedSonataPack = clone(originalSonataPack);
  patchedSonataPack.betaVersion = betaLabel;
  patchedSonataPack.leads = patchedSonataPack.leads || [];
  patchedSonataPack.leads[leadIdx] = { ...(patchedSonataPack.leads[leadIdx] || {}), betaVersion: betaLabel };
  const restoredSonataPack = { ...originalSonataPack, betaVersion: null };
  try {
    window.WUWA_LANGUAGES.extend("zh-CN", {
      data: {
        chars: { jinhsi: { betaVersion: betaLabel } },
        weapons: { [w.id]: { betaVersion: betaLabel } },
        sonatas: { [set.id]: patchedSonataPack },
      },
    });
    __T.render();
    let html = String(board.innerHTML);
    assert((html.match(/class="team-card-beta"/g) || []).length === 1, "collapsed team card should render one card-level beta badge for same-version beta data");
    assert(html.indexOf("team-card-beta") < html.indexOf("team-card-clear"), "collapsed team card should place the beta badge on the top-left border before the clear button");
    const cardBeta = html.match(/<div class="team-card-beta">[\s\S]*?<\/div>/)?.[0] || "";
    assert(cardBeta.includes(betaLabel), "card-level beta badge should display the exact beta version label");
    const charButton = html.match(/<div class="combo team-char-combo[\s\S]*?<button[\s\S]*?<\/button>/)?.[0] || "";
    const weaponButton = html.match(/<div class="combo team-weapon-combo[\s\S]*?<button[\s\S]*?<\/button>/)?.[0] || "";
    const setIcons = html.match(/<div class="team-gear-set-icons"[\s\S]*?<\/div>/)?.[0] || "";
    const leadWrap = html.match(/<span class="team-gear-select-wrap">[\s\S]*?<\/span>/)?.[0] || "";
    assert(!charButton.includes(betaLabel) && !weaponButton.includes(betaLabel) && !setIcons.includes("beta-version-badge") && !leadWrap.includes(betaLabel), "collapsed team card controls should not repeat beta badges inline");
    const charOption = html.match(/<li[^>]+data-kind="char"[^>]+data-value="jinhsi"[\s\S]*?<\/li>/)?.[0] || "";
    assert(charOption.includes(betaLabel), "character dropdown options should keep beta labels");
    const weaponOption = html.match(new RegExp(`<li[^>]+data-kind="weapon"[^>]+data-value="${w.id}"[\\s\\S]*?</li>`))?.[0] || "";
    assert(weaponOption.includes(betaLabel) && !weaponOption.includes("combo-tag-sig"), "beta weapons should not render the signature weapon tag");
    slot.echo.detailMode = true;
    __T.render();
    html = String(board.innerHTML);
    assert(html.includes("echo-detail-set-combo") && html.includes(betaLabel), "detailed echo selectors should expose beta version labels");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    assert(css.includes(".beta-version-badge") && css.includes("font-size: var(--font-xs);") && css.includes("left: 16px;") && css.includes("transform: translateY(-50%);"), "beta badges should use the project minimum font size and sit on the top-left card border");
    assert(!css.includes(".team-card.on::before") && css.includes(".team-card.on {\n  border-color: #b49762;"), "selected team card should highlight the whole border instead of drawing a side bar");
  } finally {
    window.WUWA_LANGUAGES.extend("zh-CN", {
      data: {
        chars: { jinhsi: { betaVersion: null } },
        weapons: { [w.id]: { betaVersion: null } },
        sonatas: { [set.id]: restoredSonataPack },
      },
    });
    window.WUWA_LANGUAGES.applyData(window.WUWA, window.WUWA_DATA, window.WUWA_SONATAS);
    slot.echo.detailMode = false;
  }
}

function teamCardLongNamesWrap() {
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const rule = (selector) => {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) return "";
    const end = css.indexOf("\n}", start);
    return end >= 0 ? css.slice(start, end + 2) : "";
  };
  const nameRule = rule(".team-char-copy b");
  const nameLineRule = rule(".team-char-name-line");
  const metaRule = rule(".team-char-meta");
  const headRule = rule(".team-card-head");
  const seqRule = rule(".team-card .team-seq-select");
  const echoRowRule = rule(".team-echo-row");
  const echoSelectRule = rule(".team-gear-select");
  assert(nameRule.includes("overflow-wrap: anywhere;") && nameRule.includes("white-space: normal;"), "team card character names should wrap instead of truncating");
  assert(nameLineRule.includes("overflow: visible;") && nameLineRule.includes("white-space: normal;"), "team card character name line should not clip wrapped names");
  assert(metaRule.includes("text-overflow: ellipsis;") && metaRule.includes("white-space: nowrap;"), "team card character meta should remain compact");
  assert(headRule.includes("grid-template-columns: minmax(0, 1fr);"), "team card character picker should use its own row");
  assert(seqRule.includes("width: 100%;") && seqRule.includes("justify-self: stretch;"), "team card sequence selector should use a full standalone row");
  assert(echoRowRule.includes("background: var(--team-control-bg);") && echoRowRule.includes("padding-left: 9px;"), "echo set icon and lead selector should share one aligned control background");
  assert(echoSelectRule.includes("background-color: transparent;") && echoSelectRule.includes("padding-left: 0;"), "lead selector should not draw a second inset control behind the echo set icon");
}

function teamCardSequenceSelectShowsChainNames() {
  resetTeam(["jinhsi"]);
  __T.state.lang = "zh-CN";
  __T.render();
  const html = String(board.innerHTML);
  const select = html.match(/<select class="team-meta-select team-seq-select"[\s\S]*?<\/select>/)?.[0] || "";
  assert(select.includes("1链 · 沉海洄天溯") && select.includes("6链 · 寒尽又逢春"), "team card sequence selector should show resonance chain names");
  assert(html.indexOf("team-seq-row") > html.indexOf("team-card-head"), "team card sequence selector should render below the character header");

  __T.state.lang = "ja-JP";
  __T.render();
  let localized = String(board.innerHTML);
  assert(localized.includes("チェーン1") && !localized.includes("共鳴チェーン1"), "Japanese sequence selector should use short chain labels");
  assert(window.WUWA_LANGUAGES.source("链6·寒尽又逢春").startsWith("チェーン6"), "Japanese chain source labels should omit resonance");

  __T.state.lang = "ko";
  __T.render();
  localized = String(board.innerHTML);
  assert(localized.includes("체인1") && !localized.includes("공명 체인 1"), "Korean sequence selector should use short chain labels");
  assert(window.WUWA_LANGUAGES.source("链6·寒尽又逢春").startsWith("체인6"), "Korean chain source labels should omit resonance");
}

function characterPickerSortsNewestFirst() {
  resetTeam(["jinhsi"]);
  __T.state.lang = "zh-CN";
  __T.render();
  const picked = [];
  for (const match of String(board.innerHTML).matchAll(/data-act="combo-pick" data-kind="char" data-slot="0" data-value="([^"]+)"/g)) {
    const id = match[1];
    if (window.WUWA.chars[id] && !picked.includes(id)) picked.push(id);
  }
  assert(!Object.values(window.WUWA.chars).some((c) => c.betaVersion), "released v4.0 data should leave no beta characters mounted");
  expectEqual(picked.slice(0, 2).join(","), "anna,lucielle", "character picker should list the 4.0 characters first");
  expectEqual(picked[2], "lily", "Lily should follow the 4.0 characters");
  assert(["hsin", "suoming"].every((id) => picked.slice(3, 5).includes(id)), "stable 3.7 characters should follow Lily");
  assert(["qingxiao", "jingran"].every((id) => picked.slice(5, 7).includes(id)), "stable 3.6 characters should follow 3.7");
  const v35 = new Set(picked.slice(7, 10));
  assert(["rover_electro", "yangyang_xuanling", "suisui"].every((id) => v35.has(id)), `stable 3.5 characters should follow the 3.6 characters: ${picked.slice(0, 11).join(", ")}`);
  assert(Number(window.WUWA.chars[picked[10]]?.debut) <= 3.4, "older stable characters should follow the 3.5 characters");
}

function v35CharacterEntryRegressions() {
  const y = window.WUWA.chars.yangyang_xuanling;
  assert(y?.debut === 3.5 && y.betaVersion == null, "Yangyang: Xuanling should be stable v3.5 data");
  assert(y.effectTypes?.includes("havocBane"), "Yangyang: Xuanling should explicitly provide Havoc Bane");
  assert(skill(y, "azure_na4").triggerEvents?.includes("applyHavocBane"), "Yangyang: Xuanling azure NA4 should apply Havoc Bane");
  assert(skill(y, "feather_na4").triggerEvents?.includes("applyHavocBane"), "Yangyang: Xuanling feather NA4 should apply Havoc Bane");
  const oneWithWindEvent = (y.skillEvents || []).find((event) => event.requiresState === "one_with_wind_active");
  assert(oneWithWindEvent?.event === "applyHavocBane" && oneWithWindEvent.stacks === 6 && oneWithWindEvent.skills?.includes("flow_azure") && oneWithWindEvent.skills?.includes("flow_feather"), "Yangyang: Xuanling One with the Wind should make both Sword Stance Flow skills apply 6 Havoc Bane stacks");
  assert((y.combatStates || []).some((state) => state.id === "one_with_wind"), "Yangyang: Xuanling should expose One with the Wind as an explicit trigger condition");
  const yangyangC6Heavy = allBuffs(y).find((b) => b.id === "c6_heavy_amp");
  assert(yangyangC6Heavy?.zone === "vulnerability" && yangyangC6Heavy.defaultActive === false && !yangyangC6Heavy.triggerEvents?.includes("applyHavocBane"), "Yangyang: Xuanling C6 target-takes-damage effect should be a manually confirmed vulnerability after Havoc Bane is inflicted");
  assert(skill(y, "outro").category === "outroSkill" && skill(y, "outro").multiplier === 300 && skill(y, "outro").formula === "300.00%", "Yangyang: Xuanling Outro should keep its real 300% damage entry");
  const yangyangOutro = allBuffs(y).find((b) => b.id === "b_outro_havoc_amp");
  assert(yangyangOutro?.triggerOutro === true && yangyangOutro.requiresEffectStacks?.effect === "havocBane", "Yangyang: Xuanling outro support effect should require Havoc Bane after Outro confirmation");

  const vowBuffs = allBuffs(y).filter((b) => b.id.startsWith("b_unbroken_vow_stack_"));
  assert(vowBuffs.length === 6, "Yangyang: Xuanling Unbroken Vow should use six fixed threshold buffs");
  assert(vowBuffs.every((b, idx) => b.zone === "amplify" && b.value === (idx < 3 ? 10 : 12) && b.requiresEffectStacks?.stacks === idx + 1 && !b.maxStacks), "Yangyang: Xuanling Unbroken Vow thresholds should add 10/10/10/12/12/12% at Havoc Bane stacks 1-6");
  resetTeam(["yangyang_xuanling"]);
  const vowSlot = __T.state.slots[0];
  vowSlot.seq = 3;
  vowSlot.skill = "intro";
  assert(vowBuffs.every((item) => !__T.buffStatus(vowSlot, 0, buff(vowSlot, item.id)).applies), "Yangyang: Xuanling Unbroken Vow should still require available Havoc Bane stacks");
  [10, 20, 30, 42, 54, 66].forEach((expected, idx) => {
    __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: idx + 1, stackMode: "manual", deepen: 0 };
    const total = vowBuffs.reduce((sum, item) => sum + (__T.buffStatus(vowSlot, 0, buff(vowSlot, item.id)).applies ? item.value : 0), 0);
    expectEqual(total, expected, `Yangyang: Xuanling Unbroken Vow should total ${expected}% at ${idx + 1} Havoc Bane stacks`);
  });
  vowSlot.skill = "flow_azure";
  vowSlot.resources.melody = 0;
  vowSlot.toggles[__T.stateChoiceKey("sword_stance")] = "sword_stance_feather";
  vowSlot.toggles[__T.stateChoiceKey("one_with_wind")] = "one_with_wind_active";
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  expectEqual(__T.compute().effect.actionStacks, 6, "Yangyang: Xuanling Sword Stance Flow should apply 6 Havoc Bane stacks only in One with the Wind");

  const stanceKey = __T.stateChoiceKey("sword_stance");
  vowSlot.toggles[stanceKey] = "sword_stance_azure";
  vowSlot.resources.melody = 100;
  let skillIds = new Set(__T.availableSkills(vowSlot).map((item) => item.id));
  assert(skillIds.has("switch_feather") && !skillIds.has("switch_azure") && !skillIds.has("flow_feather"), "Yangyang: Xuanling Azure Stance should switch toward Feather Stance while Melody remains");
  vowSlot.resources.melody = 0;
  skillIds = new Set(__T.availableSkills(vowSlot).map((item) => item.id));
  assert(skillIds.has("flow_feather") && !skillIds.has("switch_feather"), "Yangyang: Xuanling Azure Stance should replace the switch with Feather Flow at zero Melody");
  vowSlot.toggles[stanceKey] = "sword_stance_feather";
  vowSlot.resources.melody = 100;
  skillIds = new Set(__T.availableSkills(vowSlot).map((item) => item.id));
  assert(skillIds.has("switch_azure") && !skillIds.has("switch_feather") && !skillIds.has("flow_azure"), "Yangyang: Xuanling Feather Stance should switch toward Azure Stance while Melody remains");
  vowSlot.resources.melody = 0;
  skillIds = new Set(__T.availableSkills(vowSlot).map((item) => item.id));
  assert(skillIds.has("flow_azure") && !skillIds.has("switch_azure"), "Yangyang: Xuanling Feather Stance should replace the switch with Azure Flow at zero Melody");

  const featheredOath = allBuffs(y).find((item) => item.id === "b_windbound_heavy_cd");
  assert(featheredOath?.value === 150 && featheredOath.maxStacks === 6, "Yangyang: Xuanling Feathered Oath should total 150% Crit. DMG at six stacks");
  vowSlot.skill = "azure_heavy";
  let runtimeOath = buff(vowSlot, "b_windbound_heavy_cd");
  assert(!__T.buffStatus(vowSlot, 0, runtimeOath).toggleOn, "Yangyang: Xuanling Feathered Oath should start unchecked while its precondition is unconfirmed");
  expectEqual(__T.buffStackCount(vowSlot, runtimeOath, 0), 0, "Yangyang: Xuanling Feathered Oath should preserve its explicit zero-stack default");
  __T.setBuffToggle(vowSlot, 0, runtimeOath.id, true);
  vowSlot.toggles.stk_b_windbound_heavy_cd = 1;
  expectEqual(__T.buffFormulaText(vowSlot, runtimeOath, 0), "+25%", "Yangyang: Xuanling Feathered Oath should grant 25% Crit. DMG per stack");
  vowSlot.toggles.stk_b_windbound_heavy_cd = 6;
  expectEqual(__T.buffFormulaText(vowSlot, runtimeOath, 0), "+150%", "Yangyang: Xuanling Feathered Oath should grant 150% Crit. DMG at six stacks");

  const s = window.WUWA.chars.suisui;
  assert(s?.debut === 3.5 && s.betaVersion == null, "Suisui should be stable v3.5 data");
  assert(skill(s, "air").multiplier === 70.72 && skill(s, "air").formula === "70.72%", "Suisui Zephyr mid-air attack should use the formal v3.5 lv10 value");
  assert(skill(s, "drizzle_na2").multiplier === 159.07 && skill(s, "drizzle_na2").formula === "31.81% + 15.91% × 2 + 15.91% × 2 + 31.81% + 31.81%", "Suisui Drizzle NA2 should use the formal v3.5 multi-hit formula");
  assert(skill(s, "drizzle_na3").multiplier === 165.12 && skill(s, "drizzle_na3").formula === "13.76% × 3 + 13.76% × 3 + 13.76% × 3 + 13.76% × 3", "Suisui Drizzle NA3 should use the formal v3.5 multi-hit formula");
  assert(skill(s, "drizzle_na4").multiplier === 159.05 && skill(s, "drizzle_na4").formula === "159.05%", "Suisui Drizzle NA4 should use the formal v3.5 single-hit value");
  const awakening = skill(s, "skill_awakening");
  assert(awakening.multiplier === 28.63 && awakening.formula === "28.63%", "Suisui Awakening Spring should use the SkillAttributes lv10 value");
  assert(awakening.requiresResourceFull === "cloud_breath", "Suisui Awakening Spring should require full Cloud Breath");
  assert(awakening.fallbackSkillId === "skill_zephyr", "Suisui Awakening Spring should replace the normal Zephyr Skill at full Cloud Breath");
  assert([].concat(awakening.requiresState || []).includes("form_zephyr"), "Suisui Awakening Spring should be available from Zephyr Stance");
  assert(![].concat(awakening.impliedStates || []).includes("form_drizzle"), "Suisui Awakening Spring should not require already being in Drizzle Stance");
  assert(skill(s, "intro").multiplier === 28.63 && skill(s, "intro").formula === "28.63%", "Suisui Intro should use the SkillAttributes lv10 value");

  resetTeam(["suisui"]);
  const suisuiDps = __T.state.slots[0];
  assert(__T.resolvedSkill(suisuiDps)?.id === "skill_awakening", "Suisui default full-resource state should select Awakening Spring");
  skillIds = new Set(__T.availableSkills(suisuiDps).map((item) => item.id));
  assert(skillIds.has("skill_awakening") && !skillIds.has("skill_zephyr"), "Suisui full Cloud Breath should show Awakening Spring in place of the normal Zephyr Skill");
  suisuiDps.resources.cloud_breath = 0;
  skillIds = new Set(__T.availableSkills(suisuiDps).map((item) => item.id));
  assert(skillIds.has("skill_zephyr") && !skillIds.has("skill_awakening"), "Suisui zero Cloud Breath should show the normal Zephyr Skill instead of Awakening Spring");

  let e = weaponEffect("azure_oath", "e1");
  assert(e.zone === "amplify" && e.damageType === "heavy" && e.defaultActive === false && !e.triggerEvents, "Azure Oath post-Havoc-Bane heavy effect should be manually confirmed after the attachment hit");
  e = weaponEffect("azure_oath", "e2");
  assert(e.zone === "defIgnore" && e.damageType === "heavy" && e.defaultActive === false && !e.triggerEvents, "Azure Oath post-Havoc-Bane heavy effect should include manually confirmed defense ignore");
  resetTeam(["yangyang_xuanling"]);
  const ySlot = __T.state.slots[0];
  ySlot.weapon = "azure_oath";
  ySlot.skill = "azure_heavy";
  assert(__T.resolvedSkill(ySlot)?.triggerEvents?.includes("applyHavocBane"), "Yangyang: Xuanling Azure Heavy should still attach Havoc Bane");
  assert(!__T.buffStatus(ySlot, 0, buff(ySlot, "w_e1")).applies, "Azure Oath heavy deepen should start unchecked until its post-hit window is confirmed");
  assert(!__T.buffStatus(ySlot, 0, buff(ySlot, "w_e2")).applies, "Azure Oath defense ignore should start unchecked until its post-hit window is confirmed");
  __T.setBuffToggle(ySlot, 0, "w_e1", true);
  __T.setBuffToggle(ySlot, 0, "w_e2", true);
  assert(__T.buffStatus(ySlot, 0, buff(ySlot, "w_e1")).applies, "Azure Oath heavy deepen should apply after confirmation");
  assert(__T.buffStatus(ySlot, 0, buff(ySlot, "w_e2")).applies, "Azure Oath defense ignore should apply after confirmation");
  e = weaponEffect("firstlights_herald", "e1");
  assert(e.zone === "attackPercent" && e.scope === "team" && e.defaultActive === false, "Firstlight's Herald conditional team ATK should stay manually confirmed");
  const landscapeCap = allBuffs(s).find((b) => b.id === "b_landscape_effect_cap");
  assert(landscapeCap?.defaultActive === false, "Suisui effect-cap increase should require confirmation that an abnormal effect was inflicted in the field");
  resetTeam(["yangyang_xuanling", "suisui"]);
  const landscapeCapSlot = __T.state.slots[1];
  __T.setBuffToggle(landscapeCapSlot, 1, "b_landscape_effect_cap", true);
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 3, stackMode: "manual", deepen: 0 };
  assert(__T.buffStatus(landscapeCapSlot, 1, buff(landscapeCapSlot, "b_landscape_effect_cap")).gated === "不适用于虚湮效应", "Suisui effect-cap increase should be gated in Havoc Bane settlement");
  __T.state.effectCalc = { key: "frost", providerIdx: 1, stacks: 3, stackMode: "manual", deepen: 0 };
  assert(!__T.buffStatus(landscapeCapSlot, 1, buff(landscapeCapSlot, "b_landscape_effect_cap")).gated, "Suisui effect-cap increase should remain available for Glacio Chafe");
  const reflectingFinal = allBuffs(s).find((b) => b.id === "b_outro_reflecting_final");
  assert(reflectingFinal?.defaultActive === false && reflectingFinal.triggerOutro === true && reflectingFinal.requiresAllStates?.join(",") === "ceaseless_landscape_active,reflecting_shadows_active" && reflectingFinal.requiresResourceAtLeast?.id === "floral_epistle" && reflectingFinal.requiresResourceAtLeast?.value === 400, "Suisui 400 Floral Epistle final damage should require manual Outro confirmation, both states, and the resource threshold");
  const flowerAtk = allBuffs(s).find((b) => b.id === "b_outro_flower_atk");
  assert(!flowerAtk?.requiresAnyEffectStacks, "Suisui Undulating Mist ATK buff should remain after the triggering abnormal-effect stack is consumed");
  assert(flowerAtk?.triggerOutro === true && flowerAtk.requiresResourceAtLeast?.id === "floral_epistle" && flowerAtk.requiresResourceAtLeast?.value === 600, "Suisui Undulating Mist ATK buff should require Outro and 600 Floral Epistle");
  assert(flowerAtk?.scaleBy?.rate === 0.8333333333333334, "Suisui Undulating Mist ATK conversion should preserve the exact 5/6 rate");
  assert(!allBuffs(s).find((b) => b.id === "c2_effect_cd")?.requiresAnyEffectStacks, "Suisui C2 Crit. DMG should remain after the triggering abnormal-effect stack is consumed");

  resetTeam(["chisa", "suisui"]);
  const suisuiSlot = __T.state.slots[1];
  assert(!__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_all_amp")).applies, "Suisui Outro deepen should start unchecked for support");
  __T.setBuffToggle(suisuiSlot, 1, "b_outro_all_amp", true);
  assert(__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_all_amp")).applies, "Suisui Outro deepen should apply after support-trigger confirmation");
  suisuiSlot.resources.floral_epistle = 399;
  __T.setBuffToggle(suisuiSlot, 1, "b_outro_reflecting_final", true);
  assert(!__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_reflecting_final")).applies, "Suisui 400 Floral Epistle effect should stay gated at 399");
  suisuiSlot.resources.floral_epistle = 400;
  assert(__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_reflecting_final")).applies, "Suisui 400 Floral Epistle effect should apply after its states and Outro are confirmed");
  suisuiSlot.resources.floral_epistle = 599;
  __T.setBuffToggle(suisuiSlot, 1, "b_outro_flower_atk", true);
  assert(!__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_flower_atk")).applies, "Suisui 600 Floral Epistle effect should stay gated at 599");
  suisuiSlot.resources.floral_epistle = 600;
  assert(__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "b_outro_flower_atk")).applies, "Suisui 600 Floral Epistle effect should apply after its consumption trigger and Outro are confirmed even when no stack remains");
  suisuiSlot.seq = 2;
  const c2EffectCrit = buff(suisuiSlot, "c2_effect_cd");
  assert(!__T.buffStatus(suisuiSlot, 1, c2EffectCrit).applies, "Suisui C2 Crit. DMG should start unchecked until the consumed abnormal-effect stack is confirmed");
  __T.setBuffToggle(suisuiSlot, 1, c2EffectCrit.id, true);
  assert(__T.buffStatus(suisuiSlot, 1, buff(suisuiSlot, "c2_effect_cd")).applies, "Suisui C2 Crit. DMG should apply after confirmation even when the consumed stack is gone");

  const set = findSonata(350433);
  assert(set?.betaVersion == null && set.fetterGroupId === 33, "Song of Feathered Trace should be stable and keep its FetterGroup link");
  assert(set.lead?.id === "thousand_puppet_pavilion" && set.lead.cost === 4, "Song of Feathered Trace should use Thousand-Puppet Pavilion as its 4C lead Echo");
  assert(set.p5.every((b) => b.defaultActive === false), "Song of Feathered Trace 5-piece effects should require manual confirmation");
}

function roverElectroEntryRegressions() {
  const c = window.WUWA.chars.rover_electro;
  assert(c?.debut === 3.5 && c.betaVersion == null, "Rover: Electro should be stable v3.5 data");
  assert(c.signatureWeaponId === null && c.defaultWeaponId === "emerald_of_genesis", "Rover: Electro should not invent a signature weapon and should use the existing default sword");
  assert(c.base.hp === 10775 && c.base.attack === 437 && c.base.defense === 1136, "Rover: Electro should use formal level-90 base stats");
  assert(c.base.tree.critRate === 8 && c.base.tree.attackPct === 12, "Rover: Electro should total the formal Crit. Rate and ATK stat nodes");
  assert(c.effectTypes?.includes("electro"), "Rover: Electro should explicitly provide Electro Flare");
  assert((c.resources || []).find((r) => r.id === "electric_surge")?.max === 120, "Rover: Electro Electric Surge cap should be 120");
  assert((c.resources || []).find((r) => r.id === "thunder_rage")?.max === 100, "Rover: Electro Thunder Rage cap should be 100");
  assert((c.resources || []).find((r) => r.id === "concerto_energy")?.max === 100, "Rover: Electro should expose Concerto Energy for the 60-point hold-Overshock gate");

  assert(skill(c, "overload_tap").multiplier === 1412.58 && skill(c, "overload_hold").multiplier === 1412.58, "Rover: Electro tap and hold Overshock should use the formal level-10 multiplier");
  const holdOvershock = skill(c, "overload_hold");
  assert(holdOvershock.requiresAllResourcesAtLeast?.some((req) => req.id === "concerto_energy" && req.value === 60), "Rover: Electro hold Overshock should require 60 Concerto Energy");
  assert(holdOvershock.triggerEvents?.includes("consumeConcerto"), "Rover: Electro hold Overshock should emit the Concerto-consumption event");
  assert(skill(c, "lib").multiplier === 1192.86, "Rover: Electro Ultimate Tactics should use the formal level-10 multiplier");
  assert(["thrum_aero_air1", "thrum_aero_air2"].every((id) => skill(c, id).triggerEvents?.includes("heal")), "Rover: Electro Aero Mid-air Attacks should emit healing events");
  assert(["air", "dodge", "havoc_air1", "havoc_air2", "havoc_air3", "air_dodge"].every((id) => skill(c, id).damageType === "basic"), "Rover: Electro Deterrence variants should follow the official Basic Attack damage classification");
  const elementSkills = {
    thrum_spectro1: "spectro",
    thrum_havoc1: "havoc",
    thrum_aero: "aero",
    thunder_bane: "electro",
  };
  Object.entries(elementSkills).forEach(([id, element]) => {
    const sk = skill(c, id);
    assert(sk.element === element && sk.damageType === "resonanceSkill", `Rover: Electro ${id} should use ${element} Resonance Skill damage`);
  });
  assert((c.skillEvents || []).some((event) => event.event === "applyElectroFlare" && event.stacks === 10 && event.skills?.includes("overload_tap") && event.skills?.includes("overload_hold")), "Rover: Electro Overshock should apply 10 Electro Flare stacks through Decipher");
  assert((c.skillEvents || []).some((event) => event.seq === 2 && event.event === "applyElectroFlare" && event.stacks === 5 && event.skills?.includes("lib")), "Rover: Electro chain 2 should make Ultimate Tactics apply 5 Electro Flare stacks");
  const thunderBane = skill(c, "thunder_bane");
  assert(thunderBane.triggeredDamage === true && !thunderBane.triggerEvents?.some((event) => String(event).startsWith("cast")), "Rover: Electro Thunder Bane should be triggered damage rather than a cast event");
  assert(thunderBane.multiplier === 0 && thunderBane.perStack === 39.77 && thunderBane.stackMax === 6 && thunderBane.defaultLayers === 1, "Rover: Electro Thunder Bane should settle 39.77% once per confirmed Thrum hit");
  assert(thunderBane.requiresAllStates?.includes("thrum_hit"), "Rover: Electro Thunder Bane should require a confirmed Thrum hit");

  const teamAtk = allBuffs(c).find((b) => b.id === "b_overload_team_atk");
  const regression = allBuffs(c).find((b) => b.id === "b_regression_skill_bonus");
  const outro = allBuffs(c).find((b) => b.id === "b_outro_all_amp");
  assert(teamAtk?.zone === "attackPercent" && teamAtk.value === 10 && teamAtk.scope === "team" && teamAtk.defaultActive === false && !teamAtk.triggerSkills, "Rover: Electro post-Overshock team ATK should require prior-trigger confirmation");
  assert(regression?.zone === "typeBonus" && regression.damageType === "resonanceSkill" && regression.value === 20 && regression.defaultActive === false && !regression.triggerSkills, "Rover: Electro Regression should require prior hold-Overshock confirmation");
  assert(outro?.zone === "amplify" && outro.value === 25 && outro.triggerOutro === true && outro.requiresAnyEffectStacks?.stacks === 1, "Rover: Electro Outro should require Outro confirmation and an inflicted Negative Status");
  assert(allBuffs(c).find((b) => b.id === "k3_overload")?.zone === "skillMultBonus", "Rover: Electro chain 3 should increase the Overshock skill multiplier");
  assert(allBuffs(c).find((b) => b.id === "k5_crit_damage")?.requiresState === "apex_resonance", "Rover: Electro chain 5 Crit. DMG should require Apex Resonance");

  resetTeam(["rover_electro"]);
  const slot = __T.state.slots[0];
  const modeKey = __T.stateChoiceKey("resonance_mode");
  slot.resources.concerto_energy = 59;
  let skillIds = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(skillIds.has("overload_tap") && !skillIds.has("overload_hold"), "Rover: Electro should hide hold Overshock below 60 Concerto Energy while keeping tap Overshock available");
  slot.resources.concerto_energy = 60;
  skillIds = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(skillIds.has("overload_tap") && skillIds.has("overload_hold"), "Rover: Electro should unlock hold Overshock at 60 Concerto Energy");

  slot.skill = "overload_hold";
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 10, stackMode: "auto", electroRageStacks: 0, deepen: 0 };
  let effectResult = __T.compute().effect;
  expectEqual(effectResult.actionStacks, 10, "Rover: Electro Overshock should expose 10 automatic Electro Flare stacks");
  expectEqual(effectResult.stacks, 10, "Rover: Electro Overshock should settle 10 Electro Flare stacks by default");
  slot.seq = 2;
  slot.skill = "lib";
  effectResult = __T.compute().effect;
  expectEqual(effectResult.actionStacks, 5, "Rover: Electro chain 2 Ultimate Tactics should expose 5 automatic Electro Flare stacks");
  expectEqual(effectResult.stacks, 5, "Rover: Electro chain 2 Ultimate Tactics should settle 5 Electro Flare stacks by default");
  __T.state.effectCalc.stackMode = "manual";
  __T.state.effectCalc.stacks = 7;
  expectEqual(__T.compute().effect.stacks, 7, "manual effect stacks should override Rover: Electro action-derived stacks");
  __T.state.effectCalc = { key: "none", providerIdx: null, stacks: 10, stackMode: "auto", electroRageStacks: 0, deepen: 0 };
  slot.seq = 0;

  assert(skillIds.has("overload_tap") && skillIds.has("overload_hold") && !skillIds.has("thrum_spectro1"), "Rover: Electro normal mode should show full-Surge Overshock and hide Thrum of All Sounds");
  slot.toggles[modeKey] = "apex_resonance";
  skillIds = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(skillIds.has("thrum_spectro1") && !skillIds.has("thunder_bane") && !skillIds.has("skill") && !skillIds.has("skill_repel") && !skillIds.has("overload_tap") && !skillIds.has("overload_hold"), "Rover: Electro Apex Resonance should replace Thunderclap and Overshock with Thrum of All Sounds while keeping Thunder Bane gated behind a hit");

  slot.skill = "thrum_spectro1";
  slot.echo.fields["elem:spectro"] = 0;
  slot.echo.fields["elem:electro"] = 0;
  const baseline = __T.compute();
  assert(baseline.damageElement === "spectro", "Rover: Electro Spectro Thrum should expose Spectro as the current damage element");
  slot.echo.fields["elem:spectro"] = 17;
  const spectroBonus = __T.compute();
  assert(Math.abs(spectroBonus.bonus - baseline.bonus - 0.17) < 1e-9, "Rover: Electro Spectro Thrum should use Spectro echo damage bonus");
  slot.echo.fields["elem:spectro"] = 0;
  slot.echo.fields["elem:electro"] = 23;
  const electroBonus = __T.compute();
  assert(Math.abs(electroBonus.bonus - baseline.bonus) < 1e-9, "Rover: Electro Spectro Thrum should not use Electro echo damage bonus");

  const detailOptions = window.WUWA_EQUIPMENT.echoMainOptions(3, c).map((option) => option.key);
  assert(["elem:electro", "elem:aero", "elem:spectro", "elem:havoc"].every((key) => detailOptions.includes(key)), "Rover: Electro detailed 3-cost Echo options should include every damage element used by the character");
  slot.echo.detailMode = true;
  const detail = window.WUWA_EQUIPMENT.ensureEchoDetail(slot, c);
  detail.echoes[1].main = "attackPct";
  const detailBaseline = __T.compute();
  detail.echoes[1].main = "elem:spectro";
  const detailSpectro = __T.compute();
  assert(Math.abs(detailSpectro.bonus - detailBaseline.bonus - 0.3) < 1e-9, "Rover: Electro detailed Echo mode should apply a Spectro 3-cost main stat to Spectro Thrum damage");
  slot.echo.detailMode = false;

  slot.toggles[__T.stateChoiceKey("thunder_bane_trigger")] = "thrum_hit";
  skillIds = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(skillIds.has("thunder_bane"), "Rover: Electro should expose Thunder Bane only after confirming a Thrum hit");
  slot.skill = "thunder_bane";
  slot.layers = 3;
  expectEqual(__T.compute().panel.baseMult, 119.31, "Rover: Electro Thunder Bane should multiply 39.77% by the confirmed trigger count");
  slot.echo.primary = 3;
  slot.echo.combo = "single5";
  const voidThunder = __T.slotBuffs(slot).find((item) => item.id === "son_3_p5_0");
  assert(voidThunder, "Rover: Electro trigger regression should find the Void Thunder 5-piece effect");
  assert(__T.buffStatus(slot, 0, voidThunder).precondition && !__T.buffStatus(slot, 0, voidThunder).applies, "Void Thunder should start unchecked while its casting precondition is unconfirmed");
  slot.toggles[modeKey] = "normal_resonance";
  slot.skill = "overload_tap";
  slot.layers = null;
  assert(__T.buffStatus(slot, 0, voidThunder).applies, "an actual Overshock cast should still trigger Void Thunder");
}

function renderPreservesScroll() {
  const oldScrollX = window.scrollX;
  const oldScrollY = window.scrollY;
  const oldScrollTo = window.scrollTo;
  const oldRaf = window.requestAnimationFrame;
  const restored = [];
  let raf = null;
  try {
    window.scrollX = 12;
    window.scrollY = 345;
    window.scrollTo = (x, y) => { restored.push([x, y]); };
    window.requestAnimationFrame = (fn) => { raf = fn; };
    __T.render();
    expectEqual(restored[0] && restored[0].join(","), "12,345", "render should restore scroll position synchronously after full rerender");
    assert(typeof raf === "function", "render should schedule a second scroll restoration for layout changes");
    raf();
    expectEqual(restored[1] && restored[1].join(","), "12,345", "render should restore scroll position again on the next frame");
  } finally {
    window.scrollX = oldScrollX;
    window.scrollY = oldScrollY;
    window.scrollTo = oldScrollTo;
    window.requestAnimationFrame = oldRaf;
  }
}

function buffToggleUsesPartialRefresh() {
  const appJs = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
  const stageJs = fs.readFileSync(path.join(root, "src/stage-view.js"), "utf8");
  const toggleHandler = appJs.match(/toggle:\s*\(el,\s*idx\)\s*=>\s*\{\s*el\.onchange\s*=\s*\(\)\s*=>\s*\{([^}]*)\};\s*\},/);
  assert(toggleHandler, "buff toggle handler should stay explicit");
  assert(toggleHandler[1].includes("refreshLinkedSections();"), "buff toggle should use partial refresh");
  assert(!toggleHandler[1].includes("render();"), "buff toggle should not full-render the whole board");
  assert(appJs.includes("function replaceOuterHTML") && appJs.includes('replaceOuterHTML("result-main-display", resultMainDisplayHTML(r))') && appJs.includes("const sections = [resultMain, resultFormula, settlementStage, damageDock, buffStage]") && appJs.includes("sections.forEach(bind);"), "partial refresh should preserve inline result controls and replace only local workbench sections");
  assert(appJs.includes("function withScrollRestore") && /function refreshLinkedSections\([^)]*\)\s*\{\s*withScrollRestore/.test(appJs), "partial buff refresh should preserve scroll while replacing sections");
  assert(appJs.includes("restoreScrollPosition(pos);\n  if (typeof window.requestAnimationFrame"), "scroll restoration should happen immediately and again on the next frame");
  assert(stageJs.includes('id="target-controls"') && stageJs.includes('id="result-formula"') && stageJs.includes('id="settlement-stage"') && stageJs.includes('id="buff-stage"'), "partial buff refresh needs stable result, settlement, and buff section ids");
  assert(stageJs.includes("resultMainDisplayHTML, resultMainHTML, resultFormulaBodyHTML, resultFormulaHTML, damageDockHTML") && !stageJs.includes("activeResultMode, resultModeTabsHTML, resultMainHTML") && !stageJs.includes("damageDockHTML,\n      targetControlsHTML") && stageJs.includes("settlementStageHTML, buffStageHTML"), "stage view should export result and settlement partial renderers without exposing nested target controls or the internal mode switch renderer");
  assert(stageJs.includes('${settlementStageHTML(r)}\n        ${resultFormulaHTML(r)}') && stageJs.includes('${panelStageHTML(r)}') && stageJs.includes('${buffStageHTML()}'), "settlement should precede the formula and keep the panel and Buff views separate");
}

function numericBlurKeepsNextControlMounted() {
  resetTeam(["buling"]);
  __T.state.resultMode = "effect";
  __T.compute();
  const cases = [
    ["effect-stacks", "8", "8"],
    ["effect-rage-stacks", "4", "4"],
    ["effect-deepen", "12.5", "12.5"],
    ["target-level", "82", "82"],
    ["target-resistance", "25", "25"],
  ];
  for (const [act, value, expected] of cases) {
    const input = { dataset: { act, element: "electro" }, min: "0", max: "100", value };
    __T.ACTIONS[act](input);
    input.oninput();
    board.innerHTML = "<button>Next action</button>";
    input.onchange();
    expectEqual(board.innerHTML, "<button>Next action</button>", `${act} blur must not remove the next click target`);
    expectEqual(input.value, expected, `${act} should show its settled value`);
  }
  resetTeam();
}

function weaponPickerKeepsStringIds() {
  const appJs = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
  assert(!appJs.includes("state.slots[si].weapon = +el.dataset.value"), "weapon picker must keep string weapon ids instead of coercing them to NaN");
  assert(appJs.includes("state.slots[si].weapon = el.dataset.value"), "weapon picker should assign weapon ids as strings");
}

function characterSchemasAreLinked() {
  const bad = [];
  const expectedDebuts = {
    aalto: 1.0,
    baizhi: 1.0,
    calcharo: 1.0,
    chixia: 1.0,
    danjin: 1.0,
    encore: 1.0,
    jianxin: 1.0,
    jiyan: 1.0,
    lingyang: 1.0,
    mortefi: 1.0,
    rover_havoc: 1.0,
    rover_spectro: 1.0,
    sanhua: 1.0,
    taoqi: 1.0,
    verina: 1.0,
    yangyang: 1.0,
    yinlin: 1.0,
    yuanwu: 1.0,
    changli: 1.1,
    jinhsi: 1.1,
    xiangliyao: 1.2,
    zhezhi: 1.2,
    shorekeeper: 1.3,
    youhu: 1.3,
    camellya: 1.4,
    lumi: 1.4,
    carlotta: 2.0,
    roccia: 2.0,
    rover_aero: 2.0,
    brant: 2.1,
    phoebe: 2.1,
    cantarella: 2.2,
    ciaccona: 2.3,
    zani: 2.3,
    cartethyia: 2.4,
    lupa: 2.4,
    phrolova: 2.5,
    augusta: 2.6,
    iuno: 2.6,
    galbrena: 2.7,
    qiuyuan: 2.7,
    buling: 2.8,
    chisa: 2.8,
    lynae: 3.0,
    mornye: 3.0,
    aemeath: 3.1,
    luukherssen: 3.1,
    sigrika: 3.2,
    denia: 3.3,
    hiyuki: 3.3,
    lucilla: 3.4,
    lucy: 3.4,
    rebecca: 3.4,
    rover_electro: 3.5,
    yangyang_xuanling: 3.5,
    suisui: 3.5,
  };
  const characters = Object.values(window.WUWA.chars);
  const resourceKeysFor = (character) => (character.resources || []).flatMap((r) => [r.id, r.label].filter(Boolean));
  const teamResourceKeys = new Set(characters.flatMap(resourceKeysFor));
  for (const c of characters) {
    const skillIds = new Set((c.skills || []).map((s) => s.id));
    const resourceKeys = new Set(resourceKeysFor(c));
    const hasBuffResource = (key, target) => (
      target === "team" || target === "output" ? teamResourceKeys : resourceKeys
    ).has(key);
    for (const [stat, value] of Object.entries(c.fixedStats || {})) {
      if (!validFixedStats.has(stat)) bad.push(`${c.id}: fixedStats ${stat} unsupported`);
      if (!Number.isFinite(Number(value))) bad.push(`${c.id}: fixedStats ${stat} invalid`);
    }
    const weaponId = c.defaultWeaponId ?? c.signatureWeaponId;
    if (expectedDebuts[c.id] != null && Number(c.debut) !== expectedDebuts[c.id]) bad.push(`${c.id}: debut ${c.debut} should be ${expectedDebuts[c.id]}`);
    const betaVersion = validateBetaVersion(`character ${c.id}`, c, bad);
    const expectedDir = betaVersion ? `data/core/chara/${betaVersion}/` : `data/core/chara/v${Number(c.debut).toFixed(1)}/`;
    if (c.__file && !c.__file.startsWith(expectedDir)) bad.push(`${c.id}: debut ${c.debut} stored in ${c.__file}, expected ${expectedDir}`);
    if (betaVersion) {
      for (const lang of SUPPORTED_LANGS) {
        const expectedLanguageFile = `data/languages/${lang}/chara/${betaVersion}/${c.id}.js`;
        if (!fs.existsSync(path.join(root, expectedLanguageFile))) bad.push(`${c.id}: beta language file missing ${expectedLanguageFile}`);
      }
    }
    if (!skillIds.has(c.defaultSkillId)) bad.push(`${c.id}: defaultSkillId ${c.defaultSkillId} missing`);
    const defaultWeapon = findWeapon(weaponId);
    if (weaponId == null) bad.push(`${c.id}: default/signature weapon missing`);
    else if (!defaultWeapon) bad.push(`${c.id}: default/signature weapon ${weaponId} missing`);
    else if (Number(defaultWeapon.type) !== Number(c.weaponType)) bad.push(`${c.id}: default/signature weapon ${weaponId} type ${defaultWeapon.type} does not match character weaponType ${c.weaponType}`);
    if (c.echoSet != null && !findSonata(c.echoSet)) bad.push(`${c.id}: echoSet ${c.echoSet} missing`);
    if (c.echoSet2 != null && !findSonata(c.echoSet2)) bad.push(`${c.id}: echoSet2 ${c.echoSet2} missing`);
    if (c.echoSet3 != null && !findSonata(c.echoSet3)) bad.push(`${c.id}: echoSet3 ${c.echoSet3} missing`);
    for (const key of [].concat(c.effectTypes || [])) {
      if (!validEffectKeys.has(key)) bad.push(`${c.id}: effectTypes ${key} unsupported`);
    }
    if (c.tuneStrainCapBonus != null && (!Number.isInteger(c.tuneStrainCapBonus) || c.tuneStrainCapBonus < 0)) bad.push(`${c.id}: invalid Tune Strain cap bonus`);
    if (c.tuneStrainCapRequiresState && !stateDefFor(c, c.tuneStrainCapRequiresState)) bad.push(`${c.id}: Tune Strain cap state missing`);
    for (const [idx, resource] of (c.resources || []).entries()) {
      for (const rule of [].concat(resource.maxByState || resource.capByState || [])) {
        const stateName = rule.state || rule.requiresState;
        if (!stateName || !stateDefFor(c, stateName)) bad.push(`${c.id}.resources.${idx}: maxByState ${stateName || "missing"} missing`);
      }
    }

    for (const [idx, sk] of (c.skills || []).entries()) {
      if (!window.WUWA_LANGUAGES.localeData("en-US", "chars", c.id)?.skills?.[idx]?.name) bad.push(`${c.id}.${sk.id}: missing official English skill name`);
      if (!/^[a-z0-9_]+$/.test(sk.id)) bad.push(`${c.id}.${sk.id}: skill id must be lower_snake_case`);
      if (/^(a|s)\d+$/.test(sk.id)) bad.push(`${c.id}.${sk.id}: skill id must not be an anonymous sequence id`);
      if (sk.stat && !validSkillStats.has(sk.stat)) bad.push(`${c.id}.${sk.id}: stat ${sk.stat} unsupported`);
      if (sk.levelCategory && !validSkillCategories.has(sk.levelCategory)) bad.push(`${c.id}.${sk.id}: levelCategory ${sk.levelCategory} unsupported`);
      if (sk.fixedLevel != null && typeof sk.fixedLevel !== "boolean") bad.push(`${c.id}.${sk.id}: fixedLevel must be boolean`);
      for (const key of ["multiplier", "perStack"]) {
        if (key === "perStack" && sk.perStack == null) continue;
        const values = sk[key + "ByLevel"];
        if (!sk.fixedLevel && (!Array.isArray(values) || values.length !== 10 || values.some((value) => !Number.isFinite(value) || value < 0))) bad.push(`${c.id}.${sk.id}: ${key} needs ten numeric level values`);
        if (values && Math.abs(values[9] - sk[key]) > 0.02001) bad.push(`${c.id}.${sk.id}: ${key} level 10 differs from its base value`);
      }
      if (sk.segmentsByLevel) {
        if (sk.segmentsByLevel.length !== 10) bad.push(`${c.id}.${sk.id}: segmentsByLevel needs ten levels`);
        sk.segmentsByLevel.forEach((segments, level) => {
          if (segments.some((part) => part.length !== 2 || !Number.isFinite(part[0]) || !Number.isFinite(part[1]) || part[0] < 0 || part[1] <= 0)) bad.push(`${c.id}.${sk.id}: invalid segment at level ${level + 1}`);
          const sum = segments.reduce((total, [percent, count]) => total + percent * count, 0);
          if (Math.abs(sum - sk.multiplierByLevel?.[level]) > 0.02001) bad.push(`${c.id}.${sk.id}: segment sum differs at level ${level + 1}`);
        });
      }
      if (sk.element && !validElements.has(sk.element)) bad.push(`${c.id}.${sk.id}: element ${sk.element} unsupported`);
      for (const legacyId of [].concat(sk.legacyIds || [])) {
        if (legacyId === sk.id) bad.push(`${c.id}.${sk.id}: legacyIds should not repeat current id`);
      }
      validateEvents(`${c.id}.${sk.id}: triggerEvents`, sk.triggerEvents, bad);
      if (sk.triggeredDamage && [].concat(sk.triggerEvents || []).some((event) => String(event).startsWith("cast"))) {
        bad.push(`${c.id}.${sk.id}: triggered damage must not emit cast events`);
      }
      if ([].concat(sk.triggerEvents || []).includes("castEchoSkill")) {
        bad.push(`${c.id}.${sk.id}: character skill must not use triggerEvents castEchoSkill; use damageType echoSkill or a manual buff precondition`);
      }
      if (sk.fallbackSkillId && !skillIds.has(sk.fallbackSkillId)) bad.push(`${c.id}.${sk.id}: fallbackSkillId ${sk.fallbackSkillId} missing`);
      if (sk.stackResource && !resourceKeys.has(sk.stackResource)) bad.push(`${c.id}.${sk.id}: stackResource ${sk.stackResource} missing`);
      if (sk.requiresResourceFull && !resourceKeys.has(sk.requiresResourceFull)) bad.push(`${c.id}.${sk.id}: requiresResourceFull ${sk.requiresResourceFull} missing`);
      if (sk.requiresResourceAtLeast) {
        const req = sk.requiresResourceAtLeast;
        if (!resourceKeys.has(req.id || req.label)) bad.push(`${c.id}.${sk.id}: requiresResourceAtLeast ${(req.id || req.label)} missing`);
        if (req.value == null && req.fractionOfCap == null) bad.push(`${c.id}.${sk.id}: requiresResourceAtLeast missing value`);
        (req.alternateStates || []).forEach((stateName) => {
          if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: requiresResourceAtLeast alternateState ${stateName} missing`);
        });
      }
      if (sk.requiresResourceSumAtLeast) {
        const req = sk.requiresResourceSumAtLeast;
        if (!(req.ids || req.resources || []).length) bad.push(`${c.id}.${sk.id}: requiresResourceSumAtLeast missing ids`);
        (req.ids || req.resources || []).forEach((id) => {
          if (!resourceKeys.has(id)) bad.push(`${c.id}.${sk.id}: requiresResourceSumAtLeast ${id} missing`);
        });
        if (req.value == null) bad.push(`${c.id}.${sk.id}: requiresResourceSumAtLeast missing value`);
      }
      (sk.requiresAllResourcesAtLeast || []).forEach((req) => {
        if (!resourceKeys.has(req.id || req.label)) bad.push(`${c.id}.${sk.id}: requiresAllResourcesAtLeast ${(req.id || req.label)} missing`);
        if (req.value == null && req.fractionOfCap == null) bad.push(`${c.id}.${sk.id}: requiresAllResourcesAtLeast missing value`);
        (req.alternateStates || []).forEach((stateName) => {
          if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: requiresAllResourcesAtLeast alternateState ${stateName} missing`);
        });
      });
      for (const stateName of [].concat(sk.impliedStates || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: impliedState ${stateName} missing`);
      }
      for (const stateName of [].concat(sk.requiresState || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: requiresState ${stateName} missing`);
      }
      for (const stateName of [].concat(sk.requiresAllStates || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: requiresAllStates ${stateName} missing`);
      }
      for (const stateName of [].concat(sk.excludesState || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${sk.id}: excludesState ${stateName} missing`);
      }
    }
    for (const [idx, eventDef] of [].concat(c.skillEvents || []).entries()) {
      const eventName = typeof eventDef === "string" ? eventDef : eventDef?.event || eventDef?.name || eventDef?.value;
      validateEvents(`${c.id}.skillEvents.${idx}`, eventName, bad);
      if (eventDef?.stacks != null && eventDef.stacks !== "max" && (!Number.isInteger(Number(eventDef.stacks)) || Number(eventDef.stacks) <= 0)) {
        bad.push(`${c.id}.skillEvents.${idx}: stacks must be a positive integer or max`);
      }
      for (const skillRef of [].concat(eventDef?.skills || [])) {
        if (!skillIds.has(skillRef)) bad.push(`${c.id}.skillEvents.${idx}: skill reference ${skillRef} missing`);
      }
      if (eventDef?.requiresResourceAtLeast && !resourceKeys.has(eventDef.requiresResourceAtLeast.id || eventDef.requiresResourceAtLeast.label)) {
        bad.push(`${c.id}.skillEvents.${idx}: requiresResourceAtLeast ${(eventDef.requiresResourceAtLeast.id || eventDef.requiresResourceAtLeast.label)} missing`);
      }
      for (const stateName of [].concat(eventDef?.requiresState || [], eventDef?.requiresAllStates || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.skillEvents.${idx}: state ${stateName} missing`);
      }
    }

    const buffs = allBuffs(c);
    const buffIds = new Set(buffs.map((b) => b.id));
    for (const b of buffs) {
      validateBuffShape(`${c.id}.${b.id}`, b, buffIds, bad);
      for (const skillRef of [].concat(b.skills || [], b.triggerSkills || [], b.clearedBySkills || [])) {
        if (!skillIds.has(skillRef)) bad.push(`${c.id}.${b.id}: skill reference ${skillRef} missing`);
      }
      for (const stateName of [].concat(b.requiresState || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${b.id}: requiresState ${stateName} missing`);
      }
      for (const stateName of [].concat(b.requiresAllStates || [])) {
        if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${b.id}: requiresAllStates ${stateName} missing`);
      }
      if (b.requiresResourceAtLeast) {
        const req = b.requiresResourceAtLeast;
        if (!hasBuffResource(req.id || req.label, req.target)) bad.push(`${c.id}.${b.id}: requiresResourceAtLeast ${(req.id || req.label)} missing`);
        if (req.value == null && req.fractionOfCap == null) bad.push(`${c.id}.${b.id}: requiresResourceAtLeast missing value`);
        (req.alternateStates || []).forEach((stateName) => {
          if (!stateDefFor(c, stateName)) bad.push(`${c.id}.${b.id}: requiresResourceAtLeast alternateState ${stateName} missing`);
        });
      }
      if (b.requiresResourceBelow) {
        const req = b.requiresResourceBelow;
        if (!resourceKeys.has(req.id || req.label)) bad.push(`${c.id}.${b.id}: requiresResourceBelow ${(req.id || req.label)} missing`);
        if (req.value == null && req.fractionOfCap == null) bad.push(`${c.id}.${b.id}: requiresResourceBelow missing value`);
      }
      if (b.stackResource && !hasBuffResource(b.stackResource, b.stackResourceTarget)) bad.push(`${c.id}.${b.id}: stackResource ${b.stackResource} missing`);
      if (b.multAddByResource && !resourceKeys.has(b.multAddByResource.id || b.multAddByResource.resource)) bad.push(`${c.id}.${b.id}: multAddByResource ${(b.multAddByResource.id || b.multAddByResource.resource)} missing`);
      if (b.multScaleAddByResource && !resourceKeys.has(b.multScaleAddByResource.id)) bad.push(`${c.id}.${b.id}: multScaleAddByResource missing`);
      if (b.stackState && !stateDefFor(c, b.stackState)) bad.push(`${c.id}.${b.id}: stackState missing`);
    }
  }
  assert(!bad.length, bad.join("\n"));
}

function validateBetaVersion(owner, item, bad) {
  if (item?.betaVersion == null) return "";
  const label = String(item.betaVersion).trim();
  if (!BETA_VERSION_RE.test(label)) bad.push(`${owner}: betaVersion must look like BetaX.Y.Z`);
  return label;
}

function betaDataFilesUseVersionedPaths() {
  const bad = [];
  const coreBetaPattern = /^data\/core\/beta\/Beta\d+\.\d+\.\d+\/(weapons|sonatas)\.js$/;
  const languageBetaPattern = /^data\/languages\/(zh-CN|en-US|ko|ja-JP)\/beta\/Beta\d+\.\d+\.\d+\/(weapons|sonatas)\.js$/;
  const betaFiles = [
    ...jsFilesUnder(path.join(dataDir, "core")).filter((file) => /\/beta\//i.test(file)),
    ...jsFilesUnder(path.join(dataDir, "languages")).filter((file) => /\/beta\//i.test(file)),
  ];
  betaFiles.forEach((file) => {
    if (file.startsWith("data/core/beta/") && !coreBetaPattern.test(file)) bad.push(`${file}: beta weapon/sonata files must be under data/core/beta/BetaX.Y.Z/`);
    if (file.startsWith("data/languages/") && file.includes("/beta/") && !languageBetaPattern.test(file)) bad.push(`${file}: beta weapon/sonata language files must be under data/languages/<lang>/beta/BetaX.Y.Z/`);
  });
  for (const file of charFiles) {
    const match = file.match(/^data\/core\/chara\/(Beta[^/]+)\//);
    if (match && !BETA_VERSION_RE.test(match[1])) bad.push(`${file}: beta character folder must look like BetaX.Y.Z`);
  }
  assert(!bad.length, bad.join("\n"));
}

function combatStateOptionCombos(c) {
  return (c.combatStates || [])
    .filter((def) => (def.options || []).length)
    .reduce((combos, def) => {
      const key = __T.stateChoiceKey(def.id);
      const values = [null, ...(def.options || []).map((opt) => opt.value).filter(Boolean)];
      return combos.flatMap((combo) =>
        values.map((value) => (value == null ? { ...combo } : { ...combo, [key]: value }))
      );
    }, [{}]);
}

function sequenceForSkillPair(sk, fallback) {
  if (sk.maxSeq != null) return sk.maxSeq;
  if (sk.seq != null) return sk.seq;
  if (fallback.maxSeq != null) return fallback.maxSeq;
  if (fallback.seq != null) return fallback.seq;
  return 6;
}

function resourceFallbackSkillVisibility() {
  const bad = [];
  let observedFallback = 0;
  for (const c of Object.values(window.WUWA.chars)) {
    const pairs = (c.skills || []).filter((sk) => sk.requiresResource && sk.fallbackSkillId && !sk.requiresResourceFull && !sk.requiresResourceAtLeast && !sk.requiresAllResourcesAtLeast && !sk.requiresResourceSumAtLeast);
    if (!pairs.length) continue;
    resetTeam([c.id]);
    const slot = __T.state.slots[0];
    for (const sk of pairs) {
      const fallback = skill(c, sk.fallbackSkillId);
      slot.seq = sequenceForSkillPair(sk, fallback);
      for (const combo of combatStateOptionCombos(c)) {
        const resourceKey = __T.resourceKey(sk.requiresResource);

        slot.toggles = { ...combo };
        slot.skill = sk.id;
        const onIds = new Set(__T.availableSkills(slot).map((s) => s.id));
        const onControls = new Set(__T.resourceControlsForSlot(slot).flatMap((control) => [control.id, control.label].filter(Boolean)));
        if (onIds.has(sk.id) && onIds.has(fallback.id)) bad.push(`${c.id}.${sk.id}: resource ready shows fallback ${fallback.id}`);
        if (onIds.has(sk.id) && !onControls.has(sk.requiresResource)) bad.push(`${c.id}.${sk.id}: resource ready hides ${sk.requiresResource} control`);

        slot.toggles = { ...combo, [resourceKey]: false };
        slot.skill = fallback.id;
        const offIds = new Set(__T.availableSkills(slot).map((s) => s.id));
        const offControls = new Set(__T.resourceControlsForSlot(slot).flatMap((control) => [control.id, control.label].filter(Boolean)));
        if (offIds.has(sk.id) && offIds.has(fallback.id)) bad.push(`${c.id}.${sk.id}: resource off shows both ${sk.id} and ${fallback.id}`);
        const sameActionReplacement = onIds.has(sk.id) && !onIds.has(fallback.id) && !offIds.has(sk.id) && offIds.has(fallback.id);
        if (!sameActionReplacement) continue;
        observedFallback += 1;
        if (!offControls.has(sk.requiresResource)) bad.push(`${c.id}.${sk.id}: fallback ${fallback.id} hides ${sk.requiresResource} control`);
      }
    }
  }
  assert(observedFallback > 0, "resource fallback visibility check did not observe any fallback skills");
  assert(!bad.length, bad.join("\n"));
}

function skillHasStructuredResourceGate(sk) {
  return Boolean(
    sk.requiresResourceFull ||
    sk.requiresResourceAtLeast ||
    sk.requiresAllResourcesAtLeast ||
    sk.requiresResourceSumAtLeast ||
    sk.requiresResourceBelow
  );
}

function allCharacterResourceThresholdsAreStructured() {
  const bad = [];
  const nonResourceThresholdWindows = new Set([
    "danjin.heavy_5",
    "zhezhi.k5_extra_mohe",
    "camellya.forte_ephemeral",
    "camellya.forte_ephemeral_2",
    "roccia.forte_3_2",
    "brant.outro_blast",
    "qiuyuan.skill_lotuscloak",
    "yinlin.c6_judgement_strike",
    "hsin.lib",
  ]);
  const thresholdText = /\d|满|充满|不少于|以上/;
  for (const c of Object.values(window.WUWA.chars)) {
    for (const sk of c.skills || []) {
      const resourceText = String(sk.requiresResourceLabel || sk.resourceLabel || sk.requiresResource || "");
      if (!thresholdText.test(resourceText)) continue;
      if (nonResourceThresholdWindows.has(`${c.id}.${sk.id}`)) continue;
      if (skillHasStructuredResourceGate(sk)) continue;
      bad.push(`${c.id}.${sk.id}: ${resourceText}`);
    }
  }
  assert(!bad.length, `resource threshold gates for all characters must bind to structured resources:\n${bad.join("\n")}`);
}

function allPlainResourceGatesAreReviewed() {
  const reviewedManualWindows = new Set([
    "calcharo.k6_hunting_shadow",
    "danjin.heavy_3",
    "danjin.heavy_5",
    "jianxin.skill_special_chi",
    "rover_spectro.forte_echo1",
    "rover_spectro.forte_echo2",
    "xiangliyao.forte_revamp",
    "zhezhi.k5_extra_mohe",
    "zhezhi.k6_white_crane",
    "camellya.forte_ephemeral",
    "camellya.forte_ephemeral_2",
    "camellya.outro_bloom",
    "roccia.forte_3_2",
    "roccia.magic_box",
    "brant.outro_blast",
    "brant.rekindle",
    "zani.forte_dawning",
    "lupa.skill_fang",
    "lupa.break_enemy",
    "lupa.offfield_flame",
    "phrolova.intro_immortality",
    "phrolova.k6_hecate_phantom",
    "qiuyuan.skill_lotuscloak",
    "qiuyuan.c3_outro_sheath_fallen",
    "mortefi.c1_marcato_duet",
    "yinlin.c6_judgement_strike",
    "qiuyuan.ink_exit",
    "buling.field_tick",
    "lynae.to_a_vivid_tomorrow",
    "luukherssen.ichor_deposit",
    "luukherssen.forte_gavel",
    "luukherssen.ichor_blade",
    "hiyuki.lib_inward",
    "lucy.heavy_multithread",
    "lucy.heavy_multithread_sql",
    "lucy.burst_darknet",
    "chisa.c1_fixed_havoc",
    "yangyang_xuanling.c6_shadow",
    "yangyang_xuanling.wraith_of_sound",
    "jingran.skill_yin_followup",
    "jingran.skill_yang_followup",
    "hsin.lib",
    "suoming.unison_intro",
    "suoming.unison_unfurled_intro",
    "lily.intro_eternal",
  ]);
  const bad = [];
  for (const c of Object.values(window.WUWA.chars)) {
    const resourceKeys = new Set((c.resources || []).flatMap((r) => [r.id, r.label].filter(Boolean)));
    const resourceIdByLabel = new Map((c.resources || []).filter((r) => r.label).map((r) => [r.label, r.id]));
    for (const sk of c.skills || []) {
      if (!sk.requiresResource || skillHasStructuredResourceGate(sk)) continue;
      const gateKeys = [sk.requiresResource, sk.requiresResourceLabel, sk.resourceLabel].filter(Boolean);
      const labeledResourceId = [sk.requiresResourceLabel, sk.resourceLabel].map((key) => resourceIdByLabel.get(key)).find(Boolean);
      if (labeledResourceId && sk.requiresResource !== labeledResourceId) {
        bad.push(`${c.id}.${sk.id}: ${sk.requiresResourceLabel || sk.resourceLabel} must bind to ${labeledResourceId}, got ${sk.requiresResource}`);
        continue;
      }
      if (gateKeys.some((key) => resourceKeys.has(key))) continue;
      if (reviewedManualWindows.has(`${c.id}.${sk.id}`)) continue;
      bad.push(`${c.id}.${sk.id}: ${sk.requiresResourceLabel || sk.requiresResource}`);
    }
  }
  assert(!bad.length, `plain requiresResource gates must either match character resources or be explicitly reviewed manual windows:\n${bad.join("\n")}`);
}

function v3StructuredResourceControls() {
  resetTeam(["lynae"]);
  let slot = __T.state.slots[0];
  let labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  ["溢彩", "本色", "流光"].forEach((label) => assert(labels.has(label), `Lynae should expose ${label} as a numeric resource`));
  ["120点溢彩", "3点本色", "1/3流光上限"].forEach((label) => assert(!labels.has(label), `Lynae should not expose legacy checkbox ${label}`));
  slot.toggles[__T.stateChoiceKey("战斗阶段")] = "绮彩巡游";
  slot.skill = "polychrome_leap_1";
  slot.resources.luminousFlux = 39;
  let r = __T.compute();
  assert(r.resourceBlocked, "Lynae Polychrome Leap should require one third of current Luminous Flux cap");
  slot.resources.luminousFlux = 40;
  r = __T.compute();
  assert(!r.resourceBlocked, "Lynae Polychrome Leap should unlock at one third of base Luminous Flux cap");
  slot.seq = 6;
  slot.resources.luminousFlux = 119;
  r = __T.compute();
  assert(r.resourceBlocked, "Lynae Polychrome Leap should use the sequence-6 Luminous Flux cap");
  slot.resources.luminousFlux = 120;
  r = __T.compute();
  assert(!r.resourceBlocked, "Lynae Polychrome Leap should unlock at one third of sequence-6 Luminous Flux cap");
  slot.skill = "visual_impact";
  slot.resources.trueColor = 2;
  r = __T.compute();
  assert(r.resourceBlocked, "Lynae Visual Impact should require 3 True Color");
  slot.resources.trueColor = 3;
  r = __T.compute();
  assert(!r.resourceBlocked, "Lynae Visual Impact should unlock at 3 True Color");

  resetTeam(["aemeath"]);
  slot = __T.state.slots[0];
  labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  assert(labels.has("同步率") && labels.has("共鸣率"), "Aemeath should expose Sync Rate and Resonance Rate as numeric resources");
  slot.toggles[__T.stateChoiceKey("光翼共奏之时")] = "光翼共奏之时状态";
  slot.skill = "duet_overture";
  slot.resources.syncRate = 99;
  r = __T.compute();
  assert(r.resourceBlocked, "Aemeath Seraphic Duet should require 100 Sync Rate");
  slot.resources.syncRate = 100;
  r = __T.compute();
  assert(!r.resourceBlocked, "Aemeath Seraphic Duet should unlock at 100 Sync Rate");
  slot.skill = "lib_finale";
  slot.toggles[__T.stateChoiceKey("星辉破界而来·于此释放")] = "星辉破界而来·于此释放";
  slot.resources.resonanceRate = 99;
  r = __T.compute();
  assert(r.resourceBlocked, "Aemeath Finale should require both Sync Rate and Resonance Rate full");
  slot.resources.resonanceRate = 100;
  r = __T.compute();
  assert(!r.resourceBlocked, "Aemeath Finale should unlock when both rates are full");

  resetTeam(["hiyuki"]);
  slot = __T.state.slots[0];
  labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  ["心念", "淬寒·枯霜", "寒意"].forEach((label) => assert(labels.has(label), `Hiyuki should expose ${label} as a numeric resource`));
  slot.toggles[__T.stateChoiceKey("身相")] = "预求身";
  slot.skill = "fore_heavy_bitterfrost";
  slot.resources.bitterfrost = 2;
  r = __T.compute();
  assert(r.sk.id === "fore_heavy", "Hiyuki Bitterfrost heavy should fall back below 3 Bitterfrost");
  slot.resources.bitterfrost = 3;
  r = __T.compute();
  assert(r.sk.id === "fore_heavy_bitterfrost", "Hiyuki Bitterfrost heavy should unlock at 3 Bitterfrost");
  slot.toggles[__T.stateChoiceKey("居合架势")] = "居合架势";
  slot.skill = "forte_iai";
  slot.resources.chill = 99;
  r = __T.compute();
  assert(r.resourceBlocked, "Hiyuki Iai should require 100 Chill");
  slot.resources.chill = 100;
  r = __T.compute();
  assert(!r.resourceBlocked, "Hiyuki Iai should unlock at 100 Chill");

  resetTeam(["lucilla"]);
  slot = __T.state.slots[0];
  labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  assert(labels.has("照片") && !labels.has("3张照片"), "Lucilla should expose Photo as one numeric resource, not a 3-photo checkbox");
  slot.skill = "clear_as_day_frost";
  slot.resources.photo = 2;
  r = __T.compute();
  assert(r.resourceBlocked, "Lucilla Clear As Day should require 3 Photos");
  slot.resources.photo = 3;
  r = __T.compute();
  assert(!r.resourceBlocked, "Lucilla Clear As Day should unlock at 3 Photos");
  slot.toggles[__T.stateChoiceKey("追忆状态")] = "追忆状态";
  slot.skill = "oblivion_frost";
  slot.resources.photo = 0;
  r = __T.compute();
  assert(r.resourceBlocked, "Lucilla Oblivion should require at least 1 Photo");
  slot.resources.photo = 1;
  r = __T.compute();
  assert(!r.resourceBlocked, "Lucilla Oblivion should unlock with 1 Photo");

  resetTeam(["rebecca"]);
  slot = __T.state.slots[0];
  labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  assert(labels.has("狂热") && !labels.has("120点狂热"), "Rebecca should expose Fervor as one numeric resource");
  slot.skill = "fervor_hunt";
  slot.resources.fervor = 119;
  r = __T.compute();
  assert(r.sk.id === "hunt_heavy", "Rebecca Fervor Hunt should fall back below 120 Fervor");
  slot.resources.fervor = 120;
  r = __T.compute();
  assert(r.sk.id === "fervor_hunt", "Rebecca Fervor Hunt should unlock at 120 Fervor");

  resetTeam(["lucy"]);
  slot = __T.state.slots[0];
  labels = new Set(__T.resourceControlsForSlot(slot).map((ctrl) => ctrl.label));
  assert(labels.has("根权限") && labels.has("传输协议"), "Lucy should expose Root Access and Protocol as numeric resources");
  slot.toggles[__T.stateChoiceKey("算法压缩")] = "算法压缩";
  slot.toggles[__T.resourceKey("重击·双线程后")] = false;
  slot.skill = "heavy_double_thread";
  slot.resources.rootAccess = 99;
  r = __T.compute();
  assert(r.sk.id === "heavy_single_thread", "Lucy Dual Threading should fall back below 100 Root Access");
  slot.resources.rootAccess = 100;
  r = __T.compute();
  assert(r.sk.id === "heavy_double_thread", "Lucy Dual Threading should unlock at 100 Root Access");
  slot.skill = "skill_deadlock";
  slot.resources.protocol = 0;
  r = __T.compute();
  assert(r.sk.id === "skill_deadlock", "Lucy Deadlock should unlock while Algorithm Compaction is active even without Protocol");
  slot.toggles = {};
  slot.resources.protocol = 0;
  r = __T.compute();
  assert(r.sk.id === "skill_payload_dash", "Lucy Deadlock should fall back without Protocol or Algorithm Compaction");
  slot.resources.protocol = 100;
  r = __T.compute();
  assert(r.sk.id === "skill_deadlock", "Lucy Deadlock should unlock at 100 Protocol");
}

function rawSonataBuffs(set) {
  const out = [];
  const push = (kind, eff) => {
    if (!eff) return;
    const arr = Array.isArray(eff) ? eff : (eff.buffs ? eff.buffs : [eff]);
    arr.forEach((b, i) => out.push({ owner: `sonata ${set.id}.${kind}.${b.id || i}`, id: b.id || `${kind}_${i}`, buff: b }));
  };
  push("p1", set.p1);
  push("p2", set.p2);
  push("p3", set.p3);
  push("p5", set.p5);
  for (const lead of [].concat(set.leads || [], set.lead || [])) {
    (lead.buffs || []).forEach((b, i) => out.push({ owner: `sonata ${set.id}.lead.${b.id || i}`, id: b.id || `lead_${i}`, buff: b }));
  }
  return out;
}

function equipmentSchemasAreLinked() {
  const bad = [];
  for (const w of weapons) {
    validateBetaVersion(`weapon ${w.id}`, w, bad);
    const ids = new Set((w.effects || []).map((b) => b.id));
    for (const b of w.effects || []) validateBuffShape(`weapon ${w.id}.${b.id}`, b, ids, bad);
  }
  for (const s of sonatas) {
    validateBetaVersion(`sonata ${s.id}`, s, bad);
    for (const lead of [].concat(s.leads || [], s.lead || [])) validateBetaVersion(`sonata ${s.id}.${lead.id || lead.echo}`, lead, bad);
    const buffs = rawSonataBuffs(s);
    const ids = new Set(buffs.map((item) => item.id));
    for (const item of buffs) validateBuffShape(item.owner, item.buff, ids, bad);
  }
  assert(!bad.length, bad.join("\n"));
}

function sonataLeadDataCompleteness() {
  const expected = new Map([
    [1, ["辉萤军势"]],
    [2, ["燎照之骑", "梦魇·燎照之骑"]],
    [3, ["云闪之鳞", "朔雷之鳞", "梦魇·云闪之鳞", "梦魇·朔雷之鳞"]],
    [4, ["飞廉之猩", "梦魇·飞廉之猩"]],
    [5, ["哀声鸷", "角"]],
    [6, ["无冠者", "梦魇·无冠者"]],
    [7, ["鸣钟之龟", "无归的谬误"]],
    [8, ["聚械机偶"]],
    [10, ["异构武装", "梦魇·辉萤军势"]],
    [11, ["梦魇·哀声鸷", "荣光节使"]],
    [12, ["叹息古龙", "无妄者"]],
    [13, ["罗蕾莱", "梦魇·无常凶鹭"]],
    [14, ["共鸣回响·芙露德莉斯", "梦魇·凯尔匹"]],
    [15, ["赫卡忒", "梦魇·朔雷之鳞", "梦魇·辉萤军势"]],
    [16, ["无常凶鹭"]],
    [17, ["共鸣回响·芙露德莉斯", "梦魇·凯尔匹"]],
    [18, ["荣耀狮像"]],
    [19, ["梦魇·赫卡忒", "共鸣回响·芬莱克"]],
    [20, ["伪作的神王", "海之女"]],
    [21, ["共鸣回响·芬莱克"]],
    [22, ["蚀脊龙", "共鸣回响·鸣式·利维亚坦"]],
    [23, ["共鸣回响·鸣式·利维亚坦"]],
    [24, ["共鸣回响·梦魇亚当·重锤"]],
    [25, ["海维夏"]],
    [26, ["海维夏"]],
    [27, ["辛吉勒姆"]],
    [28, ["炉芯机骸"]],
    [29, ["无铭探索者"]],
    [30, ["共鸣回响·鸣式·虚造神型"]],
    [31, ["无铭探索者"]],
    [33, ["炉芯机骸"]],
    [360239, ["波莱莫斯"]],
    [360240, ["刻托", "共鸣回响·沙多里斯"]],
  ]);
  for (const [id, names] of expected) {
    const set = findSonata(id);
    const leads = [].concat(set.leads || [], set.lead || []);
    const actual = leads.map((lead) => lead.echo);
    names.forEach((name) => assert(actual.includes(name), `${set.name} missing lead echo ${name}`));
  }

  for (const set of sonatas) {
    const enSet = window.WUWA_LANGUAGES.localeData("en-US", "sonatas", set.id);
    assert(set.id && enSet?.name, `${set.name} missing project id or formal English sonata metadata`);
    const leads = [].concat(set.leads || [], set.lead || []);
    const enLeads = [].concat(enSet?.leads || [], enSet?.lead || []);
    leads.forEach((lead, idx) => {
      const enLead = enLeads[idx];
      assert(lead.id && enLead?.echo, `${set.name}/${lead.echo} missing project id or formal English lead echo metadata`);
      assert(!/^Phantom:/.test(enLead.echo) && !String(lead.echo).startsWith("异相·"), `${set.name}/${lead.echo} should not expose phantom lead echoes`);
      assert((lead.buffs || []).length > 0, `${set.name}/${lead.echo} should not expose empty lead effects`);
    });
  }
  const tidebreaking = findSonata(12);
  const dreamlessIdx = [].concat(tidebreaking.leads || [], tidebreaking.lead || []).findIndex((lead) => lead.id === "dreamless");
  const dreamless = [].concat(window.WUWA_LANGUAGES.localeData("en-US", "sonatas", 12)?.leads || [], window.WUWA_LANGUAGES.localeData("en-US", "sonatas", 12)?.lead || [])[dreamlessIdx];
  assert(dreamless && dreamless.echo === "Dreamless", "Tidebreaking Courage should keep the Dreamless echo variant attached to that sonata");

  const celestialChoices = window.WUWA_EQUIPMENT.leadChoicesForEcho({ combo: "single5", primary: 5 });
  expectEqual(celestialChoices.length, 2, "Celestial Light should expose only explicitly recorded lead echoes");
  assert(celestialChoices.some((choice) => choice.lead.echo === "哀声鸷"), "Celestial Light should expose Mourning Aix as a lead echo");
  assert(celestialChoices.some((choice) => choice.lead.echo === "角"), "Celestial Light should expose Jué as a lead echo");
  assert(!celestialChoices.some((choice) => choice.lead.echo === "巡哨机傀"), "Celestial Light lead list should not include generic set echoes");
  const moonlitChoices = window.WUWA_EQUIPMENT.leadChoicesForEcho({ combo: "single5", primary: 16 });
  expectEqual(moonlitChoices.length, 1, "Moonlit Clouds should expose only explicitly recorded lead echoes");
  assert(moonlitChoices.some((choice) => choice.lead.echo === "无常凶鹭"), "Moonlit Clouds should expose Impermanence Heron as a lead echo");
  const splitChoices = window.WUWA_EQUIPMENT.leadChoicesForEcho({ combo: "split32", primary: 20, secondary: 4 });
  assert(splitChoices.some((choice) => choice.set.id === 20), "3+2 lead choices should include the primary three-piece set");
  assert(splitChoices.some((choice) => choice.set.id === 4), "3+2 lead choices should include the secondary two-piece set");
  const eternalChoices = window.WUWA_EQUIPMENT.leadChoicesForEcho({ combo: "single5", primary: 11 });
  assert(eternalChoices.some((choice) => choice.lead.echo === "荣光节使"), "Eternal Radiance should keep the explicitly requested Capitaneus 3-cost lead echo");
  resetTeam(["jinhsi"]);
  __T.state.slots[0].echo.combo = "single5";
  __T.render();
  const teamHtml = String(board.innerHTML);
  assert(teamHtml.includes("team-gear-set-icons") && !teamHtml.includes('data-act="eprimary"'), "single-set echo should render as a fixed icon, not a selector");
  assert(teamHtml.includes('data-tip="浮星祛暗"'), "fixed echo set icon should expose the sonata name tooltip");

  resetTeam(["ciaccona"]);
  let slot = __T.state.slots[0];
  slot.echo.combo = "single5";
  slot.echo.primary = 14;
  slot.echo.lead = "14:reminiscence_fleurdelys";
  let extra = buff(slot, "son_14:reminiscence_fleurdelys_se_reminiscence_fleurdelys_aero_cartethyia");
  assert(!__T.buffStatus(slot, 0, extra).applies, "Fleurdelys extra aero lead bonus should require Cartethyia or Aero Rover");

  resetTeam(["cartethyia"]);
  slot = __T.state.slots[0];
  slot.echo.combo = "single5";
  slot.echo.primary = 14;
  slot.echo.lead = "14:reminiscence_fleurdelys";
  extra = buff(slot, "son_14:reminiscence_fleurdelys_se_reminiscence_fleurdelys_aero_cartethyia");
  assert(__T.buffStatus(slot, 0, extra).applies, "Cartethyia should receive Fleurdelys extra aero lead bonus");

  resetTeam(["rover_aero"]);
  slot = __T.state.slots[0];
  slot.echo.combo = "single5";
  slot.echo.primary = 14;
  slot.echo.lead = "14:reminiscence_fleurdelys";
  extra = buff(slot, "son_14:reminiscence_fleurdelys_se_reminiscence_fleurdelys_aero_cartethyia");
  assert(__T.buffStatus(slot, 0, extra).applies, "Aero Rover should receive Fleurdelys extra aero lead bonus");
}

function sonataEffectAttachmentBuffsAreManual() {
  const bad = [];
  for (const s of sonatas) {
    for (const item of rawSonataBuffs(s)) {
      const events = item.buff.triggerEvents || [];
      if (events.some((event) => String(event).startsWith("apply"))) {
        bad.push(item.owner);
      }
    }
  }
  assert(!bad.length, `effect-attachment sonata buffs should be manual post-window confirmations: ${bad.join(", ")}`);

  resetTeam(["cartethyia"]);
  const slot = __T.state.slots[0];
  slot.skill = "na4";
  slot.echo.combo = "single5";
  slot.echo.primary = 14;
  const selfBuff = buff(slot, "son_14_gusts_of_welkin_self_aero");
  assert(!__T.buffStatus(slot, 0, selfBuff).applies, "Gusts of Welkin 5pc should start unchecked until its effect-attachment window is confirmed");
  __T.setBuffToggle(slot, 0, "son_14_gusts_of_welkin_self_aero", true);
  assert(__T.buffStatus(slot, 0, selfBuff).applies, "Gusts of Welkin 5pc should apply after confirmation");
}

function buffHasTriggerPrecondition(b) {
  const hasItems = (value) => Array.isArray(value) ? value.length > 0 : !!value;
  return !!(b && (
    b.triggerOutro === true
    || hasItems(b.triggerEvents)
    || hasItems(b.triggerSkills)
    || hasItems(b.triggerDamageTypes)
    || hasItems(b.triggerRules)
    || b.triggerStacks != null
    || b.triggerStacksByTeamElement
  ));
}

function triggeredBuffDefaultsAreExplicit() {
  const bad = [];
  for (const c of Object.values(window.WUWA.chars)) {
    for (const b of allBuffs(c)) {
      if (buffHasTriggerPrecondition(b) && b.defaultActive !== false) bad.push(`${c.id}.${b.id}`);
    }
  }
  for (const w of weapons) {
    for (const b of window.WUWA_EQUIPMENT.weaponBuffs(w.id, 1)) {
      if (buffHasTriggerPrecondition(b) && b.defaultActive !== false) bad.push(`weapon ${w.id}.${b.id}`);
    }
  }
  for (const s of sonatas) {
    for (const item of rawSonataBuffs(s)) {
      if (buffHasTriggerPrecondition(item.buff) && item.buff.defaultActive !== false) bad.push(item.owner);
    }
  }
  assert(!bad.length, `triggered buffs should be defaultActive:false unless proven current-hit safe: ${bad.join(", ")}`);
}

function weaponBuffScopesUseBeneficiary() {
  const selfBuff = window.WUWA_EQUIPMENT.weaponBuffs("phasic_homogenizer", 1).find((b) => b.id === "w_e1");
  const teamBuff = window.WUWA_EQUIPMENT.weaponBuffs("static_mist", 1).find((b) => b.id === "w_e0");
  expectEqual(selfBuff.scope, "self", "weapon text with team trigger but self beneficiary should stay self-scoped");
  expectEqual(teamBuff.scope, "team", "weapon text with incoming character beneficiary should stay team-scoped");

  resetTeam(["jinhsi", "ciaccona"]);
  const support = __T.state.slots[1];
  support.weapon = "phasic_homogenizer";
  let b = buff(support, "w_e1");
  assert(__T.buffStatus(support, 1, b).gated === "仅自身输出时生效", "support self-scoped weapon buff should not be confirmable for another output");

  support.weapon = "static_mist";
  b = buff(support, "w_e0");
  const st = __T.buffStatus(support, 1, b);
  assert(st.precondition && !st.gated && !st.applies, "support outro weapon buff for the incoming character should remain confirmable and start unchecked");
}

function stateDefFor(c, stateName) {
  return (c.combatStates || []).find((def) => {
    if (def.id === stateName || def.label === stateName || def.idLabel === stateName) return true;
    if (String(stateName).startsWith(def.id + "·")) return true;
    return (def.options || []).some((opt) => opt.value === stateName || opt.label === stateName || opt.valueLabel === stateName);
  }) || null;
}

function stateOptionValueFor(c, stateName) {
  const def = stateDefFor(c, stateName);
  if (!def) return stateName;
  const opt = (def.options || []).find((item) => item.value === stateName || item.label === stateName || item.valueLabel === stateName);
  return opt?.value || stateName;
}

function resourceIdFor(c, resourceName) {
  return (c.resources || []).find((item) => item.id === resourceName || item.label === resourceName)?.id || resourceName;
}

function stateOrderIndex(def, stateName) {
  if (def.id === stateName) return -1;
  return (def.options || []).findIndex((opt) => opt.value === stateName || String(opt.value).startsWith(stateName + "·"));
}

function stateRequirementArraysAreOrdered() {
  const bad = [];
  for (const c of Object.values(window.WUWA.chars)) {
    for (const b of allBuffs(c)) {
      if (!Array.isArray(b.requiresState) || b.requiresState.length < 2) continue;
      const defs = b.requiresState.map((stateName) => stateDefFor(c, stateName));
      if (!defs.every(Boolean)) continue;
      if (!defs.every((def) => def.id === defs[0].id)) continue;
      const order = b.requiresState.map((stateName, i) => stateOrderIndex(defs[i], stateName));
      for (let i = 1; i < order.length; i += 1) {
        if (order[i] < order[i - 1]) bad.push(`${c.id}.${b.id}: requiresState order ${b.requiresState.join(" -> ")}`);
      }
    }
  }
  assert(!bad.length, bad.join("\n"));
}

const validCombatStateKinds = new Set(["status", "target", "field", "mode", "form", "phase", "buff", "mechanic"]);

function combatStateKindsMatchDescriptions() {
  const bad = [];
  for (const c of Object.values(window.WUWA.chars)) {
    for (const def of c.combatStates || []) {
      const ownText = [
        def.id, def.idLabel, def.label, def.inactiveLabel, def.entry, def.effects,
        ...(def.options || []).flatMap((opt) => [opt.value, opt.valueLabel, opt.label]),
      ].filter(Boolean).join(" ");
      if (def.kind && !validCombatStateKinds.has(def.kind)) bad.push(`${c.id}.${def.id}: invalid kind ${def.kind}`);
      if (!def.kind && !ownText.includes("状态")) bad.push(`${c.id}.${def.id}: non-status selector must declare kind`);
      if (def.kind === "status" && !ownText.includes("状态")) {
        bad.push(`${c.id}.${def.id}: status kind lacks original text evidence`);
      }
      if (def.kind === "target" && !/目标|标记|附加|携带|拥有/.test(ownText)) bad.push(`${c.id}.${def.id}: target kind lacks target/debuff evidence`);
      if (def.kind === "field" && !/场|领域|范围|生成|展开|召唤|雾气|门|楔|阵|环/.test(ownText)) bad.push(`${c.id}.${def.id}: field kind lacks field evidence`);
    }
  }
  assert(!bad.length, bad.join("\n"));
}

function cappedScaleByExcerptsMentionCap() {
  const bad = [];
  for (const c of Object.values(window.WUWA.chars)) {
    for (const b of allBuffs(c)) {
      if (b.scaleBy?.cap != null && !String(b.excerpt || "").includes("上限")) bad.push(`${c.id}:${b.id}`);
    }
  }
  assert(!bad.length, `Capped scaleBy excerpts missing cap: ${bad.join(", ")}`);
}

function scaleByCapBadgeShowsCap() {
  __T.pickCharacter(1, "shorekeeper");
  const slot = __T.state.slots[1];
  const cr = __T.buffFormulaText(slot, buff(slot, "b_field_cr"), 1);
  const cd = __T.buffFormulaText(slot, buff(slot, "b_field_cd"), 1);
  assert(cr.includes("上限12.5%"), `CR badge missing cap: ${cr}`);
  assert(cd.includes("上限25%"), `CD badge missing cap: ${cd}`);
}

function supportTeamBuffConfirmationWritesProviderState() {
  resetTeam(["jinhsi", "shorekeeper", "verina"]);
  __T.state.outputIdx = 0;
  const slot = __T.state.slots[1];
  const fieldState = stateDefFor(window.WUWA.chars.shorekeeper, "星域");
  const key = __T.stateChoiceKey(fieldState.id);
  const deepenValue = stateOptionValueFor(window.WUWA.chars.shorekeeper, "星域·深潜");
  const releasedValue = stateOptionValueFor(window.WUWA.chars.shorekeeper, "星域·解限");
  const cr = buff(slot, "b_field_cr");
  const cd = buff(slot, "b_field_cd");

  assert(__T.buffStatus(slot, 1, cr).precondition, "CR should need support-state confirmation before state is selected");
  __T.setBuffToggle(slot, 1, "b_field_cr", true);
  assert(slot.toggles[key] === deepenValue, `CR confirmation should set Deepen field, got ${slot.toggles[key]}`);
  assert(__T.buffStatus(slot, 1, cr).applies, "CR should apply immediately after support-state confirmation");

  __T.state.outputIdx = 1;
  assert(__T.buffStatus(slot, 1, cr).applies, "CR should still apply after switching back to provider");

  __T.state.outputIdx = 0;
  assert(__T.buffStatus(slot, 1, cd).precondition, "CD should still need a higher field state");
  __T.setBuffToggle(slot, 1, "b_field_cd", true);
  assert(slot.toggles[key] === releasedValue, `CD confirmation should upgrade to Released field, got ${slot.toggles[key]}`);
  assert(__T.buffStatus(slot, 1, cd).applies, "CD should apply immediately after support-state confirmation");

  __T.state.outputIdx = 1;
  assert(__T.buffStatus(slot, 1, cd).applies, "CD should still apply after switching back to provider");
}

function baselineA() {
  resetTeam();
  __T.state.slots[0].toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  __T.state.slots[0].skill = "forte_illuminous_epiphany_stella";
  disableDefaultConfirmedBuffs();
  let r = __T.compute();
  expectEqual(r.expected, 80890, "baseline A 0-chain expected");
  expectEqual(r.panel.displayAtk, 2118, "baseline A 0-chain displayed attack before outro");
  expectEqual(Math.round(r.panel.critRate * 10) / 10, 77.3, "baseline A crit rate");
  expectEqual(r.panel.critDamage, 270, "baseline A crit damage");

  __T.state.slots[0].seq = 6;
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.expected, 133811, "baseline A 6-chain expected");

  resetTeam();
  __T.state.slots[0].toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  __T.state.slots[0].skill = "forte_illuminous_epiphany_stella";
  disableDefaultConfirmedBuffs();
  __T.setBuffToggle(__T.state.slots[1], 1, "b3", true);
  __T.setBuffToggle(__T.state.slots[1], 1, "b4", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b1", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b2", true);
  r = __T.compute();
  expectEqual(r.expected, 123925, "baseline A 0-chain outro-confirmed expected");
  expectEqual(r.panel.displayAtk, 2318, "baseline A displayed attack after Verina attack buff");

  __T.state.slots[0].seq = 6;
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.expected, 205000, "baseline A 6-chain outro-confirmed expected");
}

function baselineB() {
  resetTeam();
  disableDefaultConfirmedBuffs();
  const slot = __T.state.slots[0];
  slot.skill = "a1";
  slot.skillLevels = { "常态攻击": 6 };
  slot.echo.fields = {
    attackPct: 88.1,
    atkFlat: 440,
    critRate: 40,
    critDamage: 108.8,
    elem: 30,
    basicDmg: 24.4,
    heavyDmg: 16.5,
  };

  __T.state.enemy.targetLevelOverride = 83;
  let r = __T.compute();
  expectEqual(r.panel.displayAtk, 2438, "baseline B displayed attack");
  expectEqual(Math.round(r.panel.totalAtk * 1000) / 1000, 2438.999, "baseline B internal attack");
  expectEqual(r.panel.baseMult, 48.65, "baseline B level-6 multiplier");
  expectEqual(r.critHit, 2772, "baseline B enemy 83 crit");

  __T.state.enemy.targetLevelOverride = 85;
  r = __T.compute();
  expectEqual(r.critHit, 2757, "baseline B enemy 85 crit");
}

function formulaNumberFormattingFloors() {
  resetTeam();
  const slot = __T.state.slots[0];
  slot.skill = "a1";
  slot.skillLevels = { "常态攻击": 6 };
  slot.echo.fields = { attackPct: 88.1, atkFlat: 440, critRate: 40, critDamage: 108.8, elem: 30, basicDmg: 24.4, heavyDmg: 16.5 };
  __T.state.enemy.targetLevelOverride = 83;
  __T.state.lang = "zh-CN";
  __T.render();
  const displayAtk = __T.compute().panel.displayAtk.toLocaleString("en-US");
  const html = String(board.innerHTML);
  const metricHtml = html.slice(html.indexOf('id="metric-strip"'), html.indexOf("</section>", html.indexOf('id="metric-strip"')));
  assert(metricHtml.includes(`<b>${displayAtk}</b>`), "main formula stat base should display floored panel value");
  assert(!metricHtml.includes("<b>2,439</b>"), "main formula stat base should not round the old baseline panel value up");
}

function confirmableBuffDefaultsAndStructuredPreconditions() {
  resetTeam(["chixia"]);
  const slot = __T.state.slots[0];
  const firedBullets = buff(slot, "b1");
  let st = __T.buffStatus(slot, 0, firedBullets);
  assert(!st.precondition && st.applies, "Chixia fired-bullet ATK should follow its structured action counter");
  expectEqual(__T.buffStackCount(slot, firedBullets, 0), 30, "Chixia should default to the 30-shot Boom Boom threshold");
  slot.resources.dakaDakaShots = 12;
  expectEqual(__T.buffStackCount(slot, firedBullets, 0), 12, "Chixia ATK stacks should follow fired Thermobaric Bullets");
  slot.skill = "forte_boom_boom";
  assert(__T.compute().resourceBlocked, "Chixia Boom Boom should require 30 fired Thermobaric Bullets");
  slot.resources.dakaDakaShots = 30;
  assert(!__T.compute().resourceBlocked, "Chixia Boom Boom should unlock at 30 fired Thermobaric Bullets");

  resetTeam(["jinhsi"]);
  const alwaysOnSlot = __T.state.slots[0];
  const alwaysOn = buff(alwaysOnSlot, "b1");
  st = __T.buffStatus(alwaysOnSlot, 0, alwaysOn);
  assert(!st.precondition && st.applies, "always-on buffs should stay applied without a confirmation state");
  __T.setBuffToggle(alwaysOnSlot, 0, alwaysOn.id, false);
  assert(__T.buffStatus(alwaysOnSlot, 0, alwaysOn).applies, "always-on buffs should ignore manual toggle changes");

  resetTeam(["sigrika"]);
  const exclusiveSlot = __T.state.slots[0];
  exclusiveSlot.resources.hopeRune = 1;
  exclusiveSlot.resources.answerRune = 1;
  exclusiveSlot.skill = "rune_outburst";
  const highEnergy = buff(exclusiveSlot, "b_soliskin_mult");
  const lowEnergy = buff(exclusiveSlot, "b_soliskin_amp");
  assert(__T.buffStatus(exclusiveSlot, 0, highEnergy).applies && !__T.buffStatus(exclusiveSlot, 0, lowEnergy).applies, "Sigrika should automatically use the 30-or-more Soliskin Vitality branch");
  exclusiveSlot.resources.soliskinVitality = 20;
  assert(!__T.buffStatus(exclusiveSlot, 0, highEnergy).applies && __T.buffStatus(exclusiveSlot, 0, lowEnergy).applies, "Sigrika should automatically use the below-30 Soliskin Vitality branch");
  expectEqual(__T.buffStackCount(exclusiveSlot, lowEnergy, 0), 2, "Sigrika low-energy branch should gain one stack per 10 Soliskin Vitality");
}

function formulaCardTooltips() {
  resetTeam();
  const slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  slot.skill = "forte_illuminous_epiphany_stella";
  slot.echo.fields = { elem: 30, skillDmg: 57 };
  __T.state.enemy.vulnerability = 12;
  __T.state.enemy.dmgReduction = 5;
  __T.state.lang = "zh-CN";
  __T.render();
  const html = String(board.innerHTML);
  const metricStart = html.indexOf('id="metric-strip"');
  const metricHtml = html.slice(metricStart, html.indexOf("</section>", metricStart));
  assert((metricHtml.match(/class="formula-card-tip"/g) || []).length >= 9, "main formula cards should expose hover source tooltips for every multiplier card");
  assert(!metricHtml.includes("<small>"), "formula cards should keep their third line out of the card body");
  assert(metricHtml.includes("角色基础") && metricHtml.includes("属性树"), "formula card tooltips should list concrete source categories");
  assert(metricHtml.includes("声骸") && metricHtml.includes("共鸣技能伤害加成 +57%"), "echo type tooltip source should name the current damage type");
  assert(metricHtml.includes("基础倍率") && metricHtml.includes("层数倍率"), "skill multiplier tooltip should list its contributing sources");
  assert(metricHtml.includes("目标 · 我方等级 90") && metricHtml.includes("目标 · 敌方等级 90"), "defense tooltip should list both level sources");
  assert(metricHtml.includes("<span>易伤</span>") && metricHtml.includes("目标 · 受到伤害减少 5%") && metricHtml.includes("目标 · 易伤 +12%"), "normal formula should show vulnerability as the card title while retaining both factor sources");
  assert(metricHtml.includes('tabindex="0"') && metricHtml.includes('role="tooltip"'), "formula card tooltips should be keyboard reachable");
  assert(metricHtml.includes('<div class="formula-card-tip"') && !metricHtml.includes('<span class="formula-card-tip"'), "formula card tooltips should not inherit parent span text color");
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  assert(css.includes(".formula-card:hover .formula-card-tip") && css.includes("white-space: pre-line;"), "formula card tooltip CSS should show multiline details on card hover");
  assert(css.includes(".formula-card .formula-card-tip") && css.includes("color: #f8fafc;"), "formula card tooltip text should keep high contrast over the dark tooltip background");
}

function introEntryIsSkillDriven() {
  resetTeam(["encore"]);
  __T.render();
  assert(!String(board.innerHTML).includes('data-act="intro-entry"'), "intro-entry control should not render");

  resetTeam(["yangyang"]);
  let slot = __T.state.slots[0];
  let b = buff(slot, "b1");
  __T.render();
  assert(!String(board.innerHTML).includes('data-act="intro-entry"'), "intro-entry control should stay removed for intro-triggered buffs");
  assert(__T.buffStatus(slot, 0, b).precondition && !__T.buffStatus(slot, 0, b).applies, "intro-triggered buff should start unchecked before an intro skill is selected");
  slot.skill = "intro";
  assert(__T.buffStatus(slot, 0, b).applies, "intro skill should automatically provide intro-entry events");
}

function detailedEchoModeRegressions() {
  resetTeam(["jinhsi"]);
  const slot = __T.state.slots[0];
  const c = window.WUWA.chars.jinhsi;
  slot.echo.detailMode = true;
  slot.echo.fields = { atkFlat: 9999, attackPct: 999, critRate: 99 };
  const detail = window.WUWA_EQUIPMENT.ensureEchoDetail(slot, c);
  detail.echoes[1].subs[0] = { key: "heavyDmg", value: 11.6 };
  detail.echoes[1].subs[1] = { key: "heavyDmg", value: 10.9 };
  detail.echoes[2].subs[0] = { key: "breakAmp", value: 11.6 };
  detail.echoes[4].set = 16;
  detail.echoes[0].cost = 3;
  detail.echoes[0].main = "critDamage";
  detail.echoes[3].cost = 1;
  detail.echoes[3].main = "critRate";
  window.WUWA_EQUIPMENT.ensureEchoDetail(slot, c);
  expectEqual(detail.echoes[0].cost, 3, "lead echo cost should stay independently selectable");
  expectEqual(detail.echoes[0].main, "elem:spectro", "lead echo should normalize its main stat for the selected cost");
  expectEqual(detail.lead, null, "a lead effect with a different recorded cost should not apply in detailed mode");
  expectEqual(detail.echoes[3].main, "attackPct", "non-lead echo main stat should be normalized to valid options for its cost");
  expectEqual(detail.echoes[1].subs[1].key, "", "detailed echo mode should clear duplicate substat keys on the same echo");
  expectEqual(detail.echoes[2].subs[0].key, "", "detailed echo mode should clear legacy Tune Break Boost substats");
  assert(!window.WUWA_EQUIPMENT.echoSubOptions(c).some((option) => option.key === "breakAmp"), "Tune Break Boost should not be available as an echo substat");
  let fields = window.WUWA_EQUIPMENT.echoFieldValues(slot, c);
  expectEqual(fields.atkFlat, 300, "detailed echo mode should ignore manual fixed attack and use detailed fixed mains");
  assert(fields.attackPct < 100, "detailed echo mode should ignore manual attack percent");
  const r = __T.compute();
  assert(r.panel.displayAtk < 5000, "detailed echo mode should not use stale manual echo attack");
  __T.render();
  const html = String(board.innerHTML);
  assert(html.includes('角色面板 <span class="module-title-name">今汐</span>'), "panel title should include the current character name at readable size");
  assert(html.includes('class="stage-card echo-detail-stage"'), "detailed echo panel should render as a separate stage card");
  assert(html.includes('class="stage-card-head module-head"') && !html.includes("echo-detail-head"), "detailed echo header should use the shared stage card divider");
  assert(html.includes('<h2>声骸详情 <span class="module-title-name">今汐</span></h2>') && !html.includes("<small>详细声骸模式</small>"), "detailed echo header should be a single-line title with the current character name");
  assert((html.match(/class="echo-detail-card/g) || []).length === 6, "detailed echo panel should render summary plus five echo cards");
  assert((html.match(/data-act="detail-lead"/g) || []).length === 1, "only the lead echo card should choose the lead echo");
  assert((html.match(/data-act="detail-echo-cost"/g) || []).length === 5, "every detailed echo card should render the same cost selector");
  assert((html.match(/class="combo echo-detail-set-combo"/g) || []).length === 5 && html.includes('class="combo-ic echo-detail-set-icon"'), "detailed echo set pickers should reuse the icon combo control");
  assert(!html.includes('<select data-act="detail-echo-set"'), "detailed echo set pickers should not fall back to native selects");
  assert(html.includes("未选择首位") && !html.includes("哀声鸷 · 4c"), "lead echo choice should stay separate from cost");
  assert(html.includes("echo-detail-summary-cost") && html.includes("<b>11<small>/12</small></b>") && !html.includes("命中词条"), "detailed echo summary should show only a compact total cost");
  assert(html.includes("echo-detail-summary-section--fields") && html.includes("echo-detail-stat-chip"), "detailed echo summary should group panel totals into readable stat chips");
  const detailCss = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  const summaryRuleStart = detailCss.indexOf(".echo-detail-card--summary {");
  const summaryRule = detailCss.slice(summaryRuleStart, detailCss.indexOf("\n}", summaryRuleStart));
  assert(summaryRule.includes("min-height: 0") && summaryRule.includes("align-self: start") && !summaryRule.includes("grid-column") && !summaryRule.includes("padding:"), "detailed echo summary should keep card width while using its content height");
  assert(detailCss.includes(".echo-detail-summary-grid {\n  display: grid;\n  grid-template-columns: 1fr;"), "detailed echo summary content should stay vertically stacked");
  assert(html.includes('class="echo-detail-sub-key is-placeholder"') && detailCss.includes(".echo-detail-sub-key.is-placeholder"), "empty echo substat selectors should use secondary text color");
  assert(html.includes("重击伤害加成"), "detailed echo-only type bonuses should auto-render in the panel");
  assert(!html.includes('<option value="breakAmp"'), "detailed echo selectors should not render Tune Break Boost");
  const setRowStart = html.indexOf('class="team-gear-set-row"');
  const setRowHtml = html.slice(setRowStart, html.indexOf('class="team-gear-lead-row"', setRowStart));
  assert(setRowHtml.includes('data-tip="浮星祛暗"') && setRowHtml.includes('data-tip="轻云出月"'), "team card set icons should reflect detailed echo sets");
  assert(/value="heavyDmg"\s+disabled/.test(html), "selected detailed substat keys should be disabled in sibling rows");
  assert(html.includes("panel-num-field--readonly") && !html.includes('data-act="efield"'), "detailed echo mode should make echo panel values read-only");
  assert(!html.includes('data-act="panel-add"') && !html.includes('data-act="echo-clear"'), "detailed echo mode should hide manual echo add/reset controls");
}

function reportedCharacterFixes() {
  expectEqual(window.WUWA.chars.lynae.base.breakAmp, 10, "Lynae base Tune Break Boost should match recorded raw property data");
  expectEqual(window.WUWA.chars.mornye.base.breakAmp, 10, "Mornye base Tune Break Boost should match recorded raw property data");
  expectEqual(window.WUWA.chars.luukherssen.base.breakAmp, 10, "Luuk Herssen base Tune Break Boost should match recorded raw property data");
  expectEqual(window.WUWA.chars.lucy.base.breakAmp, 10, "Lucy base Tune Break Boost should match recorded raw property data");
  expectEqual(window.WUWA.chars.rebecca.base.breakAmp, 10, "Rebecca base Tune Break Boost should match recorded raw property data");
  expectEqual(window.WUWA.chars.sigrika.base.breakAmp, 0, "Sigrika base Tune Break Boost should match recorded raw property data");

  resetTeam(["youhu"]);
  let slot = __T.state.slots[0];
  slot.skill = "a5";
  slot.resources.frost = 0;
  let r = __T.compute();
  assert(r.sk && r.sk.id === "skill", `Youhu Frostfall without Frost should fall back to Ask Divination, got ${r.sk && r.sk.id}`);
  assert(r.normal > 0, "Youhu Frostfall fallback should not calculate as zero damage");

  resetTeam(["brant"]);
  slot = __T.state.slots[0];
  slot.echo.fields.energyRegen = 62.96;
  let b = buff(slot, "son_12_tidebreaking_courage_all");
  assert(__T.buffStatus(slot, 0, b).applies, "Brant Tidebreaking Courage sonata should auto-apply all-damage bonus at 250 ER");
  b = buff(slot, "b_theatrical_atk");
  assert(__T.buffFormulaText(slot, b, 0).includes("+1200"), "Brant ER scaleBy should include courage sonata 2-piece ER");
  slot.echo.fields.energyRegen = 52.95;
  b = buff(slot, "son_12_tidebreaking_courage_all");
  assert(!__T.buffStatus(slot, 0, b).applies, "Brant Tidebreaking Courage sonata should not apply below 250 ER");

  resetTeam(["cantarella"]);
  slot = __T.state.slots[0];
  slot.skill = "perception_drain";
  slot.resources.tremor = 0;
  r = __T.compute();
  assert(r.sk && r.sk.id === "skill_reverie", `Cantarella Perception Drain without Tremor should fall back to Reverie, got ${r.sk && r.sk.id}`);
  assert(r.normal > 0 && !r.resourceBlocked, "Cantarella Tremor fallback should not calculate as zero damage");

  resetTeam(["zani"]);
  slot = __T.state.slots[0];
  slot.skill = "skill_targeted";
  b = buff(slot, "son_11_eternal_radiance_crit");
  assert(!__T.buffStatus(slot, 0, b).applies && __T.buffStatus(slot, 0, b).precondition, "Zani Eternal Radiance crit should start unchecked until its post-hit window is confirmed");
  __T.setBuffToggle(slot, 0, "son_11_eternal_radiance_crit", true);
  assert(__T.buffStatus(slot, 0, b).applies, "Eternal Radiance crit should apply after confirmation");
  b = buff(slot, "son_11_eternal_radiance_spectro");
  assert(__T.buffStatus(slot, 0, b).precondition && !__T.buffStatus(slot, 0, b).applies, "Eternal Radiance Spectro bonus should still require available Light Noise stacks");
  __T.setBuffToggle(slot, 0, "son_11_eternal_radiance_spectro", true);
  expectEqual(__T.state.effectCalc.key, "lightNoise", "confirming 10-stack Light Noise bonus should select Light Noise effect");
  expectEqual(__T.state.effectCalc.stacks, 10, "confirming 10-stack Light Noise bonus should set effect stacks to 10");
  assert(__T.buffStatus(slot, 0, b).applies, "Eternal Radiance Spectro bonus should apply after syncing Light Noise stacks");
  __T.state.effectCalc.stacks = 9;
  assert(!__T.buffStatus(slot, 0, b).applies, "Eternal Radiance Spectro bonus should stop applying below 10 Light Noise stacks");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_1";
  slot.skill = "forte_nightfall";
  slot.resources.blaze = 0;
  r = __T.compute();
  assert(r.sk && r.sk.id === "forte_nightfall", `Zani Nightfall should stay selected at zero Blaze, got ${r.sk && r.sk.id}`);
  assert(r.normal > 0 && !r.resourceBlocked, "Zani Nightfall zero Blaze should not calculate as zero damage");

  resetTeam(["ciaccona"]);
  slot = __T.state.slots[0];
  b = buff(slot, "b_solo_aero");
  slot.toggles[__T.stateChoiceKey("演绎状态")] = "演绎状态";
  assert(!__T.buffStatus(slot, 0, b).applies, "Ciaccona performance state alone should not grant solo Aero bonus");
  slot.toggles[__T.stateChoiceKey("音律独奏")] = "音律独奏";
  assert(__T.buffStatus(slot, 0, b).applies, "Ciaccona solo state should grant solo Aero bonus");

  resetTeam(["phoebe"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  let skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(!skillIds.has("starflash_absolution") && !skillIds.has("starflash_confession"), "Phoebe mode skills should wait for the current Prayer state");
  const prayerHTML = __T.stateControlsHTML(slot, 0);
  const prayerState = stateDefFor(window.WUWA.chars.phoebe, "赦罪/告解状态");
  const prayerKey = __T.stateChoiceKey(prayerState.id);
  const prayerButtonRe = new RegExp(`<button[^>]*data-act="state-choice"[^>]*data-key="${prayerState.id}"[^>]*>[^<]*<\\/button>`, "g");
  const prayerInputs = [...prayerHTML.matchAll(prayerButtonRe)].map((m) => m[0]);
  assert(prayerInputs.length === 3 && prayerHTML.includes("state-seg") && prayerHTML.includes(">赦罪</button>") && prayerHTML.includes(">告解</button>"), "Phoebe Prayer state should render as horizontal single-select segments");
  assert(prayerInputs.every((input) => !input.includes("disabled")), "Phoebe Prayer state should be chosen before selecting mode skills");
  slot.toggles[prayerKey] = stateOptionValueFor(window.WUWA.chars.phoebe, "赦罪状态");
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("starflash_absolution") && skillIds.has("absolution_litany") && skillIds.has("c6_starflash_absolution"), "Phoebe Absolution skills should remain available in Absolution state");
  assert(!skillIds.has("starflash_confession") && !skillIds.has("confession") && !skillIds.has("c6_starflash_confession"), "Phoebe Confession skills should be hidden in Absolution state");
  slot.toggles[prayerKey] = stateOptionValueFor(window.WUWA.chars.phoebe, "告解状态");
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("starflash_confession") && skillIds.has("confession") && skillIds.has("c6_starflash_confession"), "Phoebe Confession skills should remain available in Confession state");
  assert(!skillIds.has("starflash_absolution") && !skillIds.has("absolution_litany") && !skillIds.has("c6_starflash_absolution"), "Phoebe Absolution skills should be hidden in Confession state");
  slot.skill = "starflash_absolution";
  assert(__T.compute().sk.id === "burst_confession", "Phoebe should fall back to a Confession skill when the old Absolution skill is no longer selectable");

  resetTeam(["lupa", "verina"]);
  slot = __T.state.slots[0];
  slot.skill = "burst";
  b = buff(slot, "b_glory_res");
  expectEqual(__T.buffFormulaText(slot, b, 0), "-3%", "Lupa Glory should use the one stack granted by the current Liberation in a solo-Fusion team");
  slot.toggles.stk_b_glory_res = 1;
  expectEqual(__T.buffFormulaText(slot, b, 0), "-3%", "Lupa Glory should still allow one manually selected res-ignore layer");
  resetTeam(["lupa", "changli", "verina"]);
  slot = __T.state.slots[0];
  slot.skill = "burst";
  b = buff(slot, "b_glory_res");
  expectEqual(__T.buffFormulaText(slot, b, 0), "-6%", "Lupa Glory should use two stacks with one other Fusion teammate");
  slot.toggles.stk_b_glory_res = 2;
  expectEqual(__T.buffFormulaText(slot, b, 0), "-6%", "Lupa Glory should still allow two manually selected layers");
  resetTeam(["lupa", "changli", "brant"]);
  slot = __T.state.slots[0];
  slot.skill = "burst";
  b = buff(slot, "b_glory_res");
  expectEqual(__T.buffFormulaText(slot, b, 0), "-15%", "Lupa Glory should reach five layers in a three-Fusion team");

  resetTeam(["augusta"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  slot.skill = "thunder_spin";
  b = buff(slot, "k6_crown_cr_extra");
  assert(!__T.buffStatus(slot, 0, b).applies, "Augusta current skill should grant only two crown layers, below the third/fourth-layer threshold");
  slot.toggles.stk_augusta_crown = 2;
  assert(__T.buffStatus(slot, 0, b).gated === "需层数达到第3-4层", "Augusta third/fourth crown layer buff should still be gated after manually lowering stacks to two");
  slot.toggles.stk_augusta_crown = 4;
  b = buff(slot, "k2_overcap_cd");
  expectEqual(__T.buffFormulaText(slot, b, 0), "+90.3%（上限100%）", "Augusta overcap conversion should not double-count weapon secondary crit");

  resetTeam(["ciaccona", "cartethyia"]);
  __T.state.outputIdx = 0;
  const support = __T.state.slots[1];
  support.toggles.outro_aero = true;
  b = buff(support, "outro_aero");
  __T.state.effectCalc = { key: "electro", stacks: 1, electroRageStacks: 0, deepen: 0 };
  assert(!__T.buffStatus(support, 1, b).applies, "Cartethyia outro should not accept a stale unavailable abnormal effect");
  __T.state.effectCalc = { key: "windErosion", stacks: 1, electroRageStacks: 0, deepen: 0 };
  assert(__T.buffStatus(support, 1, b).applies, "Cartethyia outro should accept a currently available abnormal effect");

  resetTeam(["cartethyia"]);
  slot = __T.state.slots[0];
  slot.seq = 4;
  slot.skill = "heavy";
  b = buff(slot, "k4_all");
  assert(__T.buffStatus(slot, 0, b).precondition && !__T.buffStatus(slot, 0, b).applies, "Cartethyia chain 4 post-effect buff should start unchecked until the prior effect is confirmed");
  __T.setBuffToggle(slot, 0, b.id, true);
  assert(__T.buffStatus(slot, 0, b).applies, "Cartethyia chain 4 post-effect buff should apply after confirmation");
  slot.toggles[__T.stateChoiceKey("形态")] = "芙露德莉斯";
  slot.skill = "lib_tideblade";
  b = buff(slot, "w_e1");
  assert(!__T.buffStatus(slot, 0, b).applies, "Cartethyia signature weapon defense ignore should start unchecked on later damage until its trigger is confirmed");
  slot.toggles[__T.stateChoiceKey("形态")] = "卡提希娅";
  slot.skill = "na1";
  assert(__T.buffStatus(slot, 0, b).applies, "Cartethyia signature weapon defense ignore should trigger from basic damage");

  resetTeam(["qiuyuan"]);
  slot = __T.state.slots[0];
  slot.skill = "ink1";
  slot.resources.swordGauge = 199;
  r = __T.compute();
  assert(r.resourceBlocked, "Qiuyuan Answering Sword basic should require 200 Sword Gauge");
  slot.seq = 3;
  slot.skill = "hesuo";
  slot.toggles["res_满协奏且未处于淋漓醉墨"] = false;
  r = __T.compute();
  assert(r.resourceBlocked, "Qiuyuan Hesuo Chulin should require concerto and not being in ink state");

  resetTeam(["luukherssen", "lynae", "rebecca"]);
  slot = __T.state.slots[0];
  __T.state.slots[1].toggles.b_visual_break = true;
  __T.state.slots[2].toggles.b_hack_break_amp = true;
  slot.toggles[__T.stateChoiceKey("目标集谐·干涉")] = "目标集谐·干涉";
  b = buff(slot, "b_doctor_amp");
  assert(__T.buffFormulaText(slot, b, 0).includes("+30%"), "Luuk Herssen breakAmp scaleBy should read active Tune Break Boost buffs");

  resetTeam(["mornye", "lynae"]);
  slot = __T.state.slots[0];
  __T.state.slots[1].toggles.b_visual_break = true;
  b = buff(slot, "b_interference_amp_base");
  expectEqual(b.zone, "vulnerability", "Mornye Interference Mark should be target damage taken, not outgoing amplify");
  slot.toggles[__T.stateChoiceKey("干涉标记")] = "干涉标记";
  slot.toggles[__T.stateChoiceKey("谐度干涉")] = "谐度干涉·集谐";
  assert(__T.buffStatus(slot, 0, b).applies, "Mornye Interference Mark target vulnerability should apply after target states are confirmed");
  b = buff(slot, "b_tune_response");
  slot.toggles.stk_target_2_option_2 = 4;
  assert(__T.buffStatus(slot, 0, b).applies, "Mornye Tune Strain - Interfered final damage should apply from the confirmed target state without a second toggle");
  assert(__T.buffFormulaText(slot, b, 0).includes("+18%"), "Mornye and Lynae should cap Interfered at three stacks and scale from active Tune Break Boost");
  slot.skill = "rupture_beam";
  slot.toggles[__T.stateChoiceKey("谐度干涉")] = "谐度干涉·震谐";
  r = __T.compute();
  expectEqual(r.damageModel, "harmonyResponse", "Mornye Tune Rupture response should use the harmony-response formula branch");
  expectEqual(r.normal, r.critHit, "Mornye Tune Rupture response should not crit");
  expectEqual(r.normal, r.expected, "Mornye Tune Rupture response expected damage should equal non-crit damage");

  resetTeam(["sigrika"]);
  slot = __T.state.slots[0];
  slot.skill = "true_name";
  assert(__T.resolvedSkill(slot)?.id === "true_name", "Sigrika default Period resource should explicitly enable Learn My True Name");
  let sigrikaResources = __T.resourceControlsForSlot(slot);
  assert(sigrikaResources.every((ctrl) => ctrl.kind === "value"), "Sigrika structured resources should not create legacy checkbox controls");
  assert(!sigrikaResources.some((ctrl) => ctrl.label === "符文"), "Sigrika total Rune should be derived from Rune types, not manually entered");
  slot.resources.period = 0;
  slot.resources.hopeRune = 2;
  slot.resources.answerRune = 2;
  sigrikaResources = __T.resourceControlsForSlot(slot);
  let sigrikaRuneSum = sigrikaResources
    .filter((ctrl) => ctrl.id === "hopeRune" || ctrl.id === "answerRune")
    .reduce((sum, ctrl) => sum + ctrl.value, 0);
  assert(sigrikaRuneSum <= 2, "Sigrika Hope/Answer runes should share a total cap of 2 below 50 Full Stop");
  slot.resources.period = 50;
  sigrikaResources = __T.resourceControlsForSlot(slot);
  sigrikaRuneSum = sigrikaResources
    .filter((ctrl) => ctrl.id === "hopeRune" || ctrl.id === "answerRune")
    .reduce((sum, ctrl) => sum + ctrl.value, 0);
  expectEqual(sigrikaRuneSum, 4, "Sigrika should hold 2 additional runes at 50 Full Stop");
  slot.resources.period = 100;
  b = buff(slot, "b_blessing_aero");
  assert(__T.buffStatus(slot, 0, b).precondition && !__T.buffStatus(slot, 0, b).applies, "Sigrika Semantic Blessing should start unchecked until its post-hit window is confirmed");
  expectEqual(__T.buffStackCount(slot, b, 0), 0, "Sigrika Semantic Blessing should preserve its explicit zero-stack default");
  const echoBlessing = buff(slot, "b_blessing_echo");
  const fullAeroBlessing = buff(slot, "b_blessing_full_aero");
  expectEqual(__T.buffStackCount(slot, echoBlessing, 0), 0, "Sigrika Semantic Blessing effects should share their zero-stack default");
  assert(!__T.buffStatus(slot, 0, fullAeroBlessing).applies, "Sigrika full-stack bonus should stay off before stacks are confirmed");
  __T.setBuffToggle(slot, 0, b.id, true);
  slot.toggles.stk_sigrika_blessing = 6;
  assert(__T.buffStatus(slot, 0, b).applies, "Sigrika Semantic Blessing should apply after confirmation");
  expectEqual(__T.buffStackCount(slot, echoBlessing, 0), 6, "Sigrika Semantic Blessing linked effects should share a confirmed stack count");
  assert(__T.buffStatus(slot, 0, fullAeroBlessing).applies, "Sigrika full-stack bonus should follow a confirmed max stack count");
  slot.toggles.stk_sigrika_blessing = 3;
  expectEqual(__T.buffStackCount(slot, b, 0), 3, "Sigrika Semantic Blessing should update its shared stack count");
  expectEqual(__T.buffStackCount(slot, echoBlessing, 0), 3, "Sigrika Semantic Blessing linked effects should update together");
  expectEqual(__T.buffFormulaText(slot, b, 0), "+9%", "Sigrika Semantic Blessing formula should follow its shared stack count");
  assert(!__T.buffStatus(slot, 0, fullAeroBlessing).applies, "Sigrika full-stack bonus should turn off below the linked stack threshold");
  slot.toggles.stk_sigrika_blessing = 6;
  assert(__T.buffStatus(slot, 0, fullAeroBlessing).applies, "Sigrika full-stack bonus should restore at six confirmed stacks");
  expectEqual(__T.buffStackCount(slot, b, 0), 6, "Sigrika Semantic Blessing should retain six confirmed stacks");
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_er_echo")).applies, "Sigrika ER conversion should not apply below 125% energy regen");
  const trueNameCrit = buff(slot, "son_29_sound_of_true_name_echo_crit");
  assert(!__T.buffStatus(slot, 0, trueNameCrit).applies, "Sound of True Name 5-piece Echo Skill crit should start unchecked until the Echo Skill hit is confirmed");
  __T.setBuffToggle(slot, 0, trueNameCrit.id, true);
  assert(__T.buffStatus(slot, 0, trueNameCrit).applies, "Sound of True Name 5-piece Echo Skill crit should apply after confirmation");
  const trueNameAero = buff(slot, "son_29_sound_of_true_name_aero");
  assert(!__T.buffStatus(slot, 0, trueNameAero).applies, "Sound of True Name 5-piece Aero bonus should start unchecked until the Echo Skill hit is confirmed");
  __T.setBuffToggle(slot, 0, trueNameAero.id, true);
  assert(__T.buffStatus(slot, 0, trueNameAero).applies, "Sound of True Name 5-piece Aero bonus should apply after confirmation");
  slot.resources.hopeRune = 1;
  slot.resources.answerRune = 1;
  slot.skill = "rune_outburst";
  assert(__T.resolvedSkill(slot)?.id === "rune_outburst", "Sigrika Runic Outburst should require both Hope and Answer runes");
  slot.resources.soliskinVitality = 60;
  assert(__T.buffStatus(slot, 0, buff(slot, "b_soliskin_mult")).applies, "Sigrika high Soliskin energy branch should apply automatically at 30 or more");
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_soliskin_amp")).applies, "Sigrika low Soliskin energy branch should be gated at 30 or more");
  slot.resources.soliskinVitality = 10;
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_soliskin_mult")).applies, "Sigrika high Soliskin energy branch should be gated below 30");
  assert(__T.buffStatus(slot, 0, buff(slot, "b_soliskin_amp")).applies, "Sigrika low Soliskin energy branch should apply automatically below 30");
  expectEqual(__T.buffStackCount(slot, buff(slot, "b_soliskin_amp"), 0), 1, "Sigrika should gain 15% amplification per 10 Soliskin Vitality");

  resetTeam(["verina"]);
  slot = __T.state.slots[0];
  slot.skill = "a13";
  b = buff(slot, "b1");
  assert(__T.buffStatus(slot, 0, b).applies, "Verina inherent attack buff should apply to her own Liberation trigger");
  slot.seq = 4;
  b = buff(slot, "k4");
  assert(__T.buffStatus(slot, 0, b).applies, "Verina chain 4 Spectro bonus should apply to her own Liberation trigger");

  resetTeam(["zhezhi"]);
  slot = __T.state.slots[0];
  slot.seq = 4;
  slot.skill = "a10";
  b = buff(slot, "k4");
  assert(!__T.buffStatus(slot, 0, b).applies, "Zhezhi chain 4 should start unchecked until the Liberation trigger is confirmed");
  __T.setBuffToggle(slot, 0, b.id, true);
  assert(__T.buffStatus(slot, 0, b).applies, "Zhezhi chain 4 should apply after confirmation");

  resetTeam(["taoqi"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  expectEqual(buff(slot, "k6_basic").zone, "typeBonus", "Taoqi chain 6 basic bonus should be type bonus");
  expectEqual(buff(slot, "k6_heavy").zone, "typeBonus", "Taoqi chain 6 heavy bonus should be type bonus");

  resetTeam(["camellya"]);
  slot = __T.state.slots[0];
  slot.seq = 3;
  slot.skill = "a20";
  b = buff(slot, "k3_atk");
  assert(!__T.buffStatus(slot, 0, b).applies, "Camellya One-Day Flower should not pre-apply the Bud state attack buff");
  slot.seq = 6;
  slot.skill = "a21";
  b = buff(slot, "k2");
  assert(!__T.buffStatus(slot, 0, b).applies, "Camellya chain 2 One-Day Flower bonus should not apply to Ever-Bloom by name");

  resetTeam(["youhu"]);
  slot = __T.state.slots[0];
  slot.skill = "a15";
  slot.toggles[__T.stateChoiceKey("吉兆组合")] = "吉兆组合·联珠";
  assert(!__T.buffStatus(slot, 0, buff(slot, "b3")).applies, "Youhu Antithesis bonus should not apply in Triplet state");
  assert(__T.buffStatus(slot, 0, buff(slot, "b4")).applies, "Youhu Triplet bonus should apply in Triplet state");
  slot.seq = 2;
  assert(!__T.buffStatus(slot, 0, buff(slot, "k2_duo")).applies, "Youhu chain 2 Antithesis repeat should not apply in Triplet state");
  assert(__T.buffStatus(slot, 0, buff(slot, "k2_triple")).applies, "Youhu chain 2 Triplet repeat should apply in Triplet state");
  slot.toggles[__T.stateChoiceKey("吉兆组合")] = "吉兆组合·合说";
  assert(__T.buffStatus(slot, 0, buff(slot, "b4")).applies, "Youhu Perfect Rhyme should reuse the Triplet damage bonus");
  assert(__T.buffStatus(slot, 0, buff(slot, "k2_triple")).applies, "Youhu chain 2 should repeat Perfect Rhyme's damage bonus");

  resetTeam(["youhu"]);
  slot = __T.state.slots[0];
  slot.skill = "a15";
  slot.resources.auspices = 3;
  r = __T.compute();
  assert(r.resourceBlocked, "Youhu Poetic Essence without 4 Auspices should be marked as resource-blocked");
  expectEqual(r.normal, 0, "hard-gated resource skill should not produce damage");
  __T.render();
  assert(String(board.innerHTML).includes("当前技能不可释放"), "resource-blocked skill should show an explicit unavailable hint");

  resetTeam(["yangyang"]);
  slot = __T.state.slots[0];
  slot.skill = "a11";
  b = buff(slot, "b1");
  assert(__T.buffStatus(slot, 0, b).applies, "Yangyang intro inherent should auto-apply on intro skill");
  slot.seq = 1;
  b = buff(slot, "k1");
  assert(__T.buffStatus(slot, 0, b).applies, "Yangyang chain 1 should auto-apply on intro skill");
  slot.seq = 6;
  slot.skill = "a13";
  b = buff(slot, "k6");
  assert(__T.buffStatus(slot, 0, b).applies, "Yangyang chain 6 should auto-apply on Feather Release");

  resetTeam(["verina", "youhu"]);
  __T.state.slots[0].skill = "a14";
  __T.setBuffToggle(__T.state.slots[1], 1, "b2", true);
  r = __T.compute();
  expectEqual(r.sk.damageType, "resonanceLiberation", "Verina coordinated attack should keep its normal damage type");
  assert((r.sk.damageTags || []).includes("coordinated"), "Verina coordinated attack should carry coordinated tag");
  expectEqual(r.totals.amplify, 100, "Youhu outro should match coordinated attack tag");

  resetTeam(["yuanwu"]);
  slot = __T.state.slots[0];
  const yuanwu = window.WUWA.chars.yuanwu;
  const thunderUprising = stateOptionValueFor(yuanwu, "雷厉风行");
  const hasThunderUprising = (sk) => (sk?.impliedStates || []).includes(thunderUprising);
  const thunderWedge = stateDefFor(yuanwu, "雷之楔在场");
  const thunderWedgeKey = __T.stateChoiceKey(thunderWedge.id);
  slot.skill = "a12";
  r = __T.compute();
  assert(!hasThunderUprising(r.sk), "Yuanwu Thunder Wedge entry should not imply Thunder Uprising state");
  slot.skill = "a13";
  r = __T.compute();
  assert(!hasThunderUprising(r.sk), "Yuanwu Liberation entry should not imply Thunder Uprising state");
  slot.toggles[__T.stateChoiceKey(stateDefFor(yuanwu, "雷厉风行").id)] = thunderUprising;
  slot.skill = "a16";
  r = __T.compute();
  assert(hasThunderUprising(r.sk), "Yuanwu Thunder Uprising attacks should still imply Thunder Uprising state");
  slot.seq = 5;
  slot.skill = "a13";
  slot.toggles[thunderWedgeKey] = stateOptionValueFor(yuanwu, "雷之楔在场");
  b = buff(slot, "k5");
  assert(__T.buffStatus(slot, 0, b).applies, "Yuanwu chain 5 should require Thunder Wedge presence, not Thunder Field range");
  slot.seq = 6;
  b = buff(slot, "k6");
  assert(!__T.buffStatus(slot, 0, b).applies, "Yuanwu chain 6 should still require Thunder Field range");
  slot.toggles[thunderWedgeKey] = stateOptionValueFor(yuanwu, "雷之楔在场·雷池范围");
  assert(__T.buffStatus(slot, 0, b).applies, "Yuanwu chain 6 should apply inside Thunder Field range");
  assert(window.WUWA.chars.yuanwu.skillEvents.some((e) => e.event === "shield" && e.seq === 4), "Yuanwu chain 4 shield event should be chain-gated");

  resetTeam(["lingyang"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("status_1")] = "status_1_option_1";
  slot.skill = "a19";
  slot.toggles["res_狮魂低于10"] = false;
  r = __T.compute();
  assert(r.sk && r.sk.id === "forte_stormy_kicks", `Lingyang Cloud Style should not fall through to another skill, got ${r.sk && r.sk.id}`);
  assert(!r.resourceBlocked, "Lingyang Cloud Style should not expose low Lion's Spirit as a resource gate");
  assert(r.normal > 0, "Lingyang Cloud Style should calculate damage directly when selected");

  resetTeam(["calcharo"]);
  slot = __T.state.slots[0];
  slot.seq = 3;
  slot.skill = "lib";
  slot.toggles[__T.stateChoiceKey("杀戮武装")] = "杀戮武装";
  disableDefaultConfirmedBuffs([0]);
  b = buff(slot, "k3");
  assert(!b.skills, "Calcharo chain 3 Electro bonus should not be narrowed by a skill whitelist");
  assert(__T.buffStatus(slot, 0, b).applies, "Calcharo chain 3 Electro bonus should apply to Electro damage while Armed for Kill is confirmed");
  r = __T.compute();
  expectEqual(r.totals.damageBonus, 35, "Calcharo chain 3 should stack with the default Electro sonata bonus");
  slot.seq = 5;
  slot.skill = "lib_necessary";
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.sk.category, "introSkill", "Calcharo Necessary Means should be modeled as an intro skill");
  expectEqual(r.totals.typeBonus, 50, "Calcharo chain 5 should be a damage bonus, not a skill multiplier");
  slot.seq = 6;
  slot.skill = "k6_hunting_shadow";
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.sk.damageType, "resonanceLiberation", "Calcharo chain 6 Hunting Shadow should count as Resonance Liberation damage");
  assert((r.sk.damageTags || []).includes("coordinated"), "Calcharo chain 6 Hunting Shadow should carry coordinated tag");
  slot.skill = "lib";
  b = buff(slot, "k4");
  slot.toggles.k4 = true;
  assert(__T.buffStatus(slot, 0, b).gated === "延奏不给自己", "triggerOutro chain buff should not be confirmable on its own provider");

  resetTeam(["zhezhi"]);
  slot = __T.state.slots[0];
  slot.skill = "k5_extra_mohe";
  r = __T.compute();
  assert(r.selectedSk.id !== "k5_extra_mohe", "Zhezhi chain 5 extra crane should be hidden before chain 5");
  slot.seq = 5;
  r = __T.compute();
  expectEqual(r.selectedSk.id, "k5_extra_mohe", "Zhezhi chain 5 extra crane should unlock at chain 5");
  expectEqual(r.sk.multiplier, 91.29, "Zhezhi chain 5 extra crane multiplier");
  slot.seq = 6;
  slot.skill = "k6_white_crane";
  r = __T.compute();
  expectEqual(r.selectedSk.id, "k6_white_crane", "Zhezhi chain 6 white crane should unlock at chain 6");
  expectEqual(r.sk.multiplier, 357.87, "Zhezhi chain 6 white crane multiplier");

  resetTeam(["aalto"]);
  slot = __T.state.slots[0];
  slot.seq = 3;
  slot.skill = "a1";
  slot.toggles[__T.stateChoiceKey("雾气")] = "雾气";
  b = buff(slot, "k3");
  expectEqual(__T.buffFormulaText(slot, b, 0), "+50%当前倍率", "Aalto chain 3 badge should show current-multiplier add");
  r = __T.compute();
  expectEqual(r.panel.baseMult, 47.72, "Aalto chain 3 should add 50% of current level-scaled multiplier");
  slot.seq = 6;
  slot.skill = "a7";
  slot.toggles[__T.stateChoiceKey("虚实之门")] = "虚实之门";
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.totals.typeBonus, 50, "Aalto chain 6 heavy bonus should be type bonus");

  resetTeam(["jiyan"]);
  const jiyan = window.WUWA.chars.jiyan;
  expectEqual(jiyan.skills.find((s) => s.id === "ha_windborne").multiplier, 105.96, "Jiyan Windborne Strike multiplier");
  expectEqual(jiyan.skills.find((s) => s.id === "ha_abyssal").multiplier, 81.71, "Jiyan Abyssal Slash multiplier");
  assert(!jiyan.combatStates.some((s) => s.id === "破阵值"), "Jiyan Resolve should not be modeled as a combat state");
  slot = __T.state.slots[0];
  slot.skill = "skill_windqueller";
  b = buff(slot, "b3");
  assert(!__T.buffStatus(slot, 0, b).applies, "Jiyan Windqueller bonus should start unchecked outside Qingloong Mode");
  __T.setBuffToggle(slot, 0, b.id, true);
  assert(__T.buffStatus(slot, 0, b).applies, "Jiyan Windqueller bonus should apply after confirmation outside Qingloong Mode");
  slot.toggles = {};
  slot.toggles[__T.stateChoiceKey("破阵状态")] = "破阵状态";
  assert(__T.buffStatus(slot, 0, b).applies, "Jiyan Windqueller bonus should apply in Qingloong Mode");
  r = __T.compute();
  expectEqual(r.totals.typeBonus, 20, "Jiyan Windqueller bonus should be type bonus, not skill multiplier");

  resetTeam(["chixia"]);
  expectEqual(skill(window.WUWA.chars.chixia, "a7").multiplier, 32.21, "Chixia aerial attack multiplier");

  resetTeam(["buling"]);
  const bulingSkill = window.WUWA.chars.buling.skills.find((s) => s.id === "skill");
  const bulingTick = window.WUWA.chars.buling.skills.find((s) => s.id === "skill_pull_tick");
  expectEqual(bulingSkill.multiplier, 58.4, "Buling Thunder Talisman multiplier");
  expectEqual(bulingTick.multiplier, 58.4, "Buling sustained pull multiplier");

  const chisa = window.WUWA.chars.chisa;
  const chisaVoidSnare = stateDefFor(chisa, "虚无绞痕");
  assert(!stateDefFor(chisa, "虚湮之线"), "Chisa Thread of Nihility should not be modeled as a combat state");
  assert(chisaVoidSnare?.kind === "target", "Chisa Void Snare should be labeled as a target marker");
  const chisaThreadDef = allBuffs(chisa).find((x) => x.id === "b_thread_def");
  assert(chisaThreadDef.defaultActive === false && !chisaThreadDef.requiresState && !chisaThreadDef.requiresAllStates, "Chisa Thread of Nihility defense ignore should be a manual buff confirmation");
  const chisaC2 = allBuffs(chisa).find((x) => x.id === "c2_dmg");
  assert(chisaC2.defaultActive === false && !chisaC2.requiresState && !chisaC2.requiresAllStates, "Chisa chain 2 Thread of Nihility bonus should be a manual buff confirmation");
  resetTeam(["chisa"]);
  assert(!__T.stateControlsHTML(__T.state.slots[0], 0).includes("虚湮之线"), "Chisa state UI should not expose Thread of Nihility");
  assert(__T.stateControlsHTML(__T.state.slots[0], 0).includes("按当前目标状态/标记选择"), "Chisa target marker UI should not call Void Snare a combat state");

  resetTeam(["jinhsi", "chisa"]);
  const chisaSupport = __T.state.slots[1];
  b = buff(chisaSupport, "b_thread_def");
  assert(!__T.buffStatus(chisaSupport, 1, b).applies, "Chisa Thread defense ignore should start unchecked");
  __T.setBuffToggle(chisaSupport, 1, "b_thread_def", true);
  assert(__T.buffStatus(chisaSupport, 1, b).applies, "Chisa Thread defense ignore should apply after confirmation");
  chisaSupport.seq = 2;
  b = buff(chisaSupport, "c2_dmg");
  assert(!__T.buffStatus(chisaSupport, 1, b).applies, "Chisa chain 2 Thread bonus should start unchecked");
  __T.setBuffToggle(chisaSupport, 1, "c2_dmg", true);
  assert(__T.buffStatus(chisaSupport, 1, b).applies, "Chisa chain 2 Thread bonus should apply after confirmation");

  resetTeam(["buling", "chisa"]);
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 10, electroRageStacks: 0, deepen: 0 };
  const chisaSlot = __T.state.slots[1];
  chisaSlot.seq = 6;
  b = buff(chisaSlot, "c6_effect_amp");
  let st = __T.buffStatus(chisaSlot, 1, b);
  assert(st.precondition && !st.gated && !st.applies, "effect-only support state buff should expose an unchecked confirmation control");
  __T.setBuffToggle(chisaSlot, 1, "c6_effect_amp", true);
  assert(chisaSlot.toggles[__T.stateChoiceKey(chisaVoidSnare.id)] === stateOptionValueFor(chisa, "虚无绞痕·终焉"), "confirming Chisa effect amp should write the provider target state");
  r = __T.compute();
  expectEqual(r.effect.buffDeepen, 30, "confirmed Chisa chain 6 should deepen effect damage");

  resetTeam(["jinhsi"]);
  slot = __T.state.slots[0];
  slot.seq = 3;
  slot.skill = "forte_illuminous_epiphany_stella";
  b = buff(slot, "k3");
  assert(!__T.buffStatus(slot, 0, b).applies, "Jinhsi Sequence 3 attack buff should start unchecked after the sequence unlocks");
  expectEqual(__T.buffStackCount(slot, b, 0), 0, "a sequence stack buff should preserve its explicit zero-stack default");
  __T.setBuffToggle(slot, 0, b.id, true);
  slot.toggles.stk_k3 = 2;
  assert(__T.buffStatus(slot, 0, b).applies, "Jinhsi Sequence 3 attack buff should apply after confirmation");
  expectEqual(__T.buffStackCount(slot, b, 0), 2, "a confirmed sequence stack buff should use the selected stack count");
  delete slot.toggles.stk_k3;
  slot.skill = "loong_intro";
  expectEqual(__T.buffStackCount(slot, b, 0), 1, "an enabled sequence stack buff should still follow the current action's explicit stack count");
  slot.seq = 6;
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  slot.skill = "a20";
  __T.render();
  assert(String(board.innerHTML).includes('data-key="incandescence"') && String(board.innerHTML).includes("韶光 (0-50)"), "Jinhsi Incandescence should render as a persistent character resource control");
  assert(String(board.innerHTML).includes("6链·寒尽又逢春"), "chain buff source text should include the sequence number");
  slot.resources.incandescence = 50;
  b = buff(slot, "k6_mult");
  expectEqual(__T.buffFormulaText(slot, b, 0), "×(1+45%)", "Jinhsi chain 6 combined multiplier badge");
  r = __T.compute();
  expectEqual(r.layers, 50, "Jinhsi Stella Glamor should read Incandescence from the character resource");
  assert(!allBuffs(window.WUWA.chars.jinhsi).some((b) => b.perStackBonus), "Jinhsi chain 6 should not multiply Incandescence twice");
  expectEqual(r.panel.baseMult, 2574.92, "Jinhsi chain 6 should preserve the base and resource subtotal before its single multiplier bonus");
  slot.resources.incandescence = 10;
  r = __T.compute();
  expectEqual(r.layers, 10, "Jinhsi Incandescence edits should update the skill layers");

  resetTeam(["aalto"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("迷雾潜行")] = "迷雾潜行";
  slot.skill = "forte_mist_bullet";
  __T.render();
  assert(String(board.innerHTML).includes('data-key="mistDrops"') && String(board.innerHTML).includes("雾滴 (0-6)"), "Aalto Mist Drops should render as a persistent character resource control");
  r = __T.compute();
  expectEqual(r.layers, 6, "Aalto Mist Bullet should default to full Mist Drops");
  expectEqual(r.panel.baseMult, 357.9, "Aalto Mist Bullet should scale from full Mist Drops");
  slot.resources.mistDrops = 2;
  r = __T.compute();
  expectEqual(r.layers, 2, "Aalto Mist Bullet should read Mist Drops from the character resource");
  expectEqual(r.panel.baseMult, 119.3, "Aalto Mist Bullet should update when Mist Drops changes");

  resetTeam(["zani"]);
  slot = __T.state.slots[0];
  const zaniBlaze = resourceIdFor(window.WUWA.chars.zani, "焰光");
  slot.toggles[__T.stateChoiceKey("灼焰形态")] = "灼焰形态";
  slot.skill = "forte_nightfall";
  __T.render();
  assert(String(board.innerHTML).includes(`data-key="${zaniBlaze}"`) && String(board.innerHTML).includes("焰光 (0-150)"), "Zani Blaze should render its Blazing Form cap as a persistent character resource control");
  r = __T.compute();
  expectEqual(r.layers, 40, "Zani Nightfall should default to full Blaze");
  expectEqual(r.panel.baseMult, 795.63, "Zani Nightfall should scale from full Blaze");
  slot.resources[zaniBlaze] = 29;
  slot.skill = "forte_daybreak";
  r = __T.compute();
  assert(r.resourceBlocked, "Zani Daybreak should be blocked below 30 Blaze");
  assert(!__T.resourceControlsForSlot(slot).some((control) => control.label === "焰光不少于30"), "Zani Blaze threshold should not render a duplicate boolean resource toggle");
  slot.resources[zaniBlaze] = 30;
  r = __T.compute();
  expectEqual(r.sk.id, "forte_daybreak", "Zani Daybreak should unlock at 30 Blaze");

  resetTeam(["chisa"]);
  slot = __T.state.slots[0];
  const chisaSawring = resourceIdFor(window.WUWA.chars.chisa, "锯环残响");
  slot.toggles[__T.stateChoiceKey("电锯模式")] = "电锯模式";
  slot.skill = "sawring_end";
  __T.render();
  assert(String(board.innerHTML).includes(`data-key="${chisaSawring}"`) && String(board.innerHTML).includes("锯环残响 (0-100)"), "Chisa Sawring Reverberation should render as a persistent character resource control");
  r = __T.compute();
  expectEqual(r.layers, 100, "Chisa Sawring End should default to full Sawring Reverberation");
  expectEqual(r.panel.baseMult, 516.67, "Chisa Sawring End should scale from full Sawring Reverberation");
  slot.resources[chisaSawring] = 25;
  r = __T.compute();
  expectEqual(r.layers, 25, "Chisa Sawring End should read Sawring Reverberation from the character resource");
  expectEqual(r.panel.baseMult, 322.42, "Chisa Sawring End should update when Sawring Reverberation changes");
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_0";
  slot.skill = "skill_cycle";
  slot.resources[chisaSawring] = 99;
  r = __T.compute();
  expectEqual(r.sk.id, "skill_eye", "Chisa Serrated Loop should fall back before Sawring Reverberation is full");
  slot.resources[chisaSawring] = 100;
  r = __T.compute();
  expectEqual(r.sk.id, "skill_cycle", "Chisa Serrated Loop should unlock at full Sawring Reverberation");

  resetTeam(["xiangliyao"]);
  slot = __T.state.slots[0];
  slot.skill = "skill_deduction";
  b = buff(slot, "b1");
  assert(__T.buffStatus(slot, 0, b).applies, "Xiangli Yao inherent should auto-trigger on Resonance Skill");
  expectEqual(__T.buffFormulaText(slot, b, 0), "+5%", "Xiangli Yao current Resonance Skill should grant one stack");
  slot.toggles.stk_b1 = 1;
  expectEqual(__T.buffFormulaText(slot, b, 0), "+5%", "Xiangli Yao inherent should still allow one manually selected stack");
  slot.seq = 2;
  b = buff(slot, "k2");
  assert(__T.buffStatus(slot, 0, b).applies, "Xiangli Yao chain 2 should auto-trigger on Resonance Skill");
  slot.seq = 4;
  slot.skill = "lib_cogitation";
  b = buff(slot, "k4");
  assert(__T.buffStatus(slot, 0, b).applies, "Xiangli Yao chain 4 should auto-trigger on Cogitation Model");

  resetTeam(["lumi"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("灯号模式")] = "红灯聚光模式";
  slot.skill = "a17";
  slot.resources.lightEnergy = 0;
  r = __T.compute();
  expectEqual(r.selectedSk.id, "forte_energized_pounce", "Lumi Fortified Pounce should remain the selected skill");
  expectEqual(r.sk.id, "skill_pounce", "Lumi Fortified Pounce without energy should fall back to Pounce");
  assert(!r.resourceBlocked && r.normal > 0, "Lumi Fortified Pounce fallback should still calculate damage");
  slot.toggles[__T.stateChoiceKey("灯号模式")] = "黄灯聚光模式";
  slot.skill = "a18";
  slot.resources.lightEnergy = 0;
  r = __T.compute();
  expectEqual(r.selectedSk.id, "forte_energized_rebound", "Lumi Fortified Retreat should remain the selected skill");
  expectEqual(r.sk.id, "skill_rebound", "Lumi Fortified Retreat without energy should fall back to Retreat");
  assert(!r.resourceBlocked && r.normal > 0, "Lumi Fortified Retreat fallback should still calculate damage");

  resetTeam(["danjin"]);
  slot = __T.state.slots[0];
  slot.skill = "a18";
  slot.resources.rubyBlossom = 0;
  r = __T.compute();
  expectEqual(r.sk.id, "heavy", "Danjin full Chaoscleave should recursively fall back to normal Heavy Attack when 120 and 60 Ruby Blossom are unavailable");

  resetTeam(["verina"]);
  slot = __T.state.slots[0];
  slot.skill = "heavy_2";
  assert(__T.resourceControlsForSlot(slot).some((control) => control.kind === "value" && control.label === "光合能量"), "Verina should expose Photosynthesis Energy as a numeric character resource");
  slot.resources.photosynthesisEnergy = 0;
  r = __T.compute();
  expectEqual(r.sk.id, "heavy", "Verina Starflower Blooms should fall back when Photosynthesis Energy is zero");
  slot.resources.photosynthesisEnergy = 1;
  r = __T.compute();
  expectEqual(r.sk.id, "heavy_2", "Verina Starflower Blooms should calculate when Photosynthesis Energy is available");

  resetTeam(["augusta"]);
  slot = __T.state.slots[0];
  assert(["战势", "权炳", "威慑"].every((label) => __T.resourceControlsForSlot(slot).some((control) => control.kind === "value" && control.label === label)), "Augusta should expose Battle Momentum, Authority, and Deterrence as numeric resources");
  slot.skill = "thunder_back";
  slot.resources.battleMomentum = 99;
  r = __T.compute();
  expectEqual(r.sk.id, "heavy_iron", "Augusta Thunderoar should require full Battle Momentum");
  slot.resources.battleMomentum = 100;
  r = __T.compute();
  expectEqual(r.sk.id, "thunder_back", "Augusta Thunderoar should unlock at full Battle Momentum");
  slot.skill = "sunstrike_1";
  slot.resources.authority = 99;
  r = __T.compute();
  expectEqual(r.sk.id, "skill_slash", "Augusta Undying Sunlight should require full Authority");
  slot.resources.authority = 100;
  r = __T.compute();
  expectEqual(r.sk.id, "sunstrike_1", "Augusta Undying Sunlight should unlock at full Authority");

  resetTeam(["mornye"]);
  slot = __T.state.slots[0];
  assert(["静质量能", "相对动能"].every((label) => __T.resourceControlsForSlot(slot).some((control) => control.kind === "value" && control.label === label)), "Mornye should expose Static Mass Energy and Relative Kinetic Energy as numeric resources");
  slot.skill = "mass_shift";
  slot.resources.staticMassEnergy = 99;
  r = __T.compute();
  expectEqual(r.sk.id, "heavy", "Mornye Geopotential Shift should require full Static Mass Energy");
  slot.resources.staticMassEnergy = 100;
  r = __T.compute();
  expectEqual(r.sk.id, "mass_shift", "Mornye Geopotential Shift should unlock at full Static Mass Energy");
  slot.toggles[__T.stateChoiceKey("广域观测模式")] = "广域观测模式";
  slot.skill = "inversion";
  slot.resources.relativeKineticEnergy = 99;
  r = __T.compute();
  assert(r.resourceBlocked, "Mornye Inversion should be blocked until Relative Kinetic Energy is full");
  slot.resources.relativeKineticEnergy = 100;
  r = __T.compute();
  assert(!r.resourceBlocked && r.sk.id === "inversion", "Mornye Inversion should calculate at full Relative Kinetic Energy");

  resetTeam(["iuno"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("月相流转")] = "月相流转·新月";
  slot.skill = "yg_a1";
  let iunoSkillIds = __T.availableSkills(slot).map((sk) => sk.id);
  assert(iunoSkillIds.includes("yg_a1e") && !iunoSkillIds.includes("yg_a1"), "Iuno New Moon with Spirituality should show enhanced Moonbow basic instead of normal basic");
  r = __T.compute();
  expectEqual(r.selectedSk.id, "yg_a1e", "Iuno normal Moonbow basic should map to enhanced basic when Spirituality is available");
  expectEqual(r.sk.id, "yg_a1e", "Iuno enhanced Moonbow basic should calculate when Spirituality is available");
  __T.render();
  let html = String(board.innerHTML);
  assert(html.includes("灵性 (0-100)"), "Iuno New Moon should expose Spirituality as a numeric character resource");
  assert(html.includes("team-gear-set-icons") && !html.includes('data-act="esecondary"'), "Iuno should render fixed compact 3+2 echo set icons");
  assert(!html.includes("套装（3+2）"), "Iuno fixed 3+2 echo set should not render as visible text");
  assert(!html.includes("有灵性"), "Iuno Spirituality should not render as a legacy checkbox");
  slot.resources.spirituality = 0;
  slot.skill = "yg_a1e";
  iunoSkillIds = __T.availableSkills(slot).map((sk) => sk.id);
  assert(iunoSkillIds.includes("yg_a1") && !iunoSkillIds.includes("yg_a1e"), "Iuno New Moon without Spirituality should show normal Moonbow basic instead of enhanced basic");
  r = __T.compute();
  expectEqual(r.selectedSk.id, "yg_a1", "Iuno enhanced Moonbow basic should map to normal basic without Spirituality");
  expectEqual(r.sk.id, "yg_a1", "Iuno normal Moonbow basic should calculate without Spirituality");
  __T.render();
  html = String(board.innerHTML);
  assert(html.includes("灵性 (0-100)"), "Iuno New Moon should keep the Spirituality resource visible at zero");
  slot.skill = "rs_chuyin";
  b = buff(slot, "b2");
  assert(!__T.buffStatus(slot, 0, b).applies, "Iuno Pale Light should stay unchecked before a qualifying shield or Intro trigger");
  expectEqual(__T.buffFormulaText(slot, b, 0), "×(1+0%)", "Iuno Pale Light should stay at zero stacks before a qualifying trigger");
  slot.toggles[__T.stateChoiceKey("满月领域")] = "满月领域";
  assert(__T.buffStatus(slot, 0, b).applies, "Iuno shield should grant Pale Light stacks inside Full Moon Domain");
  slot.toggles.stk_b2 = 1;
  expectEqual(__T.buffFormulaText(slot, b, 0), "×(1+4%)", "Iuno Full Moon shield should grant one Pale Light stack");
  slot.skill = "intro";
  slot.toggles[__T.stateChoiceKey("满月领域")] = "满月领域";
  assert(__T.buffStatus(slot, 0, b).applies, "Iuno intro should grant Pale Light stacks directly");
  slot.toggles.stk_b2 = 5;
  expectEqual(__T.buffFormulaText(slot, b, 0), "×(1+20%)", "Iuno intro should grant five Pale Light stacks even inside Full Moon Domain");
}

function effectDamageModel() {
  resetTeam(["jinhsi", "buling"]);
  __T.state.resultMode = "effect";
  __T.state.effectCalc = { key: "electro", stacks: 10, electroRageStacks: 0, deepen: 0 };
  let r = __T.compute();
  const baseDamage = r.effect.damage;
  expectEqual(r.effect.providerIdx, 1, "electro effect provider should default to Buling");
  assert(r.effect.enabled && r.effect.damage > 0, "electro effect should calculate damage");
  expectEqual(r.effect.rate, 415.85, "10-stack electro rate");
  __T.render();
  let html = String(board.innerHTML);
  let effectHtml = html.slice(html.indexOf('id="result-formula"'), html.indexOf("</section>", html.indexOf('id="result-formula"')));
  const effectHeadIdx = effectHtml.indexOf('class="result-formula-head"');
  const effectTargetIdx = effectHtml.indexOf('id="target-controls"');
  const effectStripIdx = effectHtml.indexOf('class="metric-strip formula-strip formula-strip--multiply"');
  assert(effectTargetIdx >= 0 && effectHeadIdx > effectTargetIdx && effectStripIdx > effectHeadIdx && !effectHtml.includes("电磁效应 ="), "effect mode should keep the gameplay target block above the formula heading");
  assert(effectStripIdx >= 0 && !effectHtml.includes("<b>×"), "effect formula cards should use the shared formula strip and outer multiply signs");
  assert(effectHtml.includes("<span>效应基础值</span>") && effectHtml.includes("<span>效应倍率</span>"), "effect formula should name effect base and multiplier clearly");
  assert(effectHtml.includes("<span>效应加深</span>") && !effectHtml.includes("<span>效应加深</span><b>0%</b>"), "effect amplification card should show the multiplier factor, not the raw percent");

  __T.state.effectCalc.deepen = 20;
  r = __T.compute();
  assert(r.effect.damage > baseDamage * 1.19, "manual effect amplification should increase effect damage through a multiplier");
  __T.render();
  html = String(board.innerHTML);
  effectHtml = html.slice(html.indexOf('id="result-formula"'), html.indexOf("</section>", html.indexOf('id="result-formula"')));
  assert(effectHtml.includes("<span>效应加深</span>") && effectHtml.includes("<b>1.200</b>"), "effect amplification card should display the active multiplier factor");
  assert(effectHtml.includes("手动 · 效应加深 +20%"), "effect amplification tooltip should list the manual deepen source");
  assert(!effectHtml.slice(effectStripIdx).includes("<small>"), "effect formula cards should keep their third line inside the hover tooltip");
  __T.state.effectCalc.deepen = 0;

  __T.state.effectCalc.electroRageStacks = 10;
  r = __T.compute();
  expectEqual(r.effect.rageStacks, 10, "electro rage stacks should be tracked separately");
  expectEqual(r.effect.baseRate, 415.85, "10-stack electro base rate should stay unchanged");
  expectEqual(r.effect.rageRate, 415.85, "10-stack electro rage should use the same rate table");
  expectEqual(Math.round(r.effect.rate * 100) / 100, 831.7, "electro rate should add flare and rage rates");
  assert(r.effect.damage > baseDamage * 1.9, "10 electro + 10 rage should roughly double 10 electro damage");
  __T.state.effectCalc.electroRageStacks = 0;

  __T.state.effectCalc.stacks = 0;
  r = __T.compute();
  expectEqual(r.effect.damage, 0, "zero-stack electro without rage should deal zero effect damage");
  __T.state.effectCalc.electroRageStacks = 10;
  r = __T.compute();
  expectEqual(r.effect.baseRate, 0, "zero-stack electro should keep base effect rate at zero");
  expectEqual(r.effect.rageRate, 415.85, "electro rage should calculate even when base electro stacks are zero");
  assert(r.effect.damage > 0, "electro rage should deal damage without base electro stacks");
  __T.state.effectCalc.stacks = 10;
  __T.state.effectCalc.electroRageStacks = 0;

  __T.state.slots[0].echo.fields.critDamage = 200;
  r = __T.compute();
  expectEqual(r.effect.damage, baseDamage, "effect damage should not use crit damage");

  __T.state.slots[0].echo.fields.attackPct = 200;
  r = __T.compute();
  expectEqual(r.effect.damage, baseDamage, "effect damage should not use current output attack");

  __T.state.slots[1].echo.fields.attackPct = 200;
  r = __T.compute();
  assert(r.effect.damage > baseDamage, "effect damage should use provider attack");
  __T.state.slots[1].echo.fields = {};

  __T.state.effectCalc.stacks = 13;
  r = __T.compute();
  expectEqual(r.effect.stacks, 10, "electro stacks should clamp to base cap without cap bonus");

  __T.state.effectCalc.stacks = 14325;
  __T.state.effectCalc.electroRageStacks = 14325;
  r = __T.compute();
  expectEqual(r.effect.stacks, 10, "electro stacks should clamp oversized input to base cap");
  expectEqual(r.effect.rageStacks, 10, "electro rage stacks should clamp oversized input to base cap");

  window.WUWA.chars.verina.effectCapBonus = { value: 3 };
  resetTeam(["buling", "verina"]);
  __T.state.effectCalc = { key: "electro", stacks: 13, electroRageStacks: 13, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.stacks, 13, "electro stacks should allow 13 with team cap bonus");
  expectEqual(r.effect.rageStacks, 13, "electro rage stacks should allow 13 with team cap bonus");
  expectEqual(r.effect.capBonus.value, 3, "effect cap bonus should come from team");
  expectEqual(Math.round(r.effect.rate * 100) / 100, 1663.4, "13 electro + 13 rage should add both rates");
  assert(r.effect.damage > baseDamage, "13-stack electro effect should exceed 10-stack damage");
  delete window.WUWA.chars.verina.effectCapBonus;

  resetTeam(["buling", "rover_aero"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_cap", true);
  __T.state.effectCalc = { key: "electro", stacks: 13, electroRageStacks: 13, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 10, "Aero Rover outro cap bonus should only target wind erosion");
  expectEqual(r.effect.stacks, 10, "Aero Rover outro should not raise electro stacks");

  resetTeam(["buling", "cartethyia"]);
  __T.state.slots[1].seq = 2;
  __T.state.slots[1].toggles[__T.stateChoiceKey("形态")] = "芙露德莉斯";
  __T.state.effectCalc = { key: "electro", stacks: 13, electroRageStacks: 13, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 10, "Cartethyia sequence 2 cap bonus should only target wind erosion");
  expectEqual(r.effect.stacks, 10, "Cartethyia sequence 2 should not raise electro stacks");

  resetTeam(["jinhsi", "chisa"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", false);
  __T.state.effectCalc = { key: "havocBane", providerIdx: 1, stacks: 6, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.stacks, 3, "havoc bane should clamp to 3 without Chisa outro cap");
  expectEqual(r.effect.defShred, 6, "havoc bane should display 3-stack defense shred");
  expectEqual(r.defense.effectDefShred, 6, "havoc bane defense shred should be tracked separately from manual defense shred");
  expectEqual(r.defense.totalDefShred, 6, "havoc bane defense shred should contribute to total defense shred");
  __T.state.resultMode = "effect";
  __T.state.showTargetExtras = true;
  __T.render();
  const havocFormulaHtml = String(board.innerHTML).slice(String(board.innerHTML).indexOf('id="result-formula"'), String(board.innerHTML).indexOf('class="stage-grid"'));
  assert(havocFormulaHtml.includes('class="metric-strip formula-strip formula-strip--multiply"') && havocFormulaHtml.includes("<span>层数</span>") && havocFormulaHtml.includes("<span>每层 · 减防</span>") && havocFormulaHtml.includes("<b>3</b>") && havocFormulaHtml.includes("<b>2%</b>"), "havoc bane formula should visibly show stacks multiplied by defense shred per stack");
  assert(!havocFormulaHtml.includes('data-key="defShred"'), "havoc bane's stack result should not expose an unused target defense input");
  __T.state.resultMode = "skill";
  __T.render();
  assert(!String(board.innerHTML).includes("手动减防%"), "defense shred field label should not imply the whole field is manual");
  assert(String(board.innerHTML).includes("减防%"), "defense shred field should keep a concise label");
  assert(!String(board.innerHTML).includes("自动+6%"), "defense shred field should not split automatic effect defense shred into a badge");
  assert(/data-key="defShred"[^>]*data-auto="6"[^>]*value="6"/.test(String(board.innerHTML)), "defense shred field should display automatic effect defense shred in the input total");
  const noHavocDefFactor = r.defFactor;
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  r = __T.compute();
  expectEqual(r.effect.stacks, 6, "havoc bane should allow 6 with Chisa outro cap");
  expectEqual(r.effect.defShred, 12, "havoc bane should display 6-stack defense shred");
  assert(r.defFactor > noHavocDefFactor, "havoc bane defense shred should affect normal damage defense factor");
  assert(r.effect.damage == null, "havoc bane should not produce damage");

  resetTeam(["yangyang_xuanling", "chisa"]);
  __T.state.slots[0].skill = "intro";
  __T.state.slots[0].seq = 3;
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 9, stackMode: "manual", deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 9, "Yangyang Xuanling sequence 3 and Chisa outro cap bonuses should stack up to 9 Havoc Bane stacks");
  expectEqual(r.effect.stacks, 9, "Yangyang Xuanling should allow 9 Havoc Bane stacks when both cap bonuses are active");
  expectEqual(r.effect.defShred, 18, "havoc bane should display 9-stack defense shred when both cap bonuses are active");

  resetTeam(["zani", "chisa"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "lightNoise", stacks: 13, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.stacks, 13, "light noise should allow 13 with Chisa outro cap");

  resetTeam(["zani", "suisui", "chisa"]);
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "lightNoise", stacks: 16, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 16, "Suisui field and Chisa outro cap bonuses should stack light noise up to 16");
  expectEqual(r.effect.stacks, 16, "light noise should allow 16 stacks when both cap bonuses are active");
  assert(r.effect.valid, "light noise 16-stack fixed formula should remain valid");
  __T.state.effectCalc.stacks = 0;
  r = __T.compute();
  expectEqual(r.effect.damage, 0, "zero-stack light noise should deal zero effect damage");

  resetTeam(["buling", "suisui", "chisa"]);
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "electro", stacks: 16, electroRageStacks: 16, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 16, "Suisui field and Chisa outro cap bonuses should stack electro up to 16");
  expectEqual(r.effect.stacks, 16, "electro should keep the 16-stack input even while its 16-stack rate is unrecorded");
  expectEqual(r.effect.rageStacks, 16, "electro rage should share the 16-stack cap");
  assert(!r.effect.valid, "electro 16-stack damage should not be calculated until 14-16 rates are recorded");

  resetTeam(["ciaccona", "chisa"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "windErosion", stacks: 9, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.stacks, 9, "wind erosion should allow 9 with Chisa outro cap");

  resetTeam(["cartethyia", "suisui", "chisa"]);
  __T.state.slots[0].seq = 2;
  __T.state.slots[0].toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 12, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 12, "Cartethyia sequence 2, Suisui field, and Chisa outro cap bonuses should stack wind erosion up to 12");
  expectEqual(r.effect.stacks, 12, "wind erosion should allow 12 stacks when three cap bonuses are active");

  resetTeam(["cartethyia", "chisa"]);
  __T.state.slots[0].seq = 2;
  __T.state.slots[0].toggles[__T.stateChoiceKey("形态")] = "芙露德莉斯";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 9, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 9, "Cartethyia sequence 2 and Chisa outro cap bonuses should stack up to the global wind erosion cap");
  expectEqual(r.effect.stacks, 9, "Cartethyia should allow 9 wind erosion stacks when both cap bonuses are active");

  resetTeam(["cartethyia"]);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 6, deepen: 0 };
  r = __T.compute();
  expectEqual(r.effect.cap, 3, "Cartethyia base wind erosion cap should be 3 at sequence 0");
  expectEqual(r.effect.stacks, 3, "Cartethyia wind erosion stacks should clamp to 3 at sequence 0");
  const erosionExtra = buff(__T.state.slots[0], "b_erosion_extra_4");
  assert(!__T.buffStatus(__T.state.slots[0], 0, erosionExtra).applies, "Cartethyia should not satisfy 4-stack erosion bonuses when raw input exceeds a 3-stack cap");
  __T.state.slots[0].seq = 2;
  r = __T.compute();
  expectEqual(r.effect.cap, 3, "Cartethyia sequence 2 cap bonus should still require Manifested state");
  __T.state.slots[0].toggles[__T.stateChoiceKey("形态")] = "芙露德莉斯";
  r = __T.compute();
  expectEqual(r.effect.cap, 6, "Cartethyia sequence 2 should raise wind erosion cap to 6 in Manifested state");
  expectEqual(r.effect.stacks, 6, "Cartethyia sequence 2 should allow 6 wind erosion stacks in Manifested state");
  assert(__T.buffStatus(__T.state.slots[0], 0, erosionExtra).applies, "Cartethyia should satisfy 4-stack erosion bonuses after the cap is actually raised");
  __T.state.effectCalc.stacks = 0;
  r = __T.compute();
  expectEqual(r.effect.damage, 0, "zero-stack wind erosion should deal zero effect damage");

  resetTeam(["buling", "chisa"]);
  __T.state.effectCalc = { key: "electro", stacks: 10, electroRageStacks: 0, deepen: 0 };
  __T.state.slots[1].seq = 6;
  __T.state.slots[1].toggles["stateChoice_虚无绞痕"] = "虚无绞痕·终焉";
  r = __T.compute();
  expectEqual(r.effect.buffDeepen, 30, "Chisa 6-chain should deepen all abnormal effect damage");
}

function effectPanelVisibility() {
  const renderEffect = () => {
    __T.state.resultMode = "effect";
    __T.render();
    return String(board.innerHTML);
  };
  resetTeam();
  let pageHTML = renderEffect();
  assert(!pageHTML.includes('data-act="effect-key"'), "team without effect source should disable effect mode and omit its controls");
  assert(/data-mode="effect"[^>]*disabled/.test(pageHTML), "team without effect source should keep effect mode visible but disabled");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("result-inline-controls"), "offset mode should expose compact Tune Break controls without offset specialists");

  resetTeam(["buling"]);
  __T.state.effectCalc = { key: "none", providerIdx: null, stacks: 0, stackMode: "auto", electroRageStacks: 0, deepen: 0 };
  const defaultEffect = __T.compute().effect;
  expectEqual(defaultEffect.key, "electro", "an effect-capable team should default to its first available effect");
  expectEqual(__T.state.effectCalc.key, "electro", "default effect selection should persist in calculator state");
  expectEqual(defaultEffect.stacks, 10, "default effect selection should use that effect's default stack count");
  __T.state.effectCalc.electroRageStacks = 3;
  const html = renderEffect();
  const effectControlsIdx = html.indexOf('class="result-inline-controls result-inline-controls--effect');
  const effectGearIdx = html.indexOf('class="gear-summary"');
  const effectFormulaHTML = html.slice(html.indexOf('id="result-formula"'), html.indexOf('class="stage-grid"'));
  assert(effectControlsIdx > html.indexOf('id="result-mode-tabs"') && effectGearIdx > effectControlsIdx, "effect controls should sit below the compact result switch before the gear summary");
  assert(html.includes('data-act="effect-key"') && html.includes('data-act="effect-provider"') && html.includes('data-act="effect-stacks"') && html.includes('data-act="effect-deepen"'), "team with an effect source should show every effect control in the result area");
  assert(!effectFormulaHTML.includes('data-act="effect-key"') && !effectFormulaHTML.includes('data-act="effect-stacks"'), "effect selectors should not be duplicated inside the formula area");
  assert(effectFormulaHTML.includes('class="metric-card formula-card"') && !effectFormulaHTML.includes("effect-mini-card"), "effect formulas should reuse the main formula card component");
  assert(html.includes("爆发层数"), "electro effect calculator should show electro rage stacks");
  assert(html.includes("效应/爆发上限 10 层"), "electro effect calculator should show shared flare/rage cap");
  const electroEffectSelect = html.match(/<select data-act="effect-key"[^>]*>([\s\S]*?)<\/select>/);
  assert(electroEffectSelect && electroEffectSelect[1].includes(">电磁效应 · 效应/爆发上限 10 层<"), "effect selector should combine the localized effect name with its current cap");
  assert(!electroEffectSelect[1].includes(">electro<"), "Chinese effect selector should not expose effect keys");
  assert(!electroEffectSelect[1].includes('value="none"') && !electroEffectSelect[1].includes("不计算"), "effect selector should not expose an unselected option");
  const effectDisplay = html.slice(html.indexOf('id="result-main-display"'), effectControlsIdx);
  assert(!effectDisplay.includes("效应/爆发上限"), "effect cap should not be repeated above the selector");

  resetTeam(["cartethyia"]);
  __T.state.effectCalc = { key: "windErosion", stacks: 3, deepen: 0 };
  pageHTML = renderEffect();
  const cartethyiaEffectSelect = pageHTML.match(/<select data-act="effect-key"[^>]*>([\s\S]*?)<\/select>/);
  assert(cartethyiaEffectSelect, "Cartethyia should render effect selector");
  const options = [...cartethyiaEffectSelect[1].matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
  expectEqual(options.join(","), "windErosion", "Cartethyia-only team should only offer wind erosion effect without an unselected option");
  assert(pageHTML.includes("上限 3 层"), "Cartethyia-only effect calculator should show 3-stack wind erosion cap");

  resetTeam(["cartethyia", "chisa"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 6, deepen: 0 };
  const capBonusHTML = renderEffect();
  assert(capBonusHTML.includes("上限=3层+千咲延奏3层=6层"), "effect cap bonus should render as base plus source equals final cap");
  assert(!capBonusHTML.includes("effect-cap-toggle"), "effect cap bonus should not render a separate control-row reminder");

  __T.state.slots[0].seq = 2;
  __T.state.slots[0].toggles[__T.stateChoiceKey("形态")] = "芙露德莉斯";
  __T.state.effectCalc.stacks = 9;
  assert(renderEffect().includes("上限=3层+卡提希娅2链3层+千咲延奏3层=9层"), "multiple cap bonuses should render as an additive cap equation");

  resetTeam(["cartethyia", "suisui", "chisa"]);
  __T.state.slots[0].seq = 2;
  __T.state.slots[0].toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 12, deepen: 0 };
  const windCapHTML = renderEffect();
  assert(windCapHTML.includes("上限=3层+卡提希娅2链3层+穗穗·共鸣解放·康衢之谣3层+千咲延奏3层=12层"), "three wind erosion cap bonuses should render together");

  resetTeam(["zani", "suisui", "chisa"]);
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "lightNoise", stacks: 16, deepen: 0 };
  assert(renderEffect().includes("上限=10层+穗穗·共鸣解放·康衢之谣3层+千咲延奏3层=16层"), "Suisui and Chisa cap bonuses should render together for light noise");

  resetTeam(["buling", "suisui", "chisa"]);
  __T.state.slots[1].toggles[__T.stateChoiceKey("ceaseless_landscape")] = "ceaseless_landscape_active";
  __T.setBuffToggle(__T.state.slots[1], 1, "b_landscape_effect_cap", true);
  __T.setBuffToggle(__T.state.slots[2], 2, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "electro", stacks: 16, electroRageStacks: 16, deepen: 0 };
  const electroCapHTML = renderEffect();
  assert(electroCapHTML.includes("效应/爆发上限=10层+穗穗·共鸣解放·康衢之谣3层+千咲延奏3层=16层"), "Suisui and Chisa cap bonuses should render together for electro");
  assert(electroCapHTML.includes("当前只录入1/2/3/4/5/6/7/8/9/10/11/12/13层倍率"), "missing 16-stack electro rates should show recorded stack list");

  resetTeam(["yangyang_xuanling", "chisa"]);
  __T.state.slots[0].skill = "intro";
  __T.state.slots[0].seq = 3;
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_effect_cap", true);
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 9, deepen: 0 };
  assert(renderEffect().includes("上限=3层+秧秧·玄翎3链3层+千咲延奏3层=9层"), "Havoc Bane cap bonuses from Yangyang Xuanling chain 3 and Chisa outro should both render");
}

function modalEffectAndOffsetControlRegressions() {
  const effectOptions = () => {
    __T.state.resultMode = "effect";
    __T.render();
    const match = String(board.innerHTML).match(/<select data-act="effect-key"[^>]*>([\s\S]*?)<\/select>/);
    return match ? [...match[1].matchAll(/value="([^"]+)"/g)].map((m) => m[1]) : [];
  };

  resetTeam(["denia"]);
  let slot = __T.state.slots[0];
  slot.skill = "bd_banish2";
  __T.render();
  assert(String(board.innerHTML).includes('data-act="char-resource"') && String(board.innerHTML).includes('data-key="darkCore"'), "Denia Dark Core should render as a persistent character resource control");
  assert(String(board.innerHTML).includes('data-key="voidParticle"'), "Denia Void Particle should render as a persistent character resource control");
  assert(String(board.innerHTML).includes("黯核 (0-3)"), "Denia Dark Core control should show the base cap before sequence 3");
  assert(String(board.innerHTML).includes("虚质粒子 (0-100)"), "Denia Void Particle control should show its numeric cap");
  let r = __T.compute();
  expectEqual(r.layers, 0, "Denia Dark Core should not be represented as skill hit layers");
  expectEqual(r.multAdd, 504.05, "Denia three Dark Cores should increase the level-10 base multiplier by 450%");
  expectEqual(Math.round(r.panel.baseMult * 100) / 100, 616.06, "Denia Banish stage 2 should scale from the persistent Dark Core value");
  slot.resources.darkCore = 1;
  r = __T.compute();
  expectEqual(r.layers, 0, "Denia Banish stage 2 should keep hit layers separate from Dark Core");
  expectEqual(r.multAdd, 168.02, "Denia one Dark Core should increase the level-10 base multiplier by 150%");
  expectEqual(Math.round(r.panel.baseMult * 100) / 100, 280.03, "Denia Banish stage 2 should update when Dark Core changes");
  slot.resources.darkCore = 0;
  r = __T.compute();
  assert(r.resourceBlocked, "Denia Banish stage 2 should be blocked at zero Dark Core");
  slot.seq = 3;
  slot.resources.darkCore = 5;
  slot.toggles[__T.stateChoiceKey("形态")] = "布景之形";
  slot.skill = "sc_na4";
  r = __T.compute();
  expectEqual(r.sk.id, "c3_sc_na4_dark_core", "Denia sequence 3 full Dark Core should replace Stagecraft basic attack stage 4");
  assert(r.sk.formula === "128.00%" && r.multAdd === 1200 && Math.round(r.panel.baseMult * 100) / 100 === 1328, "Denia sequence 3 Dark Core multiplier increase should be modeled as multAdd, not duplicated in the skill formula");
  __T.render();
  assert(String(board.innerHTML).includes("黯核 (0-5)"), "Denia Dark Core cap should rise to 5 at sequence 3");
  slot.resources.darkCore = 4;
  r = __T.compute();
  expectEqual(r.sk.id, "sc_na4", "Denia sequence 3 non-full Dark Core should keep the normal Stagecraft basic attack stage 4");

  resetTeam(["denia"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("形态")] = "幻灭之形";
  slot.skill = "void_bd_na1";
  slot.resources.voidParticle = 0;
  r = __T.compute();
  expectEqual(r.selectedSk.id, "bd_na1", "Denia Void Particle selection should map to fallback at zero resource");
  expectEqual(r.sk.id, "bd_na1", "Denia Void Particle basic should fall back when no Void Particle is available");
  slot.resources.voidParticle = 1;
  r = __T.compute();
  expectEqual(r.sk.id, "void_bd_na1", "Denia Void Particle basic should calculate when Void Particle is available");

  resetTeam(["denia"]);
  slot = __T.state.slots[0];
  const deniaTargetState = stateDefFor(window.WUWA.chars.denia, "目标集谐状态");
  const deniaInterference = stateOptionValueFor(window.WUWA.chars.denia, "目标集谐·干涉");
  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·集谐";
  assert(!effectOptions().includes("fusion"), "Denia Tune Strain mode should not expose Fusion effect damage");
  assert(!String(board.innerHTML).includes(`data-key="${deniaTargetState.id}"`), "Denia offset/interference target control should move out of the left state area");
  let offsetValues = new Set((__T.compute().offset.entries || []).map((entry) => entry.optionValue));
  assert(offsetValues.has(`state|0|${deniaTargetState.id}|${deniaInterference}`), "Denia Tune Strain Interference should stay available in the offset-system calculator");
  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·聚爆";
  assert(effectOptions().includes("fusion"), "Denia Fusion mode should expose Fusion effect damage");
  slot.toggles[__T.stateChoiceKey("形态")] = "布景之形";
  slot.skill = "sc_na3";
  __T.state.effectCalc = { key: "fusion", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  expectEqual(__T.compute().effect.actionStacks, 1, "Denia listed Basic and Mid-air actions should apply 1 Fusion Burst stack on hit");
  slot.skill = "sc_lib";
  expectEqual(__T.compute().effect.actionStacks, 2, "Denia Intro, Liberation, and Erosion Field actions should apply 2 Fusion Burst stacks on hit");

  resetTeam(["aemeath"]);
  slot = __T.state.slots[0];
  const aemeathTargetState = stateDefFor(window.WUWA.chars.aemeath, "目标震谐状态");
  const aemeathTrailState = stateDefFor(window.WUWA.chars.aemeath, "目标震谐轨迹");
  const aemeathFusionTrailState = stateDefFor(window.WUWA.chars.aemeath, "目标聚爆轨迹");
  assert(!effectOptions().includes("fusion"), "Aemeath Tune Rupture mode should not expose Fusion effect damage");
  assert(!String(board.innerHTML).includes(`data-key="${aemeathTargetState.id}"`), "Aemeath offset/interference target control should move out of the left state area");
  assert(String(board.innerHTML).includes(`data-key="${aemeathTrailState.id}"`), "Aemeath Tune Rupture trail control should remain visible");
  offsetValues = new Set((__T.compute().offset.entries || []).map((entry) => entry.optionValue));
  assert(offsetValues.has("response|0|tune_starburst"), "Aemeath Tune Rupture response should stay available in the offset-system calculator");
  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·聚爆";
  assert(effectOptions().includes("fusion"), "Aemeath Fusion mode should expose Fusion effect damage");
  assert(String(board.innerHTML).includes(`data-key="${aemeathFusionTrailState.id}"`), "Aemeath Fusion trail control should remain visible");

  resetTeam(["lucilla"]);
  slot = __T.state.slots[0];
  assert(effectOptions().includes("frost"), "Lucilla Frost mode should expose Frost effect damage");
  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·声骸";
  assert(!effectOptions().includes("frost"), "Lucilla Echo mode should not expose Frost effect damage");
}

function roverFormsAreSeparateCharacters() {
  const expected = [
    ["rover_spectro", "漂泊者·衍射", "spectro", "lightNoise", "emerald_of_genesis"],
    ["rover_havoc", "漂泊者·湮灭", "havoc", null, "emerald_of_genesis"],
    ["rover_aero", "漂泊者·气动", "aero", null, "bloodpacts_pledge"],
  ];
  expected.forEach(([id, name, element, effect, weaponId]) => {
    const c = window.WUWA.chars[id];
    assert(c, `${id} should be registered`);
    expectEqual(c.name, name, `${id} name`);
    expectEqual(c.element, element, `${id} element`);
    expectEqual(c.signatureWeaponId, weaponId, `${id} signature weapon`);
    expectEqual(c.defaultWeaponId, weaponId, `${id} default weapon`);
    if (effect) assert((c.effectTypes || []).includes(effect), `${id} should provide ${effect}`);
    resetTeam([id]);
    expectEqual(__T.state.slots[0].weapon, weaponId, `${id} should equip its default weapon`);
    const r = __T.compute();
    assert(r.expected > 0, `${id} default skill should calculate positive damage`);
  });

  resetTeam(["rover_aero"]);
  __T.render();
  assert(!String(board.innerHTML).includes('data-act="effect-key"'), "Aero Rover alone should not expose wind erosion without an existing abnormal-effect source");

  resetTeam(["ciaccona", "rover_aero"]);
  __T.setBuffToggle(__T.state.slots[1], 1, "b_outro_cap", true);
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 9, deepen: 0 };
  const r = __T.compute();
  expectEqual(r.effect.cap, 9, "Aero Rover outro should raise an existing wind erosion provider cap to 9 after confirmation");
  expectEqual(r.effect.stacks, 9, "Aero Rover outro should allow an existing wind erosion provider to reach 9 stacks after confirmation");
  __T.state.resultMode = "effect";
  __T.render();
  assert(String(board.innerHTML).includes("上限=6层+漂泊者·气动延奏3层=9层"), "Aero Rover cap bonus should render as an additive cap equation");
}

function cyberpunkCharacterRegressions() {
  resetTeam(["lucy"]);
  let slot = __T.state.slots[0];
  expectEqual(slot.echo.combo, "split122", "Lucy should default to 1+2+2 echo mode");
  expectEqual(`${slot.echo.primary},${slot.echo.secondary},${slot.echo.tertiary}`, "24,5,8", "Lucy should default to Shadow of Shattered Dreams + Celestial Light + Lingering Tunes echo pieces");
  __T.render();
  const lucyHtml = String(board.innerHTML);
  assert(lucyHtml.includes("team-gear-set-icons") && !lucyHtml.includes('data-act="etertiary"'), "Lucy should render fixed compact 1+2+2 echo set icons");
  assert(!lucyHtml.includes("套装（1+2+2）"), "Lucy fixed 1+2+2 echo set should not render as visible text");
  let echoBuffIds = new Set(__T.slotBuffs(slot).map((b) => b.id));
  assert(echoBuffIds.has("son_24_shadow_of_shattered_dreams_basic") && echoBuffIds.has("son_24_shadow_of_shattered_dreams_heavy"), "Lucy should include Shadow of Shattered Dreams one-piece effects");
  assert(echoBuffIds.has("son_5_p2_0") && echoBuffIds.has("son_8_p2_0"), "Lucy should include Spectro and ATK two-piece effects");
  assert(__T.buffStatus(slot, 0, buff(slot, "son_24:reminiscence_nightmare_adam_smasher_se_reminiscence_nightmare_adam_smasher_crit")).applies, "Lucy should receive Reminiscence - Nightmare: Adam Smasher lead crit bonus");
  let skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(!skillIds.has("skill_pulse_c2"), "Lucy chain 2 extra Pulse hit should be hidden at sequence 0");
  slot.seq = 2;
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("skill_pulse_c2"), "Lucy chain 2 extra Pulse hit should unlock at sequence 2");
  slot.seq = 6;
  slot.skill = "break_data";
  slot.toggles[__T.stateChoiceKey("骇破目标状态")] = "目标骇破·干涉";
  let r = __T.compute();
  expectEqual(r.sk.damageType, "hackDmg", "Lucy hack response should use the unified hack-break damage type");
  expectEqual(r.damageModel, "harmonyResponse", "Lucy hack response should use the harmony-response formula branch");
  expectEqual(r.normal, r.critHit, "Lucy hack response should not crit");
  expectEqual(r.normal, r.expected, "Lucy hack response expected damage should equal non-crit damage");
  expectEqual(__T.buffStatus(slot, 0, buff(slot, "son_5_p2_0")).gated, "谐度响应伤害不吃攻击/普通伤害加成", "Lucy Spectro two-piece should not apply to hack-break damage");
  assert(__T.buffStatus(slot, 0, buff(slot, "k6_hack_vuln")).applies, "Lucy chain 6 hack vulnerability should match hack-break damage");

  resetTeam(["rebecca"]);
  slot = __T.state.slots[0];
  expectEqual(slot.echo.combo, "split122", "Rebecca should default to 1+2+2 echo mode");
  expectEqual(`${slot.echo.primary},${slot.echo.secondary},${slot.echo.tertiary}`, "24,3,8", "Rebecca should default to Shadow of Shattered Dreams + Void Thunder + Lingering Tunes echo pieces");
  __T.render();
  const rebeccaHtml = String(board.innerHTML);
  assert(rebeccaHtml.includes("team-gear-set-icons") && !rebeccaHtml.includes('data-act="etertiary"'), "Rebecca should render fixed compact 1+2+2 echo set icons");
  assert(!rebeccaHtml.includes("套装（1+2+2）"), "Rebecca fixed 1+2+2 echo set should not render as visible text");
  echoBuffIds = new Set(__T.slotBuffs(slot).map((b) => b.id));
  assert(echoBuffIds.has("son_24_shadow_of_shattered_dreams_basic") && echoBuffIds.has("son_24_shadow_of_shattered_dreams_heavy"), "Rebecca should include Shadow of Shattered Dreams one-piece effects");
  assert(echoBuffIds.has("son_3_p2_0") && echoBuffIds.has("son_8_p2_0"), "Rebecca should include Electro and ATK two-piece effects");
  assert(__T.buffStatus(slot, 0, buff(slot, "son_24:reminiscence_nightmare_adam_smasher_se_reminiscence_nightmare_adam_smasher_crit")).applies, "Rebecca should receive Reminiscence - Nightmare: Adam Smasher lead crit bonus");
  slot.toggles[__T.stateChoiceKey("模式")] = "模式·猎手";
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("hunt_na1") && !skillIds.has("guts_na1"), "Rebecca Hunter mode should hide Guts-mode skills");
  slot.toggles[__T.stateChoiceKey("小孩子才做选择")] = "小孩子才做选择";
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("hunt_na1") && !skillIds.has("guts_na1"), "Rebecca Choice state should not override the current mode skill filter");
  slot.skill = "hunt_na1";
  assert(__T.buffStatus(slot, 0, buff(slot, "b_mode_hunt")).applies, "Rebecca Hunter bonus should apply in Hunter mode");
  assert(__T.buffStatus(slot, 0, buff(slot, "b_mode_guts")).applies, "Rebecca Choice state should also apply Guts bonus");
  slot.seq = 4;
  assert(__T.buffStatus(slot, 0, buff(slot, "k4_mode_cd")).applies, "Rebecca chain 4 should key off Choice state");
  slot.seq = 6;
  assert(!__T.slotBuffs(slot).some((b) => b.id === "k6_basic_bonus"), "Rebecca chain 6 source-value amplification should not be modeled as flat +40% Basic DMG Bonus");
  slot.skill = "hack_meltdown";
  slot.toggles[__T.stateChoiceKey("目标骇破")] = "目标骇破·干涉";
  __T.setBuffToggle(slot, 0, "b_hack_break_amp", false);
  r = __T.compute();
  expectEqual(r.sk.damageType, "hackDmg", "Rebecca hack response should use the unified hack-break damage type");
  expectEqual(r.damageModel, "harmonyResponse", "Rebecca hack response should use the harmony-response formula branch");
  expectEqual(r.normal, r.critHit, "Rebecca hack response should not crit");
  expectEqual(r.normal, r.expected, "Rebecca hack response expected damage should equal non-crit damage");
  expectEqual(__T.buffStatus(slot, 0, buff(slot, "b_mode_hunt")).gated, "谐度响应伤害不暴击", "Rebecca crit damage mode buff should not apply to hack-break damage");
  expectEqual(__T.buffStatus(slot, 0, buff(slot, "son_3_p2_0")).gated, "谐度响应伤害不吃攻击/普通伤害加成", "Rebecca Electro two-piece should not apply to hack-break damage");
  const baseHack = r.normal;
  slot.toggles.b_hack_break_amp = true;
  r = __T.compute();
  expectEqual(r.breakAmp, 40, "Rebecca offset buff should add to base hack-break amplification");
  assert(r.normal > baseHack * 1.27, "Rebecca breakAmp buff should increase hack response by the extra 30 points");
  const breakAmpHack = r.normal;
  __T.state.offsetCalc = { key: "response", providerIdx: 0, skillId: "hack_meltdown", stacks: 3, deepen: 0 };
  r = __T.compute();
  expectEqual(r.offset.kind, "response", "Rebecca hack response should also render in the offset-system calculator");
  expectEqual(r.offset.damageType, "hackDmg", "Offset-system calculator should preserve hack-break damage type");
  assert(r.offset.damage > baseHack * 1.27, "Offset-system response damage should include Tune Break Boost");
  slot.echo.fields.attackPct = 200;
  slot.echo.fields.critDamage = 300;
  slot.echo.fields["elem:electro"] = 100;
  r = __T.compute();
  expectEqual(r.normal, breakAmpHack, "Hack-break damage should ignore attack, crit damage, and element bonus");
  __T.state.enemy.finalDmg = 100;
  r = __T.compute();
  assert(r.normal >= breakAmpHack * 2 && r.normal <= breakAmpHack * 2 + 1, "An explicit 100% final-damage input should double the response before final rounding");
  expectEqual(r.normal, r.offset.normal, "Manual response modifiers must agree in both calculation views");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("偏移体系"), "Offset-system calculator should render for hack-break characters");
  assert(String(board.innerHTML).includes("骇破响应·熔触"), "Offset-system calculator should list hack response skills");
  assert(String(board.innerHTML).includes("骇破倍率"), "Hack-break offset formula should label the response multiplier as Hack Break");
  assert(!String(board.innerHTML).includes("骇破伤害 =") && String(board.innerHTML).includes("<span>骇破倍率</span>"), "Hack-break offset formula should rely on the shared multiplier cards without a textual equation");
  assert(String(board.innerHTML).includes("<span>易伤</span>"), "Hack-break response formula should show the vulnerability card");
  assert(String(board.innerHTML).includes("<span>抗性系数</span>") && String(board.innerHTML).includes("<span>最终伤害提升</span>"), "Hack-break response formula should split RES and final damage into separate cards");
  assert(!String(board.innerHTML).includes("抗性/最终"), "Hack-break response formula should not merge RES and final damage into one card");
  const responseFormulaHTML = String(board.innerHTML).slice(String(board.innerHTML).indexOf('id="result-formula"'), String(board.innerHTML).indexOf('class="stage-grid"'));
  assert(!responseFormulaHTML.includes("谐度响应伤害按谐度基础值"), "Harmony-response formula should stop after the equation without a repeated explanatory note");
  assert(!String(board.innerHTML).includes('data-key="harmonyBase"'), "More bonuses/debuffs should not expose raw harmony base input");
  assert(String(board.innerHTML).includes('data-act="offset-cost"'), "Offset-system calculator should expose target Cost selection");
  assert(!String(board.innerHTML).includes('data-act="offset-char-level"'), "Offset-system calculator should not expose player level selection");
  assert(!String(board.innerHTML).includes('data-act="offset-provider"'), "Offset-system calculator should not expose provider selection");
  assert(r.normal > 0, "Rebecca hack response should calculate positive damage");
}

function lynaeCharacterRegressions() {
  resetTeam(["lynae"]);
  const slot = __T.state.slots[0];
  expectEqual(window.WUWA_LANGUAGES.localeData("en-US", "weapons", "spectrum_blaster")?.name, "Spectrum Blaster", "Lynae signature weapon should use its formal English name");
  expectEqual(window.WUWA_LANGUAGES.localeData("en-US", "sonatas", 25)?.name, "Pact of Neonlight Leap", "Lynae sonata should use its formal English name");
  expectEqual(window.WUWA_LANGUAGES.localeData("en-US", "sonatas", 25)?.lead?.echo, "Hyvatia", "Lynae lead echo should use its formal English name");
  expectEqual(slot.weapon, "spectrum_blaster", "Lynae should default to Spectrum Blaster");
  expectEqual(slot.echo.combo, "single5", "Lynae should default to a 5-piece echo set");
  expectEqual(slot.echo.primary, 25, "Lynae should default to Pact of Neonlight Leap");

  slot.toggles[__T.stateChoiceKey("战斗阶段")] = "光学取样";
  let skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("lynae_style_palettes") && !skillIds.has("additive_color"), "Lynae Optical Sampling Stage should hide Kaleidoscopic Parade skills");
  slot.toggles[__T.stateChoiceKey("战斗阶段")] = "绮彩巡游";
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("additive_color") && !skillIds.has("lynae_style_palettes"), "Lynae Kaleidoscopic Parade should hide Optical Sampling Stage skills");

  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·震谐";
  let r = __T.compute();
  let offsetValues = new Set((r.offset.entries || []).map((entry) => entry.optionValue));
  assert(offsetValues.has("response|0|tune_rupture_response_spectral"), "Lynae Tune Rupture mode should expose the Tune Rupture response damage entry");
  assert(![...offsetValues].some((value) => String(value).includes("目标震谐状态")), "Lynae Tune Rupture mode should not expose raw Tune Rupture target states in the offset calculator");
  assert(![...offsetValues].some((value) => String(value).includes("目标集谐状态")), "Lynae Tune Rupture mode should hide Tune Strain target states");
  assert(![...offsetValues].some((value) => String(value).includes("共鸣模态")), "Lynae resonance mode should not appear as an offset-system target state");
  slot.toggles[__T.stateChoiceKey("目标震谐状态")] = "目标震谐·干涉";
  __T.syncOffsetFromStateChoice(0, "目标震谐状态", "目标震谐·干涉");
  expectEqual(__T.state.offsetCalc.key, "response", "Selecting Tune Rupture Interference should sync the offset calculator to the response damage entry");
  expectEqual(__T.state.offsetCalc.skillId, "tune_rupture_response_spectral", "Selecting Tune Rupture Interference should sync Spectral Analysis as the offset entry");
  __T.render();
  assert(String(board.innerHTML).includes("谐度破坏增幅"), "Lynae panel should always show Tune Break Boost");
  assert(!String(board.innerHTML).includes('data-key="breakAmp"'), "Tune Break Boost panel row should not render an echo input");

  slot.skill = "tune_rupture_response_spectral_analysis";
  slot.toggles[__T.stateChoiceKey("目标震谐状态")] = "目标震谐·干涉";
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(skillIds.has("tune_rupture_response_spectral"), "Lynae Tune Rupture response skill should be selectable after target state confirmation");
  disableDefaultConfirmedBuffs([0]);
  r = __T.compute();
  expectEqual(r.damageModel, "harmonyResponse", "Lynae Tune Rupture Response - Spectral Analysis should use the harmony-response formula branch");
  expectEqual(r.breakAmp, 10, "Lynae should have 10 base Tune Break Boost");
  slot.echo.fields.breakAmp = 20;
  r = __T.compute();
  expectEqual(r.breakAmp, 10, "legacy echo fields should not add Tune Break Boost");
  slot.echo.fields.breakAmp = 0;
  r = __T.compute();
  expectEqual(r.breakAmp, 10, "Lynae Tune Break Boost should return to base after clearing echo fields");
  expectEqual(r.normal, r.critHit, "Lynae Tune Rupture Response - Spectral Analysis should not crit");
  expectEqual(r.normal, r.expected, "Lynae Tune Rupture Response - Spectral Analysis expected damage should equal non-crit damage");
  expectEqual(__T.buffStatus(slot, 0, buff(slot, "b_liberation_final")).gated, "需明确作用于谐度响应伤害", "Lynae generic final damage buff should not apply to Tune Rupture Response - Spectral Analysis");
  const baseResponse = r.normal;
  slot.echo.fields.attackPct = 200;
  slot.echo.fields.critDamage = 300;
  slot.echo.fields["elem:spectro"] = 100;
  r = __T.compute();
  expectEqual(r.normal, baseResponse, "Lynae Tune Rupture Response - Spectral Analysis should ignore attack, crit damage, and element bonus");
  slot.toggles.b_visual_break = true;
  r = __T.compute();
  expectEqual(r.breakAmp, 50, "Lynae Basic Attack - Visual Impact buff should add to base Tune Break Boost after confirmation");
  assert(r.normal > baseResponse * 1.36, "Lynae Tune Break Boost buff should increase Tune Rupture Response - Spectral Analysis by the extra 40 points");
  __T.state.offsetCalc = { key: "response", providerIdx: 0, skillId: "tune_rupture_response_spectral", stacks: 3, deepen: 0 };
  __T.state.enemy.finalDmg = 100;
  r = __T.compute();
  expectEqual(r.offset.kind, "response", "Lynae Tune Rupture response should render in the offset-system calculator");
  expectEqual(r.offset.formulaKind, "tuneRupture", "Lynae Tune Rupture response should use the Tune Rupture offset formula kind");
  expectEqual(r.offset.damage, r.expected, "Offset and skill Tune Rupture response should use the same final damage and Tune Break Boost");
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes("震谐倍率"), "Tune Rupture offset formula should label the response multiplier as Tune Rupture");
  assert(!String(board.innerHTML).includes("震谐伤害 =") && String(board.innerHTML).includes("<span>震谐倍率</span>"), "Tune Rupture offset formula should rely on the shared multiplier cards without a textual equation");
  assert(String(board.innerHTML).includes("<span>抗性系数</span>") && String(board.innerHTML).includes("<span>最终伤害提升</span>"), "Tune Rupture response formula should split RES and final damage into separate cards");
  __T.state.offsetCalc = { key: "tuneBreak", providerIdx: 0, skillId: null, stateId: null, stateValue: null, stacks: 3, deepen: 0 };
  r = __T.compute();
  expectEqual(r.offset.kind, "tuneBreak", "Tune Break damage should be selectable in the offset-system calculator");
  assert(r.offset.damage > 0, "Tune Break damage should calculate as an independent offset-system result");
  __T.render();
  assert(!String(board.innerHTML).includes("谐度破坏等级倍率%"), "Tune Break level multiplier should not render as a control field");
  assert(!String(board.innerHTML).includes('data-act="offset-rate"'), "Tune Break level multiplier should not render a manual input");
  assert(!String(board.innerHTML).includes('data-act="offset-deepen"'), "Offset calculator should not render a manual deepen input");
  assert(!String(board.innerHTML).includes('data-act="offset-provider"'), "Offset calculator should not render a provider selector");
  assert(String(board.innerHTML).includes('data-act="offset-cost"'), "Offset calculator should render target Cost selector");
  assert(!String(board.innerHTML).includes('data-act="offset-char-level"'), "Offset calculator should not render player level selector");
  assert(String(board.innerHTML).includes("固定等级参数"), "Tune Break formula should explain the fixed level multiplier in formula details");
  assert(String(board.innerHTML).includes("<span>易伤</span>") && String(board.innerHTML).includes("<span>最终伤害提升</span>") && String(board.innerHTML).includes("<span>固定系数</span>"), "Tune Break formula should expose vulnerability, final damage, and fixed 0.8 as cards");
  assert(!String(board.innerHTML).includes("抗性/固定"), "Tune Break formula should not label fixed 0.8 as a RES factor");

  slot.skill = "visual_impact";
  slot.toggles[__T.stateChoiceKey("共鸣模态")] = "共鸣模态·集谐";
  r = __T.compute();
  offsetValues = new Set((r.offset.entries || []).map((entry) => entry.optionValue));
  const lynaeStrainState = stateDefFor(window.WUWA.chars.lynae, "目标集谐状态");
  const lynaeStrainInterfered = stateOptionValueFor(window.WUWA.chars.lynae, "目标集谐·干涉");
  const lynaeStrainOffset = stateOptionValueFor(window.WUWA.chars.lynae, "目标集谐·偏移");
  assert(offsetValues.has(`state|0|${lynaeStrainState.id}|${lynaeStrainInterfered}`), "Lynae Tune Strain mode should expose Tune Strain Interfered as the offset gain entry");
  assert(!offsetValues.has(`state|0|${lynaeStrainState.id}|${lynaeStrainOffset}`), "Lynae Tune Strain mode should not expose raw Tune Strain Offset in the offset calculator");
  assert(![...offsetValues].some((value) => String(value).includes("目标震谐状态")), "Lynae Tune Strain mode should hide Tune Rupture target states");
  assert(![...offsetValues].some((value) => String(value).includes("共鸣模态")), "Lynae resonance mode entries should stay out of the offset-system dropdown");
  skillIds = new Set(__T.availableSkills(slot).map((s) => s.id));
  assert(!skillIds.has("tune_rupture_response_spectral"), "Lynae Tune Strain mode should hide Tune Rupture response skill");
  slot.toggles[__T.stateChoiceKey(lynaeStrainState.id)] = lynaeStrainInterfered;
  const strainBuff = buff(slot, "b_tune_strain_response");
  slot.toggles[`stk_${strainBuff.stackGroup}`] = 0;
  slot.toggles.b_tune_strain_response = false;
  __T.state.offsetCalc = { key: "state", providerIdx: 0, skillId: null, stateId: lynaeStrainState.id, stateValue: lynaeStrainInterfered, stacks: 0, deepen: 0 };
  const noInterferenceDamage = __T.compute().expected;
  __T.state.offsetCalc.stacks = 3;
  r = __T.compute();
  expectEqual(r.offset.kind, "state", "Tune Strain Interfered should render as an offset-system state entry");
  expectEqual(r.offset.formulaKind, "coherenceInterference", "Tune Strain Interfered should use the coherence-interference formula kind");
  assert(r.offset.valid && r.offset.status === "已确认", "Confirmed Tune Strain Interfered state should be reflected in the offset-system calculator");
  expectEqual(r.offset.finalDmgGain, 12, "Lynae alone should cap Interfered at two stacks before scaling by Tune Break Boost");
  expectEqual(r.rawTotals.finalDmg, 12, "Tune Strain Interfered should enter the main formula through its owner's Buff");
  assert(r.expected > noInterferenceDamage, "Increasing Tune Strain Interfered stacks should increase the main selected damage");
  slot.toggles[`stk_${strainBuff.stackGroup}`] = 3;
  slot.toggles.b_tune_strain_response = true;
  slot.toggles.b_liberation_final = false;
  slot.toggles.w_e2 = false;
  r = __T.compute();
  assert(__T.buffStatus(slot, 0, strainBuff).applies, "Lynae Tune Strain - Interfered final damage buff should apply after target state confirmation");
  assert(__T.buffFormulaText(slot, strainBuff, 0).includes("+12%"), "Lynae Tune Strain - Interfered should scale two capped stacks from active Tune Break Boost");
  expectEqual(r.totals.finalDmg, 12, "Offset-system Tune Strain final damage should not double count the legacy buff card value");
  __T.render();
  const strainHtml = String(board.innerHTML);
  const strainFormulaHTML = strainHtml.slice(strainHtml.indexOf('id="result-formula"'), strainHtml.indexOf('class="stage-grid"'));
  assert(!strainFormulaHTML.includes("最终伤害提升 =") && strainFormulaHTML.includes("<span>层数</span>") && strainFormulaHTML.includes("<span>谐度增幅</span>") && strainFormulaHTML.includes("<span>最终提升</span>"), "Tune Strain Interfered should expose its inputs through shared cards without a textual equation");

  resetTeam(["luukherssen", "lynae", "rebecca"]);
  const output = __T.state.slots[0];
  const support = __T.state.slots[1];
  support.toggles.b_visual_break = true;
  __T.state.slots[2].toggles.b_hack_break_amp = true;
  const p5Base = buff(support, "son_25_pact_of_neonlight_leap_atk_base");
  const p5Dynamic = buff(support, "son_25_pact_of_neonlight_leap_atk_break_amp");
  support.toggles[p5Base.id] = true;
  support.toggles[p5Dynamic.id] = false;
  let withoutDynamic = __T.compute();
  support.toggles[p5Dynamic.id] = true;
  let withDynamic = __T.compute();
  assert(__T.buffStatus(support, 1, p5Dynamic).applies, "Pact of Neonlight Leap 5pc dynamic attack buff should apply from support after confirmation");
  expectEqual(__T.buffFormulaText(support, p5Dynamic, 1), "+15%（上限15%）", "Pact of Neonlight Leap 5pc dynamic attack should scale from output breakAmp and cap at 15%");
  expectEqual(Math.round((withDynamic.rawTotals.attackPercent - withoutDynamic.rawTotals.attackPercent) * 100) / 100, 15, "Pact of Neonlight Leap 5pc dynamic attack should add 15 attack percent to the output");
}

function hiyukiCharacterRegressions() {
  resetTeam(["hiyuki"]);
  const slot = __T.state.slots[0];
  const c = window.WUWA.chars.hiyuki;
  const attachmentEvents = (c.skills || []).flatMap((sk) => sk.triggerEvents || []).filter((event) => event === "applyGlacioChafe");
  assert(!attachmentEvents.length, "Hiyuki Glacio Chafe attachment should not be modeled as a current-hit trigger event");

  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 10, deepen: 0 };
  __T.setBuffToggle(slot, 0, "b_snow_rust_cd", true);
  const snowRust = buff(slot, "b_snow_rust_cd");
  slot.toggles[`stk_${snowRust.stackGroup}`] = 2;
  let r = __T.compute();
  expectEqual(Math.round(r.effect.extraRate * 100) / 100, 102, "Hiyuki Snow Rust 2 stacks should add 102% extra Glacio Bite rate");

  slot.seq = 3;
  r = __T.compute();
  expectEqual(Math.round(r.effect.extraRate * 100) / 100, 590, "Hiyuki S3 should increase the extra Glacio Bite rate by 488%");

  slot.toggles[`stk_${snowRust.stackGroup}`] = 3;
  slot.seq = 5;
  const beforeS6 = __T.compute().effect.damage;
  slot.seq = 6;
  r = __T.compute();
  expectEqual(r.effect.finalDmg, 25, "Hiyuki S6 Snow Rust 3 stacks should add 25% effect final damage");
  assert(r.effect.damage > beforeS6 * 1.24, "Hiyuki S6 effect final damage should increase Glacio Bite damage");

  const frostWeapon = buff(slot, "w_e3");
  assert(frostWeapon.effect === "frost", "Hiyuki signature weapon effect damage deepen should target Frost effect damage");
  let st = __T.buffStatus(slot, 0, frostWeapon);
  assert(st.precondition && !st.gated && !st.applies, "Hiyuki signature effect deepen should start unchecked");
  __T.setBuffToggle(slot, 0, frostWeapon.id, true);
  r = __T.compute();
  assert(r.effect.buffDeepen >= 80, "Confirmed Hiyuki signature effect deepen should feed the Frost effect calculation");

  resetTeam(["hiyuki"]);
  const snowCrit = buff(__T.state.slots[0], "son_30_wishes_of_quiet_snowfall_crit");
  st = __T.buffStatus(__T.state.slots[0], 0, snowCrit);
  assert(st.precondition && !st.applies, "Wishes of Quiet Snowfall crit should start unchecked");
  __T.setBuffToggle(__T.state.slots[0], 0, snowCrit.id, true);
  assert(__T.buffStatus(__T.state.slots[0], 0, snowCrit).applies, "Wishes of Quiet Snowfall crit should apply after confirmation");
}

function newCharacterWeaponRegressions() {
  resetTeam(["aemeath"]);
  let slot = __T.state.slots[0];
  slot.skill = "lib_overdrive";
  let defIgnore = buff(slot, "w_e1");
  let resIgnore = buff(slot, "w_e2");
  assert(defIgnore && defIgnore.zone === "defIgnore" && defIgnore.value === 32 && defIgnore.damageType === "resonanceLiberation", "Aemeath signature weapon should include Liberation defense ignore");
  assert(resIgnore && resIgnore.zone === "resShred" && resIgnore.value === 10 && resIgnore.element === "fusion", "Aemeath signature weapon should include Fusion resistance ignore");
  let st = __T.buffStatus(slot, 0, defIgnore);
  assert(st.precondition && !st.applies, "Aemeath signature post-offset defense ignore should start unchecked");
  __T.setBuffToggle(slot, 0, defIgnore.id, true);
  __T.setBuffToggle(slot, 0, resIgnore.id, true);
  let r = __T.compute();
  expectEqual(r.rawTotals.defIgnore, 32, "Confirmed Aemeath signature weapon should feed defense ignore");
  expectEqual(r.rawTotals.resShred, 10, "Confirmed Aemeath signature weapon should feed Fusion resistance ignore");
  __T.state.showTargetExtras = true;
  __T.render();
  let html = String(board.innerHTML);
  assert((html.match(/data-act="target-resistance"/g) || []).length === 6, "expanded target controls should show the complete six-resistance array");
  assert(/data-key="resShred"[^>]*data-auto="10"[^>]*value="10"/.test(html), "resistance shred input should display active resistance shred as the total");
  assert(/data-key="defIgnore"[^>]*data-auto="32"[^>]*value="32"/.test(html), "defense ignore field should appear when an active buff provides defense ignore");
  assert(!html.includes('data-key="charLevel"'), "target controls should not expose player level input");
  assert(html.indexOf('data-act="target-level"') < html.indexOf('data-act="target-resistance"'), "enemy level should render before the six resistance overrides");
  assert(html.indexOf('data-act="target-resistance"') < html.indexOf('data-key="resShred"'), "automatic target values should render before other target modifiers");
  assert(html.includes("属性减抗%"), "resistance shred field should use attribute shred wording");
  assert(html.includes('data-act="target-extra-toggle"'), "folded target extra controls should keep an expansion control");
  assert(html.includes('class="effect-controls formula-target-fields formula-target-modifiers"') && !html.includes("--metric-extra-columns"), "expanded target modifiers should use the compact formula toolbar");
  assert(html.includes(`抗${r.target.resistance}% + 减抗10%`), "resistance factor card should display derived target resistance and total shred sources");
  assert(!html.includes(`抗${r.target.resistance}% + 减抗10% =`), "resistance factor card should not repeat the effective resistance after an equals sign");

  resetTeam(["lucilla"]);
  slot = __T.state.slots[0];
  slot.skill = "letting_go_frost";
  const glacio = buff(slot, "w_e2");
  assert(glacio && glacio.zone === "damageBonus" && glacio.value === 30 && glacio.element === "glacio", "Lucilla signature weapon should include post-Frost Glacio damage bonus");
  st = __T.buffStatus(slot, 0, glacio);
  assert(st.precondition && !st.applies, "Lucilla signature post-Frost Glacio bonus should start unchecked");
  const disabledGlacio = __T.compute().rawTotals.damageBonus;
  __T.setBuffToggle(slot, 0, glacio.id, true);
  r = __T.compute();
  expectEqual(r.rawTotals.damageBonus - disabledGlacio, 30, "Confirmed Lucilla signature weapon should add its Glacio damage bonus");
}

function modernEchoDefaultRegressions() {
  const expected = [
    ["phrolova", "split32", 19, 6, "19:nightmare_hecate"],
    ["galbrena", "split32", 22, 2, "22:corrosaurus"],
    ["qiuyuan", "split32", 21, 4, "21:reminiscence_fenrico"],
    ["augusta", "split32", 20, 3, null],
    ["iuno", "split32", 20, 4, null],
    ["chisa", "split32", 23, 6, null],
    ["cartethyia", "single5", 17, null, null],
    ["mornye", "single5", 33, null, "33:reactor_husk"],
    ["sigrika", "single5", 29, null, "29:nameless_explorer"],
  ];
  expected.forEach(([id, combo, primary, secondary, lead]) => {
    const e = window.WUWA_EQUIPMENT.defaultEchoForChar(window.WUWA.chars[id]);
    expectEqual(e.combo, combo, `${id} default echo combo`);
    expectEqual(e.primary, primary, `${id} default primary echo set`);
    expectEqual(e.secondary, secondary, `${id} default secondary echo set`);
    if (lead) expectEqual(e.lead, lead, `${id} default lead echo`);
  });
}

function v36EquipmentRegressions() {
  const glintOfClouds = weapons.find((weapon) => weapon.id === "glint_of_clouds");
  assert(glintOfClouds?.betaVersion == null, "Glint of Clouds should be stable v3.6 data");
  assert(glintOfClouds.attack90 === "500" && glintOfClouds.secondaryStat === "critRate" && glintOfClouds.secondary90 === "36.00%", "Glint of Clouds should use its official level-90 panel");
  const cloudAero = glintOfClouds.effects.find((effect) => effect.id === "e1");
  const cloudIgnore = glintOfClouds.effects.find((effect) => effect.id === "e2");
  assert(cloudAero.value === 56 && cloudAero.maxStacks === 5 && cloudAero.defaultStacks === 0 && !cloudAero.triggerEvents && cloudAero.duration === 2 && cloudAero.durationAtMaxStacks === 30, "Glint of Clouds should use its official manually confirmed five-stack Aero window and 30-second max-stack duration");
  assert(cloudIgnore.value === 10 && cloudIgnore.requiresBuffStacks?.id === "e1" && cloudIgnore.requiresBuffStacks?.stacks === 5, "Glint of Clouds should unlock 10% Aero DEF Ignore at five stacks");

  const thousandfold = weapons.find((weapon) => weapon.id === "thousandfold_deliverance");
  assert(thousandfold?.betaVersion == null, "Thousandfold Deliverance should be stable v3.6 data");
  assert(thousandfold.attack90 === "412" && thousandfold.secondaryStat === "hpPercent" && thousandfold.secondary90 === "72.23%", "Thousandfold Deliverance should use its official level-90 panel");
  const naturesOrder = thousandfold.effects.find((effect) => effect.id === "e1");
  const naturesOrderHeavyCrit = thousandfold.effects.find((effect) => effect.id === "e2");
  const cradleOfLife = thousandfold.effects.find((effect) => effect.id === "e3");
  assert(naturesOrder.zone === "critDamage" && naturesOrder.value === 24 && naturesOrder.maxStacks === 6 && naturesOrder.defaultStacks === 0 && naturesOrder.defaultActive === false && naturesOrder.triggerEvents?.includes("introEntry"), "Thousandfold Deliverance should grant 4% Crit. DMG per manually confirmed Nature's Order stack");
  assert(naturesOrderHeavyCrit.zone === "critRate" && naturesOrderHeavyCrit.value === 12 && naturesOrderHeavyCrit.damageType === "heavy" && naturesOrderHeavyCrit.requiresBuffStacks?.id === "e1" && naturesOrderHeavyCrit.requiresBuffStacks?.stacks === 6, "Thousandfold Deliverance should grant 12% Heavy Attack Crit. Rate at six Nature's Order stacks");
  assert(cradleOfLife.value === 30 && cradleOfLife.maxStacks === 2 && cradleOfLife.defaultStacks === 0 && cradleOfLife.defaultActive === false && cradleOfLife.damageType === "heavy", "Thousandfold Deliverance should consume up to two independently tracked Cradle of Life stacks for 30% Heavy DEF Ignore");

  const weaponNames = {
    "zh-CN": ["云琅", "千般渡", "迅刀", "长刃"],
    "en-US": ["Glint of Clouds", "Thousandfold Deliverance", "Sword", "Broadblade"],
    "ko": ["옥빛 구름", "수많은 인도", "직검", "대검"],
    "ja-JP": ["雲琅", "幾千の導き", "迅刀", "長刃"],
  };
  Object.entries(weaponNames).forEach(([locale, [cloudName, thousandfoldName, cloudType, thousandfoldType]]) => {
    const cloudLocale = window.WUWA_LANGUAGES.localeData(locale, "weapons", "glint_of_clouds");
    const thousandfoldLocale = window.WUWA_LANGUAGES.localeData(locale, "weapons", "thousandfold_deliverance");
    assert(cloudLocale?.name === cloudName && cloudLocale.typeName === cloudType, `${locale} Glint of Clouds should use formal localized metadata`);
    assert(thousandfoldLocale?.name === thousandfoldName && thousandfoldLocale.typeName === thousandfoldType, `${locale} Thousandfold Deliverance should use formal localized metadata`);
  });

  const heart = findSonata(360234);
  const lamp = findSonata(360235);
  assert(heart?.betaVersion == null && heart.fetterGroupId === 34 && heart.icon === "assets/icons/sonatas/heart_of_evils_purge.webp", "Heart of Evil's Purge should be stable v3.6 data with a local icon");
  assert(lamp?.betaVersion == null && lamp.fetterGroupId === 35 && lamp.icon === "assets/icons/sonatas/lamp_of_nether_road.webp", "Lamp of Nether Road should be stable v3.6 data with a local icon");
  const calamity = [].concat(heart.leads || []).find((lead) => lead.id === "calamity_effigy");
  assert(calamity?.betaVersion == null && calamity.cost === 4, "Calamity Effigy should be stable v3.6 lead Echo data");
  assert(calamity.buffs?.[0]?.value === 10 && calamity.buffs?.[1]?.value === 10 && calamity.buffs?.[1]?.defaultActive === false && !calamity.buffs?.[1]?.triggerEvents && calamity.buffs?.[1]?.duration === 15, "Calamity Effigy should grant 10% main-slot Aero and a manually confirmed 15-second 10% post-Shifting bonus");
  const echoNames = {
    "zh-CN": "天傀劫煞",
    "en-US": "Calamity Effigy",
    "ko": "하늘의 기관 인형 · 겁살",
    "ja-JP": "天傀劫殺",
  };
  Object.entries(echoNames).forEach(([locale, name]) => {
    const localized = window.WUWA_LANGUAGES.localeData(locale, "sonatas", 360234);
    assert(localized?.leads?.[0]?.echo === name, `${locale} Calamity Effigy should use its formal localized name`);
  });

  resetTeam(["yangyang"]);
  let slot = __T.state.slots[0];
  slot.weapon = "glint_of_clouds";
  slot.skill = "heavy";
  let aeroBuff = buff(slot, "w_e1");
  let ignoreBuff = buff(slot, "w_e2");
  assert(__T.buffStatus(slot, 0, aeroBuff).precondition && !__T.buffStatus(slot, 0, aeroBuff).applies, "Glint of Clouds Shifting bonus should start unchecked");
  expectEqual(__T.buffStackCount(slot, aeroBuff, 0), 0, "Glint of Clouds should preserve its zero-stack default");
  const cloudBaseline = __T.compute();
  __T.setBuffToggle(slot, 0, aeroBuff.id, true);
  slot.toggles.stk_w_e1 = 5;
  const cloudMax = __T.compute();
  expectEqual(cloudMax.rawTotals.damageBonus - cloudBaseline.rawTotals.damageBonus, 56, "Glint of Clouds five stacks should add 56% Aero DMG Bonus");
  expectEqual(cloudMax.rawTotals.defIgnore - cloudBaseline.rawTotals.defIgnore, 10, "Glint of Clouds five stacks should unlock 10% Aero DEF Ignore");
  assert(__T.buffStatus(slot, 0, ignoreBuff).applies, "Glint of Clouds DEF Ignore should follow the confirmed five-stack Aero bonus");
  __T.render();
  assert(String(board.innerHTML).includes("持续 2 秒 · 满层 30 秒"), "Glint of Clouds should display its normal and max-stack durations");

  resetTeam(["encore"]);
  slot = __T.state.slots[0];
  slot.weapon = "thousandfold_deliverance";
  slot.resources.mayhem = 0;
  slot.skill = "heavy";
  assert(__T.resolvedSkill(slot)?.damageType === "heavy", `Thousandfold Deliverance regression should select Heavy Attack, got ${__T.resolvedSkill(slot)?.id}/${__T.resolvedSkill(slot)?.damageType}`);
  const natureBuff = buff(slot, "w_e1");
  const natureHeavyCrit = buff(slot, "w_e2");
  const cradleBuff = buff(slot, "w_e3");
  assert(!__T.buffStatus(slot, 0, natureBuff).applies && !__T.buffStatus(slot, 0, natureHeavyCrit).applies && !__T.buffStatus(slot, 0, cradleBuff).applies, "Thousandfold Deliverance conditional stacks should start unchecked");
  expectEqual(__T.buffStackCount(slot, natureBuff, 0), 0, "Nature's Order should preserve its zero-stack default");
  expectEqual(__T.buffStackCount(slot, cradleBuff, 0), 0, "Cradle of Life should preserve its zero-stack default");
  const thousandfoldBaseline = __T.compute();
  __T.setBuffToggle(slot, 0, natureBuff.id, true);
  slot.toggles.stk_w_e1 = 1;
  const natureOne = __T.compute();
  expectEqual(natureOne.rawTotals.critDamage - thousandfoldBaseline.rawTotals.critDamage, 4, "One Nature's Order stack should add 4% Crit. DMG");
  expectEqual(natureOne.rawTotals.critRate - thousandfoldBaseline.rawTotals.critRate, 0, "One Nature's Order stack should not grant Heavy Attack Crit. Rate");
  expectEqual(natureOne.rawTotals.defIgnore - thousandfoldBaseline.rawTotals.defIgnore, 0, "Nature's Order should not imply unconsumed Cradle of Life stacks");
  assert(__T.buffStatus(slot, 0, cradleBuff).precondition && !__T.buffStatus(slot, 0, cradleBuff).applies, "Cradle of Life should remain independently confirmable after Nature's Order is active");
  __T.setBuffToggle(slot, 0, cradleBuff.id, true);
  slot.toggles.stk_w_e3 = 1;
  expectEqual(__T.compute().rawTotals.defIgnore - thousandfoldBaseline.rawTotals.defIgnore, 15, "One confirmed Cradle of Life stack should add 15% Heavy Attack DEF Ignore");
  slot.toggles.stk_w_e1 = 6;
  slot.toggles.stk_w_e3 = 2;
  const natureMax = __T.compute();
  expectEqual(natureMax.rawTotals.critDamage - thousandfoldBaseline.rawTotals.critDamage, 24, "Six Nature's Order stacks should add 24% Crit. DMG");
  expectEqual(natureMax.rawTotals.critRate - thousandfoldBaseline.rawTotals.critRate, 12, "Six Nature's Order stacks should add 12% Heavy Attack Crit. Rate");
  assert(__T.buffStatus(slot, 0, natureHeavyCrit).applies, "Thousandfold Deliverance Heavy Attack Crit. Rate should follow six confirmed Nature's Order stacks");
  assert(__T.buffStatus(slot, 0, cradleBuff).applies, "Cradle of Life should apply after its own stack window is confirmed");
  expectEqual(__T.buffStackCount(slot, cradleBuff, 0), 2, "Cradle of Life should use two confirmed stacks");
  expectEqual(natureMax.rawTotals.defIgnore - thousandfoldBaseline.rawTotals.defIgnore, 30, "Two Cradle of Life stacks should add 30% Heavy Attack DEF Ignore");
  __T.render();
  expectEqual((String(board.innerHTML).match(/data-stack-key="stk_w_e1"/g) || []).length, 1, "Nature's Order should render one stack input");
  expectEqual((String(board.innerHTML).match(/data-stack-key="stk_w_e3"/g) || []).length, 1, "Cradle of Life should render its own stack input");

  slot.echo.combo = "single5";
  slot.echo.primary = 360235;
  const lampCrit = buff(slot, "son_360235_lamp_of_nether_road_crit");
  const lampFusion = buff(slot, "son_360235_lamp_of_nether_road_fusion");
  assert(__T.buffStatus(slot, 0, lampCrit).precondition && !__T.buffStatus(slot, 0, lampCrit).applies, "Lamp of Nether Road shield stacks should start unchecked");
  expectEqual(__T.buffStackCount(slot, lampCrit, 0), 0, "Lamp of Nether Road should preserve its zero-stack default");
  __T.setBuffToggle(slot, 0, lampCrit.id, true);
  slot.toggles.stk_lamp_of_nether_road = 4;
  expectEqual(__T.buffFormulaText(slot, lampCrit, 0), "+20%", "Lamp of Nether Road should grant 20% Crit. Rate at four stacks");
  assert(__T.buffStatus(slot, 0, lampFusion).applies, "Lamp of Nether Road should unlock 15% Fusion DMG Bonus at four stacks");
}

function v36QingxiaoRegressions() {
  const c = window.WUWA.chars.qingxiao;
  assert(c?.debut === 3.6 && c.betaVersion == null, "Qingxiao should be stable v3.6 data");
  assert(c.element === "aero" && c.weaponType === 2 && c.signatureWeaponId === "glint_of_clouds", "Qingxiao should use Aero, Sword, and Glint of Clouds");
  assert(c.base.hp === 10300 && c.base.attack === 462 && c.base.defense === 1112 && c.base.breakAmp === 10, "Qingxiao should use the official level-90 panel and 10% base Tune Break Boost");
  assert(c.base.tree.attackPct === 12 && c.base.tree.critDamage === 16, "Qingxiao should total the official ATK and Crit. DMG stat nodes");
  assert(c.portrait === "assets/icons/characters/qingxiao.webp" && fs.existsSync(path.join(root, c.portrait)), "Qingxiao should use the local official character icon");

  const gatheredMind = c.resources.find((resource) => resource.id === "gathered_mind");
  const worldInChorus = c.resources.find((resource) => resource.id === "world_in_chorus");
  const exorcisingSeal = c.resources.find((resource) => resource.id === "exorcising_seal");
  assert(gatheredMind?.max === 15 && gatheredMind.maxBySeq?.[0]?.seq === 2 && gatheredMind.maxBySeq?.[0]?.max === 25, "Qingxiao Gathered Mind should rise from 15 to 25 at Sequence 2");
  assert(worldInChorus?.max === 25 && worldInChorus.defaultValue === 0, "Qingxiao World in Chorus should cap at 25 and start at zero");
  assert(exorcisingSeal?.max === 25 && exorcisingSeal.defaultValue === "max", "Qingxiao Exorcising Seal should cap and default to 25");

  assert(c.skills.length === 22 && !(c.skills || []).some((item) => item.id === "sword_glide"), "Qingxiao should expose only the 22 official damage entries and omit the non-damaging Sword Glide movement action");
  assert(skill(c, "heavy").multiplier === 438.41 && skill(c, "heavy").requiresAllResourcesAtLeast?.length === 2, "Qingxiao Stringblade Heavy should use its official multiplier and require full Qin Heart plus Sword Cadence");
  assert(skill(c, "forte_heavy").multiplier === 695.9 && skill(c, "forte_heavy").requiresResourceFull === "heart_sword_intent", "Qingxiao Heaven's Reckoning should use its official multiplier and require full Heart Sword Intent");
  assert(skill(c, "lib").multiplier === 1670.11 && skill(c, "lib").formula === "33.41% × 10 + 1336.01%" && skill(c, "outro").multiplier === 800 && skill(c, "outro").fixedLevel === true, "Qingxiao Liberation and fixed-level direct-damage Outro should use official values");
  assert(skill(c, "c1_juque").seq === 1 && skill(c, "c1_juque").multiplier === 400 && skill(c, "c1_juque").triggeredDamage === true && skill(c, "c1_juque").fixedLevel === true, "Qingxiao Sequence 1 Juque Perdition should be a separately settleable fixed 400% action");
  assert(c.buffs.find((item) => item.id === "b_ephemeral_unready_mult")?.zone === "skillMultBonus" && c.buffs.find((item) => item.id === "b_heavens_clarity_mult")?.zone === "skillMultBonus", "Qingxiao Forte DMG Multiplier increases should use the multiplicative skill zone");
  const worldInChorusBuff = c.chain[2]?.buffs?.find((item) => item.id === "k3_world_in_chorus_mult");
  assert(worldInChorusBuff?.zone === "skillMultBonus" && worldInChorusBuff.value === 75 && worldInChorusBuff.maxStacks === 25 && worldInChorusBuff.stackResource === "world_in_chorus", "Qingxiao World in Chorus should grant 3% skill multiplier increase per resource stack");
  assert(!c.skillEvents?.length, "Qingxiao post-hit Tune Strain - Shifting application must not make the current damage inherit post-hit buffs");
  assert(!(c.skills || []).some((item) => item.targetEvents), "Qingxiao should not store unconsumed post-damage target events");

  const localizedNames = {
    "zh-CN": "清宵",
    "en-US": "Qingxiao",
    "ko": "청초",
    "ja-JP": "清宵",
  };
  Object.entries(localizedNames).forEach(([locale, name]) => {
    const localized = window.WUWA_LANGUAGES.localeData(locale, "chars", "qingxiao");
    assert(localized?.name === name && localized.skills?.length === c.skills.length && localized.chain?.length === 6, `${locale} Qingxiao text should cover every skill and sequence`);
  });

  const echo = window.WUWA_EQUIPMENT.defaultEchoForChar(c);
  assert(echo.combo === "single5" && echo.primary === 360234 && echo.lead === "360234:calamity_effigy", "Qingxiao should default to Heart of Evil's Purge with Calamity Effigy");

  resetTeam(["qingxiao"]);
  let slot = __T.state.slots[0];
  assert(slot.weapon === "glint_of_clouds" && __T.resolvedSkill(slot)?.id === "forte_heavy", "Qingxiao should default to Glint of Clouds and Heaven's Reckoning");
  let ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("ephemeral_na1") && ids.has("forte_heavy") && !ids.has("na1") && !ids.has("heavy"), "Qingxiao Ephemeral Transcendence should expose only its form-specific attacks");
  slot.toggles[__T.stateChoiceKey("combat_form")] = "normal_form";
  ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("na1") && ids.has("heavy") && !ids.has("ephemeral_na1") && !ids.has("forte_heavy"), "Qingxiao normal form should expose only its normal attacks");
  slot.skill = "heavy";
  slot.resources.qin_heart = 99;
  assert(__T.compute().resourceBlocked, "Qingxiao Stringblade Heavy should be blocked below full Qin Heart");
  slot.resources.qin_heart = 100;
  slot.resources.sword_cadence = 99;
  assert(__T.compute().resourceBlocked, "Qingxiao Stringblade Heavy should be blocked below full Sword Cadence");
  slot.resources.sword_cadence = 100;
  assert(!__T.compute().resourceBlocked, "Qingxiao Stringblade Heavy should unlock when both resources are full");

  slot.toggles[__T.stateChoiceKey("combat_form")] = "ephemeral_transcendence";
  slot.skill = "ephemeral_na1";
  const unreadyMultiplier = buff(slot, "b_ephemeral_unready_mult");
  slot.resources.heart_sword_intent = 99;
  assert(__T.buffStatus(slot, 0, unreadyMultiplier).applies, "Qingxiao Ephemeral attacks should gain their pre-unlock multiplier below full Heart Sword Intent");
  let multiplierResult = __T.compute();
  expectEqual(multiplierResult.panel.baseMult, 89.79, "Qingxiao Ephemeral Stage 1 base multiplier should remain unchanged by a multiplier increase");
  expectEqual(multiplierResult.rawTotals.skillMultBonus, 100, "Qingxiao pre-unlock multiplier should enter the 100% multiplicative skill zone");
  expectEqual(Math.round(multiplierResult.panel.skillMult * 10000) / 10000, 1.7958, "Qingxiao Ephemeral Stage 1 should double to 179.58%");
  slot.resources.heart_sword_intent = 100;
  assert(__T.buffStatus(slot, 0, unreadyMultiplier).gated && !__T.buffStatus(slot, 0, unreadyMultiplier).applies, "Qingxiao pre-unlock multiplier should stop at full Heart Sword Intent");
  expectEqual(__T.compute().panel.baseMult, 89.79, "Qingxiao Ephemeral Stage 1 should keep only its base multiplier after Heaven's Reckoning unlocks");

  slot.skill = "forte_heavy";
  const clarityMultiplier = buff(slot, "b_heavens_clarity_mult");
  assert(__T.buffStatus(slot, 0, clarityMultiplier).precondition && !__T.buffStatus(slot, 0, clarityMultiplier).applies, "Qingxiao Heaven's Clarity multiplier should start unchecked");
  __T.setBuffToggle(slot, 0, clarityMultiplier.id, true);
  multiplierResult = __T.compute();
  expectEqual(multiplierResult.panel.baseMult, 695.9, "Heaven's Clarity should not add flat multiplier points");
  expectEqual(multiplierResult.rawTotals.skillMultBonus, 100, "Heaven's Clarity should grant 100% skill multiplier increase");
  expectEqual(Math.round(multiplierResult.panel.skillMult * 1000) / 1000, 13.918, "Heaven's Clarity should double Heaven's Reckoning to 1391.8%");
  const cloudAero = buff(slot, "w_e1");
  const heartCrit = buff(slot, "son_360234_heart_of_evils_purge_crit_damage");
  const heartAero = buff(slot, "son_360234_heart_of_evils_purge_aero_bonus");
  const calamityAero = __T.slotBuffs(slot).find((item) => item.id.includes("se_calamity_effigy_shifting_aero"));
  assert(calamityAero, "Qingxiao should mount Calamity Effigy's Shifting bonus");
  assert(__T.buffStatus(slot, 0, cloudAero).precondition && !__T.buffStatus(slot, 0, cloudAero).applies, "Glint of Clouds should remain a manually confirmed post-hit window");
  assert(__T.buffStatus(slot, 0, heartCrit).precondition && !__T.buffStatus(slot, 0, heartCrit).applies && __T.buffStatus(slot, 0, heartAero).precondition && !__T.buffStatus(slot, 0, heartAero).applies, "Heart of Evil's Purge should remain a post-hit window");
  assert(__T.buffStatus(slot, 0, calamityAero).precondition && !__T.buffStatus(slot, 0, calamityAero).applies, "Calamity Effigy's Shifting bonus should remain a post-hit window");

  slot.toggles[__T.stateChoiceKey("target_mindlock")] = "target_has_mindlock";
  const mindlockBase = buff(slot, "b_mindlock_base");
  const mindlockFirstSeven = buff(slot, "b_mindlock_first_seven");
  assert(__T.buffStatus(slot, 0, mindlockBase).applies && __T.buffStatus(slot, 0, mindlockFirstSeven).applies, "Qingxiao Mindlock amplification should follow the explicitly selected target state");
  expectEqual(__T.buffStackCount(slot, mindlockBase, 0), 0, "Qingxiao Mindlock should preserve its zero-stack default");
  slot.toggles.stk_mindlock = 7;
  expectEqual(__T.compute().rawTotals.amplify, 49, "Qingxiao first seven Mindlock stacks should amplify specified damage by 49%");
  slot.toggles.stk_mindlock = 15;
  expectEqual(__T.compute().rawTotals.amplify, 65, "Qingxiao fifteen Mindlock stacks should amplify specified damage by 65%");
  slot.seq = 2;
  slot.toggles.stk_mindlock = 25;
  expectEqual(__T.compute().rawTotals.amplify, 85, "Qingxiao Sequence 2 should support 25 Mindlock stacks for 85% amplification");
  __T.render();
  expectEqual((String(board.innerHTML).match(/data-stack-key="stk_mindlock"/g) || []).length, 1, "Shared Mindlock effects should render one stack input");

  resetTeam(["qingxiao", "mornye", "lynae"]);
  slot = __T.state.slots[0];
  slot.skill = "forte_heavy";
  slot.toggles[__T.stateChoiceKey("target_tune_strain")] = "target_tune_interfered";
  __T.state.offsetCalc = {
    key: "state",
    providerIdx: 0,
    skillId: null,
    stateId: "target_tune_strain",
    stateValue: "target_tune_interfered",
    stacks: 4,
    deepen: 0,
  };
  const tuneResponse = buff(slot, "b_tune_response");
  slot.toggles.stk_tune_interference = 4;
  assert(__T.buffStatus(slot, 0, tuneResponse).applies, "Qingxiao Interfered response should follow the explicitly selected target state");
  let responseResult = __T.compute();
  expectEqual(responseResult.offset.stackCap, 4, "Qingxiao, Mornye, and Lynae should each add one to the base one-stack Interfered cap");
  expectEqual(responseResult.offset.finalDmgGain, 4.8, "Qingxiao four-stack Interfered response should convert 10% Tune Break Boost into 4.8% Final DMG");
  expectEqual(Math.round(responseResult.rawTotals.finalDmg * 100) / 100, 4.8, "Qingxiao four-stack response Buff card should show 4.8% Final DMG");
  expectEqual(Math.round(responseResult.totals.finalDmg * 100) / 100, 4.8, "Qingxiao Interfered response should feed the main damage formula exactly once");
  __T.state.offsetCalc.stacks = 9;
  expectEqual(__T.compute().offset.stacks, 4, "Qingxiao Interfered response should clamp manual input to its four-stack cap");
  __T.state.offsetCalc.stacks = 4;
  __T.state.resultMode = "offset";
  __T.render();
  assert(String(board.innerHTML).includes('data-act="offset-stacks"') && String(board.innerHTML).includes('max="4"'), "Qingxiao Interfered stack input should expose its four-stack cap");
  __T.state.resultMode = "skill";
  slot.seq = 3;
  slot.resources.world_in_chorus = 25;
  multiplierResult = __T.compute();
  expectEqual(multiplierResult.panel.baseMult, 695.9, "World in Chorus should not add flat multiplier points");
  expectEqual(multiplierResult.rawTotals.skillMultBonus, 75, "Qingxiao Sequence 3 should grant 75% skill multiplier increase from 25 World in Chorus stacks");
  expectEqual(Math.round(multiplierResult.panel.skillMult * 100000) / 100000, 12.17825, "Qingxiao Sequence 3 should multiply Heaven's Reckoning by 1.75");
  slot.seq = 6;
  responseResult = __T.compute();
  expectEqual(responseResult.offset.perStackRate, 0.144, "Qingxiao Sequence 6 should raise each Interfered response by 20%");
  expectEqual(Math.round(responseResult.offset.finalDmgGain * 100) / 100, 5.76, "Qingxiao Sequence 6 should raise the four-stack Interfered response to 5.76% Final DMG");
  expectEqual(Math.round(responseResult.rawTotals.finalDmg * 100) / 100, 5.76, "Qingxiao Sequence 6 Buff cards should show the full 5.76% response");
  expectEqual(Math.round(responseResult.totals.finalDmg * 100) / 100, 5.76, "Qingxiao Sequence 6 response should feed the main damage formula exactly once");
  expectEqual(responseResult.rawTotals.vulnerability, 40, "Qingxiao Sequence 6 should apply 40% target vulnerability to Heaven's Reckoning");
  __T.render();
  expectEqual((String(board.innerHTML).match(/data-stack-key="stk_tune_interference"/g) || []).length, 0, "Interfered response Buffs should read the target stack control without another input");
  assert(!String(board.innerHTML).includes("NaN"), "Dynamic Interfered response stack rows should render a numeric per-stack value");

  slot.skill = "c1_juque";
  slot.toggles[__T.stateChoiceKey("target_mindlock")] = "target_has_mindlock";
  slot.skillLevels.resonanceChain = 1;
  slot.resources.exorcising_seal = 7;
  slot.toggles.stk_mindlock = 7;
  let juqueResult = __T.compute();
  expectEqual(juqueResult.panel.baseMult, 400, "Qingxiao Juque Perdition should ignore the synthetic Resonance Chain level selector");
  const juqueSealBuff = buff(slot, "k1_juque_vulnerability");
  assert(__T.buffStatus(slot, 0, juqueSealBuff).applies, "Qingxiao Juque Perdition should automatically consume its Exorcising Seal damage-taken effect");
  expectEqual(__T.buffStackCount(slot, juqueSealBuff, 0), 7, "Qingxiao Juque Perdition should read the actual Exorcising Seal resource");
  expectEqual(juqueResult.rawTotals.amplify, 98, "Qingxiao Sequence 6 should apply both 49% seven-stack Mindlock deepen effects to Juque Perdition");
  expectEqual(juqueResult.rawTotals.vulnerability, 68, "Qingxiao Juque Perdition should combine 7 removed Seals with the Sequence 6 vulnerability");
  slot.resources.exorcising_seal = 25;
  slot.toggles.stk_mindlock = 25;
  juqueResult = __T.compute();
  expectEqual(juqueResult.rawTotals.amplify, 170, "Qingxiao Sequence 6 should apply both full 85% Mindlock deepen effects to Juque Perdition");
  expectEqual(juqueResult.rawTotals.vulnerability, 140, "Qingxiao Juque Perdition should combine 25 removed Seals with the Sequence 6 vulnerability");

  resetTeam(["qingxiao"]);
  slot = __T.state.slots[0];
  slot.seq = 2;
  slot.toggles[__T.stateChoiceKey("combat_form")] = "normal_form";
  slot.skill = "heavy";
  multiplierResult = __T.compute();
  expectEqual(multiplierResult.rawTotals.skillMultBonus, 40, "Qingxiao Sequence 2 should use the skill multiplier increase zone");
  expectEqual(Math.round(multiplierResult.panel.skillMult * 100000) / 100000, 6.13774, "Qingxiao Sequence 2 should multiply Stringblade by 1.4");
  slot.seq = 5;
  slot.skill = "skill_judgement";
  multiplierResult = __T.compute();
  expectEqual(multiplierResult.rawTotals.skillMultBonus, 100, "Qingxiao Sequence 5 should use the skill multiplier increase zone");
  expectEqual(Math.round(multiplierResult.panel.skillMult * 10000) / 10000, 2.7836, "Qingxiao Sequence 5 should double Severing Note: Judgement");
  slot.seq = 0;
  slot.skill = "outro";
  slot.skillLevels.outroSkill = 1;
  expectEqual(__T.compute().panel.baseMult, 800, "Qingxiao fixed Outro damage should ignore skill level changes");
  __T.render();
  const levelSelect = String(board.innerHTML).match(/<select\b([^>]*\bid="skill-level"[^>]*)>([\s\S]*?)<\/select>/);
  assert(levelSelect && /\sdisabled\b/.test(levelSelect[1]) && !levelSelect[1].includes('data-act="skilllevel"'), "Qingxiao fixed Outro should disable skill level changes");
  expectEqual(levelSelect[2].trim(), `<option selected>${window.WUWA_LANGUAGES.text("固定")}</option>`, "Qingxiao fixed Outro level label");

  resetTeam(["jinhsi", "qingxiao"]);
  const support = __T.state.slots[1];
  support.seq = 4;
  const supportSequence4 = buff(support, "k4_team_atk");
  assert(__T.buffStatus(support, 1, supportSequence4).precondition && !__T.buffStatus(support, 1, supportSequence4).applies, "Qingxiao Sequence 4 should remain manually confirmable when Qingxiao is not the current output slot");
}

function v36JingranRegressions() {
  const c = window.WUWA.chars.jingran;
  assert(c?.debut === 3.6 && c.betaVersion == null, "Jingran should be stable v3.6 data");
  assert(c.element === "fusion" && c.weaponType === 1 && c.signatureWeaponId === "thousandfold_deliverance", "Jingran should use Fusion, Broadblade, and Thousandfold Deliverance");
  assert(c.base.hp === 15375 && c.base.attack === 312 && c.base.defense === 0 && c.fixedStats?.defense === 0, "Jingran should use the official level-90 HP, ATK, and fixed zero DEF");
  assert(c.base.tree.hpPct === 12 && c.base.tree.critRate === 8, "Jingran should total the official HP and Crit. Rate stat nodes");
  assert(c.validSubs?.includes("hpFlat") && c.validSubs?.includes("hpPct"), "Jingran detailed Echo options should expose both flat and percentage HP");
  assert(c.portrait === "assets/icons/characters/jingran.webp" && fs.existsSync(path.join(root, c.portrait)), "Jingran should use the local official character icon");

  const qi = c.resources.find((resource) => resource.id === "qi");
  const fireOfLife = c.resources.find((resource) => resource.id === "fire_of_life");
  const ghostShroud = c.resources.find((resource) => resource.id === "ghost_shroud");
  assert(qi?.max === 300 && qi.defaultValue === "max", "Jingran Qi should cap and default to 300");
  assert(fireOfLife?.max === 100 && fireOfLife.defaultValue === 0, "Jingran Fire of Life should cap at 100 and start at zero");
  assert(ghostShroud?.max === 50 && ghostShroud.defaultValue === 25, "Jingran Ghost Shroud should cap at 50 and enter combat at 25");

  assert(c.skills.length === 23, "Jingran should expose all current damage actions, direct-damage Outro, and Sequence 6 summon");
  assert(skill(c, "shadow_step").fixedDamage === 55, "Jingran Shadow Step should use its fixed 30 + 25 damage");
  assert(skill(c, "yin_dodge").multiplier === 198.8 && skill(c, "yang_dodge").multiplier === 248.57, "Jingran official Dodge Counter multipliers should stay with their corrected Yin and Yang forms");
  assert(skill(c, "lib").multiplier === 745.2 && skill(c, "lib_chimei").multiplier === 83.51, "Jingran Liberation actions should use official level-10 values");
  assert(skill(c, "forte_soul_raid").multiplier === 234.29 && skill(c, "forte_stardome").multiplier === 240.38, "Jingran enhanced Heavy Attacks should use official level-10 values");
  const sequence6Chimei = skill(c, "c6_chimei");
  assert(skill(c, "outro").multiplier === 795 && skill(c, "outro").fixedLevel === true && sequence6Chimei.seq === 6 && sequence6Chimei.perStack === 83.51 && sequence6Chimei.stackMax === 8 && sequence6Chimei.defaultLayers === 1 && sequence6Chimei.levelCategory === "resonanceLiberation", "Jingran should settle the fixed Outro and one-to-eight Sequence 6 summons using the Liberation level");

  const soulScale = c.buffs.find((item) => item.id === "b_fire_of_life_soul_raid_mult")?.multAddByStat;
  const stardomeScale = c.buffs.find((item) => item.id === "b_fire_of_life_stardome_mult")?.multAddByStat;
  assert(soulScale?.threshold === 25000 && soulScale.step === 1000 && soulScale.perStep === 21.1 && soulScale.perStepByLevel?.[0] === 10.64 && soulScale.perStepByLevel?.[9] === 21.1 && soulScale.levelCategory === "forteCircuit" && soulScale.maxSteps === 25, "Jingran Soul Raid Fire of Life multiplier should use the official level-aware 25-step HP scaling");
  assert(stardomeScale?.threshold === 25000 && stardomeScale.step === 1000 && stardomeScale.perStep === 21.65 && stardomeScale.perStepByLevel?.[0] === 10.89 && stardomeScale.perStepByLevel?.[9] === 21.65 && stardomeScale.levelCategory === "forteCircuit" && stardomeScale.maxSteps === 25, "Jingran Stardome Meander Fire of Life multiplier should use the official level-aware 25-step HP scaling");
  assert(c.buffs.find((item) => item.id === "b_hp_healing")?.zone === "healingReceived", "Jingran incoming Healing conversion must stay separate from Healing Bonus");
  assert(c.chain[1]?.buffs?.[0]?.value === 46 && c.chain[1]?.buffs?.[1]?.value === 180, "Jingran Sequence 2 should use the official 46% multiplier increase and 180% DMG Amplification");
  assert(c.chain[2]?.buffs?.[0]?.scaleBy?.rate === 0.014 && c.chain[2]?.buffs?.[0]?.scaleBy?.cap === 700 && c.chain[2]?.buffs?.[0]?.duration === 15, "Jingran Sequence 3 should raise the HP-to-ATK conversion from 36/1,000 to 50/1,000 for 15s");

  const localizedNames = {
    "zh-CN": "景燃",
    "en-US": "Jingran",
    "ko": "경연",
    "ja-JP": "景燃",
  };
  Object.entries(localizedNames).forEach(([locale, name]) => {
    const localized = window.WUWA_LANGUAGES.localeData(locale, "chars", "jingran");
    assert(localized?.name === name && localized.skills?.length === c.skills.length && localized.buffs?.length === c.buffs.length && localized.chain?.length === 6, `${locale} Jingran text should cover every skill, base buff, and sequence`);
  });

  const echo = window.WUWA_EQUIPMENT.defaultEchoForChar(c);
  assert(echo.combo === "single5" && echo.primary === 360235 && echo.lead === "360235:myriad_snare_rustfire_chassis", "Jingran should default to Lamp of Nether Road with Myriad Snare: Rustfire Chassis");

  resetTeam(["jingran"]);
  let slot = __T.state.slots[0];
  assert(slot.weapon === "thousandfold_deliverance" && __T.resolvedSkill(slot)?.id === "forte_stardome", "Jingran should default to Thousandfold Deliverance and Stardome Meander");
  slot.echo.fields.defFlat = 999;
  slot.echo.fields.defPct = 99;
  let fixedDefenseResult = __T.compute();
  expectEqual(fixedDefenseResult.panel.totalDef, 0, "Jingran fixed zero DEF should ignore flat and percentage Echo DEF");
  expectEqual(fixedDefenseResult.panel.displayDef, 0, "Jingran displayed DEF should remain fixed at zero");
  let ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("yang_na1") && ids.has("forte_stardome") && !ids.has("yin_na1") && !ids.has("forte_soul_raid"), "Jingran Yang Font should expose only Yang-form attacks");
  slot.toggles[__T.stateChoiceKey("duality_mode")] = "yin_vessel";
  ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("yin_na1") && ids.has("forte_soul_raid") && !ids.has("yang_na1") && !ids.has("forte_stardome"), "Jingran Yin Vessel should expose only Yin-form attacks");

  slot.toggles[__T.stateChoiceKey("duality_mode")] = "yang_font";
  slot.skill = "forte_stardome";
  slot.resources.qi = 299;
  assert(__T.compute().resourceBlocked, "Jingran Stardome Meander should remain blocked below 300 Qi");
  slot.resources.qi = 300;
  assert(!__T.compute().resourceBlocked, "Jingran Stardome Meander should unlock at 300 Qi");

  const stardomeBuff = buff(slot, "b_fire_of_life_stardome_mult");
  slot.toggles[__T.stateChoiceKey("yinghuo_state")] = "yinghuo_active";
  slot.resources.fire_of_life = 0;
  assert(__T.buffStatus(slot, 0, stardomeBuff).gated && !__T.buffStatus(slot, 0, stardomeBuff).applies, "Jingran Fire of Life multiplier should require a nonzero resource value");
  expectEqual(__T.compute().panel.baseMult, 240.38, "Jingran Stardome Meander should keep its base multiplier without Fire of Life");
  slot.resources.fire_of_life = 1;
  assert(__T.buffStatus(slot, 0, stardomeBuff).applies, "Jingran Fire of Life multiplier should auto-apply only when Yinghuo and resource requirements are both satisfied");
  let result = __T.compute();
  const expectedSteps = Math.min(25, Math.max(0, Math.floor((result.panel.totalHp - 25000) / 1000)));
  assert(Math.abs(result.panel.baseMult - (240.38 + expectedSteps * 21.65)) < 1e-9, "Jingran Stardome Meander should add one official level-10 multiplier step per full 1,000 HP above 25,000");
  const fortuneBuff = buff(slot, "b_fortune_in_disguise");
  __T.setBuffToggle(slot, 0, fortuneBuff.id, true);
  slot.toggles.stk_fortune_in_disguise = 1;
  const fortunePerStack = String(Math.round((Math.min(125, result.panel.totalHp * 0.0025) / 50) * 100) / 100);
  __T.render();
  assert(String(board.innerHTML).includes(`每层 ${fortunePerStack}%`), "Jingran Fortune in Disguise stack row should show the current HP-scaled value per stack");

  slot.echo.fields.hpPct = 500;
  result = __T.compute();
  assert(Math.abs(result.panel.baseMult - 781.63) < 1e-9, "Jingran Stardome Meander Fire of Life multiplier should cap at 541.25%");
  expectEqual(__T.buffFormulaText(slot, stardomeBuff, 0), "+541.25%（上限541.25%）", "Jingran Stardome Meander dynamic multiplier badge should show its official cap");
  expectEqual(__T.buffFormulaText(slot, buff(slot, "b_hp_fusion"), 0), "+75%（上限75%）", "Jingran HP-to-Fusion conversion should cap at 75%");
  expectEqual(__T.buffFormulaText(slot, buff(slot, "b_hp_healing"), 0), "+310%（上限310%）", "Jingran incoming Healing conversion should cap at 310%");
  expectEqual(__T.buffFormulaText(slot, buff(slot, "b_hp_attack"), 0), "+1800（上限1800）", "Jingran HP-to-ATK conversion should cap at 1,800");

  slot.skillLevels.forteCircuit = 1;
  slot.resources.fire_of_life = 0;
  const level1BaseMult = __T.compute().panel.baseMult;
  slot.resources.fire_of_life = 1;
  const level1Scaled = __T.compute();
  assert(Math.abs(level1Scaled.panel.baseMult - level1BaseMult - 272.25) < 1e-9, "Jingran level-1 Stardome Fire of Life multiplier should use 25 × 10.89%, not the level-10 rate");
  expectEqual(__T.buffFormulaText(slot, stardomeBuff, 0), "+272.25%（上限272.25%）", "Jingran level-1 dynamic multiplier badge should use the level-aware cap");
  slot.skillLevels.forteCircuit = 10;

  slot.seq = 2;
  result = __T.compute();
  expectEqual(result.rawTotals.skillMultBonus, 46, "Jingran Sequence 2 should increase Stardome Meander and its Fire of Life scaling by 46%");
  assert(Math.abs(result.panel.skillMult - result.panel.baseMult * 1.46 / 100) < 1e-9, "Jingran Sequence 2 should multiply the combined base and Fire of Life multiplier");

  slot.seq = 0;
  slot.toggles[__T.stateChoiceKey("duality_mode")] = "yin_vessel";
  slot.skill = "forte_soul_raid";
  result = __T.compute();
  assert(Math.abs(result.panel.baseMult - 761.79) < 1e-9, "Jingran Soul Raid Fire of Life multiplier should cap at 527.5%");
  expectEqual(__T.buffFormulaText(slot, buff(slot, "b_fire_of_life_soul_raid_mult"), 0), "+527.5%（上限527.5%）", "Jingran Soul Raid dynamic multiplier badge should show its official cap");

  slot.seq = 3;
  const beforeSequence3 = __T.compute().panel.totalAtk;
  const sequence3Attack = buff(slot, "k3_hp_attack_extra");
  assert(__T.buffStatus(slot, 0, sequence3Attack).precondition && !__T.buffStatus(slot, 0, sequence3Attack).applies, "Jingran Sequence 3 HP-to-ATK replacement should start unchecked until Liberation is confirmed");
  __T.setBuffToggle(slot, 0, sequence3Attack.id, true);
  const afterSequence3 = __T.compute().panel.totalAtk;
  assert(Math.abs(afterSequence3 - beforeSequence3 - 700) < 1e-9, "Jingran Sequence 3 should add the capped 700 ATK difference after Liberation");

  slot.seq = 6;
  slot.skill = "c6_chimei";
  slot.skillLevels.resonanceLiberation = 1;
  slot.skillLevels.resonanceChain = 10;
  result = __T.compute();
  expectEqual(result.rawTotals.vulnerability, 40, "Jingran Sequence 6 should apply 40% Heavy Attack vulnerability");
  expectEqual(result.rawTotals.skillMultBonus, 80, "Jingran Sequence 6 should increase Chimei Wangliang's multiplier by 80%");
  expectEqual(result.layers, 1, "Jingran Sequence 6 Chimei Wangliang should default to one summon");
  expectEqual(result.panel.baseMult, 42, "Jingran Sequence 6 summon should inherit level 1 from Resonance Liberation");
  __T.render();
  const c6Option = String(board.innerHTML).match(new RegExp('<option value="c6_chimei"[^>]*>[^<]*</option>'))?.[0] || "";
  assert(c6Option.includes("(42%)") && !c6Option.includes("(0%)"), "Jingran Sequence 6 summon option should show its current one-summon multiplier");
  slot.skillLevels.resonanceLiberation = 10;
  slot.layers = 8;
  result = __T.compute();
  expectEqual(result.layers, 8, "Jingran Sequence 6 Chimei Wangliang should allow the official maximum of eight summons");
  expectEqual(Math.round(result.panel.baseMult * 100) / 100, 668.08, "Eight Chimei Wangliang summons should total 668.08% before the Sequence 6 multiplier increase");
  slot.skill = "outro";
  slot.skillLevels.outroSkill = 1;
  expectEqual(__T.compute().panel.baseMult, 795, "Jingran fixed Outro damage should ignore skill level changes");
}

function deniaAndMornyeReauditRegressions() {
  const denia = window.WUWA.chars.denia;
  const mornye = window.WUWA.chars.mornye;
  const banish = skill(denia, "bd_banish2");
  assert(banish.perStack == null && banish.stackResource == null && banish.formula === "112.01%", "Denia Banish Stage 2 should keep only its level-scaled base multiplier");
  const darkCoreMult = denia.buffs.find((item) => item.id === "b_banish_dark_core_mult");
  assert(darkCoreMult?.multScaleAddByResource?.id === "darkCore" && darkCoreMult.multScaleAddByResource.rate === 150 && darkCoreMult.skills?.includes("bd_banish2"), "Denia Dark Core should add 150% of the level-specific base multiplier per resource");
  assert(denia.resources.some((resource) => resource.id === "conformalCharge") && !denia.resources.some((resource) => resource.id === "symmorphEnergy"), "Denia Conformal Charge should use its formal English resource id");
  assert(skill(denia, "sc_air").damageType === "basic" && ["bd_air1", "bd_air2", "bd_air3", "bd_air4"].every((id) => skill(denia, id).damageType === "basic"), "Denia non-Void Mid-air Attacks should use Basic Attack damage");
  assert(skill(denia, "sc_dodge").damageType === "basic" && skill(denia, "bd_dodge").damageType === "basic", "Denia non-Void Dodge Counters should use Basic Attack damage");
  const deniaFusionEvents = denia.skillEvents.filter((event) => event.event === "applyFusionBurst");
  assert(deniaFusionEvents.some((event) => event.stacks === 1 && event.requiresState === "mode_1_option_1" && event.skills?.includes("sc_na3")), "Denia Basic and Mid-air triggers should apply one Fusion Burst stack only in Fusion Burst mode");
  assert(deniaFusionEvents.some((event) => event.stacks === 2 && event.requiresState === "mode_1_option_1" && event.skills?.includes("sc_lib")), "Denia Intro, Liberation, and Erosion Field triggers should apply two Fusion Burst stacks only in Fusion Burst mode");
  assert(deniaFusionEvents.some((event) => event.seq === 6 && event.stacks === "max" && event.skills?.includes("erosion_field")), "Denia Sequence 6 Erosion Field should trigger Fusion Burst at the current stack cap");
  const deniaInterfered = denia.combatStates.find((state) => state.id === "target_1")?.options?.find((option) => option.value === "target_1_option_2");
  const deniaResponse = denia.buffs.find((item) => item.id === "b_tune_response");
  assert(deniaInterfered?.maxStacks === 4 && deniaInterfered.perStackRate === 0.12, "Denia should raise Tune Strain - Interfered to a four-stack cap at 0.12% per Tune Break Boost point");
  assert(deniaResponse?.maxStacks === 4 && deniaResponse.scaleBy?.rate === 0.48 && deniaResponse.defaultActive == null, "Denia response Buff should mirror four stacks and follow the confirmed target state automatically");
  assert(!allBuffs(denia).some((item) => item.id === "k6_tune_extra_stack"), "Denia Sequence 6 extra Interfered application should not be modeled as direct Final DMG");
  ["b_outro_fusion", "b_outro_tune_all", "b_outro_tune_extra"].forEach((id) => {
    const item = denia.buffs.find((buff) => buff.id === id);
    assert(item?.triggerOutro === true && item.defaultActive === false, `Denia ${id} should use language-neutral manual Outro gating`);
  });
  const mornyeOutro = mornye.buffs.find((item) => item.id === "b_outro");
  assert(mornyeOutro?.triggerOutro === true && mornyeOutro.defaultActive === false, "Mornye Outro should use language-neutral manual gating");
  assert(skill(mornye, "air").damageType === "basic", "Mornye Mid-air Attack should use Basic Attack damage");
  assert(skill(mornye, "dodge").damageType === "basic" && skill(mornye, "wide_dodge").damageType === "basic", "Both Mornye Dodge Counters should use Basic Attack damage");
  const mornyeInterfered = mornye.combatStates.find((state) => state.id === "target_2")?.options?.find((option) => option.value === "target_2_option_2");
  const mornyeResponse = mornye.buffs.find((item) => item.id === "b_tune_response");
  assert(mornyeInterfered?.maxStacks === 4 && mornyeInterfered.perStackRate === 0.12, "Mornye should raise Tune Strain - Interfered to a four-stack cap at 0.12% per Tune Break Boost point");
  assert(mornyeResponse?.maxStacks === 4 && mornyeResponse.scaleBy?.rate === 0.48 && mornyeResponse.defaultActive == null, "Mornye response Buff should mirror four stacks and follow the confirmed target state automatically");

  for (const locale of SUPPORTED_LANGS) {
    const deniaPack = window.WUWA_LANGUAGES.localeData(locale, "chars", "denia");
    const mornyePack = window.WUWA_LANGUAGES.localeData(locale, "chars", "mornye");
    assert(deniaPack?.buffs?.length === denia.buffs.length, `${locale} Denia Buff text should cover the Dark Core multiplier`);
    assert(deniaPack?.chain?.[5]?.buffs?.length === denia.chain[5].buffs.length, `${locale} Denia Sequence 6 text should omit the removed fake Final DMG Buff`);
    assert(mornyePack?.buffs?.length === mornye.buffs.length, `${locale} Mornye Buff text should remain aligned`);
    assert(String(mornyePack.buffs[1].desc).includes("0.5") && String(mornyePack.buffs[1].desc).includes("80"), `${locale} Mornye Crit. Rate conversion description should show 0.5% and cap 80%`);
    assert(String(mornyePack.buffs[2].desc).includes("1") && String(mornyePack.buffs[2].desc).includes("160"), `${locale} Mornye Crit. DMG conversion description should show 1% and cap 160%`);
  }

  resetTeam(["denia"]);
  let slot = __T.state.slots[0];
  slot.skill = "bd_banish2";
  slot.resources.darkCore = 3;
  slot.skillLevels.resonanceSkill = 1;
  let result = __T.compute();
  expectEqual(result.multAdd, 253.53, "Denia three Dark Cores should add 450% of the level-1 base multiplier");
  expectEqual(result.panel.baseMult, 309.87, "Denia level-1 Banish Stage 2 with three Dark Cores should total 309.87%");
  slot.seq = 3;
  slot.resources.darkCore = 5;
  result = __T.compute();
  expectEqual(result.multAdd, 422.55, "Denia five Dark Cores should add 750% of the level-1 base multiplier");
  expectEqual(result.panel.baseMult, 478.89, "Denia level-1 Banish Stage 2 with five Dark Cores should total 478.89%");

  slot.seq = 0;
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_2";
  slot.toggles.stk_stack_group_1 = 4;
  __T.state.offsetCalc = {
    key: "state",
    providerIdx: 0,
    skillId: null,
    stateId: "target_1",
    stateValue: "target_1_option_2",
    stacks: 9,
    deepen: 0,
  };
  result = __T.compute();
  assert(__T.buffStatus(slot, 0, buff(slot, "b_tune_response")).applies, "Denia response Buff should auto-apply after the target Interfered state is selected");
  expectEqual(result.offset.stackCap, 2, "Denia alone should add one to the base one-stack Interfered cap");
  expectEqual(result.offset.stacks, 2, "Denia alone should clamp Interfered input to two stacks");
  expectEqual(result.offset.finalDmgGain, 2.4, "Denia two-stack Interfered response should convert 10% Tune Break Boost into 2.4% Final DMG");

  resetTeam(["jinhsi", "denia"]);
  for (const locale of SUPPORTED_LANGS) {
    __T.state.lang = locale;
    __T.render();
    const support = __T.state.slots[1];
    const outro = buff(support, "b_outro_fusion");
    const status = __T.buffStatus(support, 1, outro);
    assert(status.precondition && !status.applies, `${locale} Denia support Outro should start unchecked`);
  }
  resetTeam(["jinhsi", "mornye"]);
  for (const locale of SUPPORTED_LANGS) {
    __T.state.lang = locale;
    __T.render();
    const support = __T.state.slots[1];
    const outro = buff(support, "b_outro");
    const status = __T.buffStatus(support, 1, outro);
    assert(status.precondition && !status.applies, `${locale} Mornye support Outro should start unchecked`);
  }
  resetTeam(["mornye"]);
  slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("target_2")] = "target_2_option_2";
  slot.toggles.stk_stack_group_1 = 4;
  __T.state.offsetCalc = {
    key: "state",
    providerIdx: 0,
    skillId: null,
    stateId: "target_2",
    stateValue: "target_2_option_2",
    stacks: 9,
    deepen: 0,
  };
  result = __T.compute();
  assert(__T.buffStatus(slot, 0, buff(slot, "b_tune_response")).applies, "Mornye response Buff should auto-apply after the target Interfered state is selected");
  expectEqual(result.offset.stackCap, 2, "Mornye alone should add one to the base one-stack Interfered cap");
  expectEqual(result.offset.stacks, 2, "Mornye alone should clamp Interfered input to two stacks");
  expectEqual(result.offset.finalDmgGain, 2.4, "Mornye two-stack Interfered response should convert 10% Tune Break Boost into 2.4% Final DMG");
  __T.state.lang = "zh-CN";
  __T.render();
}

function p1WeaponEffectRegressions() {
  let e = weaponEffect("和光回唱", "e3");
  assert(e.zone === "amplify" && e.effect === "lightNoise" && e.value === 30, "Phoebe signature weapon should include outro Light Noise effect deepen");

  e = weaponEffect("海的呢喃", "e2");
  assert(e.zone === "resShred" && e.element === "havoc" && e.value === 12, "Cantarella signature weapon should include second-layer Havoc resistance ignore");

  e = weaponEffect("焰光裁定", "e1");
  assert(e.zone === "defIgnore" && e.value === 8, "Zani signature weapon should include basic-triggered defense ignore");
  e = weaponEffect("焰光裁定", "e2");
  assert(e.zone === "amplify" && e.effect === "lightNoise" && e.value === 50, "Zani signature weapon should include direct Light Noise effect deepen");

  e = weaponEffect("林间的咏叹调", "e1");
  assert(e.zone === "damageBonus" && e.element === "aero" && e.value === 24, "Ciaccona signature weapon should include post-erosion Aero damage bonus");
  e = weaponEffect("林间的咏叹调", "e2");
  assert(e.zone === "resShred" && e.element === "aero" && e.requiresEffectStacks && e.requiresEffectStacks.effect === "windErosion", "Ciaccona signature weapon should include Wind Erosion-gated Aero resistance shred");

  e = weaponEffect("焰痕", "e1");
  assert(e.zone === "typeBonus" && e.damageType === "resonanceLiberation" && e.value === 24, "Lupa signature weapon should include Liberation damage bonus");
  e = weaponEffect("焰痕", "e2");
  assert(e.zone === "damageBonus" && e.element === "fusion" && e.value === 24, "Lupa signature weapon should include team Fusion damage bonus");

  e = weaponEffect("光影双生", "e1");
  assert(e.zone === "amplify" && e.damageType === "heavy" && e.value === 24, "Galbrena signature weapon should include Heavy damage deepen");
  e = weaponEffect("光影双生", "e2");
  assert(e.zone === "amplify" && e.damageType === "echoSkill" && e.value === 24, "Galbrena signature weapon should include Echo Skill damage deepen");
  e = weaponEffect("光影双生", "e3");
  assert(e.zone === "defIgnore" && e.value === 8, "Galbrena signature weapon should include dual-window defense ignore");

  e = weaponEffect("裁竹", "e1");
  assert(e.zone === "typeBonus" && e.damageType === "heavy" && e.maxStacks === 2 && e.value === 60, "Qiuyuan signature weapon should store Xiezhu Heavy bonus as full two-stack value");
  e = weaponEffect("裁竹", "e2");
  assert(e.zone === "typeBonus" && e.damageType === "echoSkill" && e.value === 20, "Qiuyuan signature weapon should include team Echo Skill damage bonus");

  e = weaponEffect("宙算仪轨", "e1");
  assert(e.zone === "defensePercent" && e.value === 16 && e.defaultActive === true, "Mornye signature weapon should include static defense percent");

  e = weaponEffect("白昼之脊", "e1");
  assert(e.zone === "damageBonus" && e.element === "spectro" && e.value === 20, "Luuk Herssen signature weapon should include Spectro damage bonus");
  e = weaponEffect("白昼之脊", "e2");
  assert(e.zone === "amplify" && e.damageType === "basic" && e.value === 20, "Luuk Herssen signature weapon should include Basic damage deepen");
  e = weaponEffect("白昼之脊", "e3");
  assert(e.zone === "defIgnore" && e.damageType === "basic" && e.value === 10, "Luuk Herssen signature weapon should include Basic defense ignore");

  e = weaponEffect("昭日译注", "e1");
  assert(e.zone === "amplify" && e.damageType === "echoSkill" && e.value === 32, "Sigrika signature weapon should include Echo Skill damage deepen");
  e = weaponEffect("昭日译注", "e2");
  assert(e.zone === "defIgnore" && e.element === "aero" && !e.damageType && e.value === 10, "Sigrika signature weapon should include Aero defense ignore");

  e = weaponEffect("蜃影", "e1");
  assert(e.zone === "damageBonus" && e.element === "spectro" && e.maxStacks === 2 && e.value === 40, "Lucy signature weapon should include stacked Spectro damage bonus");
  e = weaponEffect("蜃影", "e2");
  assert(e.zone === "amplify" && e.damageType === "heavy" && e.value === 30, "Lucy signature weapon should include Heavy damage deepen");
  e = weaponEffect("蜃影", "e3");
  assert(e.zone === "defIgnore" && e.damageType === "heavy" && e.value === 10, "Lucy signature weapon should include Heavy defense ignore");

  resetTeam(["phoebe"]);
  let slot = __T.state.slots[0];
  let b = buff(slot, "w_e3");
  assert(b.scope === "team" && b.triggerOutro === true, "Phoebe signature outro effect should convert to a team outro buff");

  resetTeam(["lupa"]);
  slot = __T.state.slots[0];
  b = buff(slot, "w_e2");
  assert(b.scope === "team", "Lupa signature extended Fusion bonus should convert to team scope");

  resetTeam(["mornye"]);
  slot = __T.state.slots[0];
  b = buff(slot, "w_e1");
  assert(__T.buffStatus(slot, 0, b).applies, "Mornye signature static defense percent should apply by default");
}

function sixCharacterAuditRegressions() {
  const chisa = window.WUWA.chars.chisa;
  resetTeam(["chisa"]);
  let slot = __T.state.slots[0];
  let ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("na1") && !ids.has("sawring_1"), "Chisa default non-Chainsaw mode should hide Chainsaw-only attacks");
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("sawring_1") && !ids.has("na1") && ids.has("lib_return"), "Chisa Chainsaw mode should replace normal attacks while keeping common actions");
  assert(skill(chisa, "chain_clamp").triggerEvents?.includes("heal") && skill(chisa, "chain_clamp_extra").triggerEvents?.includes("heal"), "Chisa Death Snip variants should emit healing events");
  assert(skill(chisa, "lib_return").triggerEvents?.includes("heal"), "Chisa Resonance Liberation should emit its healing event");

  slot.seq = 1;
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_0";
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_1";
  slot.skill = "c1_fixed_havoc";
  let r = __T.compute();
  assert(r.resourceBlocked, "Chisa C1 fixed damage should require one-time target confirmation");
  slot.toggles[__T.resourceKey("c1_fixed_damage_available")] = true;
  __T.state.enemy.vulnerability = 999;
  __T.state.enemy.targetResistanceOverrides.havoc = 99;
  r = __T.compute();
  expectEqual(r.damageModel, "fixed", "Chisa C1 should use the fixed-damage settlement branch");
  expectEqual(r.normal, 61803, "Chisa C1 fixed damage should remain 61803 through other multiplier changes");
  expectEqual(r.critHit, 61803, "Chisa C1 fixed damage should not crit");
  expectEqual(skill(chisa, "c1_fixed_havoc").fixedDamageHpFloorPct, 61.8, "Chisa C1 should preserve its target HP floor");

  const mornye = window.WUWA.chars.mornye;
  resetTeam(["mornye"]);
  slot = __T.state.slots[0];
  ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("na1") && !ids.has("wide_na1"), "Mornye default mode should hide Wide Field Observation attacks");
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  ids = new Set(__T.availableSkills(slot).map((item) => item.id));
  assert(ids.has("wide_na1") && !ids.has("na1") && ids.has("lib"), "Mornye Wide Field Observation mode should replace normal attacks while keeping common actions");
  const mornyeBaseMarker = allBuffs(mornye).find((item) => item.id === "b_interference_amp_base");
  const mornyeC1Marker = allBuffs(mornye).find((item) => item.id === "k1_amp");
  expectEqual(mornyeBaseMarker?.zone, "vulnerability", "Mornye Interfered Marker should use the target vulnerability zone");
  expectEqual(mornyeC1Marker?.zone, "vulnerability", "Mornye C1 should preserve the Interfered Marker vulnerability zone");

  slot.skill = "lib";
  slot.seq = 0;
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_1";
  slot.toggles[__T.stateChoiceKey("target_2")] = "target_2_option_1";
  assert(__T.buffStatus(slot, 0, buff(slot, "b_interference_amp_base")).applies, "Mornye C0 Interfered Marker should require both the marker and an Interfered state");

  slot.seq = 1;
  delete slot.toggles[__T.stateChoiceKey("target_2")];
  assert(__T.buffStatus(slot, 0, buff(slot, "k1_amp")).applies, "Mornye C1 Interfered Marker should no longer require an Interfered state");
  const mornyeBuffView = window.WUWA_BUFF_VIEW.create({
    state: __T.state,
    ch: (id) => window.WUWA.chars[id],
    slotBuffs: __T.slotBuffs,
    buffStatus: __T.buffStatus,
    buffValue: () => 0,
    buffStackCount: __T.buffStackCount,
    scaleByInfo: () => null,
  });
  assert(!mornyeBuffView.combatBuffs(slot).some((item) => item.id === "b_interference_amp_base"), "Mornye C1 should hide the replaced C0 Interfered Marker buff");

  slot.seq = 2;
  const normalField = "field_1_option_1";
  const highField = "field_1_option_2";
  const fieldBase = buff(slot, "b_field_discord");
  const fieldC2 = buff(slot, "k2_discord");
  slot.toggles[__T.stateChoiceKey("field_1")] = normalField;
  assert(__T.buffStatus(slot, 0, fieldBase).applies && __T.buffStatus(slot, 0, fieldC2).applies, "Mornye C2 Syntony Field should grant 50% + 20% Off-Tune Buildup Rate");
  slot.toggles[__T.stateChoiceKey("field_1")] = highField;
  assert(__T.buffStatus(slot, 0, fieldBase).applies && __T.buffStatus(slot, 0, fieldC2).applies, "Mornye C2 High Syntony Field should inherit the same 50% + 20% Off-Tune Buildup Rate");
  assert(__T.buffStatus(slot, 0, buff(slot, "b_strong_def")).applies, "Mornye High Syntony Field should also retain its 20% DEF buff");

  const yangyang = window.WUWA.chars.yangyang_xuanling;
  resetTeam(["yangyang_xuanling"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "azure_na4";
  expectEqual(__T.compute().effect.actionStacks, 1, "Yangyang: Xuanling basic stage 4 should apply 1 Havoc Bane stack");
  slot.seq = 3;
  slot.skill = "azure_heavy";
  expectEqual(__T.compute().effect.actionStacks, 3, "Yangyang: Xuanling C3 Azure heavy should apply 2 base plus 1 extra Havoc Bane stacks");
  slot.skill = "lib";
  expectEqual(__T.compute().effect.actionStacks, 3, "Yangyang: Xuanling Liberation should use the base Havoc Bane cap before confirmation");
  __T.setBuffToggle(slot, 0, "c3_havoc_cap", true);
  expectEqual(__T.compute().effect.actionStacks, 6, "Yangyang: Xuanling Liberation should use the expanded cap after confirmation");
  const azureBreath = buff(slot, "b_desperate_breath_azure");
  slot.skill = "azure_heavy";
  assert(!azureBreath.triggerSkills && __T.buffStatus(slot, 0, azureBreath).precondition && !__T.buffStatus(slot, 0, azureBreath).applies, "Yangyang: Xuanling Bated Breath should start unchecked while retaining its cooldown precondition");
  __T.setBuffToggle(slot, 0, azureBreath.id, true);
  assert(__T.buffStatus(slot, 0, azureBreath).applies, "Yangyang: Xuanling Bated Breath should apply after cooldown-window confirmation");
  ["lib_shadow", "c1_shadow", "c2_shadow", "c6_shadow", "wraith_of_sound"].forEach((id) => {
    assert(skill(yangyang, id).triggeredDamage === true, `Yangyang: Xuanling ${id} should be modeled as triggered damage`);
  });
  slot.seq = 6;
  slot.skill = "c6_shadow";
  r = __T.compute();
  assert(r.resourceBlocked, "Yangyang: Xuanling C6 shadow should require Still as Withered Wood trigger confirmation");
  slot.toggles[__T.resourceKey("still_as_withered_wood_ready")] = true;
  slot.layers = 5;
  r = __T.compute();
  expectEqual(r.panel.baseMult, 1689.9, "Yangyang: Xuanling C6 shadow should support up to five summons");
  assert(r.panel.critRate >= 100, "Yangyang: Xuanling C6 shadow should remain guaranteed to crit");
  slot.skill = "wraith_of_sound";
  delete slot.toggles[__T.resourceKey("wraith_of_sound_triggered")];
  r = __T.compute();
  assert(r.resourceBlocked, "Yangyang: Xuanling Wraith of Sound should require cycle-reset confirmation");
  slot.toggles[__T.resourceKey("wraith_of_sound_triggered")] = true;
  r = __T.compute();
  expectEqual(r.damageModel, "fixed", "Yangyang: Xuanling Wraith of Sound should use the fixed-damage settlement branch");
  expectEqual(r.normal, 523, "Yangyang: Xuanling Wraith of Sound should deal fixed 523 damage");
  expectEqual(r.critHit, 523, "Yangyang: Xuanling Wraith of Sound should not crit");

  resetTeam(["suisui"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "skill_awakening";
  expectEqual(__T.compute().effect.actionStacks, 1, "Suisui Awakening Spring should apply 1 Glacio Chafe stack");
  slot.toggles[__T.stateChoiceKey("form")] = "form_drizzle";
  slot.skill = "drizzle_na4";
  expectEqual(__T.compute().effect.actionStacks, 1, "Suisui Drizzle basic stage 4 should apply 1 Glacio Chafe stack");
}

function v3FullAuditRegressions() {
  resetTeam(["aemeath"]);
  let slot = __T.state.slots[0];
  slot.seq = 6;
  slot.skill = "duet_tune_bonus";
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  slot.toggles[__T.stateChoiceKey("target_2")] = "target_2_option_1";
  let r = __T.compute();
  expectEqual(r.totals.fixedCritRate, 80, "Aemeath C6 Tune Rupture should use fixed 80% Crit. Rate");
  expectEqual(r.totals.fixedCritDamage, 275, "Aemeath C6 Tune Rupture should use fixed 275% Crit. DMG");
  assert(r.normal < r.expected && r.expected < r.critHit, "Aemeath C6 Tune Rupture should expose non-crit, expected, and crit results");
  expectEqual(__T.buffStackCount(slot, buff(slot, "b_duet_tune_trail"), 0), 10, "Aemeath C6 Seraphic Duet should automatically inflict 10 Rupturous Trail stacks");
  slot.skill = "duet_overture";
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  slot.toggles[__T.stateChoiceKey("target_3")] = "target_3_option_1";
  slot.toggles[__T.stateChoiceKey("status_1")] = "status_1_option_1";
  __T.state.effectCalc = { key: "fusion", providerIdx: 0, stacks: 10, stackMode: "manual", deepen: 0 };
  r = __T.compute();
  expectEqual(r.sk?.id, "duet_overture", "Aemeath Fusion Burst audit should keep Seraphic Duet selected");
  expectEqual(r.effect.fixedCritRate, 80, "Aemeath C6 Fusion Burst should use fixed 80% Crit. Rate");
  expectEqual(r.effect.fixedCritDamage, 275, "Aemeath C6 Fusion Burst should use fixed 275% Crit. DMG");
  expectEqual(__T.buffStackCount(slot, buff(slot, "b_fusion_trail_extra"), 0), 10, "Aemeath C6 Seraphic Duet should automatically inflict 10 Fusion Trail stacks");

  resetTeam(["luukherssen"]);
  slot = __T.state.slots[0];
  slot.skill = "ichor_blade";
  slot.toggles[__T.resourceKey("ichor_blade_active")] = true;
  r = __T.compute();
  expectEqual(r.damageModel, "fixed", "Luuk Herssen Ichor Blade should use fixed damage");
  expectEqual(r.normal, 10, "Luuk Herssen Ichor Blade should deal 10 fixed damage per 0.15s");
  assert(__T.resourceControlsForSlot(slot).some((ctrl) => ctrl.id === "ichorFlow" && ctrl.max === 300), "Luuk Herssen should expose 300 Ichor Flow");

  resetTeam(["denia"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  __T.state.effectCalc = { key: "fusion", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "erosion_field";
  r = __T.compute();
  expectEqual(r.effect.actionStacks, 10, "Denia C6 Erosion Field should trigger Fusion Burst at the current 10-stack cap");
  expectEqual(r.effect.multiplierBonus, 200, "Denia C6 should multiply Erosion Field Fusion Burst by 3");
  expectEqual(r.effect.rate, 2095.89, "Denia C6 10-stack Fusion Burst should use 698.63% multiplied by 3");
  slot.skill = "sc_lib";
  expectEqual(__T.compute().effect.multiplierBonus, 0, "Denia C6 Fusion Burst multiplier should not apply to unrelated triggers");

  resetTeam(["hiyuki"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_1";
  slot.toggles[__T.resourceKey("resource_gate_3")] = true;
  slot.skill = "lib_inward";
  expectEqual(__T.compute().effect.actionStacks, 4, "Hiyuki Inward Vision should apply 4 Glacio Chafe stacks");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  slot.toggles[__T.stateChoiceKey("mechanic_1")] = "mechanic_1_option_1";
  slot.toggles[__T.resourceKey("resource_gate_4")] = true;
  slot.skill = "forte_iai";
  expectEqual(__T.compute().effect.actionStacks, 3, "Hiyuki Iai should apply 3 Glacio Chafe stacks with Frostharden Iai");
  slot.resources.frosthardenIai = 0;
  expectEqual(__T.compute().effect.actionStacks, null, "Hiyuki Iai should not apply Glacio Chafe without Frostharden Iai");
  slot.skill = "lib_blade";
  slot.resources.snowforgedBlade = 2;
  expectEqual(__T.compute().layers, 2, "Hiyuki Blade Liberation should read Snowforged Blade from the shared resource");

  resetTeam(["lucilla"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "spotlight_frost";
  expectEqual(__T.compute().effect.actionStacks, 1, "Lucilla Spotlight should apply 1 Glacio Chafe stack");
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  let zoom = buff(slot, "b_zoom");
  __T.setBuffToggle(slot, 0, zoom.id, true);
  slot.toggles.stk_stack_group_1 = 1;
  expectEqual(__T.buffStackCount(slot, zoom, 0), 1, "Lucilla Zoom should cap at 1 stack before Sequence 2");
  resetTeam(["lucilla"]);
  slot = __T.state.slots[0];
  slot.seq = 2;
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  zoom = buff(slot, "b_zoom");
  __T.setBuffToggle(slot, 0, zoom.id, true);
  slot.toggles.stk_stack_group_1 = 4;
  expectEqual(__T.buffStackCount(slot, zoom, 0), 4, "Lucilla Zoom should cap at 4 stacks from Sequence 2");
  assert(__T.resourceControlsForSlot(slot).some((ctrl) => ctrl.id === "filmRoll" && ctrl.max === 10), "Lucilla Sequence 2 should expose 10 Film Roll stacks");

  resetTeam(["rebecca"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  slot.skill = "hunt_na1";
  slot.echo.fields.basicDmg = 50;
  r = __T.compute();
  expectEqual(r.scaledTypeBonus, r.typeBonus * 1.4, "Rebecca C6 should increase Basic Attack DMG Bonus from every source by 40%");
  expectEqual(skill(window.WUWA.chars.rebecca, "c6_extra_hit").multiplier, 900, "Rebecca C6 additional hit should be a separate 900% Basic Attack damage entry");
  assert(!allBuffs(window.WUWA.chars.rebecca).some((item) => item.id === "k6_extra_hit" || item.multAdd === 900), "Rebecca C6 additional hit should not be merged into the triggering skill multiplier");
  const lucyTurret = buff(slot, "b_outro_lucy_mult");
  assert(lucyTurret.zone === "skillMultBonus" && lucyTurret.value === 250 && lucyTurret.defaultActive === false && lucyTurret.skills.includes("outro_preem_choom"), "Rebecca's Lucy-enhanced turret should be a manually confirmed 250% Outro multiplier increase");
}

function v2FullAuditRegressions() {
  resetTeam(["carlotta"]);
  let slot = __T.state.slots[0];
  let controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "moldableCrystals" && ctrl.max === 6), "Carlotta should expose 6 Moldable Crystals");
  assert(controls.some((ctrl) => ctrl.id === "substance" && ctrl.max === 120), "Carlotta should expose 120 Substance");
  slot.resources.substance = 119;
  slot.skill = "heavy_limit";
  let r = __T.compute();
  assert(!__T.availableSkills(slot).some((item) => item.id === "heavy_limit") && r.sk.id === "heavy", "Carlotta Containment Tactics should fall back below full Substance");
  slot.resources.substance = 120;
  r = __T.compute();
  assert(__T.availableSkills(slot).some((item) => item.id === "heavy_limit") && r.sk.id === "heavy_limit", "Carlotta Containment Tactics should unlock at 120 Substance");

  resetTeam(["roccia"]);
  slot = __T.state.slots[0];
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "imagination" && ctrl.max === 300), "Roccia should expose 300 Imagination");
  expectEqual(skill(window.WUWA.chars.roccia, "forte_3_2").formula, "357.86%", "Roccia Reality Recreation should use Real Fantasy Stage 3 multiplier");
  assert(window.WUWA_LANGUAGES.localeData("en-US", "chars", "roccia").skills.some((item) => item.name === "Reality Recreation"), "Roccia Reality Recreation should keep its official English name");
  const magicBox = skill(window.WUWA.chars.roccia, "magic_box");
  assert(magicBox.fixedDamage === 100 && magicBox.category === "echoSkill" && magicBox.damageType === "echoSkill" && magicBox.defaultResourceActive === false, "Roccia Magic Box should be a manually confirmed fixed 100 Echo Skill action");
  expectEqual(window.WUWA_LANGUAGES.localeData("en-US", "chars", "roccia").skills.at(-1).name, "Super Attractive Magic Box - Magic Box DMG", "Roccia Magic Box should use the official English skill name in its derived action label");
  assert(!buff(slot, "k5_heavy").skills.includes("lib"), "Roccia Sequence 5 Heavy Attack multiplier should not leak into Resonance Liberation");

  assert(skill(window.WUWA.chars.rover_aero, "skill_sever").triggerEvents.includes("applyAeroErosion"), "Rover: Aero Skyfall Severance should emit Aero Erosion application event");

  resetTeam(["phoebe"]);
  slot = __T.state.slots[0];
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "gospel" && ctrl.max === 60), "Phoebe should expose 60 Divine Voice");
  assert(controls.some((ctrl) => ctrl.id === "prayer" && ctrl.max === 120), "Phoebe should expose 120 Prayer");
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  assert(!__T.availableSkills(slot).some((item) => item.id === "burst"), "Phoebe base Liberation should be hidden while a mode-specific Liberation is active");
  slot.skill = "burst_confession";
  expectEqual(__T.compute().effect.actionStacks, 8, "Phoebe Confession Liberation should apply 8 Spectro Frazzle stacks");
  slot.seq = 1;
  expectEqual(__T.compute().effect.actionStacks, 10, "Phoebe Sequence 1 Confession Liberation should fill Spectro Frazzle to its cap");
  slot.skill = "starflash_confession";
  slot.resources.gospel = 29;
  assert(!__T.availableSkills(slot).some((item) => item.id === "starflash_confession") && __T.compute().sk.id === "heavy", "Phoebe Confession Starflash should fall back below 30 Divine Voice");
  slot.resources.gospel = 30;
  assert(__T.availableSkills(slot).some((item) => item.id === "starflash_confession") && __T.compute().sk.id === "starflash_confession", "Phoebe Confession Starflash should unlock at 30 Divine Voice");
  slot.seq = 4;
  slot.skill = "na1";
  assert(__T.buffStatus(slot, 0, buff(slot, "k4_res")).applies, "Phoebe Sequence 4 Spectro RES reduction should auto-trigger on Basic Attack");
  slot.skill = "heavy";
  assert(!__T.buffStatus(slot, 0, buff(slot, "k4_res")).applies, "Phoebe Sequence 4 Spectro RES reduction should start unchecked after another action");
  __T.render();
  assert(String(board.innerHTML).includes('data-buff="k4_res"') && !String(board.innerHTML).includes('data-buff="k4_res" checked'), "confirmable Buff checkbox should render unchecked by default");
  __T.setBuffToggle(slot, 0, "k4_res", true);
  assert(__T.buffStatus(slot, 0, buff(slot, "k4_res")).applies, "Phoebe Sequence 4 Spectro RES reduction should apply after confirmation");
  slot.seq = 0;
  slot.skill = "starflash_absolution";
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 1, stackMode: "manual", deepen: 0 };
  assert(__T.buffStatus(slot, 0, buff(slot, "b_starflash_absolution")).applies, "Phoebe Absolution Starflash amplification should require an existing Spectro Frazzle stack");

  resetTeam(["ciaccona"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "na4";
  expectEqual(__T.compute().effect.actionStacks, 1, "Ciaccona Basic Attack Stage 4 should apply 1 Aero Erosion stack");
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "lib_tonic_yellow";
  expectEqual(__T.compute().effect.actionStacks, 1, "Ciaccona yellow Tonic should apply 1 Spectro Frazzle stack");

  resetTeam(["zani"]);
  slot = __T.state.slots[0];
  slot.skill = "na1";
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "blaze" && ctrl.max === 100), "Zani should expose 100 Blaze outside Blazing Form");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_1";
  slot.skill = "forte_nightfall";
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "blaze" && ctrl.max === 150), "Zani should expose 150 Blaze in Blazing Form");
  slot.resources.blaze = 150;
  r = __T.compute();
  expectEqual(r.layers, 40, "Zani Nightfall should consume at most 40 Blaze for multiplier scaling");
  slot.seq = 3;
  slot.skill = "lib_last";
  slot.resources.blaze = 60;
  r = __T.compute();
  expectEqual(r.multAdd, 480, "Zani Sequence 3 Final Advent should add 8% multiplier per Blaze consumed");
  expectEqual(r.panel.baseMult, 1754.08, "Zani Sequence 3 Final Advent should add the current Blaze-scaled multiplier");

  resetTeam(["cartethyia"]);
  slot = __T.state.slots[0];
  __T.state.effectCalc = { key: "windErosion", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "na4";
  expectEqual(__T.compute().effect.actionStacks, 1, "Cartethyia Basic Attack Stage 4 should apply 1 Aero Erosion stack");
  slot.skill = "skill";
  expectEqual(__T.compute().effect.actionStacks, 2, "Cartethyia Resonance Skill should apply 2 Aero Erosion stacks");
  slot.skill = "intro_past";
  expectEqual(__T.compute().effect.actionStacks, 2, "Cartethyia's own Intro Skill should apply 2 Aero Erosion stacks");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  slot.seq = 3;
  slot.skill = "fl_na5";
  expectEqual(__T.compute().effect.actionStacks, 2, "Cartethyia Sequence 3 Fleurdelys Basic Attack Stage 5 should apply 2 Aero Erosion stacks");
  expectEqual(__T.buffStackCount(slot, buff(slot, "k1_cd"), 0), 4, "Cartethyia Sequence 1 Conviction Crit. DMG should follow 120 Resolve");
  slot.resources.resolve = 60;
  expectEqual(__T.buffStackCount(slot, buff(slot, "k1_cd"), 0), 2, "Cartethyia Sequence 1 Conviction Crit. DMG should update every 30 Resolve");
  slot.resources.resolve = 120;
  slot.seq = 6;
  slot.skill = "lib_tideblade";
  expectEqual(__T.compute().effect.actionStacks, 6, "Cartethyia Sequence 6 Tideblade should fill Aero Erosion to the current cap");
  slot.seq = 4;
  slot.skill = "fl_na5";
  assert(__T.buffStatus(slot, 0, buff(slot, "k4_all")).applies, "Cartethyia Sequence 4 all-Attribute bonus should auto-trigger when the current skill applies an abnormal effect");

  resetTeam(["galbrena"]);
  slot = __T.state.slots[0];
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "afterflame" && ctrl.max === 40), "Galbrena should expose 40 Afterflame");
  slot.toggles[__T.stateChoiceKey("state_1")] = "state_1_option_1";
  slot.skill = "seraphic_1";
  expectEqual(__T.compute().rawTotals.vulnerability, 60, "Galbrena full Afterflame should amplify Hypostasis attacks by 60%");
  slot.resources.afterflame = 20;
  expectEqual(__T.compute().rawTotals.vulnerability, 30, "Galbrena Afterflame amplification should follow the resource value");

  resetTeam(["augusta"]);
  slot = __T.state.slots[0];
  assert(!__T.availableSkills(slot).some((item) => item.id === "lib_immortal"), "Augusta Undying Sun should stay hidden outside Wealward of Freyja");
  slot.toggles[__T.stateChoiceKey("phase_1")] = "phase_1_option_1";
  assert(__T.availableSkills(slot).some((item) => item.id === "lib_immortal"), "Augusta Undying Sun should become available in Wealward of Freyja");

  resetTeam(["buling"]);
  slot = __T.state.slots[0];
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "trigramMountain") && controls.some((ctrl) => ctrl.id === "trigramThunder"), "Buling should expose Mountain and Thunder Trigrams");
  slot.resources.trigramMountain = 1;
  slot.resources.trigramThunder = 1;
  slot.skill = "heavy_yi";
  assert(!__T.compute().resourceBlocked, "Buling Mountain Over Thunder should require one Trigram of each type");
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.skill = "intro";
  expectEqual(__T.compute().effect.actionStacks, 4, "Buling Intro should apply 4 Electro Flare stacks");
  slot.toggles[__T.stateChoiceKey("field_1")] = "field_1_option_1";
  slot.skill = "field_tick";
  expectEqual(__T.compute().effect.actionStacks, 2, "Buling Five Thunders Spell Array should apply 2 Electro Flare stacks per tick");
  slot.seq = 5;
  slot.skill = "forte_lib";
  expectEqual(__T.compute().effect.actionStacks, 6, "Buling chain 5 should apply 6 Electro Flare stacks when Five Thunders Spell Array is generated");

  resetTeam(["chisa"]);
  slot = __T.state.slots[0];
  controls = __T.resourceControlsForSlot(slot);
  assert(controls.some((ctrl) => ctrl.id === "lifethreadJetstream" && ctrl.max === 100), "Chisa should expose 100 Lifethread - Jetstream");
  __T.state.effectCalc = { key: "havocBane", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_1";
  slot.skill = "na1";
  expectEqual(__T.compute().effect.actionStacks, null, "Chisa should not apply Havoc Bane through Unseen Snare before chain 4");
  slot.seq = 4;
  expectEqual(__T.compute().effect.actionStacks, 1, "Chisa direct damage to an Unseen Snare target should apply 1 Havoc Bane stack");
}

function v1FullAuditRegressions() {
  const resourceCases = [
    ["baizhi", "concentration", 4],
    ["chixia", "thermobaricBullets", 70],
    ["chixia", "dakaDakaShots", 30],
    ["jiyan", "resolve", 60],
    ["rover_spectro", "diminutiveSound", 100],
    ["taoqi", "resolvingCaliber", 3],
    ["zhezhi", "afflatus", 90],
    ["zhezhi", "painterDelight", 2],
    ["camellya", "crimsonPistil", 100],
  ];
  resourceCases.forEach(([charId, resourceId, max]) => {
    resetTeam([charId]);
    const control = __T.resourceControlsForSlot(__T.state.slots[0]).find((item) => item.id === resourceId);
    assert(control?.max === max, `${charId} should expose ${resourceId} with cap ${max}`);
  });

  resetTeam(["baizhi"]);
  let slot = __T.state.slots[0];
  slot.seq = 2;
  slot.resources.concentration = 3;
  assert(__T.buffStatus(slot, 0, buff(slot, "k2_glacio")).gated?.includes("念意达到4"), "Baizhi Sequence 2 should require all 4 Concentration");

  const formalResourceIds = {
    encore: "mayhem",
    mortefi: "annoyance",
    rover_spectro: "diminutiveSound",
    verina: "photosynthesisEnergy",
    yinlin: "judgmentPoints",
    xiangliyao: "capacity",
  };
  Object.entries(formalResourceIds).forEach(([charId, resourceId]) => {
    assert((window.WUWA.chars[charId].resources || []).some((item) => item.id === resourceId), `${charId} should use official resource id ${resourceId}`);
  });

  assert(skill(window.WUWA.chars.baizhi, "skill").triggerEvents.includes("heal"), "Baizhi Emergency Plan should emit heal");
  assert(skill(window.WUWA.chars.verina, "lib_coordinated").triggerEvents.includes("heal"), "Verina coordinated attack should emit heal");
  assert(skill(window.WUWA.chars.danjin, "heavy_2").triggerEvents.includes("heal"), "Danjin Chaoscleave should emit heal");
  assert(!skill(window.WUWA.chars.danjin, "heavy_3").triggerEvents?.includes("heal"), "Danjin Scatterbloom should not emit heal");
  assert(skill(window.WUWA.chars.jianxin, "forte_channel").triggerEvents.includes("shield"), "Jianxin Zhoutian channel should emit shield");
  resetTeam(["rover_spectro"]);
  slot = __T.state.slots[0];
  slot.skill = "burst";
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 0, stackMode: "action", deepen: 0 };
  expectEqual(__T.compute().effect.actionStacks, 6, "Rover: Spectro Resonance Liberation should apply 6 Spectro Frazzle stacks");
  assert(skill(window.WUWA.chars.taoqi, "forte_timed_counters_3").triggerEvents.includes("shield"), "Taoqi Timed Counters should emit shield");

  resetTeam(["danjin"]);
  slot = __T.state.slots[0];
  assert(!__T.buffStatus(slot, 0, buff(slot, "b1")).applies, "Danjin Incinerating Will amplification should require the target mark");
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_1";
  assert(__T.buffStatus(slot, 0, buff(slot, "b1")).applies, "Danjin Incinerating Will amplification should apply to a marked target");

  resetTeam(["yinlin"]);
  slot = __T.state.slots[0];
  slot.skill = "skill_lightning_execution";
  assert(__T.buffStatus(slot, 0, buff(slot, "b1")).applies, "Yinlin Magnetic State Crit. Rate should follow Lightning Execution's implied state");

  const formCases = [
    ["calcharo", "state_1", "state_1_option_1", "lib_hounds_1"],
    ["encore", "state_1", "state_1_option_1", "lib_cosmos_frolicking_1"],
    ["jiyan", "state_1", "state_1_option_1", "lib_lance1"],
    ["lingyang", "status_1", "status_1_option_1", "forte_feral_gyrate_1"],
    ["rover_havoc", "state_1", "state_1_option_1", "umbra_na1"],
    ["yuanwu", "state_1", "state_1_option_1", "na1_2"],
    ["xiangliyao", "buff_1", "buff_1_option_1", "lib_pivot_1"],
    ["camellya", "state_1", "state_1_option_1", "skill_vining_waltz_1"],
  ];
  formCases.forEach(([charId, stateId, stateValue, skillId]) => {
    resetTeam([charId]);
    const slot = __T.state.slots[0];
    assert(!__T.availableSkills(slot).some((item) => item.id === skillId), `${charId}.${skillId} should stay hidden outside its form`);
    slot.toggles[__T.stateChoiceKey(stateId)] = stateValue;
    assert(__T.availableSkills(slot).some((item) => item.id === skillId), `${charId}.${skillId} should appear inside its form`);
  });

  resetTeam(["jinhsi"]);
  slot = __T.state.slots[0];
  assert(!__T.availableSkills(slot).some((item) => item.id === "loong_na1"), "Jinhsi Incarnation attacks should stay hidden in normal phase");
  assert(!__T.availableSkills(slot).some((item) => item.id === "skill_overflowing_radiance"), "Jinhsi Overflowing Radiance should require its 5-second window");
  slot.toggles[__T.stateChoiceKey("mechanic_1")] = "mechanic_1_option_1";
  assert(__T.availableSkills(slot).some((item) => item.id === "skill_overflowing_radiance"), "Jinhsi Overflowing Radiance should appear in its trigger window");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_1";
  assert(__T.availableSkills(slot).some((item) => item.id === "loong_na1"), "Jinhsi Incarnation attacks should appear in Incarnation");
  slot.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_2";
  assert(__T.availableSkills(slot).some((item) => item.id === "forte_illuminous_epiphany_stella"), "Jinhsi Illuminous Epiphany should appear in Ordination Glow");

  resetTeam(["zhezhi"]);
  slot = __T.state.slots[0];
  assert(!__T.availableSkills(slot).some((item) => item.id === "forte_stroke_genius"), "Zhezhi Stroke of Genius should require a nearby Phantasmic Imprint");
  slot.toggles[__T.stateChoiceKey("mechanic_1")] = "mechanic_1_option_1";
  assert(__T.availableSkills(slot).some((item) => item.id === "forte_stroke_genius"), "Zhezhi Stroke of Genius should appear near a Phantasmic Imprint");
  slot.skill = "forte_creations_zenith";
  slot.resources.painterDelight = 1;
  assert(__T.compute().resourceBlocked, "Zhezhi Creation's Zenith should require 2 Painter's Delight stacks");
  slot.resources.painterDelight = 2;
  assert(!__T.compute().resourceBlocked, "Zhezhi Creation's Zenith should unlock at 2 Painter's Delight stacks");

  expectEqual(skill(window.WUWA.chars.zhezhi, "k6_white_crane").formula, "119.29% × 3", "Zhezhi Sequence 6 White Crane should use the official formula");
  expectEqual(skill(window.WUWA.chars.camellya, "forte_ephemeral_2").formula, "1262.45%", "Camellya Perennial should expose Ephemeral's numeric multiplier");
  expectEqual(window.WUWA_LANGUAGES.localeData("en-US", "chars", "shorekeeper").resources[0].label, "Empirical Data", "Shorekeeper resource should use the official English name");
}

function perStackLocalizationValuesMatch() {
  const patterns = {
    "zh-CN": /每(?:1)?层[^%]{0,50}?([\d.]+)%/,
    "en-US": /\+([\d.]+)% per stack/i,
    "ja-JP": /1スタックにつき\+([\d.]+)%/,
    ko: /스택당 \+([\d.]+)%/,
  };
  const bad = [];
  Object.entries(patterns).forEach(([locale, pattern]) => {
    Object.values(window.WUWA.chars).forEach((c) => {
      const pack = window.WUWA_LANGUAGES.localeData(locale, "chars", c.id) || {};
      const groups = [[c.buffs || [], pack.buffs || [], "base"]];
      (c.chain || []).forEach((node, index) => groups.push([node.buffs || [], pack.chain?.[index]?.buffs || [], `C${node.seq}`]));
      groups.forEach(([buffs, texts, group]) => buffs.forEach((item, index) => {
        if (!item.maxStacks || item.value == null) return;
        const text = [texts[index]?.excerpt, texts[index]?.desc].filter(Boolean).join(" ");
        const match = text.match(pattern);
        if (!match) return;
        const shown = Number(match[1]);
        const expected = item.value / item.maxStacks;
        if (Math.abs(shown - expected) > 0.001) bad.push(`${locale} ${c.id}.${group}.${item.id}: ${shown} != ${expected}`);
      }));
    });
  });
  assert(!bad.length, `localized per-stack values should use per-stack amounts, not full-stack totals:\n${bad.join("\n")}`);
}

function iconAssetsUseSonataSets() {
  const assets = window.WUWA_ICON_ASSETS || {};
  assert(assets.sonatas && !assets.echoes, "icon assets should use sonata set icons, not lead echo icons");
  assert(assets.elements?.none === "assets/icons/elements/physical.webp" && fs.existsSync(path.join(root, assets.elements.none)), "the neutral target attribute should use a local physical icon");
  const stableCharacters = Object.values(window.WUWA.chars).filter((c) => !c.betaVersion);
  const missingCharacters = stableCharacters.filter((c) => !c.portrait || assets.characters?.[c.id] !== c.portrait || !fs.existsSync(path.join(root, c.portrait))).map((c) => c.id);
  assert(!missingCharacters.length, `stable character icons should be local and attached: ${missingCharacters.join(", ")}`);
  const stableWeapons = weapons.filter((weapon) => !weapon.betaVersion);
  const missingWeapons = stableWeapons.filter((weapon) => !weapon.icon || assets.weapons?.[weapon.id] !== weapon.icon || !fs.existsSync(path.join(root, weapon.icon))).map((weapon) => weapon.id);
  assert(!missingWeapons.length, `stable weapon icons should be local and attached: ${missingWeapons.join(", ")}`);
  const stableSonatas = sonatas.filter((set) => !set.betaVersion);
  const missing = stableSonatas.filter((set) => !set.icon || assets.sonatas[String(set.id)] !== set.icon).map((set) => set.name);
  assert(!missing.length, `sonata icons should attach to echo sets: ${missing.join(", ")}`);
  const leadIcons = sonatas.flatMap((set) => [].concat(set.leads || [], set.lead || []).filter((lead) => lead.icon).map((lead) => `${set.name}/${lead.echo}`));
  assert(!leadIcons.length, `lead echoes should not receive set icons: ${leadIcons.join(", ")}`);
  const targetData = window.WUWA_TARGET_DATA;
  const gameplayIcon = (buff) => {
    const ref = buff.localeRef || {};
    if (ref.kind === "whiwaItem") return assets.targetGameplay?.whiwa?.[String(ref.itemId)];
    if (ref.kind === "matrixBuff") return assets.targetGameplay?.dpmatrix?.[String(ref.buffId)];
    return "";
  };
  const gameplayWithArtwork = Object.values(targetData.gameplayBuffs).filter((buff) => ["whiwaItem", "matrixBuff"].includes(buff.localeRef?.kind));
  const missingGameplayIcons = gameplayWithArtwork.filter((buff) => {
    const icon = gameplayIcon(buff);
    return !icon || !fs.existsSync(path.join(root, icon));
  }).map((buff) => buff.id);
  assert(!missingGameplayIcons.length, `Whiwa Tokens and Matrix enhancements should have local icons: ${missingGameplayIcons.slice(0, 20).join(", ")}`);
  const targetIconPaths = [
    ...Object.values(assets.targetGameplay?.whiwa || {}),
    ...Object.values(assets.targetGameplay?.dpmatrix || {}),
  ];
  assert(!assets.targetMonsters && !assets.targetMatrix && !assets.targetGameplay?.toa, "target icon manifest should omit monster, wave, and ToA effect artwork");
  assert(targetIconPaths.length && targetIconPaths.every((icon) => icon.startsWith("assets/icons/targets/gameplay/") && !/https?:\/\//i.test(icon)), "Token and enhancement icons should use local asset paths only");
}

function resonanceChainActionCoverageRegressions() {
  const directOutroRates = [
    ["jiyan", "outro_discipline", 313.4],
    ["calcharo", "outro_shadowy_raid", 587.94],
    ["chixia", "outro_leaping_flames", 530],
    ["encore", "outro_thermal_field", 176.76],
    ["lingyang", "outro_frosty_marks", 587.94],
    ["xiangliyao", "outro_chain_rule", 237.63],
    ["carlotta", "outro_closing_remark", 794.2],
    ["phoebe", "outro_attentive_heart", 528.41],
    ["phoebe", "outro_attentive_confession", 528.41],
    ["galbrena", "outro_ashen_pursuit", 795],
    ["qiuyuan", "outro_strike_before_ready", 100, "echoSkill"],
    ["iuno", "outro_from_gloom", 100],
    ["lynae", "outro_hit_the_road", 100],
    ["luukherssen", "outro_last_light", 500],
    ["sigrika", "outro_very_moment", 795],
    ["rebecca", "outro_preem_choom", 2.5],
  ];
  directOutroRates.forEach(([charId, skillId, multiplier, damageType = "outroSkill"]) => {
    const action = skill(window.WUWA.chars[charId], skillId);
    expectEqual(action.category, "outroSkill", `${charId} direct Outro category`);
    expectEqual(action.damageType, damageType, `${charId} direct Outro damage type`);
    expectEqual(action.multiplier, multiplier, `${charId} direct Outro multiplier`);
  });
  const zaniOutro = skill(window.WUWA.chars.zani, "outro_beacon");
  expectEqual(zaniOutro.category, "outroSkill", "Zani direct Outro category");
  expectEqual(zaniOutro.damageType, "lightNoise", "Zani direct Outro damage type");
  expectEqual(zaniOutro.multiplier, 150, "Zani direct Outro multiplier");

  resetTeam(["jiyan"]);
  let slot = __T.state.slots[0];
  slot.skill = "outro_discipline";
  slot.seq = 4;
  expectEqual(__T.compute().panel.baseMult, 313.4, "Jiyan Discipline base multiplier");
  slot.seq = 5;
  expectEqual(__T.compute().panel.baseMult, 433.4, "Jiyan chain 5 Discipline multiplier");

  resetTeam(["xiangliyao"]);
  slot = __T.state.slots[0];
  slot.skill = "outro_chain_rule";
  slot.seq = 4;
  expectEqual(__T.compute().panel.baseMult, 237.63, "Xiangli Yao Chain Rule base multiplier");
  slot.seq = 5;
  expectEqual(__T.compute().panel.baseMult, 459.63, "Xiangli Yao chain 5 Chain Rule multiplier");

  resetTeam(["luukherssen"]);
  slot = __T.state.slots[0];
  slot.skill = "outro_last_light";
  slot.seq = 5;
  expectEqual(__T.compute().totals.typeBonus, 80, "Luuk Herssen chain 5 Outro DMG Bonus");

  const yinlin = window.WUWA.chars.yinlin;
  expectEqual(skill(yinlin, "c6_judgement_strike").multiplier, 419.59, "Yinlin chain 6 Judgement Strike per-trigger multiplier");
  resetTeam(["yinlin"]);
  slot = __T.state.slots[0];
  slot.seq = 6;
  slot.skill = "c6_judgement_strike";
  expectEqual(__T.compute().panel.baseMult, 1678.36, "Yinlin chain 6 four-trigger total multiplier");

  expectEqual(skill(window.WUWA.chars.carlotta, "c3_death_knell").multiplier, 1032.18, "Carlotta chain 3 Kaleidoscope Sparks multiplier");
  expectEqual(skill(window.WUWA.chars.mortefi, "c1_marcato_duet").multiplier, 63.62, "Mortefi chain 1 two-Marcato total multiplier");
  expectEqual(skill(window.WUWA.chars.mortefi, "c5_marcato_quartet").multiplier, 63.62, "Mortefi chain 5 reduced four-Marcato total multiplier");
  expectEqual(skill(window.WUWA.chars.qiuyuan, "c3_outro_sheath_fallen").multiplier, 500, "Qiuyuan chain 3 replacement Outro multiplier");
  expectEqual(skill(window.WUWA.chars.verina, "c6_coordinated_blossom").multiplier, 9.95, "Verina chain 6 coordinated attack multiplier");

  resetTeam(["phoebe"]);
  slot = __T.state.slots[0];
  slot.skill = "outro_attentive_heart";
  slot.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  slot.seq = 1;
  assert(Math.abs(__T.compute().panel.skillMult * 100 - 1875.8555) < 0.000001, "Phoebe Absolution Outro should multiply its base by 3.55");
  slot.seq = 2;
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 1, stackMode: "manual", deepen: 0 };
  expectEqual(__T.compute().totals.amplify, 120, "Phoebe chain 2 Absolution Outro amplification");

  resetTeam(["zani"]);
  slot = __T.state.slots[0];
  slot.skill = "outro_beacon";
  slot.toggles[__T.stateChoiceKey("target_1")] = "target_1_option_1";
  __T.state.effectCalc = { key: "lightNoise", providerIdx: 0, stacks: 1, stackMode: "manual", deepen: 0 };
  slot.toggles.stk_heliacal_ember = 60;
  __T.setBuffToggle(slot, 0, "b_outro_ember_amp", true);
  expectEqual(__T.compute().totals.amplify, 600, "Zani Outro should scale to 600% Light Noise amplification at 60 Ember stacks");

  resetTeam(["suisui"]);
  slot = __T.state.slots[0];
  let baseFlower = buff(slot, "b_outro_flower_atk");
  slot.seq = 0;
  assert(__T.buffStatus(slot, 0, baseFlower).gated !== "已被高链效果替换", "Suisui base Undulating Mist ATK trigger should exist at sequence 0");
  slot.seq = 1;
  assert(__T.buffStatus(slot, 0, baseFlower).gated === "已被高链效果替换", "Suisui sequence 1 should replace the base Undulating Mist trigger");
  assert(__T.buffStatus(slot, 0, buff(slot, "c1_outro_flower_atk")).gated !== "需 1 链", "Suisui sequence 1 expanded Undulating Mist trigger should be available");

  resetTeam(["hiyuki", "suisui"]);
  const hiyuki = __T.state.slots[0];
  hiyuki.seq = 6;
  hiyuki.toggles.stk_stack_group_1 = 2;
  __T.setBuffToggle(hiyuki, 0, "b_snow_rust_cd", true);
  __T.state.effectCalc = { key: "frost", providerIdx: 1, stacks: 1, stackMode: "manual", deepen: 0 };
  expectEqual(__T.compute().effect.extraRate, 590, "Hiyuki chain 6 should preserve the 102% base plus 488% increase for team triggers");
  __T.state.outputIdx = 1;
  expectEqual(__T.compute().effect.extraRate, 0, "Hiyuki chain 6 team trigger should require Hiyuki to be active");
}

function characterAuditLanguageInvariance() {
  const L = window.WUWA_LANGUAGES;
  for (const id of window.WUWA.order) {
    for (const seq of [0, 6]) {
      resetTeam([id]);
      __T.state.slots[0].seq = seq;
      const config = structuredClone(__T.state);
      let baseline;
      for (const lang of SUPPORTED_LANGS) {
        Object.assign(__T.state, structuredClone(config), { lang });
        L.set(lang);
        L.applyData(window.WUWA, window.WUWA_DATA, window.WUWA_SONATAS);
        const result = __T.compute();
        const values = JSON.stringify({
          normal: result.normal, expected: result.expected, crit: result.critHit,
          skill: result.sk?.id, panel: result.panel,
          totals: Object.fromEntries(Object.entries(result.rawTotals).filter(([, value]) => typeof value === "number")),
        });
        if (baseline == null) baseline = values;
        expectEqual(values, baseline, `${id} sequence ${seq} damage must remain identical in ${lang}`);
      }
    }
  }
  __T.state.lang = "zh-CN";
  __T.render();
}

function weaponAuditLanguageInvariance() {
  const L = window.WUWA_LANGUAGES;
  const baseline = new Map();
  const displayFields = new Set(["label", "source", "excerpt", "desc", "trigger"]);
  const cases = window.WUWA_DATA.weapons.flatMap((weapon) => [1, 2, 3, 4, 5].map((rank) => [weapon.id, rank]));
  for (const lang of SUPPORTED_LANGS) {
    L.set(lang);
    L.applyData(window.WUWA, window.WUWA_DATA, window.WUWA_SONATAS);
    cases.forEach(([id, rank]) => {
      const key = `${id}:${rank}`;
      const buffs = window.WUWA_EQUIPMENT.weaponBuffs(id, rank);
      const values = JSON.stringify(buffs.map((b) => Object.fromEntries(Object.entries(b).filter(([field]) => !displayFields.has(field)))));
      if (!baseline.has(key)) baseline.set(key, values);
      expectEqual(values, baseline.get(key), `${key} weapon mechanics must remain identical in ${lang}`);
    });
  }
  __T.state.lang = "zh-CN";
  __T.render();
}

function fullCharacterAuditRegressions() {
  const near = (actual, expected, message) => assert(Math.abs(actual - expected) < 0.0001, `${message}: expected ${expected}, got ${actual}`);
  const stateChoice = (slot, id, value) => { slot.toggles[__T.stateChoiceKey(id)] = value; };
  const effectiveMultiplier = () => __T.compute().panel.skillMult * 100;
  const W = window.WUWA;

  for (const [id, seq, skillId, stateId, stateValue, resource, layers, expected] of [
    ["jinhsi", 6, "forte_illuminous_epiphany_stella", "form_1", "form_1_option_2", "incandescence", 50, 3733.634],
    ["zani", 6, "forte_nightfall", "form_1", "form_1_option_1", "blaze", 40, 1113.882],
    ["phrolova", 2, "scarlet_coda", "mechanic_1", "mechanic_1_option_1", null, 14, 3177.755],
  ]) {
    resetTeam([id]);
    const slot = __T.state.slots[0];
    slot.seq = seq;
    slot.skill = skillId;
    stateChoice(slot, stateId, stateValue);
    if (resource) slot.resources[resource] = layers;
    else slot.layers = layers;
    near(effectiveMultiplier(), expected, `${id} should multiply its base and resource components once`);
    assert(!allBuffs(W.chars[id]).some((b) => b.perStackBonus), `${id} should have no duplicate resource multiplier`);
  }

  resetTeam(["jiyan"]);
  let slot = __T.state.slots[0];
  slot.seq = 6;
  slot.skill = "forte_finale";
  __T.setBuffToggle(slot, 0, "k6_momentum", true);
  for (const [stacks, multiplier] of [[0, 714.55], [1, 1572.01], [2, 2429.47]]) {
    slot.toggles.stk_k6_momentum = stacks;
    near(effectiveMultiplier(), multiplier, `Jiyan Finale with ${stacks} Momentum stacks`);
  }

  resetTeam(["lucy"]);
  slot = __T.state.slots[0];
  stateChoice(slot, "status_1", "status_1_option_1");
  slot.skill = "heavy_multithread_sql";
  slot.toggles[__T.resourceKey("SQL")] = true;
  near(effectiveMultiplier(), 882.82, "Lucy SQL should multiply Multi-threading by 3.7");
  slot.seq = 2;
  near(effectiveMultiplier(), 1574.76, "Lucy Sequence 2 SQL should multiply Multi-threading by 6.6");
  slot.skillLevels.basicAttack = 1;
  near(effectiveMultiplier(), 792, "Lucy Sequence 2 SQL should preserve its multiplier at skill level 1");

  resetTeam(["denia", "mornye"]);
  slot = __T.state.slots[0];
  stateChoice(slot, "mode_1", "mode_1_option_2");
  stateChoice(slot, "buff_1", "buff_1_option_2");
  stateChoice(__T.state.slots[1], "field_1", "field_1_option_1");
  expectEqual(__T.buffValue(slot, buff(slot, "b_etched_tune_scale"), 0), 40, "Denia should convert Mornye's active 50% Off-Tune Buildup bonus into 40 Tune Break Boost");

  resetTeam(["qingxiao"]);
  slot = __T.state.slots[0];
  slot.seq = 3;
  slot.resources.world_in_chorus = 0;
  slot.toggles.stk_k3_world_in_chorus_mult = 25;
  expectEqual(__T.buffValue(slot, buff(slot, "k3_world_in_chorus_mult"), 0), 0, "Stale manual Buff stacks must not override zero World in Chorus");
  slot.resources.world_in_chorus = 7;
  expectEqual(__T.buffValue(slot, buff(slot, "k3_world_in_chorus_mult"), 0), 21, "World in Chorus Buff should follow seven actual resource stacks");
  __T.render();
  assert(!String(board.innerHTML).includes('data-stack-key="stk_k3_world_in_chorus_mult"'), "Resource-driven Buffs should not expose an independent stack input");

  for (const [id, stateId, value, modeId, modeValue] of [
    ["lynae", "target_2", "target_2_option_2", "mode_1", "mode_1_option_2"],
    ["luukherssen", "target_1", "target_1_option_1"],
  ]) {
    resetTeam([id]);
    slot = __T.state.slots[0];
    if (modeId) stateChoice(slot, modeId, modeValue);
    stateChoice(slot, stateId, value);
    __T.state.offsetCalc = { key: "state", providerIdx: 0, stateId, stateValue: value, stacks: 999 };
    let result = __T.compute();
    expectEqual(result.offset.stacks, 2, `${id} alone must clamp real Interfered stacks to two`);
    expectEqual(result.offset.effectiveStacks, 2, `${id} base Interfered response uses real target stacks`);
    if (id === "luukherssen") {
      slot.seq = 6;
      result = __T.compute();
      expectEqual(result.offset.stacks, 2, "Luuk Herssen Sequence 6 must not change real target stacks");
      expectEqual(result.offset.effectiveStacks, 4, "Luuk Herssen Sequence 6 should add two virtual stacks above the real cap");
      near(result.offset.finalDmgGain, 4.8, "Luuk Herssen alone at Sequence 6 should calculate the four effective stacks once");
    }
  }

  resetTeam(["luukherssen", "mornye", "denia"]);
  slot = __T.state.slots[0];
  stateChoice(slot, "target_1", "target_1_option_1");
  __T.state.offsetCalc = { key: "state", providerIdx: 0, stateId: "target_1", stateValue: "target_1_option_1", stacks: 999 };
  expectEqual(__T.compute().offset.stackCap, 3, "Denia in Fusion Burst mode must not raise the Tune Strain cap");
  stateChoice(__T.state.slots[2], "mode_1", "mode_1_option_2");
  expectEqual(__T.compute().offset.stackCap, 4, "Three active Tune Strain cap providers should raise the cap to four");
  slot.seq = 6;
  expectEqual(__T.compute().offset.effectiveStacks, 6, "Luuk Herssen Sequence 6 should add two virtual stacks to a full team's four real stacks");
  near(__T.compute().offset.finalDmgGain, 7.2, "Full-team Luuk Herssen Sequence 6 should calculate six effective stacks once");
  __T.state.offsetCalc.stacks = 0;
  expectEqual(__T.compute().offset.effectiveStacks, 0, "Luuk Herssen Sequence 6 must not create interference on an unafflicted target");

  resetTeam(["chixia"]);
  slot = __T.state.slots[0];
  slot.skill = "outro_leaping_flames";
  slot.skillLevels.outroSkill = 1;
  expectEqual(__T.compute().panel.baseMult, 530, "Chixia Outro's fixed multiplier must not scale down");
  resetTeam(["calcharo"]);
  slot = __T.state.slots[0];
  slot.skill = "lib_necessary";
  slot.skillLevels.introSkill = 1;
  slot.skillLevels.resonanceLiberation = 10;
  expectEqual(__T.compute().panel.baseMult, 397.62, "Calcharo Necessary Means must inherit Resonance Liberation level");
  slot.skillLevels.resonanceLiberation = 1;
  expectEqual(__T.compute().panel.baseMult, 200, "Calcharo Necessary Means should use its exact level-1 value");
  expectEqual(window.WUWA_RULES.skillValueAtLevel(skill(W.chars.rebecca, "hack_meltdown"), "multiplier", 7), 1882.15, "Rebecca's level-7 response should use recorded damage instead of an approximate global ratio");

  resetTeam(["lupa"]);
  slot = __T.state.slots[0];
  slot.resources.wolfSoul = 2;
  slot.skill = "wolfdance";
  expectEqual(__T.compute().sk.id, "wolfdance", "Lupa without Burning Matchpoint should keep the regular Wolfdance");
  stateChoice(slot, "state_1", "state_1_option_1");
  expectEqual(__T.compute().sk.id, "wolfdance_primal", "Lupa with Burning Matchpoint should select the enhanced Wolfdance");
  stateChoice(slot, "state_1", "");
  slot.seq = 6;
  expectEqual(__T.compute().sk.id, "wolfdance_primal_c6", "Lupa Sequence 6 should allow enhanced Wolfdance without Burning Matchpoint");

  resetTeam(["sigrika"]);
  slot = __T.state.slots[0];
  slot.resources.hopeRune = 1;
  slot.resources.answerRune = 1;
  slot.skill = "rune_source";
  expectEqual(__T.compute().sk.id, "rune_source", "Sigrika's added Rune Outburst should not hide the initial Source damage");
  expectEqual(__T.compute().panel.baseMult, 132.51, "Sigrika's initial Source damage should remain separately settleable");

  resetTeam(["mornye"]);
  slot = __T.state.slots[0];
  slot.skill = "air";
  const baseDamage = __T.compute().normal;
  slot.echo.fields.basicDmg = 100;
  assert(__T.compute().normal > baseDamage, "Mornye Mid-air Attack must receive Basic Attack damage bonus");
  assert(skill(W.chars.rover_spectro, "dodge").damageType === "heavy" && skill(W.chars.yangyang, "dodge").damageType === "heavy", "Spectro Rover and Yangyang counters should use Heavy Attack damage");
  expectEqual(skill(W.chars.jinhsi, "loong_heavy").damageType, "basic", "Jinhsi Incarnation Heavy Attack should use Basic Attack damage");
}

function v37SuomingRegressions() {
  const c = window.WUWA.chars.suoming;
  assert(c?.debut === 3.7 && c.betaVersion == null, "Suoming should be official v3.7 data");
  assert(c.element === "electro" && c.weaponType === 2 && c.quality === 5 && c.signatureWeaponId === "unspoken_rue", "Suoming should use the official element, Sword, rarity, and signature");
  assert(c.base.hp === 10300 && c.base.attack === 462 && c.base.defense === 1112 && c.base.breakAmp === 0, "Suoming should use the official floored level-90 panel");
  assert(c.base.tree.critRate === 8 && c.base.tree.attackPct === 12, "Suoming should total her official stat nodes");
  assert(c.portrait === "assets/icons/characters/suoming.webp" && fs.existsSync(path.join(root, c.portrait)), "Suoming should use the downloaded official portrait");
  assert(c.echoSet === 360236, "Suoming should default to Heart of Sworn Vigil");
  assert(c.skills.length === 24 && c.chain.length === 6, "Suoming should expose all 24 official damage entries and six sequences");

  const intros = ["intro", "unfurled_intro", "unison_intro", "unison_unfurled_intro"];
  const engraved = ["forte_engraved", "forte_engraved_hold"];
  assert(intros.every((id) => skill(c, id).category === "introSkill" && skill(c, id).damageType === "basic"), "All four Suoming intros should settle as Basic Attack damage");
  assert(["forte_sealed", "forte_unforsaken", ...engraved].every((id) => skill(c, id).damageType === "basic"), "Suoming Forte damage should settle as Basic Attack damage");
  expectEqual(skill(c, "lib").multiplier, 695.88, "Suoming Liberation level-10 multiplier");
  expectEqual(skill(c, "lib_coordinated").multiplier, 59.65, "Suoming Blight Rain single-hit multiplier");
  expectEqual(skill(c, "forte_engraved").multiplier, 1551.41, "Suoming Engraved Heart release multiplier");
  expectEqual(skill(c, "forte_engraved_hold").multiplier, 387.92, "Suoming Engraved Heart held portion multiplier");
  assert(skill(c, "lib_coordinated").triggeredDamage === true && skill(c, "lib_coordinated").damageTags.includes("coordinated"), "Blight Rain should be a separate summoned hit, never a new Liberation cast");
  const gain = c.skillEvents.find((event) => event.event === "gainUnison");
  const response = c.skillEvents.find((event) => event.event === "unisonResponse");
  assert(gain?.skills?.length === 1 && gain.skills[0] === "lib", "Only Suoming's direct Liberation should grant Unison");
  assert(response?.requiresResource === "unison_response" && response.defaultResourceActive === false && response.requiresUnison === true, "Unison response events should require explicit response confirmation and recipient eligibility");
  assert(c.unison.boonGrants[0].afterAction === true && c.unison.boonGrants[0].stacks === 1 && c.unison.boonGrants[0].maxContribution === 1, "Response grants should be recorded after the action and must not count in the current Intro");
  const c3Grant = c.unison.boonGrants.find((grant) => grant.seq === 3);
  assert(c3Grant?.manual === true && c3Grant.cooldown === 25 && c3Grant.duration === 30 && c3Grant.maxContribution === 1, "Sequence 3 should preserve its manual 25-second grant cooldown and the one-contribution cap");

  for (const [locale, name] of Object.entries({ "zh-CN": "锁暝", "en-US": "Suoming", ko: "쇄명", "ja-JP": "鎖暝" })) {
    const pack = window.WUWA_LANGUAGES.localeData(locale, "chars", "suoming");
    assert(pack?.name === name && pack.skills.length === 24 && pack.chain.length === 6 && pack.resources.length === 2, locale + " Suoming should localize every action, sequence, and numeric resource");
  }

  const phase = (slot, value) => { slot.toggles[__T.stateChoiceKey("mind_phase")] = value; };
  const ids = (slot) => new Set(__T.availableSkills(slot).map((item) => item.id));
  const stripEquipment = () => {
    __T.state.slots.forEach((slot) => {
      slot.weapon = null;
      slot.echo.primary = null;
      slot.echo.lead = null;
      slot.echo.fields = {};
    });
    disableDefaultConfirmedBuffs();
  };
  const gainProbe = { id: "suoming_gain_probe", zone: "attackPercent", value: 1, scope: "self", defaultActive: false, triggerEvents: ["gainUnison"] };
  const responseProbe = { id: "suoming_response_probe", zone: "attackPercent", value: 1, scope: "self", defaultActive: false, triggerEvents: ["unisonResponse"] };
  const skillProbe = { id: "suoming_skill_probe", zone: "attackPercent", value: 1, scope: "self", defaultActive: false, triggerEvents: ["castResonanceSkill"] };

  resetTeam(["suoming"]);
  let slot = __T.state.slots[0];
  stripEquipment();
  assert(ids(slot).has("na1") && !ids(slot).has("unfurled_na1") && !ids(slot).has("forte_engraved") && !ids(slot).has("lib"), "Awakened Mind should expose only its phase-compatible actions");
  const delusionControl = __T.resourceControlsForSlot(slot).find((control) => control.id === "delusion");
  assert(delusionControl?.kind === "value" && delusionControl.max === 800 && delusionControl.value === 0, "Delusion should be an 800-point numeric resource with a zero initial value");
  slot.resources.delusion = 799;
  assert(ids(slot).has("skill") && !ids(slot).has("forte_sealed"), "Sealed Delusion should remain unavailable below 800 Delusion");
  slot.resources.delusion = 800;
  assert(!ids(slot).has("skill") && ids(slot).has("forte_sealed"), "Full Delusion should replace the ordinary skill with Sealed Delusion");
  slot.skill = "skill";
  expectEqual(__T.resolvedSkill(slot).id, "forte_sealed", "Awakened full-resource replacement");
  assert(__T.buffStatus(slot, 0, skillProbe).applies, "Sealed Delusion should retain the Resonance Skill cast event while dealing Basic Attack damage");
  slot.resources.delusion = 0;
  expectEqual(__T.resolvedSkill(slot).id, "skill", "Below-full resource should restore the ordinary skill");

  phase(slot, "deep_mind");
  assert(ids(slot).has("unfurled_na1") && ids(slot).has("lib") && !ids(slot).has("na1") && !ids(slot).has("forte_engraved"), "Deep Mind should expose unfurled attacks and Liberation");
  slot.resources.delusion = 800;
  slot.skill = "skill";
  expectEqual(__T.resolvedSkill(slot).id, "forte_unforsaken", "Deep full-resource replacement");
  slot.resources.delusion = 0;
  phase(slot, "calamity_mind");
  assert(ids(slot).has("forte_engraved") && ids(slot).has("forte_engraved_hold") && !ids(slot).has("skill") && !ids(slot).has("lib") && !ids(slot).has("unfurled_na1"), "Calamity Mind should expose Engraved Heart without ordinary attacks or Liberation");

  for (const [value, normal, unison] of [["awakened_mind", "intro", "unison_intro"], ["deep_mind", "unfurled_intro", "unison_unfurled_intro"]]) {
    phase(slot, value);
    slot.skill = normal;
    delete slot.toggles[__T.resourceKey("unison_response")];
    assert(ids(slot).has(normal) && !ids(slot).has(unison), "Unison Intro should start unconfirmed in " + value);
    assert(__T.resourceControlsForSlot(slot).some((control) => control.id === "unison_response" && control.kind === "manual"), "Each Intro phase should retain the explicit Unison-response toggle");
    assert(!__T.buffStatus(slot, 0, responseProbe).applies, "An ordinary Intro should not trigger Unison Response");
    slot.toggles[__T.resourceKey("unison_response")] = true;
    assert(!ids(slot).has(normal) && ids(slot).has(unison), "Confirmed response should replace only the matching normal Intro");
    expectEqual(__T.resolvedSkill(slot).id, unison, "Phase-specific Unison replacement");
    assert(__T.buffStatus(slot, 0, responseProbe).applies, "Confirmed Unison Intro should emit its response event");
    expectEqual(__T.compute().rawTotals.damageBonus, 50, "All Suoming Intro variants should receive their casting-triggered Electro bonus");
    expectEqual(__T.compute().rawTotals.finalDmg, 0, "The current response Intro must not inherit the boon granted after it");
    expectEqual(slot.resources.unison_boon || 0, 0, "Response event evaluation must not automatically add shared stacks");
  }
  slot.toggles[__T.resourceKey("unison_response")] = false;
  slot.skill = "unfurled_na1";
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_intro_electro")).applies, "Non-Intro actions should require confirmation of the previous Intro window");

  slot.skill = "lib";
  assert(__T.buffStatus(slot, 0, gainProbe).applies, "Direct Liberation should emit gainUnison");
  slot.toggles[__T.stateChoiceKey("blight_rain")] = "blight_rain_active";
  slot.skill = "lib_coordinated";
  assert(__T.availableSkills(slot).some((item) => item.id === "lib_coordinated"), "Blight Rain damage should require its active field");
  assert(!__T.buffStatus(slot, 0, gainProbe).applies, "Blight Rain summoned damage must not grant Unison");
  const castProbe = { ...gainProbe, id: "suoming_cast_probe", triggerEvents: ["castResonanceLiberation"] };
  assert(!__T.buffStatus(slot, 0, castProbe).applies, "Blight Rain must not masquerade as a new Liberation cast");

  resetTeam(["suoming", "hsin"]);
  slot = __T.state.slots[0];
  const teammate = __T.state.slots[1];
  teammate.seq = 6;
  stripEquipment();
  phase(slot, "deep_mind");
  slot.skill = "unfurled_na1";
  const seal = buff(slot, "b_seal_master_cd");
  const sealMult = buff(slot, "b_seal_master_mult");
  assert(__T.buffStatus(slot, 0, seal).precondition && !__T.buffStatus(slot, 0, seal).applies && !__T.buffStatus(slot, 0, sealMult).applies, "Seal Master should start unchecked; its display stack must not enable either bonus");
  slot.resources.unison_boon = 3;
  teammate.resources.unison_boon = 3;
  expectEqual(__T.compute().rawTotals.finalDmg, 9, "Suoming's three existing Unison stacks should add 9% once");
  __T.setBuffToggle(slot, 0, seal.id, true);
  expectEqual(slot.resources.unison_boon, 0, "Confirming Seal Master should persistently clear Suoming's own boon stacks");
  expectEqual(teammate.resources.unison_boon, 3, "Seal Master must preserve the teammate's own stacks");
  expectEqual(__T.compute().rawTotals.critDamage, 100, "Seal Master's base Crit DMG");
  expectEqual(__T.compute().rawTotals.skillMultBonus, 100, "Seal Master should double only the specified unfurled Basic Attacks");
  expectEqual(__T.compute().rawTotals.finalDmg, 0, "Seal Master should disable Suoming's own Unison Boon");
  slot.toggles[__T.resourceKey("unison_response")] = true;
  slot.skill = "unfurled_intro";
  assert(!ids(slot).has("unison_unfurled_intro") && ids(slot).has("unfurled_intro") && !__T.buffStatus(slot, 0, responseProbe).applies, "Seal Master must block a stale manual response toggle");
  slot.skill = "unfurled_dodge";
  assert(!__T.buffStatus(slot, 0, sealMult).applies, "Seal Master's multiplier must exclude the unfurled Dodge Counter");
  slot.seq = 6;
  slot.skill = "unfurled_na1";
  expectEqual(__T.compute().rawTotals.critDamage, 340, "Sequence 6 should combine 40 passive, 100 base, and 200 extra Crit DMG");
  slot.skill = "lib";
  assert(!__T.buffStatus(slot, 0, seal).applies && !__T.buffStatus(slot, 0, buff(slot, "k6_seal_master_cd")).applies, "The Liberation that grants Unison should terminate Seal Master before its own damage");
  expectEqual(__T.compute().rawTotals.skillMultBonus, 40, "Sequence 5 should increase only the direct Liberation multiplier");
  slot.skill = "lib_coordinated";
  slot.toggles[__T.stateChoiceKey("blight_rain")] = "blight_rain_active";
  assert(!__T.buffStatus(slot, 0, buff(slot, "k5_lib_mult")).applies, "Sequence 5 should exclude the separate Blight Rain hit");

  resetTeam(["suoming"]);
  slot = __T.state.slots[0];
  stripEquipment();
  slot.seq = 1;
  for (const [value, intro] of [["awakened_mind", "intro"], ["deep_mind", "unfurled_intro"]]) {
    phase(slot, value);
    slot.skill = intro;
    expectEqual(__T.compute().rawTotals.skillMultBonus, 60, "Sequence 1 should boost the matching Intro by 60%");
  }
  slot.seq = 3;
  slot.skill = "lib";
  const c3 = buff(slot, "k3_basic_amp");
  assert(!__T.buffStatus(slot, 0, c3).applies, "Sequence 3's Basic Attack amplification must not apply to the current Liberation damage");
  slot.skill = "unfurled_na1";
  assert(__T.buffStatus(slot, 0, c3).precondition && !__T.buffStatus(slot, 0, c3).applies, "Sequence 3 should require confirmation of its previous Liberation window");
  __T.setBuffToggle(slot, 0, c3.id, true);
  expectEqual(__T.compute().rawTotals.amplify, 30, "Sequence 3 confirmed Basic Attack amplification");
  slot.seq = 4;
  expectEqual(__T.compute().rawTotals.attackPercent, 20, "Sequence 4 self ATK increase");
  slot.seq = 6;
  phase(slot, "calamity_mind");
  for (const id of engraved) {
    slot.skill = id;
    expectEqual(__T.compute().rawTotals.skillMultBonus, 50, "Sequence 6 should boost both Engraved Heart portions by 50%");
  }

  resetTeam(["hsin", "suoming"]);
  const output = __T.state.slots[0];
  const support = __T.state.slots[1];
  output.seq = 6;
  support.seq = 6;
  stripEquipment();
  output.skill = "skill";
  output.resources.unison_boon = 3;
  support.resources.unison_boon = 1;
  const extraElectro = buff(support, "b_outro_electro_extra");
  const extraCrit = buff(support, "k2_outro_cd_extra");
  const skillAmp = buff(support, "b_outro_skill_amp");
  assert(!__T.buffStatus(support, 1, extraElectro).applies && !__T.buffStatus(support, 1, skillAmp).applies, "Suoming's outgoing buffs should require confirmation of their trigger windows");
  for (const id of ["b_outro_electro_bonus", "b_outro_electro_extra", "b_outro_electro_amp", "b_outro_skill_amp", "k2_outro_cd", "k2_outro_cd_extra"]) __T.setBuffToggle(support, 1, id, true);
  expectEqual(__T.buffValue(support, extraElectro, 1, 0), 40, "Aligned Seals should cap at the recipient's two stacks, independent of the provider's one stack");
  expectEqual(__T.buffValue(support, extraCrit, 1, 0), 18, "Sequence 2 should read the recipient's three stacks for 18% extra Crit DMG");
  expectEqual(__T.compute().rawTotals.finalDmg, 13.5, "Three received stacks should combine 9% base and 4.5% Sequence 6 extra, without duplicate base buffs");
  output.resources.unison_boon = 4;
  expectEqual(__T.buffValue(support, extraCrit, 1, 0), 24, "Sequence 2 four-stack extra Crit DMG cap");
  expectEqual(__T.compute().rawTotals.finalDmg, 18, "Sequence 6 should raise four-stack final damage from 12% to 18%");
  output.resources.unison_boon = 0;
  assert(!__T.buffStatus(support, 1, skillAmp).applies, "Outro Skill amplification must be gated by the recipient's boon, even when the provider has a stack");
  output.resources.unison_boon = 1;
  support.resources.unison_boon = 0;
  assert(__T.buffStatus(support, 1, skillAmp).applies, "Outro Skill amplification should work with one recipient stack even when the provider has none");
  expectEqual(__T.buffValue(support, extraElectro, 1, 0), 20, "Aligned Seals one-stack recipient bonus");
  expectEqual(__T.buffValue(support, extraCrit, 1, 0), 6, "Sequence 2 one-stack recipient bonus");

  resetTeam(["jinhsi", "suoming"]);
  slot = __T.state.slots[1];
  slot.seq = 6;
  stripEquipment();
  slot.resources.unison_boon = 1;
  for (const id of ["b_outro_skill_amp", "k2_outro_cd_extra"]) {
    const item = buff(slot, id);
    __T.setBuffToggle(slot, 1, id, true);
    assert(!__T.buffStatus(slot, 1, item).applies, "Unison-only benefits should not affect a recipient without Unison Response eligibility");
  }
  assert(!__T.buffStatus(slot, 1, buff(slot, "k6_unison_boon_extra")).applies, "Sequence 6 Unison enhancement should respect recipient eligibility");
}

function targetV37FixtureRegressions() {
  const toaTargets = {};
  const toaGameplay = {};
  const toaIds = targetSync.buildToaSeason(targetFixtures.toaV37, 40, toaTargets, [], toaGameplay);
  expectEqual(toaIds.length, 7, "3.7 ToA fixed samples should retain both multi-monster encounters");
  const left = toaTargets["toa:40:438:320000220"];
  expectEqual(left.level, 90, "3.7 ToA left tower sample level");
  expectEqual(left.resistances.electro, 60, "3.7 ToA stage-final matching resistance");
  expectEqual(left.resistances.aero, 10, "3.7 ToA explicit Aero reduction");
  const middle = toaTargets["toa:40:441:320000330"];
  expectEqual(middle.level, 100, "3.7 ToA middle tower sample level");
  expectEqual(targetSync.ELEMENTS.map((element) => middle.resistances[element]).join(","), "35,20,20,35,75,35", "3.7 ToA unconditional resistance with Electro and Fusion exemptions");
  expectEqual(middle.resistance.modifiers.map((modifier) => modifier.element).join(","), "glacio,aero,spectro,havoc", "3.7 ToA exemptions should omit Electro and Fusion modifiers");
  assert(middle.resistance.includesModeModifiers && middle.resistance.sourceKind === "stageFinal" && !middle.resistance.modifiers.some((modifier) => modifier.kind === "modeBase"), "3.7 ToA stage-final stats must not receive a second mode-base stack");
  const toaShield = toaGameplay["toa:40:441:92008197:shield-stacks"];
  expectEqual(toaShield.max, 10, "3.7 ToA shield stack cap");
  expectEqual(toaShield.defaultValue, 0, "3.7 ToA shield stacks require player confirmation");
  assert(toaShield.effects.some((effect) => effect.value === 12 && effect.controlMultiplier && effect.element === "fusion"), "3.7 ToA shield stacks should grant 12% Fusion DMG Bonus per stack");

  const whiwaTargets = {};
  const whiwaGameplay = {};
  const monsterDetails = new Map([[targetFixtures.monsterV37.Id, targetFixtures.monsterV37]]);
  const whiwaIds = targetSync.buildWhiwaSeason(targetFixtures.whiwaV37, 22, whiwaTargets, monsterDetails, whiwaGameplay);
  expectEqual(whiwaIds.length, 1, "3.7 Whiwa fixed sample target count");
  const whiwa = whiwaTargets[whiwaIds[0]];
  expectEqual(whiwa.id, "whiwa:22:135:40268:310000080", "3.7 Whiwa fixed sample stable ID");
  expectEqual(whiwa.level, 90, "3.7 Whiwa floor 9 sample level");
  expectEqual(targetSync.ELEMENTS.map((element) => whiwa.resistances[element]).join(","), "20,70,20,20,20,20", "3.7 Whiwa intrinsic plus one mode base and one stage modifier");
  expectEqual(whiwa.resistance.modifiers.filter((modifier) => modifier.kind === "modeBase").length, 1, "3.7 Whiwa mode base should be applied once");
  const tokenQualities = whiwa.gameplay.choiceGroups[0].optionIds.map((id) => whiwaGameplay[id].qualityId).sort();
  expectEqual(tokenQualities.join(","), "4,4,4,4,4,4,5,5,5", "3.7 Whiwa all six purple and three gold Tokens should remain selectable");
  const tokenShield = whiwaGameplay["whiwa:22:71500103:shield-stacks"];
  assert(tokenShield.parentId === "whiwa:22:71500103:token" && tokenShield.control === "range" && tokenShield.max === 15 && tokenShield.defaultValue === 0, "3.7 Whiwa shield Token should use a conditional 0-15 stack control");
  assert(tokenShield.effects.some((effect) => effect.zone === "damageBonus" && effect.value === 3 && effect.element === "fusion") && tokenShield.effects.some((effect) => effect.zone === "finalDmg" && effect.value === 2.5 && effect.damageTypes.includes("heavy")), "3.7 Whiwa shield Token should preserve independent Fusion Bonus and Heavy Attack final DMG");

  const matrixTargets = {};
  const matrixGameplay = {};
  const matrixIds = targetSync.buildMatrixSeason(targetFixtures.dpmatrixV37, 8, matrixTargets, matrixGameplay);
  expectEqual(matrixIds.length, 15, "3.7 Matrix should retain all 15 visible targets");
  assert(matrixIds.every((id) => matrixTargets[id].areaId === 16), "3.7 Matrix should exclude the non-Singularity level");
  expectEqual([1, 2, 3].map((round) => matrixIds.filter((id) => matrixTargets[id].stageId === round).length).join(","), "5,5,5", "3.7 Matrix should expose three rounds of five targets");
  expectEqual([1, 2, 3].map((round) => [...new Set(matrixIds.filter((id) => matrixTargets[id].stageId === round).map((id) => matrixTargets[id].level))].join(",")).join(","), "100,110,120", "3.7 Matrix fixed levels per round");
  const matrix = matrixTargets["dpmatrix:8:16:1:1:155"];
  expectEqual(targetSync.ELEMENTS.map((element) => matrix.resistances[element]).join(","), "20,40,20,20,20,20", "3.7 Matrix final resistance sample");
  expectEqual(Object.keys(matrixGameplay).length, 9, "3.7 Matrix should retain four enhancements and five independent conditional controls");
  const matrixShield = matrixGameplay["dpmatrix:8:35:shield-stacks"];
  assert(matrixShield.parentId === "dpmatrix:8:35:enhancement" && matrixShield.control === "range" && matrixShield.max === 5 && matrixShield.defaultValue === 0, "3.7 Matrix shield enhancement should use a conditional 0-5 stack control");
  assert(matrixShield.effects.some((effect) => effect.zone === "finalDmg" && effect.value === 11 && effect.controlMultiplier), "3.7 Matrix shield enhancement should grant 11% final DMG per stack");
}

function targetV38FixtureRegressions() {
  const toaTargets = {};
  const toaGameplay = {};
  targetSync.buildToaSeason(targetFixtures.toaV38, 42, toaTargets, [], toaGameplay);
  const toa = toaTargets["toa:42:465:320000150"];
  expectEqual(toa.level, 100, "3.8 ToA middle tower level");
  expectEqual(targetSync.ELEMENTS.map((element) => toa.resistances[element]).join(","), "35,35,20,35,75,35", "3.8 ToA stage-final resistance with the Electro exemption");
  assert(toa.resistance.includesModeModifiers && !toa.resistance.modifiers.some((profile) => profile.kind === "modeBase"), "3.8 ToA final resistance must be applied once");
  const echoExemption = toaGameplay["toa:42:465:92008203:echo-resistance-exemption"];
  expectEqual(echoExemption.effects.length, 1, "3.8 ToA Echo Skill should use one stage resistance adjustment");
  const [echoAdjustment] = echoExemption.effects;
  assert(echoAdjustment.zone === "resistance" && echoAdjustment.value === -15
    && echoAdjustment.elements.join(",") === "glacio,fusion,aero,spectro,havoc"
    && echoAdjustment.damageTypes.join(",") === "echoSkill" && echoAdjustment.modes.join(",") === "skill",
    "3.8 ToA Echo Skill exemption must only remove the corresponding 15% increases");

  const whiwaTargets = {};
  const whiwaGameplay = {};
  const monsterDetails = new Map([[targetFixtures.monsterV37.Id, targetFixtures.monsterV37]]);
  targetSync.buildWhiwaSeason(targetFixtures.whiwaV38, 23, whiwaTargets, monsterDetails, whiwaGameplay);
  const whiwa = whiwaTargets["whiwa:23:141:40280:310000080"];
  expectEqual(whiwa.level, 90, "3.8 Whiwa floor 9 level");
  expectEqual(targetSync.ELEMENTS.map((element) => whiwa.resistances[element]).join(","), "20,70,20,20,20,20", "3.8 Whiwa composed resistance");
  expectEqual(whiwa.resistance.modifiers.filter((modifier) => modifier.kind === "modeBase").length, 1, "3.8 Whiwa mode base should apply once");
  const whiwaShield = whiwaGameplay["whiwa:23:71500107:shield-stacks"];
  assert(whiwaShield.max === 15 && whiwaShield.defaultValue === 0 && whiwaShield.effects.some((effect) => effect.zone === "finalDmg" && effect.value === 2.5 && effect.controlMultiplier), "3.8 Whiwa shielding grants 2.5% Heavy Attack final DMG per confirmed stack");

  const matrixTargets = {};
  const matrixGameplay = {};
  const matrixIds = targetSync.buildMatrixSeason(targetFixtures.dpmatrixV38, 9, matrixTargets, matrixGameplay);
  assert(matrixIds.length === 15 && matrixIds.every((id) => matrixTargets[id].areaId === 18), "3.8 Matrix should keep the 15 Singularity Expansion targets");
  const matrix = matrixTargets["dpmatrix:9:18:1:1:175"];
  expectEqual(matrix.level, 100, "3.8 Matrix first wave level");
  expectEqual(targetSync.ELEMENTS.map((element) => matrix.resistances[element]).join(","), "20,20,20,40,20,20", "3.8 Matrix first wave resistance");
  const matrixBonuses = [matrixGameplay["dpmatrix:9:40:shield"], matrixGameplay["dpmatrix:9:40:unison-response"]];
  assert(matrixBonuses.every((buff) => buff?.control === "toggle" && buff.confirmForRecipient
    && window.WUWA_TARGETS.controlValue({}, buff, "0:jinhsi") === false),
    "3.8 Matrix Shield and Unison Response effects should start unconfirmed for each recipient");
}

function targetV38SnapshotRegressions() {
  const data = window.WUWA_TARGET_DATA;
  const expected = { toa: ["42", 14, 19], whiwa: ["23", 54, 21], dpmatrix: ["9", 15, 9] };
  for (const [mode, [seasonId, targetCount, buffCount]] of Object.entries(expected)) {
    expectEqual(data.modes[mode].currentSeasonId, seasonId, `3.8 ${mode} should select the current season`);
    expectEqual(data.snapshot.currentSeasons[mode], seasonId, `3.8 ${mode} snapshot current season`);
    expectEqual(Object.values(data.targets).filter((target) => target.mode === mode && target.seasonId === seasonId).length, targetCount, `3.8 ${mode} current target count`);
    expectEqual(Object.keys(data.gameplayBuffs).filter((id) => id.startsWith(mode + ":" + seasonId + ":")).length, buffCount, `3.8 ${mode} current gameplay count`);
    const enemy = {};
    window.WUWA_TARGETS.ensureSelection(enemy);
    window.WUWA_TARGETS.selectMode(enemy, mode);
    expectEqual(enemy.targetSeasonId, seasonId, `3.8 ${mode} mode switch should choose its current season`);
  }
  expectEqual(data.modes.openWorld.seasons[0].targetIds.length, 277, "3.7 Open World should retain 261 targets and add 16 targets with full six-attribute stats");
  const newOpenWorldIds = [310001040, 320000700, 320000710, 340000330, 340000331, 340000332, 340000113, 340000123, 340000142, 340000172, 340000212, 340000213, 340000221, 340000222, 340000252, 340000261];
  newOpenWorldIds.forEach((id) => {
    const target = data.targets["openWorld:" + id];
    assert(target?.level === 90 && targetSync.ELEMENTS.every((element) => Number.isFinite(target.resistances[element])), `3.7 Open World ${id} should include six finite resistance values`);
  });
  const expectedPaths = "1:4,2:1,2:2,2:3,2:4,3:4";
  const toaTargets = window.WUWA_TARGETS.targetsFor("toa", "42");
  expectEqual([...new Set(toaTargets.map((target) => target.areaId + ":" + target.stageId))].sort().join(","), expectedPaths, "3.8 ToA should retain exactly the six approved tower/floor choices");
  toaTargets.forEach((target) => {
    const enemy = {};
    window.WUWA_TARGETS.ensureSelection(enemy);
    window.WUWA_TARGETS.selectMode(enemy, "toa");
    window.WUWA_TARGETS.selectTarget(enemy, target.id);
    expectEqual(window.WUWA_TARGETS.context(enemy, "spectro").target.id, target.id, `3.8 ToA multi-monster target ${target.id} should remain independently selectable`);
  });
  const whiwaTargets = window.WUWA_TARGETS.targetsFor("whiwa", "23");
  expectEqual([...new Set(whiwaTargets.map((target) => target.stageOrder))].sort((a, b) => a - b).join(","), "9,10,11,12", "3.8 Whiwa should omit floors 1-8");
  assert(whiwaTargets.every((target) => target.level === (target.stageOrder === 12 ? 100 : 90)), "3.8 Whiwa should retain the confirmed high-floor and endless levels");
  for (const [mode, seasonId] of [["toa", "40"], ["whiwa", "22"], ["dpmatrix", "8"]]) {
    const enemy = {};
    window.WUWA_TARGETS.ensureSelection(enemy);
    window.WUWA_TARGETS.selectMode(enemy, mode);
    window.WUWA_TARGETS.selectSeason(enemy, seasonId);
    assert(enemy.targetSeasonId === seasonId && window.WUWA_TARGETS.target(enemy.targetId)?.seasonId === seasonId, `3.8 update should retain historical ${mode} ${seasonId}`);
  }
  for (const lang of SUPPORTED_LANGS) {
    for (const [mode, [seasonId]] of Object.entries(expected)) {
      assert(window.WUWA_LANGUAGES.localeData(lang, "targetSeasons", mode + ":" + seasonId)?.name, `3.8 ${lang} ${mode} season label`);
      const targets = Object.values(data.targets).filter((target) => target.mode === mode && target.seasonId === seasonId);
      targets.forEach((target) => assert(window.WUWA_LANGUAGES.localeData(lang, "targetNames", target.nameId)?.name, `3.8 ${lang} target ${target.nameId}`));
      Object.keys(data.gameplayBuffs).filter((id) => id.startsWith(mode + ":" + seasonId + ":")).forEach((id) => {
        const text = window.WUWA_LANGUAGES.localeData(lang, "targetBuffs", id);
        assert(text?.name && text?.desc, `3.8 ${lang} gameplay ${id} should have its own label and full description`);
      });
    }
    newOpenWorldIds.forEach((id) => assert(window.WUWA_LANGUAGES.localeData(lang, "targetNames", "monster:" + id)?.name, `3.7 ${lang} Open World name ${id}`));
  }
}

function gameplayV37Regressions() {
  const targets = window.WUWA_TARGETS;
  const data = window.WUWA_TARGET_DATA;
  const basicContext = { resultMode: "skill", damageElement: "spectro", damageTypes: ["basic"] };
  const echoContext = { ...basicContext, damageTypes: ["echoSkill"] };
  const offsetContext = { ...basicContext, resultMode: "offset", damageTypes: ["tuneRuptureDmg"] };
  resetTeam(["jinhsi"]);
  const matrix = data.targets["dpmatrix:8:16:1:1:155"];
  selectSnapshotTarget(matrix);
  let enemy = __T.state.enemy;
  const matrixGroup = matrix.gameplay.choiceGroups[0];
  const enhancement = "dpmatrix:8:35:enhancement";
  const shield = "dpmatrix:8:35:shield-stacks";
  const unison = "dpmatrix:8:35:unison-response";
  const recipient = "0:jinhsi";
  targets.setGameplayChoice(enemy, matrixGroup.id, enhancement);
  expectEqual(targets.controlValue(enemy, data.gameplayBuffs[shield], recipient), 0, "3.7 Matrix shield range child should default to zero");
  expectEqual(targets.gameplayAggregate(enemy, basicContext, recipient).finalDmg, 0, "3.7 Matrix conditional effects should default inactive");
  expectEqual(targets.gameplayAggregate(enemy, echoContext, recipient).finalDmg, 40, "3.7 Matrix fixed Echo Skill final DMG");
  targets.setGameplayValue(enemy, shield, 1, recipient);
  expectEqual(targets.gameplayAggregate(enemy, basicContext, recipient).finalDmg, 11, "3.7 Matrix shield range child should apply one stack");
  targets.setGameplayValue(enemy, shield, 5, recipient);
  expectEqual(targets.gameplayAggregate(enemy, basicContext, recipient).finalDmg, 55, "3.7 Matrix shield range child should apply five stacks");
  targets.setGameplayValue(enemy, unison, true, recipient);
  expectEqual(targets.gameplayAggregate(enemy, basicContext, recipient).finalDmg, 110, "3.7 Matrix Unison Response and shield stacks should require separate confirmations");
  expectEqual(targets.gameplayAggregate(enemy, offsetContext, recipient).finalDmg, 0, "3.7 Matrix ordinary final DMG should not enter offset damage");
  targets.setGameplayChoice(enemy, matrixGroup.id, "dpmatrix:8:37:enhancement");
  expectEqual(targets.gameplayAggregate(enemy, basicContext).finalDmg, 40, "3.7 Matrix enhancement switch should apply only the newly selected General Enhancement");
  targets.setGameplayChoice(enemy, matrixGroup.id, enhancement);
  expectEqual(targets.controlValue(enemy, data.gameplayBuffs[shield], recipient), 0, "3.7 Matrix enhancement reselection should not restore stale shield stacks");
  expectEqual(targets.controlValue(enemy, data.gameplayBuffs[unison], recipient), false, "3.7 Matrix enhancement reselection should not restore a stale Unison Response confirmation");

  resetTeam(["jinhsi"]);
  const whiwa = data.targets["whiwa:22:135:40268:310000080"];
  selectSnapshotTarget(whiwa);
  enemy = __T.state.enemy;
  const tokenGroup = whiwa.gameplay.choiceGroups[0];
  const lamp = "whiwa:22:71500103:token";
  const lampShield = "whiwa:22:71500103:shield-stacks";
  const heavyFusion = { ...basicContext, damageElement: "fusion", damageTypes: ["heavy"] };
  targets.setGameplayChoice(enemy, tokenGroup.id, lamp);
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 0, "3.7 Whiwa shield Token should default to zero stacks");
  targets.setGameplayValue(enemy, lampShield, 1);
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 3, "3.7 Whiwa shield Token one-stack Fusion DMG Bonus");
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).finalDmg, 2.5, "3.7 Whiwa shield Token one-stack Heavy Attack final DMG");
  targets.setGameplayValue(enemy, lampShield, 15);
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 45, "3.7 Whiwa shield Token fifteen-stack Fusion DMG Bonus");
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).finalDmg, 37.5, "3.7 Whiwa shield Token fifteen-stack Heavy Attack final DMG");
  expectEqual(targets.gameplayAggregate(enemy, basicContext).damageBonus, 0, "3.7 Whiwa shield Token Fusion Bonus should not apply to Spectro");
  expectEqual(targets.gameplayAggregate(enemy, basicContext).finalDmg, 0, "3.7 Whiwa shield Token Heavy Attack effect should not apply to Basic Attacks");
  targets.setGameplayChoice(enemy, tokenGroup.id, "whiwa:22:71500102:token");
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).amplify, 25, "3.7 Whiwa purple Token selection should retain its amplification effect");
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).finalDmg, 0, "3.7 Whiwa Token switch should discard the previous conditional contribution");
  targets.setGameplayChoice(enemy, tokenGroup.id, lamp);
  expectEqual(targets.controlValue(enemy, data.gameplayBuffs[lampShield]), 0, "3.7 Whiwa Token reselection should not restore stale shield stacks");

  targets.setGameplayChoice(enemy, tokenGroup.id, "whiwa:22:71500104:token");
  const electroContext = { ...basicContext, damageElement: "electro" };
  expectEqual(targets.gameplayAggregate(enemy, electroContext).finalDmg, 30, "3.7 Whiwa Electro Token unconditional final DMG");
  targets.setGameplayValue(enemy, "whiwa:22:71500104:intro-electro", true);
  expectEqual(targets.gameplayAggregate(enemy, electroContext).finalDmg, 60, "3.7 Whiwa Electro Token confirmed Intro effect");
  expectEqual(targets.gameplayAggregate(enemy, basicContext).finalDmg, 0, "3.7 Whiwa Electro Token should retain its element restriction");

  resetTeam(["jinhsi"]);
  selectSnapshotTarget(data.targets["toa:40:441:320000330"]);
  enemy = __T.state.enemy;
  expectEqual(targets.gameplayAggregate(enemy, basicContext).finalDmg, 20, "3.7 ToA fixed all-DMG effect");
  expectEqual(targets.gameplayAggregate(enemy, electroContext).finalDmg, 70, "3.7 ToA Electro-specific fixed effect should add independently");
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 0, "3.7 ToA shield range should default to zero");
  targets.setGameplayValue(enemy, "toa:40:441:92008197:shield-stacks", 1);
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 12, "3.7 ToA one shield stack Fusion DMG Bonus");
  targets.setGameplayValue(enemy, "toa:40:441:92008197:shield-stacks", 10);
  expectEqual(targets.gameplayAggregate(enemy, heavyFusion).damageBonus, 120, "3.7 ToA ten shield stacks Fusion DMG Bonus");
  expectEqual(targets.gameplayAggregate(enemy, offsetContext).finalDmg, 0, "3.7 ToA ordinary final DMG should remain outside offset damage");
}

function hsinCharacterEntryRegressions() {
  const c = window.WUWA.chars.hsin;
  const near = (actual, expected, label) => assert(Math.abs(actual - expected) < 1e-9, `${label}: expected ${expected}, got ${actual}`);
  const choose = (slot, id, value) => { slot.toggles[__T.stateChoiceKey(id)] = value; };
  const setup = (chars = ["hsin"]) => {
    resetTeam(chars);
    return __T.state.slots[0];
  };
  const idsFor = (slot) => new Set(__T.availableSkills(slot).map((item) => item.id));

  assert(c.debut === 3.7 && c.element === "electro" && c.weaponType === 5 && c.quality === 5, "Hsin should be the formal v3.7 Electro Rectifier Resonator");
  assert(c.base.hp === 10300 && c.base.attack === 462 && c.base.defense === 1112 && c.base.tree.critRate === 8 && c.base.tree.attackPct === 12, "Hsin level-90 stats and attribute tree should match the formal API");
  assert(c.signatureWeaponId === "blooming_jadehaven" && c.echoSet === 360236, "Hsin should use Blooming Jadehaven and Heart of Sworn Vigil");
  expectEqual(c.skills.length, 38, "Hsin should expose all 37 official attribute actions and the direct Outro");
  expectEqual(skill(c, "lib").damageType, "resonanceSkill", "Pillars Across Heaven should settle as Resonance Skill DMG");
  assert(skill(c, "lib_coordinated").damageTags.includes("coordinated") && skill(c, "lib_coordinated").triggeredDamage === true, "Soaring Pillar should be a coordinated hit");
  assert(skill(c, "lib_coordinated").requiresResourceAtLeast.id === "edict" && !skill(c, "lib_coordinated").impliedStates, "Soaring Pillar should depend on remaining Edict, including after Heart Manifest ends");
  for (const id of ["intro_answering_unison", "intro_illumining_unison", "forte_heavy_answering", "forte_heavy_answering_enhanced", "forte_heavy_illumining", "forte_heavy_illumining_enhanced"]) {
    expectEqual(skill(c, id).damageType, "resonanceSkill", `Hsin ${id} should settle as Resonance Skill DMG`);
  }
  expectEqual(skill(c, "answering_na2").multiplierByLevel[0], 76.18, "Answering Stage 2 should use the exact rounded level-1 segment sum");
  expectEqual(skill(c, "intro_illumining_unison").multiplierByLevel[9], 786.13, "Illumining Manifold Unison should use the exact level-10 segment sum");
  for (const [lang, name] of Object.entries({ "zh-CN": "心", "en-US": "Hsin", "ko": "여우의 별자리", "ja-JP": "心" })) {
    const pack = window.WUWA_LANGUAGES.localeData(lang, "chars", "hsin");
    assert(pack.name === name && pack.skills.length === 38 && pack.resources.length === 10 && pack.buffs.length === c.buffs.length && pack.combatStates.length === 6 && pack.chain.length === 6, `${lang} Hsin localization should cover every structured entry`);
    assert(pack.skillEvents[0].requiresResourceLabel && !pack.skillEvents[0].requiresResourceLabel.includes("unison_response"), `${lang} Unison Response control should have localized text`);
    pack.chain.forEach((node, i) => expectEqual(node.buffs.length, c.chain[i].buffs.length, `${lang} Hsin sequence ${i + 1} Buff text alignment`));
  }

  let slot = setup();
  let ids = idsFor(slot);
  assert(ids.has("answering_na1") && !ids.has("illumining_na1") && !ids.has("intro_answering_electro"), "Answering Form in Unison mode should filter out Illumining and Electro-mode attacks");
  slot.skill = "forte_heavy_answering_enhanced";
  slot.resources.answering_heart = 99;
  slot.resources.resolution_of_wishes = 1;
  expectEqual(__T.compute().sk.id, "heavy", "Below 100 Answering Heart, both enhanced variants should fall back to ordinary Heavy Attack");
  slot.resources.answering_heart = 100;
  slot.resources.resolution_of_wishes = 0;
  expectEqual(__T.compute().sk.id, "forte_heavy_answering", "At 100 Heart without Resolution of Wishes, Realm Wanderer should be used");
  slot.resources.resolution_of_wishes = 1;
  expectEqual(__T.compute().sk.id, "forte_heavy_answering_enhanced", "Available Resolution of Wishes should upgrade the current Heavy Attack to Realm Protector");
  slot.skillLevels.forteCircuit = 1;
  expectEqual(__T.compute().panel.baseMult, 624.45, "Realm Protector should use its exact level-1 multiplier");
  slot.skillLevels.forteCircuit = 10;
  expectEqual(__T.compute().panel.baseMult, 1241.45, "Realm Protector should use its exact level-10 multiplier");

  slot.skill = "intro_answering_unison";
  slot.resources.source_intent = 0;
  expectEqual(__T.compute().sk.id, "intro_answering", "Unison mode alone must not grant a Manifold Unison Intro");
  assert(__T.resourceControlsForSlot(slot).some((control) => control.id === "unison_response"), "Ordinary Intro fallback should retain the response confirmation control");
  slot.toggles[__T.resourceKey("unison_response")] = true;
  expectEqual(__T.compute().sk.id, "intro_answering_unison", "A confirmed current response should unlock Manifold Unison without old Source Intent");
  expectEqual(__T.compute().rawTotals.attackPercent, 50, "Manifold Unison should activate its current-cast 50% ATK");
  expectEqual(__T.compute().rawTotals.finalDmg, 0, "This response must not automatically add the later Unison Boon to its own Intro");
  slot.toggles[__T.resourceKey("unison_response")] = false;
  slot.resources.source_intent = 1;
  expectEqual(__T.compute().sk.id, "intro_answering_unison", "Held Source Intent should independently unlock Manifold Unison");
  slot.seq = 1;
  slot.resources.unison_boon = 99;
  expectEqual(__T.compute().rawTotals.skillMultBonus, 35, "Solo Sequence 1 Hsin should clamp to two reachable Boons and gain 15 + 2 × 10 Intro multiplier");
  expectEqual(__T.compute().rawTotals.finalDmg, 6, "Solo Hsin's two reachable Boons should grant 6% final DMG once");

  slot = setup(["hsin", "suoming"]);
  slot.seq = 1;
  slot.skill = "intro_answering_unison";
  slot.resources.source_intent = 1;
  slot.resources.unison_boon = 3;
  expectEqual(__T.compute().rawTotals.skillMultBonus, 45, "Hsin with Shion should use three existing Boons for 45% Intro multiplier");
  expectEqual(__T.compute().rawTotals.finalDmg, 9, "Three existing Boons should grant Hsin 9% final DMG without duplicating Shion's own Boon Buff");
  choose(slot, "combat_form", "illumining_form");
  ids = idsFor(slot);
  assert(ids.has("illumining_na1") && !ids.has("answering_na1") && !ids.has("pillars_na1"), "Illumining Form should retain ordinary attacks before Mechanism Dominion");
  slot.skill = "forte_skill";
  slot.resources.illumining_heart = 299;
  expectEqual(__T.compute().sk.id, "illumining_skill", "Pillars Aligned should fall back below 300 Illumining Heart");
  slot.resources.illumining_heart = 300;
  expectEqual(__T.compute().sk.id, "forte_skill", "Pillars Aligned should unlock at 300 Illumining Heart");
  expectEqual(__T.compute().panel.baseMult, 897.17, "Pillars Aligned level-10 multiplier");
  choose(slot, "mechanism_dominion", "mechanism_dominion_active");
  ids = idsFor(slot);
  assert(ids.has("pillars_na1") && !ids.has("illumining_na1"), "Mechanism Dominion should replace ordinary Illumining Basics");
  slot.skill = "forte_heavy_illumining_enhanced";
  slot.resources.law_of_heaven = 1;
  slot.resources.illumining_heart = 1;
  expectEqual(__T.compute().sk.id, "illumining_heavy", "Remaining Illumining Heart must block both ending Heavy Attacks even if Law of Heaven is available");
  slot.resources.illumining_heart = 0;
  slot.resources.law_of_heaven = 0;
  expectEqual(__T.compute().sk.id, "forte_heavy_illumining", "At zero Illumining Heart without Law of Heaven, Beholding All Horizons should be used");
  slot.resources.law_of_heaven = 1;
  expectEqual(__T.compute().sk.id, "forte_heavy_illumining_enhanced", "At zero Illumining Heart with Law of Heaven, Stilling All Horizons should be used");
  slot.seq = 2;
  expectEqual(__T.compute().rawTotals.skillMultBonus, 60, "Sequence 2 should increase the ending Heavy Attack multiplier by 60%");
  slot.skill = "lib";
  assert(__T.compute().resourceBlocked, "Zero Illumining Heart alone should not confirm the completed Heavy Attack and full Energy Liberation window");
  slot.toggles[__T.resourceKey("pillars_across_heaven")] = true;
  assert(!__T.compute().resourceBlocked, "Pillars Across Heaven should unlock only after its confirmed prerequisites");
  slot.seq = 3;
  expectEqual(__T.compute().panel.baseMult, 2012.67, "Pillars Across Heaven level-10 multiplier");
  expectEqual(__T.compute().rawTotals.skillMultBonus, 70, "Sequence 3 Liberation multiplier increase");
  expectEqual(__T.compute().rawTotals.critDamage, 65, "Sequence 3 Unison Liberation should gain 20 + 3 × 15 Crit DMG");
  slot.seq = 6;
  slot.resources.unison_boon = 4;
  expectEqual(__T.compute().rawTotals.critDamage, 80, "Sequence 6 Hsin with Shion should allow all four Boons for 80 Crit DMG");
  expectEqual(__T.compute().rawTotals.finalDmg, 12, "Four existing Boons should grant 12% final DMG");
  expectEqual(__T.compute().rawTotals.vulnerability, 40, "Sequence 6 Pillars Across Heaven should receive 40% Resonance Skill vulnerability");

  slot = setup();
  slot.skill = "lib_coordinated";
  slot.resources.edict = 0;
  assert(__T.compute().resourceBlocked, "Soaring Pillar should require nonzero Edict");
  slot.resources.edict = 1;
  assert(!__T.compute().resourceBlocked, "Soaring Pillar should remain available with Edict while Heart Manifest is inactive");
  slot.skillLevels.resonanceLiberation = 1;
  expectEqual(__T.compute().panel.baseMult, 5.72, "Soaring Pillar should inherit the exact level-1 Liberation multiplier");
  slot.skill = "outro";
  slot.skillLevels.outroSkill = 1;
  expectEqual(__T.compute().panel.baseMult, 100, "Hsin direct Outro should remain fixed at 100% across skill levels");

  slot = setup();
  choose(slot, "resonance_mode", "electro_flare");
  slot.skill = "skill";
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 3, stackMode: "manual", electroRageStacks: 0, deepen: 0 };
  slot.resources.heart_of_thunder = 0;
  near(__T.compute().effect.rate, 0, "Zero Heart of Thunder should produce no directly triggered Electro Flare damage");
  slot.resources.heart_of_thunder = 50;
  let result = __T.compute();
  near(result.effect.rate / result.effect.baseRate, 17.5, "Fifty Heart of Thunder should multiply current Electro Flare by 35% × 50");
  slot.seq = 1;
  result = __T.compute();
  near(result.effect.rate / result.effect.baseRate, 21, "Sequence 1 should replace the per-stack coefficient with 42%, rather than add 42 percentage points");
  slot.resources.heart_of_thunder = 100;
  result = __T.compute();
  near(result.effect.rate / result.effect.baseRate, 42, "One hundred Heart of Thunder at Sequence 1 should multiply current Electro Flare by 42");
  choose(slot, "combat_form", "illumining_form");
  slot.skill = "lib";
  slot.toggles[__T.resourceKey("pillars_across_heaven")] = true;
  slot.seq = 3;
  result = __T.compute();
  near(result.effect.rate / result.effect.baseRate, 15, "Sequence 3 Liberation should trigger exactly fifteen times the current Electro Flare multiplier");
  expectEqual(result.rawTotals.critDamage, 0, "Electro Flare mode must exclude the Unison-mode Liberation Crit DMG");
  slot.seq = 6;
  slot.skill = "illumining_skill";
  expectEqual(__T.compute().defense.buffDefIgnore, 20, "Sequence 6 should ignore 20% DEF for Hsin's Resonance Skill");
  expectEqual(__T.compute().effect.buffDefIgnore, 0, "Resonance Skill-only DEF ignore must not leak into Electro Flare damage");
  expectEqual(__T.compute().effect.fixedCritRate, null, "Sequence 6 fixed effect Crit should require the confirmed nearby combat target");
  choose(slot, "nearby_targets", "targets_in_combat_range");
  __T.setBuffToggle(slot, 0, "k6_electro_fixed_crit", true);
  expectEqual(__T.compute().effect.fixedCritRate, 80, "Sequence 6 Electro Flare fixed Crit Rate");
  expectEqual(__T.compute().effect.fixedCritDamage, 230, "Sequence 6 Electro Flare fixed Crit DMG");
  slot.skill = "illumining_na1";
  expectEqual(__T.compute().rawTotals.vulnerability, 0, "Sequence 6 Resonance Skill vulnerability must not affect ordinary Basics");
  expectEqual(__T.compute().defense.buffDefIgnore, 0, "Sequence 6 Resonance Skill DEF ignore must not affect ordinary Basics");

  slot = setup();
  choose(slot, "resonance_mode", "electro_flare");
  choose(slot, "combat_form", "illumining_form");
  choose(slot, "mechanism_dominion", "mechanism_dominion_active");
  slot.skill = "pillars_na1";
  slot.resources.electro_flare_charges = 0;
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 3, stackMode: "auto", electroRageStacks: 0, deepen: 0 };
  expectEqual(__T.compute().effect.actionStacks, null, "Pillars Basic must not infer a Flare application after all five available triggers are consumed");
  slot.resources.electro_flare_charges = 1;
  expectEqual(__T.compute().effect.actionStacks, 1, "Pillars Basic should infer one Flare application while a trigger remains");
  slot.skill = "forte_skill";
  slot.resources.illumining_heart = 300;
  expectEqual(__T.compute().effect.actionStacks, 5, "Pillars Aligned should apply five Electro Flare stacks");
  choose(slot, "heart_manifest", "heart_manifest_active");
  choose(slot, "fleeting_thunder", "fleeting_thunder_active");
  slot.resources.thunderglow = 9;
  slot.skill = "pillars_na1";
  expectEqual(__T.compute().effect.actionStacks, 1, "Below ten Thunderglow, Fleeting Thunder must not fill the target to its cap");
  slot.resources.thunderglow = 10;
  result = __T.compute();
  expectEqual(result.effect.actionStacks, Math.min(16, result.effect.cap), "At ten Thunderglow with the full target state, Fleeting Thunder should fill to the current cap, at most sixteen");
  slot.seq = 4;
  assert(!__T.buffStatus(slot, 0, buff(slot, "k4_all_attribute_bonus")).applies, "Current Electro application must not activate Sequence 4's later team window");
  __T.setBuffToggle(slot, 0, "k4_all_attribute_bonus", true);
  assert(__T.buffStatus(slot, 0, buff(slot, "k4_all_attribute_bonus")).applies, "Sequence 4's already active thirty-second window should be confirmable");

  slot = setup();
  choose(slot, "resonance_mode", "electro_flare");
  __T.setBuffToggle(slot, 0, "b_rover_electro_bonus", true);
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_rover_electro_bonus")).applies, "Rover Intro bonus should require Rover: Electro in the actual team");
  slot = setup(["hsin", "rover_electro", "jinhsi"]);
  choose(slot, "resonance_mode", "electro_flare");
  __T.setBuffToggle(slot, 0, "b_rover_electro_bonus", true);
  assert(__T.buffStatus(slot, 0, buff(slot, "b_rover_electro_bonus")).applies, "With Rover: Electro in the team, the confirmed Intro bonus should affect Hsin");
  __T.state.outputIdx = 1;
  assert(__T.buffStatus(slot, 0, buff(slot, "b_rover_electro_bonus")).applies, "The same bonus should affect Rover: Electro");
  __T.state.outputIdx = 2;
  assert(!__T.buffStatus(slot, 0, buff(slot, "b_rover_electro_bonus")).applies, "The Rover-linked bonus must exclude unrelated teammates");
}

function v37SharedUnisonAndEquipmentRegressions() {
  const near = (actual, expected, label) => assert(Math.abs(actual - expected) < 1e-9, label + ": " + actual + " != " + expected);
  const clearEquipment = () => {
    __T.state.slots.forEach((slot) => {
      slot.weapon = null;
      slot.echo.primary = null;
      slot.echo.lead = null;
      slot.echo.fields = {};
    });
    disableDefaultConfirmedBuffs();
  };
  const boonControl = (slot) => __T.resourceControlsForSlot(slot).find((item) => item.id === "unison_boon");

  resetTeam(["hsin", "suoming"]);
  clearEquipment();
  let [hsin, suoming] = __T.state.slots;
  expectEqual(boonControl(hsin).max, 3, "Zero-chain Hsin and Suoming shared stack cap");
  __T.setCharacterResourceValue(hsin, "unison_boon", 3);
  expectEqual(suoming.resources.unison_boon, 3, "Editing the output's boon should synchronize the other eligible receiver");
  expectEqual(__T.compute().rawTotals.finalDmg, 9, "Shared three-layer base benefit should be applied once");
  __T.state.outputIdx = 1;
  expectEqual(__T.compute().rawTotals.finalDmg, 9, "Switching output should retain the same three-layer benefit");
  hsin.seq = 6;
  expectEqual(boonControl(suoming).max, 4, "Hsin chain 6 should raise both receivers' stack cap");
  __T.setCharacterResourceValue(suoming, "unison_boon", 99);
  expectEqual(hsin.resources.unison_boon, 4, "Shared input should clamp to four");
  __T.setBuffToggle(suoming, 1, "b_seal_master_cd", true);
  expectEqual(suoming.resources.unison_boon, 0, "Seal Master should persistently clear its own boon");
  __T.state.outputIdx = 0;
  expectEqual(__T.compute().rawTotals.finalDmg, 12, "Clearing Suoming's own boon must preserve Hsin's four received layers");
  __T.setBuffToggle(suoming, 1, "b_seal_master_cd", false);
  expectEqual(suoming.resources.unison_boon, 0, "Leaving Seal Master must not resurrect the cleared layers");
  __T.setCharacterResourceValue(hsin, "unison_boon", 2);
  expectEqual(suoming.resources.unison_boon, 2, "A newly entered shared state can grant fresh layers after Seal Master");
  hsin.toggles[__T.stateChoiceKey("resonance_mode")] = "electro_flare";
  assert(!boonControl(hsin), "Electro Flare mode should hide inapplicable Unison input");
  expectEqual(boonControl(suoming).max, 1, "Suoming alone should contribute only one reachable layer");
  __T.setCharacterResourceValue(suoming, "unison_boon", 4);
  expectEqual(hsin.resources.unison_boon, 0, "The shared input must not give boon to an ineligible mode");
  expectEqual(suoming.resources.unison_boon, 1, "The one-contribution cap must clamp the remaining receiver");

  resetTeam(["hsin", "hsin"]);
  clearEquipment();
  __T.state.slots[0].seq = 6;
  expectEqual(boonControl(__T.state.slots[0]).max, 3, "Duplicate Hsin slots must not duplicate non-stacking contribution or cap bonuses");

  resetTeam(["hsin"]);
  clearEquipment();
  hsin = __T.state.slots[0];
  hsin.weapon = "blooming_jadehaven";
  hsin.resources.source_intent = 1;
  hsin.skill = "intro_answering_unison";
  __T.state.enemy.targetResistanceOverrides.electro = 60;
  expectEqual(__T.compute().rawTotals.resIgnore, 0, "Current Unison response must not automatically activate the later weapon window");
  __T.setBuffToggle(hsin, 0, "w_e2", true);
  near(__T.compute().resFactor, 0.5, "Rank-one skill-only 10% Electro RES ignore");
  hsin.rank = 5;
  near(__T.compute().resFactor, 0.64, "Rank-five skill-only 24% Electro RES ignore");
  __T.state.enemy.resShred = 15;
  near(__T.compute().resFactor, 0.79, "Skill-only resistance ignore should combine with target resistance reduction");
  hsin.skill = "answering_na1";
  expectEqual(__T.compute().rawTotals.resIgnore, 0, "Ordinary Basic damage must exclude skill-only resistance ignore");
  near(__T.compute().resFactor, 0.55, "Ordinary Basic damage should retain only the existing reduction");
  hsin.toggles[__T.stateChoiceKey("resonance_mode")] = "electro_flare";
  hsin.skill = "skill";
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 3, stackMode: "manual", electroRageStacks: 0, deepen: 0 };
  __T.setBuffToggle(hsin, 0, "w_e3", true);
  near(__T.compute().effect.buffDeepen, 60, "Active wielder rank-five weapon Electro Flare amplification");
  expectEqual(__T.compute().effect.buffResShred, 0, "Skill-only resistance ignore must not become a target debuff for Electro Flare");

  resetTeam(["hsin", "suoming"]);
  clearEquipment();
  [hsin, suoming] = __T.state.slots;
  hsin.weapon = "unspoken_rue";
  suoming.weapon = "unspoken_rue";
  suoming.rank = 5;
  suoming.toggles[__T.stateChoiceKey("mind_phase")] = "deep_mind";
  suoming.skill = "lib";
  __T.state.outputIdx = 1;
  for (const id of ["w_e1", "w_e2", "w_e3"]) {
    const status = __T.buffStatus(suoming, 1, buff(suoming, id));
    assert(status.precondition && !status.applies, "Liberation alone cannot prove a new Unison gain or a sub-100 Concerto Energy cost");
  }
  assert(buff(suoming, "w_e2").excerpt.includes("48%") && buff(suoming, "w_e3").excerpt.includes("100") && buff(suoming, "w_e3").excerpt.includes("80%"), "Unspoken Rue should keep its cost threshold and rank-five bonuses in the excerpts");
  __T.state.outputIdx = 0;
  __T.setBuffToggle(hsin, 0, "w_e2", true);
  __T.setBuffToggle(suoming, 1, "w_e2", true);
  expectEqual(__T.compute().rawTotals.damageBonus, 48, "Binding Mind should keep the strongest provider and never stack");
  __T.setBuffToggle(hsin, 0, "w_e3", true);
  assert(hsin.toggles.w_e2 === false && hsin.toggles.w_e3 === true, "Yearning Mind should remove its wielder's team Binding Mind");
  expectEqual(__T.compute().rawTotals.damageBonus, 88, "Another provider's Binding Mind can coexist with self Yearning Mind");

  resetTeam(["hsin", "suoming"]);
  clearEquipment();
  [hsin, suoming] = __T.state.slots;
  suoming.echo.primary = 360237;
  __T.setBuffToggle(suoming, 1, "son_360237_electric_reflection_outro", true);
  expectEqual(__T.compute().rawTotals.damageBonus, 0, "Flash of Electric Reflection Outro must require its earlier Flare window");
  __T.setBuffToggle(suoming, 1, "son_360237_electric_reflection_window", true);
  expectEqual(__T.compute().rawTotals.damageBonus, 25, "Confirmed Flare window should allow the outgoing 25% buff while its owner is off field");
  suoming.echo.primary = 360238;
  __T.setBuffToggle(suoming, 1, "son_360238_tinged_yearning_unison", true);
  expectEqual(__T.compute().rawTotals.attackPercent, 0, "Flower's extra 15% must require the team healing buff");
  __T.setBuffToggle(suoming, 1, "son_360238_tinged_yearning_heal", true);
  expectEqual(__T.compute().rawTotals.attackPercent, 25, "Eligible recipient should receive the healing 10% and confirmed extra 15%");
  hsin.toggles[__T.stateChoiceKey("resonance_mode")] = "electro_flare";
  expectEqual(__T.compute().rawTotals.attackPercent, 10, "Ineligible recipient should receive only the base team healing buff");
}

function v38LilyRegressions() {
  const c = window.WUWA.chars.lily;
  assert(c.debut === 3.8 && c.signatureWeaponId === "lullaby" && c.element === "spectro" && c.weaponType === 3, "Lily should be the formal 3.8 Spectro Pistols Resonator");
  assert(c.base.hp === 16712 && c.base.attack === 287 && c.base.defense === 1099, "Lily should use the official floored level-90 panel");
  assert(c.base.tree.hpPct === 12 && c.base.tree.healingBonus === 12 && c.chain.length === 6, "Lily attribute nodes and sequences should be complete");
  assert(c.skills.length === 15 && c.skills.every((action) => action.multiplierByLevel.length === 10), "Lily should expose all 15 official damage entries at every skill level");
  for (const lang of SUPPORTED_LANGS) {
    const pack = window.WUWA_LANGUAGES.localeData(lang, "chars", "lily");
    assert(pack.skills.length === c.skills.length && pack.chain.length === c.chain.length && pack.buffs.length === c.buffs.length, lang + " Lily text entries should align with core");
  }

  resetTeam(["lily", "qiuyuan", "suoming"]);
  const [lily, qiuyuan] = __T.state.slots;
  assert(lily.echo.primary === 360238 && lily.echo.lead === "360238:formrender", "Lily should use Flower of Tinged Yearning with Formrender");
  lily.echo.detailMode = true;
  __T.compute();
  assert(lily.echo.detail.echoes[0].cost === 3 && lily.echo.detail.lead === "360238:formrender", "Starting detailed mode should keep the selected 3-Cost Echo");
  lily.echo.detailMode = false;
  const available = (id) => __T.availableSkills(lily).some((action) => action.id === id);
  assert(available("intro") && !available("intro_eternal"), "Lily should start with First Bloom");
  lily.toggles[__T.resourceKey("eternal_bloom_ready")] = true;
  assert(!available("intro") && available("intro_eternal"), "Confirming the Liberation window should replace First Bloom with Eternity in Bloom");
  lily.skill = "forte_finale";
  lily.resources.dreambell_chime = 299;
  assert(__T.compute().resourceBlocked, "Fairytale's Finale should require 300 Chime while holding");
  lily.resources.dreambell_chime = 300;
  assert(!__T.compute().resourceBlocked && __T.compute().sk.stat === "hp", "A full Chime allows the HP-based finisher");
  lily.resources.dreambell_chime = 0;
  lily.toggles[__T.stateChoiceKey("combat_phase")] = "woven_heavy_completed";
  assert(!__T.compute().resourceBlocked, "The completed Woven Heavy Attack should grant its finisher regardless of Chime");
  lily.toggles[__T.stateChoiceKey("heavy_attack_variant")] = "woven_phantasm";
  assert(!available("forte_finale") && available("forte_end"), "Switching Woven Heavy Attack variants should switch finishers");

  const aroma = buff(lily, "b_dream_aroma_atk");
  lily.seq = 2;
  lily.echo.fields.energyRegen = 22.96;
  lily.toggles.stk_dream_aroma = 4;
  assert(!__T.buffStatus(lily, 0, aroma).applies, "Dream Aroma should expire on Lily's entry");
  __T.state.outputIdx = 1;
  __T.setBuffToggle(lily, 0, aroma.id, true);
  assert(Math.abs(__T.buffValue(lily, aroma, 0) - 8) < 1e-8, "Dream Aroma should count off-field Lily's 10% Formrender Energy Regen");
  expectEqual(__T.buffValue(lily, buff(lily, "k2_dream_aroma_cd"), 0), 24, "Sequence 2 Dream Aroma should share all four stacks");

  qiuyuan.skill = "skill";
  const echo = buff(lily, "w_lullaby_echo_skill");
  assert(!__T.buffStatus(lily, 0, echo).applies, "Lullaby Echo Skill DMG should require Heavy Attack healing confirmation");
  __T.setBuffToggle(lily, 0, echo.id, true);
  assert(__T.buffStatus(lily, 0, echo).applies && echo.value === 24, "Rank-one Lullaby grants the confirmed recipient 24% Echo Skill DMG Bonus");
  __T.state.outputIdx = 2;
  assert(!__T.buffStatus(lily, 0, echo).applies, "Lullaby Echo Skill DMG should not carry confirmation to another character");
  const atk = buff(lily, "w_lullaby_soothed_soul");
  __T.setBuffToggle(lily, 0, atk.id, true);
  assert(__T.buffStatus(lily, 0, atk).applies && atk.value === 16, "Confirmed Soothed Soul grants a Rank-one 16% ATK increase to a Unison responder");
  lily.rank = 5;
  expectEqual(buff(lily, atk.id).value, 32, "Lullaby Rank-five Soothed Soul ATK");
  expectEqual(buff(lily, echo.id).value, 48, "Lullaby Rank-five Echo Skill DMG Bonus");
  __T.state.outputIdx = 1;
  assert(__T.buffStatus(lily, 0, echo).applies && !__T.buffStatus(lily, 0, atk).applies, "Confirmations should stay scoped to their recipient, with ATK limited to Unison responders");

  resetTeam(["suoming", "hsin", "lily"]);
  const [suoming, hsin, support] = __T.state.slots;
  hsin.toggles[__T.stateChoiceKey("resonance_mode")] = "unison";
  __T.setCharacterResourceValue(hsin, "unison_boon", 3);
  __T.setBuffToggle(suoming, 0, "b_seal_master_cd", true);
  support.echo.fields.energyRegen = 72.96;
  const silvered = buff(support, "b_silvered_dream_atk");
  __T.setBuffToggle(support, 2, silvered.id, true);
  assert(suoming.resources.unison_boon === 0 && __T.buffStatus(support, 2, silvered).applies, "Silvered Dream should count team Boons after Seal Master clears Suoming's own Boons");
  assert(Math.abs(__T.buffValue(support, silvered, 2) - 21) < 1e-8, "Three remaining team Boons at 260% Energy Regen grant 21% ATK");
}

function v40AnnaRegressions() {
  const c = window.WUWA.chars.anna;
  assert(c.debut === 4 && c.element === "fusion" && c.weaponType === 5 && c.signatureWeaponId === "nightmares_desire", "Anna should use Nightmare's Desire");
  assert(c.base.hp === 12237 && c.base.attack === 375 && c.base.defense === 1197 && c.base.breakAmp === 10, "Anna should use the floored level-90 panel and base Tune Break Boost");
  assert(c.base.tree.critRate === 8 && c.base.tree.attackPct === 12, "Anna attribute nodes");
  assert(c.portrait === "assets/icons/characters/anna.webp" && fs.existsSync(path.join(root, c.portrait)), "Anna portrait");
  assert(c.skills.length === 23 && c.skills.every((s) => s.multiplierByLevel.length === 10), "Anna should cover all 23 damage entries at ten levels");
  assert(c.resources.length === 3 && c.resources.every((r) => r.max === 100 && r.defaultValue === 0), "Anna should start with three empty 100-point resources");
  for (const lang of SUPPORTED_LANGS) {
    const pack = window.WUWA_LANGUAGES.localeData(lang, "chars", "anna");
    assert(pack.buffs[2].excerpt.includes("2%") && pack.buffs[3].excerpt.includes("1%"), lang + " Anna should show each Bloodthirst stack's effect");
    assert(pack.chain[1].buffs[1].excerpt.includes("1%") && pack.chain[5].buffs[1].excerpt.includes("2%"), lang + " Anna sequence bonuses per stack");
  }
  resetTeam(["anna", "jinhsi", "zhezhi"]);
  const [anna, recipient] = __T.state.slots;
  const available = (id) => __T.availableSkills(anna).some((s) => s.id === id);
  const applies = (id) => __T.buffStatus(anna, 0, buff(anna, id)).applies;
  const value = (id) => __T.buffValue(anna, buff(anna, id), 0);
  assert(anna.echo.primary === 360239 && anna.echo.lead === "360239:polemos", "Anna default Sonata and main Echo");
  assert(__T.compute().expected > 0 && !applies("b_abloom_break"), "Moonlit Kiss in Rosed Silverthorn must wait for the form change");
  anna.resources.gluttony = 99;
  assert(available("skill") && !available("forte_pyre") && !available("waltz_na1"), "Rosette Voracity before full Gluttony");
  anna.resources.gluttony = 100;
  assert(!available("skill") && available("forte_pyre"), "Pyre of Desire at full Gluttony");
  anna.toggles[__T.stateChoiceKey("form")] = "eclipse_phantom";
  assert(applies("b_abloom_break") && !available("forte_pyre") && available("waltz_na1"), "Moonlit Kiss during Eclipse Phantom activates Abloom");
  anna.resources.blood_frenzy = 99;
  assert(available("thorncage") && !available("forte_eclipse"), "Thorncage before full Blood Frenzy");
  anna.resources.blood_frenzy = 100;
  assert(!available("thorncage") && available("forte_eclipse") && !available("forte_evernight"), "Eclipse at full Blood Frenzy");
  anna.toggles[__T.stateChoiceKey("voracity_eclipse")] = "eclipse_cooldown";
  assert(!available("thorncage") && !available("forte_eclipse") && available("forte_evernight"), "Evernight replaces Eclipse only during cooldown");
  delete anna.toggles[__T.stateChoiceKey("voracity_eclipse")];
  anna.skill = "forte_eclipse";
  assert(skill(c, anna.skill).multiplier === 1272.4 && skill(c, anna.skill).damageType === "basic" && skill(c, anna.skill).triggerEvents.includes("castResonanceSkill"), "Eclipse is cast as a Resonance Skill but deals Basic Attack DMG");
  assert(applies("w_blooming_desires_basic") && !applies("w_blooming_desires_team"), "Casting Eclipse triggers only the on-cast weapon bonus");
  __T.setBuffToggle(anna, 0, "w_blooming_desires_team", true);
  assert(applies("w_blooming_desires_fusion") && value("w_blooming_desires_team") === 24, "Both Shifting bonuses share one confirmation");
  anna.rank = 5;
  expectEqual(value("w_blooming_desires_fusion"), 48, "Nightmare's Desire rank five");
  assert(!applies("b_eclipse"), "No Eclipse bonus with empty Bloodthirst");
  anna.resources.bloodthirst = 37;
  assert(applies("b_eclipse") && value("b_eclipse") === 74 && !applies("k3_voracity"), "Each Bloodthirst stack grants 2% before Sequence 6");
  anna.seq = 6;
  assert(applies("k3_voracity") && value("k3_voracity") === 80 && value("k6_eclipse") === 74 && !applies("k6_pyre"), "Sequence 6 shares Bloodthirst while its timed Crit. DMG buff needs confirmation");
  __T.state.offsetCalc = { key: "response", providerIdx: 0, skillId: "tune_concord" };
  assert(!__T.compute().offset.valid, "Tune Concord Response requires Interfered");
  anna.toggles[__T.stateChoiceKey("tune_concord_target")] = "tune_concord_interfered";
  const response = __T.compute().offset;
  assert(response.valid && response.baseMult === 198.81 && response.defFactor === 1 && response.expected === response.normal, "Anna's Tune Concord Response ignores DEF and cannot crit");
  __T.state.outputIdx = 1;
  recipient.skill = "na1";
  assert(!applies("son_360239_thorns_atk") && !applies("son_360239:polemos_se_polemos_atk"), "Thorns of Ambition and Polemos need separate Outro confirmations");
  assert(!applies("b_bloodbathed") && !applies("b_outro_concord"), "Anna must confirm Bloodbathed and Lingering Scent");
  __T.setBuffToggle(anna, 0, "b_bloodbathed", true);
  assert(applies("k6_bloodbathed") && value("b_bloodbathed") === 37 && !applies("b_bloodbathed_concord"), "Bloodbathed alone cannot confirm a subsequent Shifting application");
  __T.setBuffToggle(anna, 0, "b_bloodbathed_concord", true);
  recipient.echo.fields.discordEff = 49;
  assert(value("b_bloodbathed_concord") === 32 && value("k2_bloodbathed_concord") === 48, "Use full 10% steps of the recipient's excess Off-Tune Buildup Rate");
  recipient.echo.fields.discordEff = 70;
  assert(value("b_bloodbathed_concord") === 40 && value("k2_bloodbathed_concord") === 60, "Cap the two Tune Break Boost bonuses independently");
  anna.toggles[__T.stateChoiceKey("resonance_mode")] = "tune_rupture";
  anna.resources.bloodthirst = 100;
  assert(value("b_bloodbathed") === 40 && value("k2_bloodbathed_rupture") === 40, "Stage 4 spends at most 40 Bloodthirst stacks");
  assert(!__T.slotBuffs(anna).some((b) => b.id === "b_outro_concord" || b.id === "son_360239_thorns_atk"), "Tune Rupture cannot grant Tune Concord Outro or Thorns of Ambition");
  __T.setBuffToggle(anna, 0, "b_outro_rupture", true);
  __T.setBuffToggle(anna, 0, "b_outro_rupture_shifted", true);
  assert(!applies("b_outro_rupture") && applies("b_outro_rupture_shifted"), "After Shifting, the 40% Outro replaces the 15% version");
  __T.state.outputIdx = 2;
  assert(!applies("b_bloodbathed") && !applies("b_outro_rupture_shifted"), "Anna's Outro cannot transfer to another recipient");
  __T.setBuffToggle(anna, 0, "b_outro_rupture", true);
  __T.state.outputIdx = 1;
  assert(applies("b_outro_rupture_shifted"), "Changing one recipient's Outro must preserve the other recipient's confirmation");
}

function v40LucielleRegressions() {
  const c = window.WUWA.chars.lucielle;
  assert(c.debut === 4 && c.element === "spectro" && c.weaponType === 3 && c.signatureWeaponId === "meow", "Lucielle should use Meow in v4.0");
  assert(c.base.hp === 16712 && c.base.attack === 287 && c.base.defense === 1099 && c.base.breakAmp === 10, "Lucielle should retain base Tune Break Boost and floored Lv. 90 stats");
  assert(c.base.tree.healingBonus === 12 && c.base.tree.hpPct === 12, "Lucielle skill tree");
  assert(c.portrait === "assets/icons/characters/lucielle.webp" && fs.existsSync(path.join(root, c.portrait)), "Lucielle should have a local portrait");
  assert(c.skills.length === 19 && c.resources[0].max === 100 && c.resources[1].max === 4, "Lucielle should include all attacks and both resource caps");
  for (const lang of SUPPORTED_LANGS) {
    const pack = window.WUWA_LANGUAGES.localeData(lang, "chars", "lucielle");
    assert(pack.skills.length === c.skills.length && pack.chain.length === 6 && pack.buffs[2].excerpt.includes("50%"), lang + " Lucielle entries and Reel-In Ready rate");
    assert(pack.buffs[3].excerpt.includes("0.8%") && pack.buffs[3].excerpt.includes("0.1%") && pack.buffs[3].excerpt.includes("20%"), lang + " Synchrony conversion and cap");
  }

  resetTeam(["lucielle", "jinhsi", "verina"]);
  const slot = __T.state.slots[0];
  const has = (id) => __T.availableSkills(slot).some((action) => action.id === id);
  const active = (id) => __T.buffStatus(slot, 0, buff(slot, id)).applies;
  const value = (id) => __T.buffValue(slot, buff(slot, id), 0);
  const choose = (key, option) => { slot.toggles[__T.stateChoiceKey(key)] = option; };
  assert(slot.echo.primary === 360240 && slot.echo.lead === "360240:reminiscence_satoris", "Lucielle should start with her Energy Regen Echo");
  assert(__T.compute().expected > 0 && skill(c, "lib").multiplier === 43.51 && skill(c, "lib").stat === "hp", "Lucielle's Liberation scales with HP");
  assert(["na3", "skill", "intro"].every((id) => skill(c, id).triggerEvents.includes("heal")) && !skill(c, "na2").triggerEvents?.includes("heal"), "Rod Technique heals on Stage 3, Skill and Intro");
  slot.resources.tacetite_forge_energy = 99;
  assert(has("skill") && !has("wave_na1"), "Rod Technique below full charge");
  slot.resources.tacetite_forge_energy = 100;
  assert(!has("skill") && has("wave_na1") && !has("wave_na2"), "Simulated Storm Season should replace only the Skill before mounting");
  slot.resources.tacetite_forge_energy = 30;
  choose("storm", "simulated_storm_season");
  assert(!has("skill") && has("wave_na1"), "Simulated Storm Season stays active while draining");
  choose("form", "wave_chaser");
  assert(has("wave_na2") && has("forte_shock") && !has("na1") && !has("skill"), "Wave Chaser replaces Rod Technique");
  slot.skill = "wave_na1";
  __T.setCharacterResourceValue(slot, "tacetite_forge_energy", 0);
  assert(has("skill") && has("na1") && !has("wave_na1") && !has("wave_na2") && !has("forte_shock"), "Depletion dismounts Lucielle even if Wave Chaser was selected");
  expectEqual(__T.compute().selectedSk.id, "skill", "Depletion must not leave a mounted skill selected");
  __T.setCharacterResourceValue(slot, "tacetite_forge_energy", 30);
  assert(has("skill") && !has("wave_na1"), "Refilling partly cannot restore a previous storm");
  __T.setCharacterResourceValue(slot, "tacetite_forge_energy", 100);
  __T.setCharacterResourceValue(slot, "tacetite_forge_energy", 30);
  assert(!has("skill") && has("wave_na1"), "Reaching full energy starts a new storm that persists during drain");
  assert(!has("forte_aid"), "Moby Jr.'s Aid requires an ally trigger");
  choose("moby_jrs_aid", "moby_jrs_aid_active");
  assert(has("forte_aid") && skill(c, "forte_aid").damageType === "outroSkill" && skill(c, "forte_aid").triggeredDamage, "Moby Jr.'s Aid deals Outro DMG without casting another Outro");

  slot.skill = "lib";
  slot.resources.heartforge = 3;
  assert(!active("b_reel_in_ready"), "Three Heartforge should not trigger Reel-In Ready");
  slot.resources.heartforge = 4;
  assert(active("b_reel_in_ready") && !active("b_synchrony") && !active("b_pursuit"), "At Sequence 0, Reel-In Ready still needs separate Shifting effects");
  __T.render();
  assert(!board.innerHTML.includes('data-stack-key="stk_b_reel_in_ready"'), "A confirmed Reel-In Ready window must not have a second editable stack count");
  slot.seq = 1;
  assert(active("k1_synchrony") && active("k1_pursuit"), "Sequence 1 grants both effects on Liberation");
  slot.echo.fields.energyRegen = 0.96;
  expectEqual(value("k1_synchrony"), 11, "188% Energy Regen gives 110 steps of 0.1%");
  slot.echo.fields.energyRegen = 1.76;
  assert(Math.abs(value("k1_synchrony") - 11.1) < 1e-8, "188.8% Energy Regen reaches the next full Synchrony step");
  assert(!active("w_final_blaze") && !active("son_360240_vow_dmg"), "HP costs and healing cannot be assumed from equipment alone");
  __T.setBuffToggle(slot, 0, "son_360240_vow_dmg", true);
  assert(Math.abs(value("son_360240_vow_dmg") - 18.88) < 1e-8, "Vow for Tomorrow includes the equipped main Echo");
  slot.seq = 2;
  assert(active("k2_ambush_buildup") && active("k2_ambush_crit_damage"), "Sequence 2 grants Ambush on Lucielle's Liberation with Reel-In Ready");
  slot.resources.heartforge = 0;
  choose("a_watch_at_storms_end", "heartforge_ready");
  assert(!active("b_reel_in_ready"), "The out-of-combat refill requires Sequence 3");
  slot.seq = 3;
  assert(active("b_reel_in_ready"), "Sequence 3 restores Heartforge before spending it");
  choose("a_watch_at_storms_end", "");
  assert(!active("b_reel_in_ready"), "Other casts at Sequence 3 still need full Heartforge");
  assert(!has("c1_quick_draw"), "Quick-Draw Duel needs a qualifying final hit");
  choose("quick_draw_duel", "quick_draw_ready");
  slot.skill = "c1_quick_draw";
  assert(has(slot.skill) && __T.compute().harmonyResponse.multiplier === 1450, "Quick-Draw Duel does not require an Interfered target");
  slot.seq = 4;
  expectEqual(__T.compute().harmonyResponse.multiplier, 1885, "Sequence 4 raises only Quick-Draw Duel by 30%");
  choose("target", "tune_rupture_interfered");
  slot.skill = "rupture_chambered_round";
  expectEqual(__T.compute().harmonyResponse.multiplier, 298.22, "Chambered Round stays at the original Tune Rupture multiplier");
  choose("target", "tune_concord_interfered");
  slot.skill = "concord_chambered_round";
  expectEqual(__T.compute().harmonyResponse.multiplier, 29.83, "Tune Concord uses its own multiplier");
  slot.seq = 6;
  slot.skill = "lib";
  slot.echo.fields.energyRegen = 90;
  expectEqual(value("son_360240_vow_dmg"), 25, "Vow for Tomorrow caps at 25%");
  assert(value("b_lib_crit_rate") === 80 && value("b_lib_spectro") === 120 && value("k6_lib_crit_damage") === 500, "Lucielle Liberation conversions should cap independently");
  assert(!active("k5_wave_crit_rate") && active("k6_lib_multiplier"), "Wave Chaser crit and Liberation multiplier have separate skill gates");
  __T.state.outputIdx = 1;
  assert(!active("b_reel_in_ready") && !active("b_outro_amp"), "A support slot cannot assume previous casts");
  __T.setBuffToggle(slot, 0, "b_reel_in_ready", true);
  __T.setBuffToggle(slot, 0, "k2_ambush_buildup", true);
  assert(active("k1_pursuit") && value("k1_pursuit") === 20 && active("k2_ambush_crit_damage") && value("k2_ambush_crit_damage") === 40, "Support conversions use Lucielle's own Energy Regen");
  __T.state.outputIdx = 2;
  assert(active("k1_synchrony") && !active("k2_ambush_crit_damage"), "Ambush confirmation belongs to one recipient, unlike Sequence 1 Synchrony");
}

function oldFangRegressions() {
  resetTeam(["calcharo"]);
  const slot = __T.state.slots[0];
  expectEqual(slot.weapon, "lustrous_razor", "Old Fang remains optional for Calcharo");
  slot.weapon = "old_fang";
  slot.skill = "lib";
  const crit = "w_bone_grip_crit_damage", zone = "w_bone_grip_lawless_zone";
  const active = (id) => __T.buffStatus(slot, 0, buff(slot, id)).applies;
  assert(active("w_bone_grip_bonus") && !active(crit) && !active(zone), "The first Liberation hit cannot grant its own post-hit bonus");
  __T.setBuffToggle(slot, 0, crit, true);
  slot.toggles["stk_" + crit] = 1;
  expectEqual(__T.buffValue(slot, buff(slot, crit)), 12, "Old Fang rank one, one stack");
  slot.rank = 5;
  slot.toggles["stk_" + crit] = 3;
  expectEqual(__T.buffValue(slot, buff(slot, crit)), 72, "Old Fang rank five, three stacks");
  slot.skill = "na1";
  __T.setBuffToggle(slot, 0, zone, true);
  assert(!active(crit) && !active("w_bone_grip_bonus") && active(zone), "Lawless Zone Crit. Rate is independent of Liberation DMG");
  resetTeam(["jiyan"]);
  const other = __T.state.slots[0];
  other.weapon = "old_fang";
  for (const id of [crit, zone]) {
    __T.setBuffToggle(other, 0, id, true);
    assert(__T.buffStatus(other, 0, buff(other, id)).gated.includes("卡卡罗"), "Only Calcharo can use the conditional Old Fang effects");
  }
}

function modeTransitionRegressions() {
  const change = (key, value) => {
    const button = { tagName: "BUTTON", dataset: { key, value } };
    __T.ACTIONS["state-choice"](button, 0);
    button.onclick();
  };
  for (const c of Object.values(window.WUWA.chars)) {
    const buffs = allBuffs(c);
    for (const def of c.combatStates || []) {
      const reset = def.resetOnChange;
      if (!reset) continue;
      for (const id of reset.buffs) assert(buffs.some((b) => b.id === id), `${c.id}: missing reset buff ${id}`);
      for (const id of reset.resources || []) assert(c.resources.some((r) => r.id === id), `${c.id}: missing reset resource ${id}`);
      for (const id of reset.states || []) assert(stateDefFor(c, id), `${c.id}: missing reset state ${id}`);
    }
  }

  resetTeam(["anna", "jinhsi"]);
  const anna = __T.state.slots[0];
  anna.seq = 2;
  anna.resources.bloodthirst = 40;
  __T.state.outputIdx = 1;
  __T.setBuffToggle(anna, 0, "b_bloodbathed", true);
  __T.setBuffToggle(anna, 0, "b_outro_concord", true);
  const active = (id) => __T.buffStatus(anna, 0, buff(anna, id)).applies;
  change("resonance_mode", "tune_concord");
  assert(active("b_bloodbathed") && active("b_outro_concord"), "Reselecting a mode preserves confirmations");
  change("resonance_mode", "tune_rupture");
  assert(!active("k2_bloodbathed_rupture"), "A Tune Concord confirmation cannot grant the Tune Rupture Sequence 2 bonus");
  change("resonance_mode", "tune_concord");
  assert(!active("b_outro_concord") && anna.resources.bloodthirst === 40, "Switching back cannot revive Lingering Scent or consume Bloodthirst");

  resetTeam(["hsin", "suoming"]);
  const [hsin, suoming] = __T.state.slots;
  __T.setCharacterResourceValue(hsin, "unison_boon", 2);
  change("resonance_mode", "electro_flare");
  assert(hsin.resources.unison_boon === 0 && suoming.resources.unison_boon === 2, "Only Hsin loses her own Unison stacks");
  Object.assign(hsin.resources, { heart_of_thunder: 100, thunderglow: 10, electro_flare_charges: 5, edict: 12 });
  hsin.toggles[__T.stateChoiceKey("fleeting_thunder")] = "fleeting_thunder_active";
  change("resonance_mode", "unison");
  assert(!hsin.resources.heart_of_thunder && !hsin.resources.thunderglow && !hsin.resources.electro_flare_charges && !hsin.toggles[__T.stateChoiceKey("fleeting_thunder")], "Switching Hsin's mode clears her Electro Flare setup");
  expectEqual(hsin.resources.edict, 12, "Hsin's unrelated resources must persist");

  resetTeam(["lucilla"]);
  const lucilla = __T.state.slots[0];
  change("mode_1", "mode_1_option_2");
  expectEqual(lucilla.resources.filmRoll, 0, "Changing mode removes Film Roll instead of restoring its full default");
  lucilla.toggles.stk_stack_group_1 = 1;
  change("mode_1", "mode_1_option_1");
  assert(!lucilla.toggles.stk_stack_group_1, "Changing mode clears the shared Zoom stack count");

  for (const [id, mode, base, extra, total, teamBase] of [
    ["denia", "mode_1_option_2", "b_outro_tune_all", "b_outro_tune_extra", 40, 0],
    ["aemeath", "mode_1_option_1", "b_outro_tune_base", "b_outro_tune_shift", 20, 10],
    ["aemeath", "mode_1_option_2", "b_outro_fusion_base", "b_outro_fusion_burst", 20, 10],
  ]) {
    resetTeam([id, "jinhsi", "verina"]);
    const source = __T.state.slots[0];
    change("mode_1", mode);
    __T.state.outputIdx = 1;
    const gain = () => (__T.compute().sources.amplify || []).filter((part) => part.charId === id).reduce((sum, part) => sum + part.value, 0);
    assert(__T.buffStatus(source, 0, buff(source, extra)).gated, id + " extra amplification requires the Outro window");
    __T.setBuffToggle(source, 0, base, true);
    __T.setBuffToggle(source, 0, extra, true);
    expectEqual(gain(), total, id + " upgraded Outro");
    __T.state.outputIdx = 2;
    expectEqual(gain(), teamBase, id + " personal upgrade cannot transfer");
  }
}

function hsinOffFieldElectroFlareRegressions() {
  resetTeam(["hsin", "rover_electro"]);
  const hsin = __T.state.slots[0];
  hsin.toggles[__T.stateChoiceKey("resonance_mode")] = "electro_flare";
  __T.state.effectCalc = { key: "electro", providerIdx: 0, stacks: 3, stackMode: "manual", electroRageStacks: 0, deepen: 0 };

  for (const id of ["skill", "illumining_skill", "forte_skill"]) {
    hsin.skill = id;
    hsin.toggles[__T.stateChoiceKey("combat_form")] = id === "skill" ? "answering_form" : "illumining_form";
    hsin.resources.illumining_heart = 300;
    for (const [seq, heart, ratio] of [[0, 0, 0], [0, 50, 17.5], [0, 100, 35], [1, 100, 42]]) {
      hsin.seq = seq;
      hsin.resources.heart_of_thunder = heart;
      __T.state.outputIdx = 0;
      const direct = __T.compute().effect;
      assert(Math.abs(direct.rate / direct.baseRate - ratio) < 1e-9, id + " should retain its active Heart of Thunder trigger at sequence " + seq);
      __T.state.outputIdx = 1;
      const offField = __T.compute().effect;
      expectEqual(offField.providerIdx, 0, "Switching output should preserve Hsin as the effect provider");
      expectEqual(offField.rate, offField.baseRate, "Off-field " + id + " must preserve the ordinary Electro Flare rate at " + heart + " Heart of Thunder");
    }
  }

  hsin.seq = 3;
  hsin.skill = "lib";
  hsin.toggles[__T.resourceKey("pillars_across_heaven")] = true;
  __T.state.outputIdx = 0;
  const direct = __T.compute().effect;
  assert(Math.abs(direct.rate / direct.baseRate - 15) < 1e-9, "Active Sequence 3 Liberation should retain its fifteenfold Electro Flare trigger");
  __T.state.outputIdx = 1;
  const offField = __T.compute().effect;
  expectEqual(offField.rate, offField.baseRate, "Off-field Liberation selection must not trigger the Sequence 3 Electro Flare multiplier");
}

function suomingUnisonStateTransitionRegressions() {
  resetTeam(["suoming", "hsin"]);
  const [suoming, hsin] = __T.state.slots;
  const seal = buff(suoming, "b_seal_master_cd");
  suoming.toggles[__T.stateChoiceKey("mind_phase")] = "deep_mind";
  suoming.skill = "unfurled_na1";
  __T.setBuffToggle(suoming, 0, seal.id, true);
  suoming.skill = "lib";
  __T.render();
  assert(!__T.buffStatus(suoming, 0, seal).applies, "An available Liberation should clear Seal Master for its current damage");

  for (const phase of ["awakened_mind", "calamity_mind"]) {
    suoming.toggles[__T.stateChoiceKey("mind_phase")] = phase;
    __T.render();
    assert(__T.resolvedSkill(suoming).id !== "lib", phase + " should replace the incompatible Liberation selection");
    __T.setCharacterResourceValue(hsin, "unison_boon", 3);
    __T.render();
    const result = __T.compute();
    expectEqual(result.rawTotals.critDamage, 100, "Seal Master should remain active when Liberation is unavailable in " + phase);
    expectEqual(result.rawTotals.finalDmg, 0, "The stale Liberation selection must not allow Unison Boon alongside Seal Master in " + phase);
    expectEqual(suoming.resources.unison_boon, 0, "Shared input must not grant stacks to Suoming while Seal Master remains active");
    expectEqual(hsin.resources.unison_boon, 3, "The ineligible receiver must not clear Hsin's own shared stacks");
    assert(!__T.resourceControlsForSlot(suoming).some((control) => control.id === "unison_boon"), "Seal Master should hide Suoming's inapplicable boon control");
  }

  suoming.toggles[__T.stateChoiceKey("mind_phase")] = "deep_mind";
  __T.setCharacterResourceValue(hsin, "unison_boon", 3);
  const result = __T.compute();
  expectEqual(result.sk.id, "lib", "Returning to Deep Mind should restore the selected Liberation");
  expectEqual(result.rawTotals.critDamage, 0, "The valid Liberation should end Seal Master's Crit DMG bonus");
  expectEqual(result.rawTotals.finalDmg, 9, "The valid Liberation should allow newly received Unison Boon");
}

function projectReviewOffsetRegressions() {
  resetTeam(["jinhsi", "mornye"]);
  const before = __T.compute().expected;
  const select = { value: "state|1|target_2|target_2_option_2", dataset: {} };
  __T.ACTIONS["offset-key"](select);
  select.onchange();
  const stacks = { value: "2", min: "0", max: "2", step: "1", dataset: { act: "offset-stacks" } };
  __T.ACTIONS["offset-stacks"](stacks);
  stacks.oninput();
  let result = __T.compute();
  expectEqual(result.offset.providerIdx, 1, "Selecting Mornye's offset entry must retain Mornye as provider");
  expectEqual(result.offset.finalDmgGain, 2.4, "Mornye's two-stack response should still be calculated");
  expectEqual(result.expected, before, "Mornye's personal Tune Strain response must not amplify Jinhsi");

  resetTeam(["lynae", "mornye"]);
  const lynae = __T.state.slots[0], mornye = __T.state.slots[1];
  lynae.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  __T.state.outputIdx = 1;
  select.value = "state|0|target_2|target_2_option_2";
  select.onchange();
  stacks.value = "1";
  stacks.oninput();
  select.value = "state|1|target_2|target_2_option_2";
  select.onchange();
  stacks.value = "3";
  stacks.max = "3";
  stacks.oninput();
  result = __T.compute();
  const entries = result.offset.entries.filter((e) => e.kind === "state" && e.stateId === "target_2");
  expectEqual(entries.length, 2, "Lynae and Mornye must have separate Tune Strain choices");
  expectEqual(new Set(entries.map((e) => e.optionValue)).size, 2, "Offset choice identities must include their provider");
  expectEqual(result.offset.providerIdx, 1, "Shared state ids must not switch Mornye's response to Lynae");
  expectEqual(result.offset.stacks, 3, "Mornye's input must reach her response formula");
  assert(Math.abs(result.rawTotals.finalDmg - 3.6) < 0.000001, "Mornye's own response must apply exactly once");
  expectEqual(mornye.toggles.stk_target_2_option_2, 3, "Offset stack input must update the selected owner's state");
  expectEqual(lynae.toggles.stk_target_2_option_2, 1, "Editing Mornye must retain Lynae's saved stacks");

  stacks.value = "";
  stacks.oninput();
  const mountedControls = "<div>Existing controls</div>";
  board.innerHTML = mountedControls;
  stacks.onchange();
  assert(board.innerHTML === mountedControls, "Changing offset stacks on blur must leave the next clicked control mounted");
  expectEqual(stacks.value, "3", "Leaving an empty offset stack field must restore the last settled value");

  const remove = {};
  __T.ACTIONS["clear-slot"](remove, 1);
  remove.onclick({ stopPropagation() {} });
  const fallback = __T.compute().offset;
  expectEqual(fallback.providerIdx, 0, "Removing Mornye must reveal the remaining Lynae entry");
  expectEqual(fallback.stacks, 1, "The fallback offset entry must show Lynae's saved stacks");
  stacks.value = "2";
  stacks.max = String(fallback.stackCap);
  stacks.oninput();
  expectEqual(__T.compute().offset.stacks, 2, "Offset input must update the displayed fallback entry");
  expectEqual(lynae.toggles.stk_target_2_option_2, 2, "Fallback stack edits must persist on Lynae");
  assert(mornye.toggles.stk_target_2_option_2 == null, "Fallback stack edits must leave the emptied slot untouched");

  const responses = Object.values(window.WUWA.chars).flatMap((c) => c.skills
    .filter((s) => ["hackDmg", "tuneRupture", "tuneConcord"].includes(s.damageType))
    .map((s) => [c.id, s.id]));
  responses.forEach(([id, skillId]) => {
    resetTeam([id]);
    const slot = __T.state.slots[0], action = skill(window.WUWA.chars[id], skillId);
    [].concat(action.requiresState || [], action.requiresAllStates || []).forEach((value) => {
      const def = stateDefFor(window.WUWA.chars[id], value);
      slot.toggles[__T.stateChoiceKey(def.id)] = value;
    });
    slot.skill = skillId;
    __T.state.offsetCalc = { key: "response", providerIdx: 0, skillId };
    if (action.seq) {
      slot.seq = action.seq - 1;
      const locked = __T.compute();
      assert(locked.sk?.id !== skillId && !locked.offset.entries.some((entry) => entry.skillId === skillId), `${id}.${skillId} must stay locked below Sequence ${action.seq}`);
      slot.seq = action.seq;
    }
    [[0, 0, 0], [50, 0, 0], [0, 30, 0], [0, 0, 20], [37, 19, 12]].forEach(([vulnerability, dmgReduction, finalDmg]) => {
      Object.assign(__T.state.enemy, { vulnerability, dmgReduction, finalDmg });
      const r = __T.compute();
      expectEqual(r.sk.id, skillId, `${id} response regression must select the intended skill`);
      expectEqual(r.normal, r.offset.normal, `${id}.${skillId} skill and offset non-crit results must match`);
      expectEqual(r.critHit, r.offset.critHit, `${id}.${skillId} skill and offset crit results must match`);
      expectEqual(r.expected, r.offset.expected, `${id}.${skillId} skill and offset expected results must match`);
    });
  });
}

function projectReviewEffectRegressions() {
  const near = (a, b, message) => assert(Math.abs(a - b) < 0.000001, `${message}: ${a} != ${b}`);
  resetTeam(["zani", "phoebe"]);
  const zani = __T.state.slots[0], phoebe = __T.state.slots[1];
  zani.skill = "forte_nightfall";
  zani.toggles[__T.stateChoiceKey("form_1")] = "form_1_option_1";
  zani.resources.blaze = 40;
  phoebe.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  const base = __T.compute();
  __T.setBuffToggle(phoebe, 1, "b_outro_lightnoise", true);
  let result = __T.compute();
  near(result.rawTotals.amplify - base.rawTotals.amplify, 100, "Phoebe's confirmed Frazzle amplification must apply to Zani's tagged Heavy Attack");
  assert(result.expected > base.expected * 1.99, "Zani's direct attack must benefit from the 100% Frazzle amplification");
  zani.toggles[__T.stateChoiceKey("state_1")] = "state_1_option_1";
  near(__T.compute().rawTotals.amplify, 120, "Zani's own Sunburst amplification must not be counted twice");

  resetTeam(["phoebe"]);
  const ph = __T.state.slots[0];
  ph.skill = "outro_attentive_heart";
  ph.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_1";
  near(__T.compute().panel.skillMult * 100, 1875.8555, "Phoebe's Absolution Outro multiplier is 528.41 times 3.55");
  ph.skill = "outro_attentive_confession";
  ph.toggles[__T.stateChoiceKey("mode_1")] = "mode_1_option_2";
  near(__T.compute().panel.skillMult * 100, 528.41, "Phoebe's Confession Outro must not receive the Absolution multiplier");

  resetTeam(["hiyuki", "suisui"]);
  const hiyuki = __T.state.slots[0];
  hiyuki.toggles.stk_stack_group_1 = 2;
  __T.setBuffToggle(hiyuki, 0, "b_snow_rust_cd", true);
  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 1, applications: 1, stackMode: "manual", deepen: 0 };
  [0, 3, 6].forEach((seq) => {
    hiyuki.seq = seq;
    const e = __T.compute().effect;
    expectEqual(e.def.variant, "glacio_bite", "Hiyuki must convert the party's Glacio Chafe to Glacio Bite");
    near(e.baseRate, 203.77, "Glacio Bite must calculate at its 10-stack cap");
    near(e.extraRate, seq === 0 ? 102 : 590, "Hiyuki's extra rate must include each unlocked component once");
    if (seq === 6) expectEqual(e.components[1].sources.effectExtraRate.length, 1, "Hiyuki Sequence 6 must replace the earlier extra-rate entries");
  });
  hiyuki.seq = 6;
  __T.state.effectCalc.providerIdx = 1;
  hiyuki.echo.fields.atkFlat = 0;
  const before = __T.compute().effect;
  hiyuki.echo.fields.atkFlat = 1000;
  const after = __T.compute().effect;
  __T.state.resultMode = "effect";
  __T.render();
  const rendered = String(board.innerHTML);
  const displayStart = rendered.indexOf('id="result-main-display"');
  const controlsStart = rendered.indexOf('id="result-inline-controls"');
  assert(displayStart >= 0 && controlsStart > displayStart, "The effect result should retain its normal numeric result area");
  assert(!rendered.slice(displayStart, controlsStart).includes('class="effect-component"'), "Component formulas must not replace the headline damage number");
  expectEqual((rendered.match(/class="effect-component"/g) || []).length, 2, "Both damage owners should receive a separate formula in the formula area");
  assert(/<option value="frost"[^>]*>霜冻效应/.test(rendered), "The converted effect must be named Glacio Bite in its selector");
  near(after.components[0].raw, before.components[0].raw, "Changing Hiyuki ATK must not change Suisui's base application damage");
  near(after.components[1].attack - before.components[1].attack, 1000, "Hiyuki's extra damage must read Hiyuki's own ATK");
  assert(after.damage > before.damage, "Hiyuki's ATK must affect her Sequence 6 extra damage triggered by Suisui");
  __T.state.effectCalc.applications = 3;
  near(__T.compute().effect.raw, after.raw * 3, "Three applications must trigger three full Glacio Bite damage packets");
  __T.state.effectCalc.applications = 0;
  expectEqual(__T.compute().effect.damage, 0, "Zero applications must not trigger extra Glacio Bite damage");
  __T.state.effectCalc.applications = 1;
  __T.state.outputIdx = 1;
  expectEqual(__T.compute().effect.extraRate, 0, "Off-field Hiyuki must not trigger Fine Snow's on-field additional damage");

  resetTeam(["suisui"]);
  __T.state.effectCalc = { key: "frost", providerIdx: 0, stacks: 1, stackMode: "manual", deepen: 0 };
  result = __T.compute();
  assert(!result.effect.def.variant, "Removing Hiyuki must restore ordinary Glacio Chafe");
  near(result.effect.baseRate, 24.5, "Ordinary one-stack Glacio Chafe must retain its own rate");
}

function projectReviewStatRegressions() {
  const near = (a, b, message) => assert(Math.abs(a - b) < 0.000001, `${message}: ${a} != ${b}`);
  resetTeam(["sigrika"]);
  const sigrika = __T.state.slots[0];
  sigrika.skill = "liberation";
  sigrika.weapon = "abyss_surges";
  sigrika.echo.fields.energyRegen = 20;
  const sigrikaBonus = buff(sigrika, "b_er_echo");
  assert(__T.buffStatus(sigrika, 0, sigrikaBonus).applies, "Sigrika's Energy Regen gate must include the weapon passive");
  near(__T.buffValue(sigrika, sigrikaBonus, 0), 15.6, "Sigrika must scale from the same 132.8% used by the gate");

  [["roccia", 20, "b_lib_atk", 116.52], ["qiuyuan", 10, "b_liberation_cd", 19.304]].forEach(([id, crit, buffId, expected]) => {
    resetTeam([id, "shorekeeper"]);
    const slot = __T.state.slots[0], support = __T.state.slots[1];
    slot.skill = "lib";
    slot.echo.fields.critRate = crit;
    support.toggles[__T.stateChoiceKey("field_1")] = "field_1_option_3";
    support.echo.fields.energyRegen = 60;
    near(__T.buffValue(slot, buff(slot, buffId), 0), expected, `${id} must include Shorekeeper's active converted Crit Rate`);
  });
  resetTeam(["mornye"]);
  const slot = __T.state.slots[0];
  slot.toggles[__T.stateChoiceKey("field_1")] = "field_1_option_1";
  const halo = buff(slot, "son_33_halo_of_starry_radiance_atk");
  __T.setBuffToggle(slot, 0, halo.id, true);
  near(__T.scaleByInfo(slot, halo).source, 150, "Mornye's set must read her active Syntony Field buildup bonus");
  near(__T.buffValue(slot, halo, 0), 25, "Mornye's set must cap at 25% ATK with 150% buildup efficiency");
}

function projectReviewWeaponRegressions() {
  const weaponBuffs = window.WUWA_EQUIPMENT.weaponBuffs;
  ["lustrous_razor", "emerald_of_genesis", "static_mist", "abyss_surges", "cosmic_ripples"].forEach((id) => {
    [1, 5].forEach((rank) => {
      const b = weaponBuffs(id, rank).find((b) => b.zone === "energyRegen");
      expectEqual(b?.value, rank === 1 ? 12.8 : 25.6, `${id} must provide its permanent rank-scaled Energy Regen`);
      expectEqual(b.scope, "self", `${id} Energy Regen must remain personal`);
    });
  });
  resetTeam(["brant"]);
  let slot = __T.state.slots[0];
  slot.skill = "na1";
  const base = __T.compute().rawTotals.typeBonus;
  __T.setBuffToggle(slot, 0, "w_e1", true);
  __T.setBuffToggle(slot, 0, "w_e2", true);
  expectEqual(__T.compute().rawTotals.typeBonus - base, 48, "Unflickering Valor must grant both independent R1 Basic Attack bonuses");

  resetTeam(["jiyan", "rover_aero"]);
  slot = __T.state.slots[1];
  const pledge = buff(slot, "w_e1");
  assert(!__T.buffStatus(slot, 1, pledge).applies, "Bloodpact's Pledge must wait for the support's trigger confirmation");
  __T.setBuffToggle(slot, 1, pledge.id, true);
  assert(__T.buffStatus(slot, 1, pledge).applies, "Confirmed Aero Rover should provide Bloodpact's Pledge's Aero amplification");
  expectEqual(pledge.value, 10, "Bloodpact's Pledge R1 Aero amplification");
  __T.pickCharacter(1, "changli");
  slot = __T.state.slots[1];
  slot.weapon = "bloodpacts_pledge";
  __T.setBuffToggle(slot, 1, "w_e1", true);
  assert(!__T.buffStatus(slot, 1, buff(slot, "w_e1")).applies, "Another Sword wielder must not activate Aero Rover's weapon-specific team effect");

  resetTeam(["lingyang"]);
  slot = __T.state.slots[0];
  slot.weapon = "gauntlets_21d";
  slot.skill = "dodge";
  assert(__T.buffStatus(slot, 0, buff(slot, "w_e1")).applies, "Gauntlets#21D must recognize the current Dodge Counter");
  slot.skill = "na1";
  assert(!__T.buffStatus(slot, 0, buff(slot, "w_e1")).applies, "Gauntlets#21D's Counter bonus must not affect an ordinary Basic Attack");

  resetTeam(["yinlin"]);
  slot = __T.state.slots[0];
  const offField = buff(slot, "w_e2");
  assert(__T.buffStatus(slot, 0, offField).precondition && !__T.buffStatus(slot, 0, offField).applies, "Stringmaster's off-field ATK must require explicit confirmation");
  __T.setBuffToggle(slot, 0, offField.id, true);
  expectEqual(__T.buffValue(slot, offField, 0), 12, "Stringmaster's additional off-field ATK must remain separate from the two hit stacks");
  resetTeam();
}

const checks = [
  ["review fixes: offset ownership and formula parity", projectReviewOffsetRegressions],
  ["review fixes: effect conversion and multiplier semantics", projectReviewEffectRegressions],
  ["review fixes: active-stat conversion dependencies", projectReviewStatRegressions],
  ["review fixes: missing weapon effects", projectReviewWeaponRegressions],
  ["index loads every character file", indexLoadsAllCharacterFiles],
  ["index loads every beta file", indexLoadsAllBetaFiles],
  ["language packs are split", languagePacksAreSplit],
  ["core data keeps display text out", coreDataDoesNotContainDisplayTextFields],
  ["state/resource tokens are language-neutral", stateAndResourceTokensAreLanguageNeutral],
  ["initial render completes", initialRenderCompletes],
  ["skill selector uses selected-level multiplier", skillSelectorUsesSelectedLevelMultiplier],
  ["data-driven target selection interface", targetSelectionInterface],
  ["fixed target API samples", targetApiFixtureRegressions],
  ["target snapshot coverage", targetSnapshotCoverage],
  ["target resistance derivation", targetResistanceDerivationRegressions],
  ["gameplay Buff selection and derivation", gameplayBuffRegressions],
  ["target locales and offline runtime", targetLocalesAndOfflineRuntime],
  ["target connection details stay private", targetConnectionDetailsStayPrivate],
  ["English render completes", englishRenderCompletes],
  ["Korean render completes", koreanRenderCompletes],
  ["Japanese render completes", japaneseRenderCompletes],
  ["English visible text has no Chinese", englishVisibleTextHasNoChinese],
  ["target language data has no fallback text", targetLanguageDataHasNoFallbackText],
  ["target visible text has no fallback text", targetVisibleTextHasNoFallbackText],
  ["target language data completeness", targetLanguageDataCompleteness],
  ["target weapon buff excerpts stay concise", targetWeaponBuffExcerptsStayConcise],
  ["source text has no echo typo", sourceTextHasNoEchoTypo],
  ["READMEs link live site", readmesLinkLiveSite],
  ["README language nav uses codes", readmeLanguageNavUsesCodes],
  ["localized READMEs use reviewed terminology", localizedReadmesUseReviewedTerminology],
  ["damage metric crit labels", damageMetricCritLabels],
  ["formula number formatting floors", formulaNumberFormattingFloors],
  ["formula card tooltips", formulaCardTooltips],
  ["split damage renders under main damage", splitDamageRendersUnderMainDamage],
  ["intro entry skill-driven events", introEntryIsSkillDriven],
  ["formula strip responsive css", formulaStripResponsiveCss],
  ["topbar sticks to viewport top", topbarSticksToViewportTop],
  ["beta version badges render", betaVersionBadgesRender],
  ["team card long names wrap", teamCardLongNamesWrap],
  ["team card sequence select shows chain names", teamCardSequenceSelectShowsChainNames],
  ["character picker sorts newest first", characterPickerSortsNewestFirst],
  ["v3.5 character entry regressions", v35CharacterEntryRegressions],
  ["Rover Electro entry regressions", roverElectroEntryRegressions],
  ["render preserves scroll", renderPreservesScroll],
  ["buff toggle uses partial refresh", buffToggleUsesPartialRefresh],
  ["numeric blur keeps next control mounted", numericBlurKeepsNextControlMounted],
  ["confirmable Buff defaults and structured preconditions", confirmableBuffDefaultsAndStructuredPreconditions],
  ["weapon picker keeps string ids", weaponPickerKeepsStringIds],
  ["beta data files use versioned paths", betaDataFilesUseVersionedPaths],
  ["character schema references resolve", characterSchemasAreLinked],
  ["resource fallback skill visibility", resourceFallbackSkillVisibility],
  ["all character resource thresholds are structured", allCharacterResourceThresholdsAreStructured],
  ["all plain resource gates are reviewed", allPlainResourceGatesAreReviewed],
  ["v3 structured resource controls", v3StructuredResourceControls],
  ["equipment schema references resolve", equipmentSchemasAreLinked],
  ["sonata lead data completeness", sonataLeadDataCompleteness],
  ["sonata effect attachment buffs are manual", sonataEffectAttachmentBuffsAreManual],
  ["triggered buff defaults are explicit", triggeredBuffDefaultsAreExplicit],
  ["weapon buff scopes use beneficiary", weaponBuffScopesUseBeneficiary],
  ["state requirement arrays are ordered", stateRequirementArraysAreOrdered],
  ["combat state kinds match descriptions", combatStateKindsMatchDescriptions],
  ["capped scaleBy excerpts mention cap", cappedScaleByExcerptsMentionCap],
  ["scaleBy cap appears in buff badge", scaleByCapBadgeShowsCap],
  ["support team-buff state confirmation writes provider state", supportTeamBuffConfirmationWritesProviderState],
  ["baseline A Jinhsi team numbers", baselineA],
  ["baseline B rounding sample", baselineB],
  ["detailed echo mode regressions", detailedEchoModeRegressions],
  ["reported character fixes", reportedCharacterFixes],
  ["effect damage model", effectDamageModel],
  ["effect panel visibility", effectPanelVisibility],
  ["modal effect and offset control regressions", modalEffectAndOffsetControlRegressions],
  ["Rover forms are separate characters", roverFormsAreSeparateCharacters],
  ["Cyberpunk character regressions", cyberpunkCharacterRegressions],
  ["Lynae character regressions", lynaeCharacterRegressions],
  ["Hiyuki character regressions", hiyukiCharacterRegressions],
  ["new character weapon regressions", newCharacterWeaponRegressions],
  ["modern echo default regressions", modernEchoDefaultRegressions],
  ["v3.6 equipment regressions", v36EquipmentRegressions],
  ["v3.6 Qingxiao regressions", v36QingxiaoRegressions],
  ["v3.6 Jingran regressions", v36JingranRegressions],
  ["Denia and Mornye re-audit regressions", deniaAndMornyeReauditRegressions],
  ["full character data audit fixes", fullCharacterAuditRegressions],
  ["all character calculations are language independent", characterAuditLanguageInvariance],
  ["all weapon ranks are language independent", weaponAuditLanguageInvariance],
  ["P1 weapon effect regressions", p1WeaponEffectRegressions],
  ["six-character audit regressions", sixCharacterAuditRegressions],
  ["v3 full audit regressions", v3FullAuditRegressions],
  ["v2 full audit regressions", v2FullAuditRegressions],
  ["v1 full audit regressions", v1FullAuditRegressions],
  ["resonance chain action coverage regressions", resonanceChainActionCoverageRegressions],
  ["per-stack localization values", perStackLocalizationValuesMatch],
  ["icon assets use sonata sets", iconAssetsUseSonataSets],
  ["3.7 target API fixtures", targetV37FixtureRegressions],
  ["3.8 target API fixtures", targetV38FixtureRegressions],
  ["3.8 target snapshots", targetV38SnapshotRegressions],
  ["3.7 gameplay", gameplayV37Regressions],
  ["3.7 Suoming", v37SuomingRegressions],
  ["3.7 Hsin", hsinCharacterEntryRegressions],
  ["3.7 shared Unison and equipment", v37SharedUnisonAndEquipmentRegressions],
  ["3.8 Lily and Lullaby", v38LilyRegressions],
  ["4.0 Anna and Nightmare's Desire", v40AnnaRegressions],
  ["4.0 Lucielle and Meow", v40LucielleRegressions],
  ["mode changes and recipient-specific Outro upgrades", modeTransitionRegressions],
  ["Old Fang and Calcharo", oldFangRegressions],
  ["3.7 Hsin off-field Electro Flare", hsinOffFieldElectroFlareRegressions],
  ["3.7 Suoming Unison state transitions", suomingUnisonStateTransitionRegressions],
];

for (const [name, fn] of checks) {
  fn();
  console.log(`OK ${name}`);
}
