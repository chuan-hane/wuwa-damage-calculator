"use strict";

window.WUWA_LANGUAGES.extend("ja-JP", {
  strings: {
    app: {
      title: "鳴潮 / Wuthering Waves Damage Calculator",
      subtitle: "共鳴者ステータス・独立乗区・実戦条件判定"
    },
    common: {
      none: "-",
      empty: "空き",
      unselected: "未選択",
      unselectedLead: "メイン音骸なし",
      searchCharacter: "共鳴者を検索...",
      searchWeapon: "武器を検索...",
      searchOption: "選択肢を検索...",
      weaponFallback: "武",
      emptyFallback: "-",
      signature: "モチーフ",
      levelShort: "Lv.{value}",
      rank: "ランク{value}",
      sequence: "チェーン{value}",
      cost: "Cost",
      custom: "カスタム",
      target: "目標",
      more: "もっと見る",
      collapse: "折りたたむ",
      reset: "リセット",
      originalText: "原文",
      seconds: "秒",
      stack: "スタック",
      stacks: "スタック"
    },
    topbar: {
      githubAria: "GitHub リポジトリを開く",
      githubLabel: "GitHub",
      languageAria: "言語",
      editTeam: "チーム編成",
      closeTeam: "閉じる",
      confirmReset: "初期編成と数値に戻しますか？",
      showHits: "段別ダメージ"
    },
    damageLabels: {
      expected: "期待値",
      crit: "クリティカル",
      normal: "非クリティカル"
    },
    damageModes: {
      crit: "クリティカル",
      expected: "期待値",
      normal: "非クリティカル"
    },
    damageSplit: {
      damage: "分割ダメージ：",
      expected: "期待値分割："
    },
    targets: {
      section: "コンテンツ",
      mode: "種類",
      target: "対象",
      attribute: "対象属性",
      attributeNone: "無属性",
      cost: "対象Cost",
      season: "シーズン",
      current: "開催中",
      enemyLevel: "敵レベル",
      resistance: "{element}耐性%",
      fullResistance: "全6属性耐性",
      resetAutomatic: "自動対象値に戻す",
      seasonFallback: "シーズン{value}",
      floor: "{value}層",
      endlessFloor: "エンドレス層",
      wave: "ウェーブ{value}",
      towerFloor: "塔エリア / 階層",
      floorLabel: "階層",
      waveLabel: "ウェーブ",
      buff: "コンテンツ Buff",
      token: "贈り物",
      tokenGold: "金色の「贈り物」",
      tokenPurple: "紫色の「贈り物」",
      enhancement: "強化",
      buffUnselected: "未選択",
      stageEffects: "自動適用",
      buffValue: "{value}%",
      gameplayBuffSource: "コンテンツ",
      summary: "{character}・{element} → 対象 {target} {level}・{element}耐性{resistance}%",
      updatedAt: "対象データ更新：{date}"
    },
    hints: {
      defShred: "この入力欄は防御力ダウン合計を表示・編集します。バフなどの自動ソースもリアルタイムで含まれます。",
      defShredWithHavocBane: "この入力欄は虚滅効果による{value}%を含む防御力ダウン合計を表示・編集します。"
    }
  }
});
