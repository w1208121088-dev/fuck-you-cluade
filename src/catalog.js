// Canonical catalogue transcribed from the user's Gun(4).docx.
// Prices retain their document currency: ￥ is settled in 钞; ＄ is settled in USD.
// Firearm and ammunition statistics are in-world game attributes, not real-world guidance.

export const GUN_CATEGORIES = [
  { id: "shotgun", label: "霰弹", title: "霰弹枪" },
  { id: "rifle", label: "长枪", title: "长枪" },
  { id: "pistol", label: "手枪", title: "手枪" },
];

export const GUNS = [
  // 霰弹
  {
    id: "doom", category: "shotgun", name: "Doom", image: "/guns/doom.png",
    description: "这把双管猎枪是免费的。枪口有一点点硫磺的味道。",
    sourcePrice: "200￥", basePrice: 200, stock: 40,
    cartridge: "12号霰弹", feedLabel: "弹仓", capacity: "2发", weight: "5", size: "4×1格",
    semi: "否", full: "否", stats: { accuracy: "-4", handling: "-4", ergonomics: "-2" },
    perk: "新手狩户可从狩所免费领取一把。",
  },
  {
    id: "spas-12", category: "shotgun", name: "SPAS-12", image: "/guns/spas-12.png",
    description: "“我们不去莱温霍姆...”",
    sourcePrice: "1700￥", basePrice: 1700, stock: 8,
    cartridge: "12号霰弹", feedLabel: "弹仓", capacity: "5发", weight: "4", size: "3×1格",
    semi: "是", full: "否", stats: { accuracy: "-3", handling: "-3", ergonomics: "-3" },
  },
  {
    id: "aa12", category: "shotgun", name: "AA12", image: "/guns/aa12.png",
    description: "你需要什么东西被打飞吗？你需要什么东西不仅被打飞，还能被你连续打飞吗？如果是这样，那你应该买一把 AA12。",
    sourcePrice: "2000￥", basePrice: 2000, stock: 6,
    cartridge: "12号霰弹", feedLabel: "弹匣", capacity: "8发", weight: "4", size: "4×3格",
    semi: "否", full: "是", stats: { accuracy: "-3", handling: "-3", ergonomics: "-3" },
  },
  {
    id: "beretta-1301-mod2", category: "shotgun", name: "Beretta 1301 Mod2", image: "/guns/beretta-1301-mod2.png",
    description: "Beretta 1301 有着自调节短活塞导气系统。这么长一串描述是什么？好了，不论它是什么，听起来就知道它会吃空你的钱包。",
    sourcePrice: "市场暂无", basePrice: null, stock: 0, locked: true, lockReason: "市场暂无",
    cartridge: "12号霰弹", feedLabel: "弹匣", capacity: "8发", weight: "3", size: "3×1格",
    semi: "是", full: "否", stats: { accuracy: "-1", handling: "-1", ergonomics: "+1" },
    perk: "精通后，你可以在单个事件对四个目标分别射击一次。该动作只会消耗正常的静态/动作射击专注。",
  },
  // 长枪
  {
    id: "type-56", category: "rifle", name: "56式", image: "/guns/type-56.png",
    description: "你的第一任情人。有着较高的枪口初速和软组织破坏，用短点射撕碎一切。",
    sourcePrice: "1800￥", basePrice: 1800, stock: 7,
    cartridge: "7.62×39mm", feedLabel: "弹匣", capacity: "30发", weight: "4", size: "3×2格",
    semi: "是", full: "否", stats: { accuracy: "+2", handling: "-2", ergonomics: "-1" },
  },
  {
    id: "ak-12sk", category: "rifle", name: "AK-12sk", image: "/guns/ak-12sk.png",
    description: "共产主义还有会突击步枪吗？修正主义者说会有，教条主义者说没有，我们则是辩证地看待这个问题：有，但不是所有人都有。",
    sourcePrice: "2700￥", basePrice: 2700, stock: 5,
    cartridge: "5.45×39mm", feedLabel: "弹匣", capacity: "30发", weight: "3", size: "2×2格",
    semi: "是", full: "是", stats: { accuracy: "+2", handling: "-1", ergonomics: "0" },
  },
  {
    id: "shkval", category: "rifle", name: "“飓风” Шквал", image: "/guns/shkval.png",
    description: "开膛待击，通过小巧的犊牛式体型发射。这把枪能在几乎同时的状态射出两发子弹，使它如同一弓两箭的鞑靼轻骑兵。",
    sourcePrice: "市场暂无", basePrice: null, stock: 0, locked: true, lockReason: "市场暂无",
    cartridge: "9×39mm", feedLabel: "弹匣", capacity: "30发", weight: "2", size: "3×2格",
    semi: "是", full: "是", stats: { accuracy: "0", handling: "+5", ergonomics: "-2" },
    perk: "无论使用全自动还是半自动，每次执行射击事件时，这把步枪的第一次开火都可以一次性射出两发子弹，且不额外消耗命中。",
  },
  {
    id: "noveske-nightcap", category: "rifle", name: "Noveske Nightcap", image: "/guns/noveske-nightcap.png",
    description: "消音短步枪，复古的外观令你不禁想说：“早安，越南！”",
    sourcePrice: "2000＄", basePrice: 2000, stock: 1,
    cartridge: "7.62×35mm（.300 BLK）", feedLabel: "弹匣", capacity: "20发", weight: "2", size: "2×2格",
    semi: "是", full: "是", stats: { accuracy: "+2", handling: "-2", ergonomics: "+1" },
  },
  {
    id: "armalite-ar10", category: "rifle", name: "ArmaLite AR10", image: "/guns/armalite-ar10.png",
    description: "与众不同的 AR 步枪，但来自最正统的斯通纳手笔。这支原型枪从未流水线生产过，但北方工业对其进行了仿制。",
    sourcePrice: "3000￥", basePrice: 3000, stock: 4,
    cartridge: "7.62×51mm", feedLabel: "弹匣", capacity: "20发", weight: "3", size: "4×2格",
    semi: "是", full: "否", stats: { accuracy: "+3", handling: "+1", ergonomics: "+1" },
  },
  {
    id: "qbz-191", category: "rifle", name: "QBZ-191", image: "/guns/qbz-191.png",
    description: "物美价廉。拥有高速导气和怠速导气两种模式，可在战斗中随意调换。",
    sourcePrice: "4000￥", basePrice: 4000, stock: 3,
    cartridge: "5.8×42mm", feedLabel: "弹匣", capacity: "30发", weight: "3", size: "3×2格",
    semi: "是", full: "是",
    modes: [
      { name: "高速导气", stats: { accuracy: "-4", handling: "+3", ergonomics: "-3" } },
      { name: "怠速导气", stats: { accuracy: "1", handling: "1", ergonomics: "1" } },
    ],
  },
  {
    id: "knights-armament-l403a1", category: "rifle", name: "Knight's Armament L403A1", image: "/guns/knights-armament-l403a1.png",
    description: "骑士军械公司重做了 AR15 步枪的导气和闭锁，使 L403A1 达到了巅峰性能。上膛时能够听到如抽剑出鞘的脆响。",
    sourcePrice: "市场暂无", basePrice: null, stock: 0, locked: true, lockReason: "市场暂无",
    cartridge: "6.8×39mm（.277 Wolverine）", feedLabel: "弹仓", capacity: "30发", weight: "3", size: "3×2格",
    semi: "是", full: "是", stats: { accuracy: "5", handling: "0", ergonomics: "-2" },
    perk: "如同骑士征收十一税。你可以在战斗中剥夺自己除冷静以外的属性，调至整造伤骰。被剥夺的属性点无法在本次战斗中恢复。该增益只会持续一轮。",
  },
  {
    id: "cloak-industries-mfr56", category: "rifle", name: "Cloak Industries MFR56", image: "/guns/cloak-industries-mfr56.png",
    description: "方便、火力、机动性，我不能三个都要吗？",
    sourcePrice: "2500＄", basePrice: 2500, stock: 1,
    cartridge: "5.56×45mm", feedLabel: "弹匣/弹链/弹箱", capacity: "30 / 50 / 100", weight: "4", size: "4×3格",
    semi: "是", full: "是", stats: { accuracy: "+1", handling: "-6", ergonomics: "-1" },
  },
  {
    id: "ar18-dwarf", category: "rifle", name: "AR18 “矮精”", image: "/guns/ar18-dwarf.png",
    description: "这把 AR18 曾是新芬党突击队的武器，在爱尔兰奇术辛迪加成立后就大量运往了遥远的东方。",
    sourcePrice: "1700￥", basePrice: 1700, stock: 8,
    cartridge: "5.56×45mm", feedLabel: "弹匣", capacity: "30发", weight: "3", size: "2×2格",
    semi: "是", full: "是", stats: { accuracy: "-3", handling: "3", ergonomics: "3" },
  },
  {
    id: "m1895-truncated", category: "rifle", name: "M1895 短截型", image: "/guns/m1895-truncated.png",
    description: "温彻斯特在一战时短暂地生产过 M1895，这也是为数不多可以射击尖头弹的杠杆步枪。截短的长度刚好够你把这把枪转起来上膛。",
    sourcePrice: "市场暂无", basePrice: null, stock: 0, locked: true, lockReason: "市场暂无",
    cartridge: "10.45×65mm（.405 WCF）", feedLabel: "弹仓", capacity: "5发", weight: "4", size: "3×1格",
    semi: "是", full: "否", stats: { accuracy: "+1", handling: "-1", ergonomics: "+2" },
    perk: "大口径让你的目标举步维艰。命中使目标 -1 平衡，并打断目标的压制状态（持续一轮）。",
  },
  {
    id: "aps", category: "rifle", name: "APS", image: "/guns/aps.png",
    description: "这把水下步枪发射的子弹长度惊人，足有一根长矛那么长。这些枪本来要成批销毁的，直到狩户们发现它那长矛似的针弹对付砼鬼异常有效。",
    sourcePrice: "1000￥", basePrice: 1000, stock: 9,
    cartridge: "5.66×120mm", feedLabel: "弹仓", capacity: "26发", weight: "4", size: "4×3格",
    semi: "是", full: "是", stats: { accuracy: "-4", handling: "4", ergonomics: "-4" },
    perk: "钢针弹嵌入墙体时可作为一次性攀爬道具。每格需 4 发钢针弹。",
  },
  // 手枪
  {
    id: "beretta-m9a4", category: "pistol", name: "Beretta M9A4", image: "/guns/beretta-m9a4.png",
    description: "绝不辜负你的怒火。",
    sourcePrice: "200￥", basePrice: 200, stock: 40,
    cartridge: "9×19mm", feedLabel: "弹匣", capacity: "15发", weight: "1", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "1", handling: "-2", ergonomics: "1" },
  },
  {
    id: "glock-46", category: "pistol", name: "Glock 46", image: "/guns/glock-46.png",
    description: "什么东西有三只眼，站在德国警察局，智商是 10？——一把在奥地利生产的 Glock 46 和它的德国甲方。",
    sourcePrice: "200￥", basePrice: 200, stock: 40,
    cartridge: "9×19mm", feedLabel: "弹匣", capacity: "15发", weight: "1", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "0", handling: "-1", ergonomics: "1" },
  },
  {
    id: "type-64-silent", category: "pistol", name: "64式微声手枪", image: "/guns/type-64-silent.png",
    description: "志愿军特工曾在对越自卫反击战中使用的手枪。请注意：它完全静音。",
    sourcePrice: "700￥", basePrice: 700, stock: 12,
    cartridge: "7.62×17mm", feedLabel: "弹匣", capacity: "9发", weight: "2", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "-1", handling: "0", ergonomics: "-4" },
    perk: "开火不会增加可见度。",
  },
  {
    id: "wildebeest", category: "pistol", name: "Wildebeest", image: "/guns/wildebeest.png",
    description: "澳洲是一块狂野的土地，但有人认为还不够狂野。于是，他制作了一把射击 .357 马格南的重型手枪。",
    sourcePrice: "700￥", basePrice: 700, stock: 12,
    cartridge: "9×33mmR（.357 Magnum）", feedLabel: "弹匣", capacity: "7发", weight: "2", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "-2", handling: "-3", ergonomics: "-2" },
  },
  {
    id: "whitney-wolverine", category: "pistol", name: "Whitney Wolverine", image: "/guns/whitney-wolverine.png",
    description: ".22lr 的毁伤效果如此低下，以至于几乎没人会使用这把枪——直到世界第一湍牧在实战中利用 .22lr 减装弹射击奇术硬币，一夜之间，这把枪成了那些自认为有绝活奇术之人的标配。",
    sourcePrice: "5000￥", basePrice: 5000, stock: 1,
    cartridge: "5.6×15mmR（.22lr）", feedLabel: "弹匣", capacity: "10发", weight: "1", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "2", handling: "2", ergonomics: "2" },
    perk: "这把枪无法造伤，但它有多种用途。当你用于射击目标时，它会标记射中的目标，为你创造额外的 +1 可见度；你可以用它替代刀具，射击绳索、简易锁具等易碎特定小部件。使用它射击执行了殉爆指令的奇术硬币可以使其立即殉爆。",
  },
  {
    id: "super-v", category: "pistol", name: "Super V", image: "/guns/super-v.png",
    description: "这是把维克托？不对，这是把新枪？不对...",
    sourcePrice: "1600＄", basePrice: 1600, stock: 2,
    cartridge: "11.43×23mm（.45ACP）", feedLabel: "弹匣", capacity: "33发", weight: "2", size: "2×1格，不可放置快拔",
    semi: "是", full: "是", stats: { accuracy: "-2", handling: "-3", ergonomics: "-2" },
  },
  {
    id: "daydream-in-black", category: "pistol", name: "Daydream in Black", image: "/guns/daydream-in-black.png",
    description: "奇怪的 1911 手枪，你找不到生产商标志。",
    sourcePrice: "市场暂无", basePrice: null, stock: 0, locked: true, lockReason: "市场暂无",
    cartridge: "9×23mmSR（.38 Super）", feedLabel: "弹匣", capacity: "10发", weight: "1", size: "1×1格，可放置快拔",
    semi: "是", full: "否", stats: { accuracy: "2", handling: "-1", ergonomics: "-1" },
    perk: "使用黑日梦击溃对手，愈发使你感到专注。使用黑日梦造成击杀会回复方向感，直到其恢复至你原本的方向感点数。",
  },
];

