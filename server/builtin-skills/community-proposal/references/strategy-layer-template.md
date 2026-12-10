# 00 策略总纲模板

插入位置：目录之后、正文第一章之前。章节用紫色体系（#7B1FA2）与原始章节区分，标记"新增 · 策略层"。

## 可复用 CSS（整段注入 `<style>`，类名可自行前缀避免冲突）

```css
.strategy-section { margin: 56px 0; padding-top: 10px; }
.strategy-section .section-title { border-bottom-color: #7B1FA2; }
.section-badge { display:inline-block; background:#f3e5f5; color:#7B1FA2; font-size:11px;
  font-weight:600; letter-spacing:1px; padding:4px 12px; border-radius:3px; margin-bottom:18px; }
.core-question { background:linear-gradient(135deg,#1a1a2e 0%,#2d2b55 100%); color:#fff;
  border-radius:12px; padding:30px 38px; margin:20px 0 26px; }
.core-question .label { font-size:11px; letter-spacing:4px; color:#c9b8e8; margin-bottom:12px; }
.core-question .q { font-size:24px; font-weight:700; line-height:1.6; letter-spacing:1px; }
.core-question .q span { color:#e1bee7; }
.core-question .a { font-size:14px; color:#d8d5e8; margin-top:14px; line-height:1.9; }
.insight-box { background:#fff; border:2px solid #7B1FA2; border-radius:12px;
  padding:28px 34px; margin:20px 0 24px; text-align:center; }
.insight-box .label { font-size:11px; letter-spacing:4px; color:#7B1FA2; }
.insight-box .statement { font-size:26px; font-weight:800; color:#1a1a2e; line-height:1.6;
  margin:14px 0 10px; letter-spacing:1px; }
.insight-box .statement em { font-style:normal; color:#7B1FA2; }
.bigidea-upgrade { background:linear-gradient(135deg,#f3e5f5 0%,#e8f5e9 100%);
  border-radius:12px; padding:32px 38px; margin:22px 0; }
```

## 00.1 商业问题与营销目标

先一句话点破商业问题（用一个 dark 块，即 `.core-question`）：

> 模板：品牌不缺〔产品力/声量〕，缺的是**〔一个能把 X 转化为 Y 的渠道/机制〕**。

再跟三层目标表：

| 目标层级 | 具体目标 | 衡量口径 |
|---|---|---|
| 商业目标 | 跑通"触达—试用—首购—订阅—复购"动销闭环 | 渠道 GMV、单点月产出、试饮转化率、复购率、订阅留存 |
| 营销目标 | 从"货架品牌"升级为"值得托付的角色" | 认知/好感度、NPS、指定购买率 |
| 渠道目标 | H1 试点验证，N 条产品线跑通后规模化 | 试点城市数、试点社区数、单社区 ROI、SOP 完成度 |

末尾加一条优先级说明（highlight-box orange）：先证明"能卖货、能复购"，再谈声量。

## 00.2 消费者洞察

用 `.insight-box` 放一句话洞察（加粗金句 + `<em>` 高亮关键词），后接 2–3 句论证。洞察必须是一个**矛盾或张力**，不是品类事实。

## 00.3 Big Idea 升级

四标准筛选，缺一条就重做：

1. **有角色**：Big Idea 能变成可接触的人/物（人格化）
2. **有独占性**：只有本渠道的资源能支撑（例：物业管家网络）
3. **可延展**：每条产品线、每个城市社区都能落地
4. **可传播**：人物 + 故事天然适合短视频与社群扩散

升级后必须给**分层话术表**（替代"每天一杯 × 活力"式套话）：

| 层级 | 话术 |
|---|---|
| 品牌总主张 | 〔主题〕 |
| 产品线 A | 〔角色〕+〔场景承诺〕 |
| 人群 B | 〔角色〕+〔人群承诺〕 |
| 活动命名 | `角色·活动名`（如"鲜活营养官·清晨第一杯"） |

## 00.4 策略聚焦框架（1+3+N）

| 层级 | 内容 | 作用 |
|---|---|---|
| 1 个核心人群 | 〔家庭决策者等〕 | 资源集中打透 |
| 3 条旗舰产品线 | 〔A/B/C〕 | 验证模型，承担品牌高度 |
| N 个场景产品线 | 〔其余〕 | 补场景、补人群、补频次 |

产品线角色分工表：

| 产品线 | 角色 | 职责 |
|---|---|---|
| … | 旗舰/规模/场景 | 建立心智 / 走量 / 补频次 |

## 00.5 Hero Event

四步闭环，缺一步不成立：

1. **认证**：给一线执行者身份（培训 + 认证 + 统一视觉：工牌/围裙/柜体标识）
2. **事件**：季度固定 IP（社区市集/节日），形成可预期的年度节奏
3. **传播**：话题 + 业主晒单 + KOC 跟拍，把社区内信任推到社区外
4. **沉淀**：企业微信社群持续内容输出，接入品牌会员体系

## 00.6 效果衡量（六层漏斗）

| 层级 | 指标 |
|---|---|
| 触达 | 覆盖社区数、触达户数、曝光人次 |
| 互动 | 试饮人数、扫码入群、内容互动率、角色咨询次数 |
| 转化 | 首购率、客单价、券核销率 |
| 留存 | 复购率、订阅留存、社群月活 |
| 品牌 | 好感度变化、NPS、角色心智联想度 |
| 效率 | 单社区 ROI、单客获取成本、单场产出 |

同时指出原案数字矛盾与缺失推导（如场次 200+ vs 120+；触达 = 社区数 × 户数 × 触达率 × 参与率）。

## 00.7 风险与合规

| 风险类型 | 风险点 | 规避建议 |
|---|---|---|
| 功效表述 | "控糖/降糖/骨关肌一体"等医疗化表述 | 改合规口径或删除，健康内容加"非医疗建议" |
| 未成年人 | 校门口买赠、学生定向促销 | 避开校园点位，不做诱导性促销 |
| 社区开放度 | 入户/摆摊受限 | 提前与业委会沟通，公共区域报备 |
| 履约食安 | 低温品配送温控 | 冷链 SOP + 保险 + 售后响应机制 |

## 00.8 收尾

一段"一条主线贯穿全案"总结 + 阅读顺序建议（00 决策层 → 01–03 论证层 → 04–05 执行层 → 06–08 商务层）。

## 主题贯穿时的产品线角色命名模式

"N 条产品线 = N 种角色"对照表必须与 00.3 的话术表一致：

| 产品线 | 角色 | 角色释义（职责一句话） |
|---|---|---|
| 高端白奶 | 鲜活营养官 | 负责高品质乳品推荐与订阅 |
| 常温酸奶 | 有料生活官 | 承担年轻家庭下午茶与分享场景 |
| 基础白奶 | 家庭口粮官 | 负责基础营养囤货与周期购 |

每条产品卡补三件套：`角色锚点`（角色名 + 职责）→ `话术改写`（"楼下的××官，……"）→ `活动改名`（`角色·活动`）。
