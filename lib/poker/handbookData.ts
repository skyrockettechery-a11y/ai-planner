/**
 * Structured live NLHE cash-game handbook (Mission 13).
 * Sizes are expressed in big blinds or relative to the largest blind
 * (the straddle when there is one); 2/5/10 straddle figures are examples.
 * Pure data, shared by the handbook tab, the profile card and the rule-based
 * advice fallback.
 */
import type { AdviceLine, PokerColorCode } from "@/types/poker";

export interface HandbookSection {
  id: string;
  tag: string;
  title: string;
  summary: string;
  items: { label: string; detail: string; highlight?: "warn" | "good" }[];
}

export const POKER_HANDBOOK_SECTIONS: HandbookSection[] = [
  {
    id: "iron-laws",
    tag: "#铁律",
    title: "选桌、时间与风控底线",
    summary: "稳健低波动 + 精准剥削，守住单次最大回撤底线。",
    items: [
      {
        label: "15 分钟换桌法则",
        detail: "感觉筹码太深、打法别扭或看不透对手时，15 分钟内果断申请换桌。",
        highlight: "warn",
      },
      {
        label: "止损与时长纪律",
        detail:
          "开局前设定止损线和离桌时间；离桌前 15 分钟进入收尾模式，只玩 JJ+、AK、AQs，边缘牌一律弃。",
        highlight: "warn",
      },
      {
        label: "抗结果导向",
        detail: "只复盘决策质量，忽略弃牌后公牌掉大牌的虚幻遗憾（如弃 Q6s 见 QQ5）。",
      },
    ],
  },
  {
    id: "preflop",
    tag: "#翻前",
    title: "紧凶（TAG）起手牌矩阵",
    summary:
      "基准 Open 约为最大盲注的 3–4.5 倍（2/5/10 straddle 下约 $35–$45）；前面每多一家 Limp，加约 1–1.5 个最大盲注。CO/BTN 放宽，前位收紧。",
    items: [
      { label: "AA, KK", detail: "必 Open/3B；面对松凶挤压用 2–2.2 倍小 4B 诱捕，无位置放大至 2.5–2.7 倍。", highlight: "good" },
      { label: "QQ, JJ", detail: "常规 Open/3B；面对紧玩家 3B，QQ 可跟注控池，JJ 偏向跟注防撞 AA/KK。" },
      { label: "TT, 99", detail: "中后位 Open；面对紧玩家 3B 弃牌（除非筹码极深，满足约 15 倍隐含赔率）。" },
      { label: "66–88 / 22–55", detail: "多人池/Limp 池平跟 Set-mine；面对紧玩家 3B 或挤压直接弃牌。" },
      { label: "AKs, AKo", detail: "必 Open/3B；面对松凶挤压可做小 4B 设陷。", highlight: "good" },
      { label: "AQs, AQo", detail: "AQs 有位置可跟 3B；AQo 面对紧玩家 3B 倾向弃牌防被压制。" },
      { label: "AJs, ATs, KQs", detail: "中后位必 Open/隔离 Limper；面对紧玩家 3B 弃牌，防反向隐含赔率。" },
      { label: "KQo, AJo", detail: "仅 CO/BTN Open；面对紧玩家 3B 直接弃牌。" },
      { label: "Q6s, K5s, A4o", detail: "盲注/前位面对大尺度开池一律弃。", highlight: "warn" },
    ],
  },
  {
    id: "opponents",
    tag: "#画像",
    title: "四类典型对手剥削表",
    summary: "先看颜色标签与画像，再决定下注尺度与弃牌线。",
    items: [
      { label: "🔴 松凶 Reg (LAG)", detail: "爱高频挤压/浮跟。对策：强牌小 4B 设陷，干燥面小注诱其偷鸡；别被一次加注吓跑。" },
      { label: "🔵 紧凶坚果流", detail: "极少偷鸡，大注/All-in 几乎全为超强牌。对策：尊重其河牌重注，顶两对以下果断弃牌。", highlight: "warn" },
      { label: "🟢 诚实跟注站", detail: "顶对愿跟多街，河牌极少反领偷鸡。对策：35%–75% 甜点尺度榨干价值，绝不偷鸡。", highlight: "good" },
      { label: "⚪ 待观察 / 业余玩家", detail: "样本不足时按标准 TAG 打。多人湿润面 Donk 重注几乎全为强成牌，除坚果外果断弃牌。" },
    ],
  },
  {
    id: "flop-made",
    tag: "#翻牌",
    title: "翻牌成牌与听牌打法",
    summary: "低 SPR (<1.5) 简化决策；高 SPR (>5) 中等牌力优先控池，用阶梯滚池代替一次性大底池。",
    items: [
      { label: "顶对顶踢脚", detail: "干面 C-bet 30%–35%；湿面 50%–65%。转牌白板维持 35%–40%。" },
      { label: "顶对中/弱踢脚", detail: "干面小注或过牌控池；湿面 Check-Call，绝不打三条街大注。" },
      { label: "中对 / 底对", detail: "目标便宜摊牌。底对遇半池以上直接弃牌。" },
      { label: "顶两对", detail: "低 SPR 干面可推 All-in 锁盈；湿面重注 65%–75% 拒绝听牌。" },
      { label: "顶 Set / 天花", detail: "容错率高！打 30%–40% 慢打诱捕，把后手分街榨干。", highlight: "good" },
      { label: "中/底 Set / 天顺", detail: "湿润面打 60%–75% 重注收租，防公对葫芦或同花反超。" },
      { label: "带对抽花 / 抽顺", detail: "极佳半诈唬牌！主动领打 50%–65% 或低 SPR 直接推。" },
      { label: "花顺双抽", detail: "12–15 Outs，半诈唬暴力进攻或 Check-Raise All-in 最大化弃牌率。", highlight: "good" },
    ],
  },
  {
    id: "facing-raise",
    tag: "#防守",
    title: "Bet 后遇到 Raise 怎么打",
    summary: "现场常规级别的翻牌/转牌 Raise 严重偏向价值牌。",
    items: [
      { label: "遇紧凶/诚实/业余 Raise", detail: "中底对、弱顶对直接弃；湿面或 3 倍以上大加注，顶对顶踢脚也果断弃牌。", highlight: "warn" },
      { label: "遇松凶 Reg Raise", detail: "顶对顶踢脚/顶两对优先 Call 留住他的偷鸡范围，不急着反加打跑他。" },
      { label: "河牌遭遇超池/All-in", detail: "面对紧玩家/坚果流，非坚果牌直接弃牌，省下大额筹码。" },
    ],
  },
];