export const AMMO_CATEGORIES = [
  { id: "shotgun", label: "霰弹类", note: "霰弹在三格以内能够造成击退效果。" },
  { id: "rifle", label: "步枪弹类", note: "" },
  { id: "pistol", label: "手枪弹类", note: "" },
];

export const AMMO = [
  // 霰弹类
  { id: "12ga-civilian", category: "shotgun", family: "12号霰弹", name: "12号霰弹（民用）", description: "民用的 12 号霰弹。", damage: null, penetration: "0", perk: "", sourcePrice: "10￥/1", basePrice: 10, stock: 3000, unit: "发" },
  { id: "12ga-military", category: "shotgun", family: "12号霰弹", name: "12号霰弹（军用）", description: "常被用作射击无人机。", damage: null, penetration: "1", perk: "", sourcePrice: "30￥/1", basePrice: 30, stock: 1200, unit: "发" },
  { id: "12ga-incendiary", category: "shotgun", family: "12号霰弹", name: "12号霰弹（燃烧）", description: "险些被联合国禁止的弹药，在巷战中有意想不到的效果。", damage: null, penetration: "0", perk: "命中造成一轮燃烧效果。", sourcePrice: "50￥/1", basePrice: 50, stock: 500, unit: "发" },
  { id: "12ga-breaching", category: "shotgun", family: "12号霰弹", name: "12号霰弹（破门）", description: "万能钥匙。", damage: null, penetration: "0", perk: "可用于破坏门锁。无法造伤。", sourcePrice: "1￥/1", basePrice: 1, stock: 800, unit: "发" },
  { id: "12ga-slug", category: "shotgun", family: "12号霰弹", name: "12号独头弹", description: "这种霰弹有一个巨大的铁块替代了弹丸。", damage: "+1", penetration: "2", perk: "", sourcePrice: "300￥/1", basePrice: 300, stock: 150, unit: "发" },
  // 步枪弹类
  { id: "762x39-ps", category: "rifle", family: "7.62×39mm", name: "7.62×39mm（PS）", description: "孟什维克最常见的弹药。", damage: null, penetration: "1", perk: "", sourcePrice: "10￥/1", basePrice: 10, stock: 1800, unit: "发" },
  { id: "762x39-pp", category: "rifle", family: "7.62×39mm", name: "7.62×39mm（PP）", description: "冷战时期的军备竞赛产物。", damage: null, penetration: "3", perk: "", sourcePrice: "50￥/1", basePrice: 50, stock: 500, unit: "发" },
  { id: "545x39-7n10", category: "rifle", family: "5.45×39mm", name: "5.45×39mm（7N10）", description: "这款小口径步枪弹博百家之长，形成了俄国上下一致认可的标准步枪弹——也许有些过于标准了，使其显得平庸。", damage: "+1", penetration: "2", perk: "", sourcePrice: "25￥/1", basePrice: 25, stock: 900, unit: "发" },
  { id: "545x39-7n39", category: "rifle", family: "5.45×39mm", name: "5.45×39mm（7N39）", description: "被称作“针叶林”的穿甲特化弹，牺牲了终端毁伤为代价，其恐怖的穿甲性能几乎与战斗步枪弹平齐。", damage: null, penetration: "4", perk: "", sourcePrice: "100￥/1", basePrice: 100, stock: 180, unit: "发" },
  { id: "9x39-7n8", category: "rifle", family: "9×39mm", name: "9×39mm（7N8）", description: "孟什维克当局在大清洗时期制作的特殊弹药，大弹头自带的亚音速效果能够减轻声音。", damage: "+1", penetration: "2", perk: "消音", sourcePrice: "300￥/1", basePrice: 300, stock: 140, unit: "发" },
  { id: "9x39-7n9", category: "rifle", family: "9×39mm", name: "9×39mm（7N9）", description: "在 7N8 的基础上迭代的狙击特化弹，研发时就将一击毙命敌方士兵作为目的。", damage: "+3", penetration: "2", perk: "消音", sourcePrice: "1000￥/1", basePrice: 1000, stock: 50, unit: "发" },
  { id: "9x39-7n12", category: "rifle", family: "9×39mm", name: "9×39mm（7N12）", description: "使用钨芯弹头，加强了穿甲效果。", damage: null, penetration: "3", perk: "", sourcePrice: "1000￥/1", basePrice: 1000, stock: 45, unit: "发" },
  { id: "300blk-super", category: "rifle", family: ".300 BLK", name: ".300blk（Supersonic）", description: "来源于民间弹药，成为北约特种部队最爱使用的重弹。", damage: "+1", penetration: "1", perk: "", sourcePrice: "25＄/1", basePrice: 25, stock: 600, unit: "发" },
  { id: "300blk-sub", category: "rifle", family: ".300 BLK", name: ".300blk（Subsonic）", description: "夜间作战的好伙伴。", damage: null, penetration: "1", perk: "消音", sourcePrice: "25＄/1", basePrice: 25, stock: 400, unit: "发" },
  { id: "762x51-m80", category: "rifle", family: "7.62×51mm", name: "7.62×51mm（M80）", description: "北约的大口径弹药。", damage: "+2", penetration: "3", perk: "", sourcePrice: "200￥/1", basePrice: 200, stock: 180, unit: "发" },
  { id: "762x51-m993", category: "rifle", family: "7.62×51mm", name: "7.62×51mm（M993）", description: "对 M80 进行了穿甲特化的升级型号。", damage: "+1", penetration: "4", perk: "", sourcePrice: "200￥/1", basePrice: 200, stock: 100, unit: "发" },
  { id: "58x42-dbp10", category: "rifle", family: "5.8×42mm", name: "5.8×42mm（DBP10）", description: "1979 年，5.8×42mm 被最终确定为小口径步枪弹的方案。", damage: null, penetration: "2", perk: "", sourcePrice: "30￥/1", basePrice: 30, stock: 900, unit: "发" },
  { id: "58x42-dvc12", category: "rifle", family: "5.8×42mm", name: "5.8×42mm（DVC12）", description: "DVC12 的使命非常纯粹：作为“金币弹”，专门用于对付重防护目标。", damage: null, penetration: "3", perk: "", sourcePrice: "100￥/1a", sourceNote: "原文价格单位写作“100￥/1a”，市场按每发计价。", basePrice: 100, stock: 240, unit: "发" },
  { id: "277-wolverine-fmj", category: "rifle", family: ".277 Wolverine", name: ".277 Wolverine（FMJ）", description: "一款民间研发的枪弹，使用 5.56 的弹壳缩颈装入 6.8 SPC 的弹头，其设计初衷是融合 5.56 NATO、6.8 SPC、7.62×39mm 三者的优点。", damage: "+1", penetration: "2", perk: "可复装", sourcePrice: "100＄/1", basePrice: 100, stock: 260, unit: "发" },
  { id: "277-wolverine-silver", category: "rifle", family: ".277 Wolverine", name: ".277 Wolverine（Silver）", description: "钛合金弹壳加上钨合金弹头，整颗子弹闪耀着银色的光泽。", damage: "+3", penetration: "3", perk: "太子任务供应解锁。", sourcePrice: "150＄/1", basePrice: 150, stock: 0, locked: true, lockReason: "太子任务供应解锁" , unit: "发" },
  { id: "277-wolverine-sub", category: "rifle", family: ".277 Wolverine", name: ".277 Wolverine（Subsonic）", description: "采用了更重的弹头以达到亚音速效果。", damage: null, penetration: "2", perk: "消音", sourcePrice: "100＄/1", basePrice: 100, stock: 120, unit: "发" },
  { id: "556x45-m855", category: "rifle", family: "5.56×45mm", name: "5.56×45mm（M855）", description: "北约最常见的小口径步枪弹，也是性能最差的小口径步枪弹。在沃尔玛就能买到。", damage: null, penetration: "2", perk: "", sourcePrice: "1＄/1", basePrice: 1, stock: 2000, unit: "发" },
  { id: "556x45-m955", category: "rifle", family: "5.56×45mm", name: "5.56×45mm（M955）", description: "采用了钨芯的穿甲特化版本。", damage: null, penetration: "4", perk: "", sourcePrice: "20＄/1", basePrice: 20, stock: 350, unit: "发" },
  { id: "405-wcf", category: "rifle", family: ".405 WCF", name: ".405 WCF", description: "要说那是子弹，未免过于巨大。宽厚、沉重，而且很粗糙，简直就是炮弹。", damage: "+5", penetration: "4", perk: "完成任意一个剧本解锁。", sourcePrice: "10000￥/1", basePrice: 10000, stock: 0, locked: true, lockReason: "完成任意一个剧本解锁", unit: "发" },
  { id: "566x120", category: "rifle", family: "5.66×120mm", name: "5.66×120mm", description: "文档未提供描述。", damage: null, penetration: "1", perk: "对砼鬼造伤 +2。", sourcePrice: "3000￥/1", basePrice: 3000, stock: 35, unit: "发" },
  // 手枪弹类
  { id: "9x19-fmj", category: "pistol", family: "9×19mm", name: "9×19mm（FMJ）", description: "享誉全球。", damage: "-10", penetration: "0", perk: "", sourcePrice: "1￥/1", basePrice: 1, stock: 2200, unit: "发" },
  { id: "9x19-ap", category: "pistol", family: "9×19mm", name: "9×19mm（AP）", description: "穿甲版本。", damage: "-10", penetration: "1", perk: "", sourcePrice: "10￥/1", basePrice: 10, stock: 800, unit: "发" },
  { id: "762x17", category: "pistol", family: "7.62×17mm", name: "7.62×17mm", description: "这款特殊的静音手枪弹药在对越战争中使用。", damage: "-10", penetration: "0", perk: "消音", sourcePrice: "7￥/1", basePrice: 7, stock: 300, unit: "发" },
  { id: "357-magnum", category: "pistol", family: ".357 Magnum", name: ".357 Magnum", description: "让人想起了牛仔时代。", damage: "-5", penetration: "2", perk: "", sourcePrice: "1＄/1", basePrice: 1, stock: 500, unit: "发" },
  { id: "22lr", category: "pistol", family: ".22lr", name: ".22lr", description: "广受好评的运动弹药，完全不适合战斗。", damage: "-20", penetration: "0", perk: "", sourcePrice: "1￥/1", basePrice: 1, stock: 1500, unit: "发" },
  { id: "45acp", category: "pistol", family: ".45 ACP", name: ".45 ACP", description: "一款更老派的美国手枪弹。", damage: "-10", penetration: "0", perk: "", sourcePrice: "10￥/1", basePrice: 10, stock: 700, unit: "发" },
  { id: "38-super", category: "pistol", family: ".38 Super", name: ".38 Super", description: "在 9mm 手枪弹的基础上加量了装药，使其达到了惊人的膛口初速。", damage: "-7", penetration: "1", perk: "", sourcePrice: "100￥/1", basePrice: 100, stock: 180, unit: "发" },
];

export function allCatalogItems() {
  const withCurrency = (market, item) => ({
    market,
    ...item,
    currency: /[＄$]/u.test(item.sourcePrice || "") ? "USD" : "CASH",
  });
  return [
    ...GUNS.map((item) => withCurrency("guns", item)),
    ...AMMO.map((item) => withCurrency("ammo", item)),
  ];
}
