import { calculateSingleRating, isInHighSlopeZone } from './rating.js';
import type {
  BestsBreakdown,
  CoachingPrescription,
  ConstantBucketStat,
  EnrichedChart,
  EntityAffinity,
  PlayerScore,
  RadarDimension,
  SkillDiagnosis,
  TagPerformance,
} from './types.js';

interface AnalyzedPlay {
  chart: EnrichedChart;
  score: number;
  singleRating: number;
  ratingOffset: number; // singleRating - constant
  residual: number; // ratingOffset - E(constant)
  pool: 'b30' | 'n20' | 'other';
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Gaussian kernel smoother to estimate player's expected (singleRating - constant)
 * at any chart constant `c`, removing difficulty confounding.
 */
function buildConstantBaseline(plays: AnalyzedPlay[]): (constant: number) => number {
  const sigma = 0.35;
  const twoSigmaSq = 2 * sigma * sigma;

  return (c: number) => {
    let weightedSum = 0;
    let weightTotal = 0;
    for (const p of plays) {
      const diff = p.chart.constant - c;
      const w = Math.exp(-(diff * diff) / twoSigmaSq);
      weightedSum += w * p.ratingOffset;
      weightTotal += w;
    }
    return weightTotal > 1e-6 ? weightedSum / weightTotal : 0;
  };
}

function residualToRadarScore(avgResidual: number): number {
  // ±0.35 rating residual maps cleanly to ~15..85 around 50 baseline
  const scaled = 50 + (avgResidual / 0.35) * 35;
  return Math.round(clamp(scaled, 10, 95));
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.floor((sorted.length - 1) * q);
  return sorted[clamp(idx, 0, sorted.length - 1)];
}

export function analyzePlayerSkill(
  charts: EnrichedChart[],
  scores: PlayerScore[],
  bests: BestsBreakdown
): SkillDiagnosis {
  const chartMap = new Map(charts.map((c) => [c.chartKey, c]));
  const b30Keys = new Set(bests.b30.map((b) => b.chartKey));
  const n20Keys = new Set(bests.n20.map((b) => b.chartKey));

  const bestScoreMap = new Map<string, PlayerScore>();
  for (const s of scores) {
    if (s.level_index === 5) continue;
    const key = `${s.id}:${s.level_index}`;
    const existing = bestScoreMap.get(key);
    if (!existing || s.score > existing.score) {
      bestScoreMap.set(key, s);
    }
  }

  const plays: AnalyzedPlay[] = [];
  for (const [key, s] of bestScoreMap) {
    if (s.score < 900000) continue; // ignore aborted / fail runs
    const chart = chartMap.get(key);
    if (!chart || chart.constant < 9.0) continue;

    const singleRating = calculateSingleRating(chart.constant, s.score);
    const pool = n20Keys.has(key) ? 'n20' : b30Keys.has(key) ? 'b30' : 'other';
    plays.push({
      chart,
      score: s.score,
      singleRating,
      ratingOffset: singleRating - chart.constant,
      residual: 0,
      pool,
    });
  }

  const baselineFn = buildConstantBaseline(plays);
  for (const p of plays) {
    p.residual = p.ratingOffset - baselineFn(p.chart.constant);
  }

  // 1. 6D Skill Radar (de-confounded residuals on top-30% charts for each mechanical dimension)
  const notePlays = plays.filter((p) => p.chart.noteRatios && p.chart.notes);
  const tapThresh = quantile(
    notePlays.map((p) => p.chart.noteRatios!.tapRatio).sort((a, b) => a - b),
    0.68
  );
  const slideThresh = quantile(
    notePlays.map((p) => p.chart.noteRatios!.slideRatio).sort((a, b) => a - b),
    0.68
  );
  const airThresh = quantile(
    notePlays.map((p) => p.chart.noteRatios!.airRatio).sort((a, b) => a - b),
    0.68
  );
  const flickThresh = quantile(
    notePlays.map((p) => p.chart.noteRatios!.flickRatio).sort((a, b) => a - b),
    0.68
  );
  const totalThresh = quantile(
    notePlays.map((p) => p.chart.notes!.total).sort((a, b) => a - b),
    0.68
  );
  const bpmThresh = Math.max(
    185,
    quantile(
      plays.map((p) => p.chart.bpm).sort((a, b) => a - b),
      0.7
    )
  );

  const computeDim = (
    id: RadarDimension['id'],
    label: string,
    shortLabel: string,
    description: string,
    subset: AnalyzedPlay[]
  ): RadarDimension => {
    if (subset.length === 0) {
      return { id, label, shortLabel, score: 50, residual: 0, sampleCount: 0, description };
    }
    const avgRes = subset.reduce((acc, p) => acc + p.residual, 0) / subset.length;
    // Shrink gently if very few samples (< 5)
    const reliability = Math.min(1, subset.length / 5);
    const damped = avgRes * reliability;
    return {
      id,
      label,
      shortLabel,
      score: residualToRadarScore(damped),
      residual: Number(avgRes.toFixed(3)),
      sampleCount: subset.length,
      description,
    };
  };

  const radar: RadarDimension[] = [
    computeDim(
      'tap',
      '键盘底力',
      '键盘 TAP',
      '高 TAP 占比谱面表现（交互、楼梯、指押基本功）',
      notePlays.filter((p) => p.chart.noteRatios!.tapRatio >= tapThresh)
    ),
    computeDim(
      'slide',
      '滑条控制',
      '滑条 SLIDE',
      '高 SLIDE 占比谱面表现（长滑条、点划、防脱手）',
      notePlays.filter((p) => p.chart.noteRatios!.slideRatio >= slideThresh)
    ),
    computeDim(
      'air',
      '抬手协调',
      '抬手 AIR',
      '高 AIR 占比谱面表现（双臂协调、空中拍击体能）',
      notePlays.filter((p) => p.chart.noteRatios!.airRatio >= airThresh)
    ),
    computeDim(
      'flick',
      '划键擦键',
      '划键 FLICK',
      '高 FLICK 占比谱面表现（擦键、划键防出蹭）',
      notePlays.filter((p) => p.chart.noteRatios!.flickRatio >= flickThresh)
    ),
    computeDim(
      'stamina',
      '物量耐力',
      '物量耐力',
      '大物量谱面持续输出与后半段稳态保持能力',
      notePlays.filter((p) => p.chart.notes!.total >= totalThresh)
    ),
    computeDim(
      'bpm',
      '高速适应',
      '高速 BPM',
      `BPM ≥ ${Math.round(bpmThresh)} 高速谱面的读谱与手速适应力`,
      plays.filter((p) => p.chart.bpm >= bpmThresh)
    ),
  ];

  // 2. WIKIWIKI & Custom & Quantitative Tag Residuals
  const tagStats = new Map<string, { source: TagPerformance['source']; resSum: number; scoreSum: number; count: number }>();
  for (const p of plays) {
    for (const tag of p.chart.allTags) {
      const existing = tagStats.get(tag.label);
      if (existing) {
        existing.resSum += p.residual;
        existing.scoreSum += p.score;
        existing.count += 1;
      } else {
        tagStats.set(tag.label, {
          source: tag.source,
          resSum: p.residual,
          scoreSum: p.score,
          count: 1,
        });
      }
    }
  }

  const tagPerformance: TagPerformance[] = [];
  for (const [tag, st] of tagStats) {
    if (st.count < 2) continue;
    const avgResidual = st.resSum / st.count;
    tagPerformance.push({
      tag,
      source: st.source,
      avgResidual: Number(avgResidual.toFixed(3)),
      avgScore: Math.round(st.scoreSum / st.count),
      sampleCount: st.count,
      verdict: avgResidual >= 0.08 ? 'strength' : avgResidual <= -0.08 ? 'weakness' : 'neutral',
    });
  }
  // Sort by confidence-weighted residual so large-sample patterns rank above 2-chart noise
  const weightedScore = (t: TagPerformance) => t.avgResidual * (t.sampleCount / (t.sampleCount + 3));
  tagPerformance.sort((a, b) => weightedScore(a) - weightedScore(b));

  // 3. Constant Buckets (0.5 wide from 11.0 to 15.5)
  const bucketMap = new Map<string, { min: number; max: number; plays: AnalyzedPlay[] }>();
  for (const p of plays) {
    const min = Math.floor(p.chart.constant * 2) / 2;
    const max = Number((min + 0.4).toFixed(1));
    const label = `${min.toFixed(1)}–${max.toFixed(1)}`;
    const existing = bucketMap.get(label);
    if (existing) existing.plays.push(p);
    else bucketMap.set(label, { min, max, plays: [p] });
  }

  const constantBuckets: ConstantBucketStat[] = Array.from(bucketMap.entries())
    .sort((a, b) => a[1].min - b[1].min)
    .map(([constantLabel, b]) => {
      const cnt = b.plays.length;
      const avgScore = Math.round(b.plays.reduce((s, p) => s + p.score, 0) / cnt);
      const maxScore = Math.max(...b.plays.map((p) => p.score));
      const sssCount = b.plays.filter((p) => p.score >= 1007500).length;
      const ssPlusCount = b.plays.filter((p) => p.score >= 1005000).length;
      const avgSingleRating = Number((b.plays.reduce((s, p) => s + p.singleRating, 0) / cnt).toFixed(2));
      const inBestsCount = b.plays.filter((p) => p.pool !== 'other').length;
      return {
        constantLabel,
        minConstant: b.min,
        maxConstant: b.max,
        count: cnt,
        avgScore,
        maxScore,
        sssRate: Number((sssCount / cnt).toFixed(3)),
        ssPlusRate: Number((ssPlusCount / cnt).toFixed(3)),
        avgSingleRating,
        inBestsCount,
      };
    });

  // 4. Playstyle Archetype Classification
  const allBests = [...bests.b30, ...bests.n20];
  const avgSssRatioInBests =
    allBests.length > 0 ? allBests.filter((b) => b.score >= 1007500).length / allBests.length : 0;
  const avgConstantInBests =
    allBests.length > 0 ? allBests.reduce((s, b) => s + b.constant, 0) / allBests.length : 12.0;
  const bestConstants = allBests.map((b) => b.constant);
  const constantSpread =
    bestConstants.length > 1 ? Math.max(...bestConstants) - Math.min(...bestConstants) : 0;

  let playstyle: SkillDiagnosis['playstyle'];
  if (plays.length < 15 || allBests.length < 15) {
    playstyle = {
      archetype: 'early-explorer',
      label: '开荒探索型',
      summary: '当前曲库游玩样本还比较少，先把 B30 与 N20 填满，并优先打水曲建立稳定定数基线。',
      avgSssRatioInBests: Number(avgSssRatioInBests.toFixed(3)),
      avgConstantInBests: Number(avgConstantInBests.toFixed(2)),
      constantSpread: Number(constantSpread.toFixed(2)),
    };
  } else if (avgSssRatioInBests >= 0.68) {
    playstyle = {
      archetype: 'precision-solid',
      label: '准度稳健型',
      summary: `Bests 中高达 ${(avgSssRatioInBests * 100).toFixed(0)}% 已达 SSS 以上，基本功与收歌稳健度极强；现阶段最划算的提分方式是勇敢向上扩圈 +0.3~+0.5 定数。`,
      avgSssRatioInBests: Number(avgSssRatioInBests.toFixed(3)),
      avgConstantInBests: Number(avgConstantInBests.toFixed(2)),
      constantSpread: Number(constantSpread.toFixed(2)),
    };
  } else if (avgSssRatioInBests < 0.4) {
    playstyle = {
      archetype: 'limit-pusher',
      label: '硬核越级型',
      summary: `你偏好挑战高定数谱面（Bests 均定数 ${avgConstantInBests.toFixed(2)}），但 SSS 占比仅 ${(avgSssRatioInBests * 100).toFixed(0)}%；把现有卡在 SS+ 的曲目补上 SSS，是当前涨分最快的方式。`,
      avgSssRatioInBests: Number(avgSssRatioInBests.toFixed(3)),
      avgConstantInBests: Number(avgConstantInBests.toFixed(2)),
      constantSpread: Number(constantSpread.toFixed(2)),
    };
  } else {
    playstyle = {
      archetype: 'balanced-climber',
      label: '均衡进阶型',
      summary: `定数上限与 SSS 稳健度保持在健康平衡区间（Bests 均定数 ${avgConstantInBests.toFixed(2)}，SSS 率 ${(avgSssRatioInBests * 100).toFixed(0)}%），适合「水曲换血 + 弱项补短」双线推进。`,
      avgSssRatioInBests: Number(avgSssRatioInBests.toFixed(3)),
      avgConstantInBests: Number(avgConstantInBests.toFixed(2)),
      constantSpread: Number(constantSpread.toFixed(2)),
    };
  }

  // 5. Note Designer & Genre Affinity
  const designerGroups = new Map<string, AnalyzedPlay[]>();
  const genreGroups = new Map<string, AnalyzedPlay[]>();
  for (const p of plays) {
    if (p.chart.noteDesigner && p.chart.noteDesigner !== '未知谱师' && p.chart.noteDesigner !== '-') {
      const arr = designerGroups.get(p.chart.noteDesigner);
      if (arr) arr.push(p);
      else designerGroups.set(p.chart.noteDesigner, [p]);
    }
    if (p.chart.genre) {
      const gArr = genreGroups.get(p.chart.genre);
      if (gArr) gArr.push(p);
      else genreGroups.set(p.chart.genre, [p]);
    }
  }

  const toAffinities = (map: Map<string, AnalyzedPlay[]>, minSamples: number): EntityAffinity[] => {
    const list: EntityAffinity[] = [];
    for (const [name, items] of map) {
      if (items.length < minSamples) continue;
      const avgResidual = items.reduce((s, p) => s + p.residual, 0) / items.length;
      const avgScore = Math.round(items.reduce((s, p) => s + p.score, 0) / items.length);
      const best = [...items].sort((a, b) => b.singleRating - a.singleRating)[0];
      list.push({
        name,
        sampleCount: items.length,
        avgResidual: Number(avgResidual.toFixed(3)),
        avgScore,
        bestTitle: best.chart.title,
      });
    }
    return list;
  };

  const designerAff = toAffinities(designerGroups, 3);
  const topDesigners = [...designerAff]
    .filter((d) => d.avgResidual > 0.02)
    .sort((a, b) => b.avgResidual - a.avgResidual)
    .slice(0, 6);
  const weakDesigners = [...designerAff]
    .filter((d) => d.avgResidual < -0.02)
    .sort((a, b) => a.avgResidual - b.avgResidual)
    .slice(0, 6);
  const genreAffinities = toAffinities(genreGroups, 2).sort((a, b) => b.avgResidual - a.avgResidual);

  // 6. Actionable Coaching Prescriptions + Graduated Practice Playlists
  const prescriptions: CoachingPrescription[] = [];
  const b30VsN20Gap = Number((bests.b30Average - bests.n20Average).toFixed(2));
  const comfortConstant = Math.max(11.0, avgConstantInBests);

  const pickPracticeCharts = (
    predicate: (c: EnrichedChart) => boolean,
    minC: number,
    maxC: number,
    reasonBuilder: (c: EnrichedChart) => string
  ) => {
    const candidates = charts
      .filter((c) => c.isReleasedCN && c.constant >= minC && c.constant <= maxC && predicate(c))
      .sort((a, b) => {
        const ea = a.ease?.easePercentiles.SSS ?? 50;
        const eb = b.ease?.easePercentiles.SSS ?? 50;
        // Prefer friendly charts for structured practice, then step up by constant
        return eb - ea;
      })
      .slice(0, 12)
      .sort((a, b) => a.constant - b.constant)
      .slice(0, 6);

    return candidates.map((chart) => {
      const sc = bestScoreMap.get(chart.chartKey)?.score ?? null;
      return { chart, currentScore: sc, reason: reasonBuilder(chart) };
    });
  };

  // Prescription A: B30 vs N20 imbalance
  if (bests.unfilledN20Slots > 0 || b30VsN20Gap >= 0.25) {
    const n20Practice = pickPracticeCharts(
      (c) => c.isNewPool && (bestScoreMap.get(c.chartKey)?.score ?? 0) < 1007500,
      Math.max(11.0, comfortConstant - 1.0),
      comfortConstant + 0.3,
      (c) =>
        c.ease
          ? `新曲 N20 水度前 ${100 - c.ease.easePercentiles.SSS}%`
          : `当前版本新曲（定数 ${c.constant.toFixed(1)}）`
    );
    prescriptions.push({
      id: 'rx-n20-gap',
      priority: 'high',
      category: '结构提分',
      title:
        bests.unfilledN20Slots > 0
          ? `新曲 N20 尚有 ${bests.unfilledN20Slots} 个空位，补齐立见成效`
          : `N20 均分落后 B30 达 ${b30VsN20Gap.toFixed(2)}，优先主攻新曲池`,
      summary:
        'VERSE / X-VERSE 体系中 New 20 占总 Rating 权重 40%。优先把当前版本的高水度新曲补齐至接近 B30 均分，是现阶段单位出勤涨分最快的路径。',
      evidence: `当前 B30 均分 ${bests.b30Average.toFixed(2)} vs N20 均分 ${bests.n20Average.toFixed(2)}（地板 ${bests.n20Floor.toFixed(2)}）`,
      practiceCharts: n20Practice,
    });
  }

  // Prescription B: SS+ -> SSS close-to-goal upgrades
  const highSlopePlays = plays
    .filter((p) => isInHighSlopeZone(p.score) && p.pool !== 'other')
    .sort((a, b) => (1007500 - a.score) - (1007500 - b.score));
  if (highSlopePlays.length >= 2) {
    const totalPotential = highSlopePlays
      .slice(0, 6)
      .reduce((acc, p) => acc + (calculateSingleRating(p.chart.constant, 1007500) - p.singleRating), 0);
    prescriptions.push({
      id: 'rx-high-slope',
      priority: 'high',
      category: '临门补分',
      title: `B50 内有 ${highSlopePlays.length} 首卡在 SS+，离 SSS 仅一步之遥`,
      summary:
        '这些曲目已经打到 1,005,000 以上，对谱面整体已经熟悉。优先把它们补上 1,007,500（SSS），单位投入的推分效率最高。',
      evidence: `前 6 首补满 SSS 预计合计可净增 +${totalPotential.toFixed(2)} 单曲 Rating（约 +${(totalPotential / 50).toFixed(2)} 总分）`,
      practiceCharts: highSlopePlays.slice(0, 6).map((p) => ({
        chart: p.chart,
        currentScore: p.score,
        reason: `距 SSS 仅差 ${(1007500 - p.score).toLocaleString()} 分，补上即 +${(
          calculateSingleRating(p.chart.constant, 1007500) - p.singleRating
        ).toFixed(2)}`,
      })),
    });
  }

  // Prescription C: Weakest 6D Radar Dimension
  const validRadar = radar.filter((r) => r.sampleCount >= 3).sort((a, b) => a.score - b.score);
  const weakestDim = validRadar[0];
  if (weakestDim && weakestDim.score < 45) {
    const dimTagId: Record<RadarDimension['id'], string> = {
      tap: 'q-tap',
      slide: 'q-slide',
      air: 'q-air',
      flick: 'q-flick',
      stamina: 'q-stamina',
      bpm: 'q-high-bpm',
    };
    const dimAdvice: Record<RadarDimension['id'], string> = {
      tap: '建议在比当前均定数低 0.4~0.8 的高 TAP 谱面上练习 4 键拆指与手部放松，减少全押糊键。',
      slide: '建议刻意关注长滑条与点划起终点判定及滑行速度，多练中低定数高 SLIDE 谱面消除掉尾与蹭键。',
      air: '建议注意抬手节奏与下落拍击幅度，避免过度挥臂消耗体力导致后半段节奏飘移。',
      flick: '划键不必过度用力，采用轻巧横向轻扫并配合手指就近衔接下一拍落点，降低出蹭率。',
      stamina: '大物量谱面容易后半段崩盘，建议先用低 0.5 定数的长物量曲训练脱力匀速击打。',
      bpm: '高速曲目建议微调流速至视觉舒适区间，先在 195~215 BPM 中档定数熟悉高速读谱节奏。',
    };

    const targetQTag = dimTagId[weakestDim.id];
    const practice = pickPracticeCharts(
      (c) => c.quantTags.some((t) => t.id === targetQTag),
      Math.max(11.0, comfortConstant - 1.1),
      comfortConstant - 0.1,
      (c) => `${weakestDim.shortLabel}专项阶梯曲（定数 ${c.constant.toFixed(1)}）`
    );

    prescriptions.push({
      id: `rx-weak-dim-${weakestDim.id}`,
      priority: 'high',
      category: '短板补强',
      title: `核心短板：${weakestDim.label}（雷达 ${weakestDim.score}/100）`,
      summary: dimAdvice[weakestDim.id],
      evidence: `在 ${weakestDim.sampleCount} 首高 ${weakestDim.shortLabel} 谱面上，控制定数后的平均发挥低于个人基线 ${Math.abs(weakestDim.residual).toFixed(2)} Rating`,
      practiceCharts: practice,
    });
  }

  // Prescription D: Weakest WIKIWIKI Tendency Tag
  const weakWikiTag = tagPerformance.find((t) => t.source === 'wiki' && t.verdict === 'weakness' && t.sampleCount >= 2);
  if (weakWikiTag) {
    const practice = pickPracticeCharts(
      (c) => c.wikiTags.some((w) => w.zhTag === weakWikiTag.tag),
      Math.max(10.5, comfortConstant - 1.5),
      comfortConstant,
      (c) => {
        const w = c.wikiTags.find((wt) => wt.zhTag === weakWikiTag.tag);
        return w?.tier ? `WIKIWIKI ${w.tier}练习曲` : `含「${weakWikiTag.tag}」配置`;
      }
    );
    prescriptions.push({
      id: `rx-weak-wiki-${weakWikiTag.tag}`,
      priority: 'medium',
      category: '技巧专攻',
      title: `实战配置弱项：「${weakWikiTag.tag}」类谱面容易失分`,
      summary: `日服 WIKIWIKI 倾向统计显示你在含「${weakWikiTag.tag}」配置的曲目上发挥明显偏弱，建议按以下从低到高的定数阶梯逐首熟悉手法与拆解逻辑。`,
      evidence: `已游玩 ${weakWikiTag.sampleCount} 首相关谱面，平均分 ${weakWikiTag.avgScore.toLocaleString()}，定数残差 ${weakWikiTag.avgResidual.toFixed(2)}`,
      practiceCharts: practice,
    });
  }

  // Prescription E: Playstyle ceiling advice
  const strongDim = [...validRadar].sort((a, b) => b.score - a.score)[0];
  if (strongDim && strongDim.score >= 58) {
    const ceilingPractice = pickPracticeCharts(
      (c) =>
        (c.ease?.easePercentiles.SSS ?? 0) >= 70 &&
        (bestScoreMap.get(c.chartKey)?.score ?? 0) < 1007500,
      comfortConstant,
      comfortConstant + 0.5,
      (c) => `扬长冲上限水曲（日服 SSS 率 ${((c.ease?.sssRate ?? 0) * 100).toFixed(1)}%）`
    );
    prescriptions.push({
      id: 'rx-strength-leverage',
      priority: 'info',
      category: '扬长冲分',
      title: `发挥优势：${strongDim.label}（雷达 ${strongDim.score}/100）可作为破壁利器`,
      summary: `${playstyle.summary} 冲刺更高定数时，优先挑选带「${strongDim.shortLabel}」优势且日服水度偏高的曲目最容易一发吃分。`,
      evidence: `你在 ${strongDim.sampleCount} 首高 ${strongDim.shortLabel} 谱面上发挥超出个人基线 +${strongDim.residual.toFixed(2)} Rating`,
      practiceCharts: ceilingPractice,
    });
  }

  const scatterPoints = plays.map((p) => ({
    chartKey: p.chart.chartKey,
    title: p.chart.title,
    constant: p.chart.constant,
    score: p.score,
    singleRating: p.singleRating,
    pool: p.pool,
  }));

  return {
    analyzedScoreCount: plays.length,
    playstyle,
    b30VsN20Gap,
    radar,
    tagPerformance,
    constantBuckets,
    scatterPoints,
    topDesigners,
    weakDesigners,
    genreAffinities,
    prescriptions,
  };
}