/** Section id each profile color links to in the handbook tab. */
export const HANDBOOK_SECTION_FOR_PROFILE = "opponents";

export interface HandbookColorTips {
  archetype: string;
  leak: string;
  exploit: string;
  preflop: AdviceLine[];
  postflop: AdviceLine[];
  sizing: AdviceLine[];
  avoid: string[];
}

/**
 * Exploit playbook per profile color. Used by the rule-based advice fallback
 * and shown next to the profile card.
 */
export const HANDBOOK_BY_COLOR: Record<PokerColorCode, HandbookColorTips> = {
  red: {
    archetype: "松凶LAG",
    leak: "挤压、浮跟和多街施压频率过高，诈唬比例偏大。",
    exploit: "强牌设陷让他继续进攻，中等牌在有位置时跟注抓诈，不主动对他诈唬。",
    preflop: [
      { situation: "面对他的挤压/3B", action: "AA/KK/AK 小 4B（约 2–2.2 倍）", reason: "保留他的诈唬范围，诱导 5B 或翻后继续进攻" },
      { situation: "CO/BTN 被他 3B", action: "QQ/JJ/AQs 有位置跟注", reason: "位置优势下让他翻后继续开火" },
    ],
    postflop: [
      { situation: "顶对好踢脚遇他加注", action: "优先跟注而非反加", reason: "留住他的偷鸡范围，控制底池" },
      { situation: "干燥面你持强牌", action: "小注或过牌诱导", reason: "他会用空气牌主动下注" },
    ],
    sizing: [
      { situation: "价值下注", action: "中等尺度 50%–65%", reason: "他跟注和反击频率都高" },
    ],
    avoid: ["不要对他纯诈唬", "不要因为一次加注就放弃顶对好踢脚"],
  },
  blue: {
    archetype: "紧凶坚果流",
    leak: "范围过紧，偷鸡太少，大注几乎只代表强牌。",
    exploit: "多偷他的盲注和 C-bet 后弃牌的底池，尊重他的转/河大注。",
    preflop: [
      { situation: "他在盲注位", action: "CO/BTN 放宽偷盲范围", reason: "他防守频率低" },
      { situation: "他前位 Open 或 3B", action: "只用强牌继续，TT 以下和 AQo 弃", reason: "他的范围很强，被压制风险大" },
    ],
    postflop: [
      { situation: "他翻后过牌", action: "半诈唬/薄价值主动下注", reason: "过牌代表放弃，弃牌率高" },
      { situation: "转/河遇他大注或加注", action: "顶两对以下弃牌", reason: "大注几乎全是坚果或接近坚果" },
    ],
    sizing: [
      { situation: "偷底池", action: "小尺度 25%–35%", reason: "他弃牌率高，小注就够" },
    ],
    avoid: ["不要用单对跟注他的河牌重注", "不要和他打大底池抓诈"],
  },
  green: {
    archetype: "诚实跟注站",
    leak: "顶对和中对愿意跟注多街，很少主动诈唬或弃牌。",
    exploit: "强牌打满价值，薄价值多下一条街，彻底放弃诈唬。",
    preflop: [
      { situation: "他 Limp 或平跟", action: "用 TAG 价值范围隔离加注（多加约 1 个最大盲注/每个 Limper）", reason: "单挑有位置时价值最大化" },
    ],
    postflop: [
      { situation: "你有顶对以上", action: "三条街价值下注", reason: "他会用更差的牌跟到底" },
      { situation: "你只有听牌或空气", action: "过牌放弃或免费看牌", reason: "他几乎不弃牌，诈唬无效" },
      { situation: "他河牌突然领打/加注", action: "尊重，非强牌弃牌", reason: "诚实玩家主动进攻通常是真牌" },
    ],
    sizing: [
      { situation: "价值下注", action: "50%–75% 甜点尺度", reason: "他能接受的跟注尺度内榨取最多价值" },
    ],
    avoid: ["绝不诈唬", "不要用小注放过价值"],
  },
  gray: {
    archetype: "待观察",
    leak: "样本不足，暂无可靠漏洞结论。",
    exploit: "按标准紧凶打法：位置优先，中等牌力控池，听牌用半诈唬，避免大底池抓诈。",
    preflop: [
      { situation: "CO/BTN 先入池", action: "标准 TAG 范围 Open（约最大盲注 3–4.5 倍）", reason: "位置优势是最稳定的盈利来源" },
      { situation: "前位或面对 3B", action: "收紧范围，边缘牌弃", reason: "未知对手先按强范围处理" },
    ],
    postflop: [
      { situation: "中等牌力（中对/弱顶对）", action: "过牌或小注控池", reason: "未知对手面前不打大底池" },
      { situation: "强听牌（带对抽花、花顺双抽）", action: "50%–65% 半诈唬", reason: "既有弃牌率又有成牌权益" },
    ],
    sizing: [
      { situation: "C-bet", action: "干面 30%–35%，湿面 50%–65%", reason: "低成本获取信息" },
    ],
    avoid: ["不要基于 1–2 手牌下结论", "不要在大底池里用单对抓诈"],
  },
};

export function getHandbookTipsForColor(color: PokerColorCode): HandbookColorTips {
  return HANDBOOK_BY_COLOR[color] ?? HANDBOOK_BY_COLOR.gray;
}
