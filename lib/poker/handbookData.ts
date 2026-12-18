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
        label: "15分钟换桌法则",
        detail: "感觉筹码太深、打法别扭或看不透对手时，15分钟内果断申请换桌。",
        highlight: "warn",
      },
      {
        label: "时间纪律 (19:00 离桌)",
        detail: "18:45 起自动切换收尾模式，只玩 JJ+, AK, AQs，边缘牌一律秒弃。",
      },
      {
        label: "抗结果导向",
        detail: "彻底忽略弃牌后公牌掉大牌的虚幻遗憾（如弃 Q6s 见 QQ5）。",
      },
    ],
  },
  {
    id: "preflop",
    tag: "#翻前",
    title: "起手牌矩阵 (2/5/10 Auto Straddle)",
    summary: "基准 Open $35–$45，前位有 Limp 时每多一家加 $10–$15。",
    items: [
      { label: "AA, KK", detail: "必 Open/3B；面对松凶挤压用 2x–2.2x 小 4B 诱捕，OOP 放大至 2.5x–2.7x。", highlight: "good" },
      { label: "QQ, JJ", detail: "常规 Open/3B；面对紧玩家 3B，QQ 可跟注控池，JJ 偏向跟注防撞 AA/KK。" },
      { label: "TT, 99", detail: "中后位 Open；面对紧玩家 3B 弃牌（除非筹码极深满足 15 倍隐含赔率）。" },
      { label: "66–88 / 22–55", detail: "多人池/Limp 池平跟 Set-mine；面对紧玩家 3B 或挤压直接弃牌。" },
      { label: "AKs, AKo", detail: "必 Open/3B；面对松凶挤压可做小 4B 设陷（如面对 150 挤压推 300）。", highlight: "good" },
      { label: "AQs, AQo", detail: "AQs 有位置可跟 3B；AQo 面对紧玩家 3B 倾向弃牌防被压制。" },
      { label: "AJs, ATs, KQs", detail: "中后位必 Open/隔离；面对紧玩家 3B 弃牌防反向隐含赔率。" },
      { label: "KQo, AJo", detail: "仅中后位 Open；面对紧玩家 3B 直接弃牌。" },
      { label: "Q6s, K5s, A4o", detail: "盲注/前位面对大尺度开池一律秒弃。", highlight: "warn" },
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
      { label: "🟢 诚实老头 (跟注站)", detail: "顶对愿跟多街，河牌极少反领偷鸡。对策：35%–50% 甜点尺度榨干价值，绝不偷鸡。", highlight: "good" },
      { label: "⚪ 业余玩家", detail: "多人湿润面 Donk Bet 重注几乎全为强成牌。除坚果外果断弃牌。" },
    ],
  },
  {
    id: "flop-made",
    tag: "#翻牌",
    title: "翻牌成牌与听牌打法",
    summary: "低 SPR (<1.5) 简化决策；高 SPR (>5) 做好控池与阶梯滚池。",
    items: [
      { label: "顶对顶踢脚", detail: "干面 C-bet 30%–35%（约 $45）；湿面 50%–65%。转牌白板维持 35%–40%。" },
      { label: "顶对中/弱踢脚", detail: "干面小注或过牌控池；湿面 Check-Call，绝不打三条街大注。" },
      { label: "中对 / 底对", detail: "目标便宜摊牌。底对遇半池以上直接弃牌。" },
      { label: "顶两对", detail: "低 SPR 干面可推 All-in 锁盈；湿面重注 65%–75% 拒绝听牌。" },
      { label: "顶 Set / 天花", detail: "容错率高！打 30%–40% 慢打诱捕，把后手分街榨干。", highlight: "good" },
      { label: "中/底 Set / 天顺", detail: "湿润面打 60%–75% 重注收租，防公对葫芦或同花反超。" },
      { label: "带对抽花 / 抽顺", detail: "极佳半诈唬牌！主动领打 50%–65% 或低 SPR 直接推。" },
      { label: "花顺双抽", detail: "12–15 Outs，暴力进攻或 Check-Raise All-in 最大化弃牌率。", highlight: "good" },
    ],
  },
  {
    id: "facing-raise",
    tag: "#防守",
    title: "Bet 后遇到 Raise 怎么打",
    summary: "现场 2/5/10 的翻牌/转牌 Raise 严重偏向价值牌。",
    items: [
      { label: "遇紧凶/诚实/业余 Raise", detail: "中底对、弱顶对秒弃；湿面或 3x+ 大加注，顶对顶踢脚也果断弃牌。", highlight: "warn" },
      { label: "遇松凶 Reg Raise", detail: "顶对顶踢脚/顶两对优先 Call 留住他的偷鸡范围，不急着反加打跑他。" },
      { label: "河牌遭遇超池/All-in", detail: "面对紧老头/坚果流，非坚果牌直接弃牌，省下大额筹码。" },
    ],
  },
];
