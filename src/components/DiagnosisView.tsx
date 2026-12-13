import { Activity, Award, Compass, Layers, Target } from 'lucide-react';
import type { BestsBreakdown, RadarDimension, SkillDiagnosis } from '@shared/types';
import { DiffBadge } from './DiffBadge';

interface DiagnosisViewProps {
  diagnosis: SkillDiagnosis;
  bests: BestsBreakdown;
  onSelectChart: (chartKey: string) => void;
}

function SkillRadarSvg({ radar }: { radar: RadarDimension[] }) {
  const cx = 175;
  const cy = 154;
  const maxR = 102;
  const rings = [25, 50, 75, 100];

  const pointAt = (idx: number, val: number) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / radar.length;
    const r = (val / 100) * maxR;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  };

  const polyPoints = radar
    .map((d, i) => {
      const p = pointAt(i, d.score);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 350 308"
      style={{ width: '100%', maxWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }}
    >
      {rings.map((ring) => {
        const pts = radar
          .map((_, i) => {
            const p = pointAt(i, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke={ring === 50 ? 'var(--chart-baseline)' : 'var(--chart-grid)'}
            strokeDasharray={ring === 50 ? '4 4' : undefined}
            strokeWidth={ring === 50 ? 1.2 : 1}
          />
        );
      })}

      {radar.map((d, i) => {
        const outer = pointAt(i, 100);
        const labelP = pointAt(i, 122);
        return (
          <g key={d.id}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="var(--chart-grid)" strokeWidth={1} />
            <text
              x={labelP.x}
              y={labelP.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--text-primary)"
              fontSize="11.5"
              fontWeight="700"
            >
              {d.shortLabel}
            </text>
            <text
              x={labelP.x}
              y={labelP.y + 15}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={
                d.score >= 56
                  ? 'var(--accent-emerald)'
                  : d.score <= 44
                    ? 'var(--accent-crimson)'
                    : 'var(--text-secondary)'
              }
              fontSize="11.5"
              fontFamily="Barlow, sans-serif"
              fontWeight="700"
            >
              {d.score}
            </text>
          </g>
        );
      })}

      <polygon
        points={polyPoints}
        fill="var(--chart-radar-fill)"
        stroke="var(--accent-sky)"
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {radar.map((d, i) => {
        const p = pointAt(i, d.score);
        return (
          <circle
            key={d.id}
            cx={p.x}
            cy={p.y}
            r={4.2}
            fill={
              d.score >= 56
                ? 'var(--accent-emerald)'
                : d.score <= 44
                  ? 'var(--accent-crimson)'
                  : 'var(--accent-sky)'
            }
            stroke="var(--chart-dot-stroke)"
            strokeWidth={1.8}
          />
        );
      })}
    </svg>
  );
}

const SCATTER_SCORE_STOPS: Array<[number, number]> = [
  [1010000, 0.0],
  [1009000, 0.14], // SSS+
  [1007500, 0.33], // SSS
  [1005000, 0.54], // SS+
  [1000000, 0.75], // SS
  [975000, 0.9], // S
  [950000, 1.0],
];

function scoreToPiecewiseY(score: number): number {
  const s = Math.max(950000, Math.min(1010000, score));
  for (let i = 0; i < SCATTER_SCORE_STOPS.length - 1; i++) {
    const [hiS, hiY] = SCATTER_SCORE_STOPS[i];
    const [loS, loY] = SCATTER_SCORE_STOPS[i + 1];
    if (s >= loS) {
      const t = (hiS - s) / (hiS - loS);
      return hiY + t * (loY - hiY);
    }
  }
  return 1.0;
}

function ConstantScatterSvg({ diagnosis }: { diagnosis: SkillDiagnosis }) {
  const pts = diagnosis.scatterPoints;
  if (pts.length === 0) {
    return <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>暂无足够成绩绘制定数分布图</div>;
  }

  const W = 520;
  const H = 264;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 34;

  const minC = Math.max(10, Math.floor(Math.min(...pts.map((p) => p.constant)) * 2) / 2);
  const maxC = Math.min(15.6, Math.ceil(Math.max(...pts.map((p) => p.constant)) * 2) / 2);
  const cSpan = Math.max(1, maxC - minC);

  const xOf = (c: number) => padL + ((c - minC) / cSpan) * (W - padL - padR);
  const yOf = (s: number) => padT + scoreToPiecewiseY(s) * (H - padT - padB);

  const rankLines = [
    { label: 'SSS+', score: 1009000, col: 'var(--chuni-gold)' },
    { label: 'SSS', score: 1007500, col: 'var(--accent-amber)' },
    { label: 'SS+', score: 1005000, col: 'var(--accent-sky)' },
    { label: 'SS', score: 1000000, col: 'var(--accent-violet)' },
    { label: 'S', score: 975000, col: 'var(--text-muted)' },
  ];

  const avgCurve = diagnosis.constantBuckets
    .filter((b) => b.count >= 2)
    .map((b) => `${xOf((b.minConstant + b.maxConstant) / 2).toFixed(1)},${yOf(b.avgScore).toFixed(1)}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {rankLines.map((rl) => {
        const y = yOf(rl.score);
        return (
          <g key={rl.label}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="var(--chart-grid)"
              strokeDasharray="4 4"
            />
            <text
              x={padL - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fontWeight="700"
              fill={rl.col}
              fontFamily="Barlow Semi Condensed, sans-serif"
            >
              {rl.label}
            </text>
          </g>
        );
      })}

      {Array.from({ length: Math.floor(cSpan / 0.5) + 1 }, (_, i) => minC + i * 0.5).map((val) => (
        <text
          key={val}
          x={xOf(val)}
          y={H - 12}
          textAnchor="middle"
          fontSize="11"
          fill="var(--text-muted)"
          fontFamily="Barlow, sans-serif"
          fontWeight="600"
        >
          {val.toFixed(1)}
        </text>
      ))}

      {pts.map((p) => (
        <circle
          key={p.chartKey}
          cx={xOf(p.constant)}
          cy={yOf(p.score)}
          r={p.pool === 'other' ? 2.4 : 3.6}
          fill={
            p.pool === 'b30'
              ? 'var(--chuni-gold-bar)'
              : p.pool === 'n20'
                ? 'var(--accent-sky)'
                : 'var(--text-muted)'
          }
          fillOpacity={p.pool === 'other' ? 0.35 : 0.9}
        >
          <title>{`${p.title} (${p.constant.toFixed(1)}): ${p.score.toLocaleString()}`}</title>
        </circle>
      ))}

      {avgCurve && (
        <polyline
          fill="none"
          stroke="var(--accent-emerald)"
          strokeWidth={2.2}
          points={avgCurve}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function DiagnosisView({ diagnosis, bests, onSelectChart }: DiagnosisViewProps) {
  const topTagStrengths = diagnosis.tagPerformance.filter((t) => t.avgResidual > 0.03).slice(-6).reverse();
  const topTagWeaknesses = diagnosis.tagPerformance.filter((t) => t.avgResidual < -0.03).slice(0, 6);
  const maxAbsResidual = Math.max(0.25, ...diagnosis.tagPerformance.map((t) => Math.abs(t.avgResidual)));

  return (
    <div>
      {/* Editorial Playstyle Hero */}
      <section className="deck-panel" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <div style={{ flex: '1 1 420px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
                打法画像
              </span>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--text-primary)' }}>
                {diagnosis.playstyle.label}
              </h2>
              <span
                style={{ fontSize: 12, color: 'var(--text-muted)' }}
                title="已按同定数基线校准，自动排除曲目定数高低的影响"
              >
                基于 {diagnosis.analyzedScoreCount} 首已玩谱面分析
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
              {diagnosis.playstyle.summary}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="kpi-card" style={{ minWidth: 120, padding: '10px 14px', background: 'var(--bg-subtle)', boxShadow: 'none' }}>
              <div className="kpi-label">B50 SSS 率</div>
              <div className="kpi-val" style={{ fontSize: 22 }}>
                {(diagnosis.playstyle.avgSssRatioInBests * 100).toFixed(0)}%
              </div>
            </div>
            <div className="kpi-card" style={{ minWidth: 120, padding: '10px 14px', background: 'var(--bg-subtle)', boxShadow: 'none' }}>
              <div className="kpi-label">B50 平均定数</div>
              <div className="kpi-val" style={{ fontSize: 22, color: 'var(--accent-sky)' }}>
                {diagnosis.playstyle.avgConstantInBests.toFixed(2)}
              </div>
            </div>
            <div className="kpi-card" style={{ minWidth: 132, padding: '10px 14px', background: 'var(--bg-subtle)', boxShadow: 'none' }}>
              <div className="kpi-label">B30 − N20 差值</div>
              <div
                className="kpi-val"
                style={{
                  fontSize: 22,
                  color: diagnosis.b30VsN20Gap >= 0.25 ? 'var(--accent-crimson)' : 'var(--accent-emerald)',
                }}
              >
                {diagnosis.b30VsN20Gap >= 0 ? `+${diagnosis.b30VsN20Gap.toFixed(2)}` : diagnosis.b30VsN20Gap.toFixed(2)}
              </div>
              <div className="kpi-sub">
                {bests.unfilledN20Slots > 0
                  ? `N20 差 ${bests.unfilledN20Slots} 首`
                  : diagnosis.b30VsN20Gap >= 0.25
                    ? '优先补强 N20'
                    : '新旧均衡'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 1: 6D Radar + Tendency Tag Residuals */}
      <div className="diag-grid-2">
        <section className="deck-panel">
          <div className="section-heading">
            <div>
              <h2>
                <Activity size={16} style={{ color: 'var(--accent-sky)' }} />
                六维能力雷达
              </h2>
              <p>虚线环 50 分为你在同定数下的平均发挥，高于 50 为优势项、低于 50 为相对短板</p>
            </div>
          </div>

          <SkillRadarSvg radar={diagnosis.radar} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 12 }}>
            {diagnosis.radar.map((d) => (
              <div
                key={d.id}
                style={{
                  background: 'var(--bg-subtle)',
                  borderRadius: 8,
                  borderLeft: `3px solid ${
                    d.score >= 56
                      ? 'var(--accent-emerald)'
                      : d.score <= 44
                        ? 'var(--accent-crimson)'
                        : 'var(--border-strong)'
                  }`,
                  padding: '8px 11px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
                title={d.description}
              >
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{d.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>样本 {d.sampleCount} 谱</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div
                    className="num"
                    style={{
                      fontSize: 15,
                      fontWeight: 800,
                      color:
                        d.score >= 56
                          ? 'var(--accent-emerald)'
                          : d.score <= 44
                            ? 'var(--accent-crimson)'
                            : 'var(--text-primary)',
                    }}
                  >
                    {d.score}
                  </div>
                  <div className="num" style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                    {d.residual >= 0 ? `+${d.residual.toFixed(2)}` : d.residual.toFixed(2)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="deck-panel">
          <div className="section-heading">
            <div>
              <h2>
                <Layers size={16} style={{ color: 'var(--accent-violet)' }} />
                配置倾向强弱榜
              </h2>
              <p>对比你在各谱面特征与配置下的同定数发挥偏移，一眼识别真实偏科方向</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-crimson)', marginBottom: 8 }}>
                相对薄弱配置（易失分）
              </div>
              {topTagWeaknesses.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>暂未发现明显短板配置</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {topTagWeaknesses.map((t) => (
                    <div key={t.tag} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 110,
                          fontSize: 12.5,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {t.tag}
                      </span>
                      <div style={{ flex: 1, height: 6, background: 'var(--bg-subtle)', borderRadius: 999, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(100, (Math.abs(t.avgResidual) / maxAbsResidual) * 100)}%`,
                            height: '100%',
                            background: 'var(--accent-crimson)',
                            opacity: t.sampleCount <= 3 ? 0.55 : 1,
                            borderRadius: 999,
                          }}
                        />
                      </div>
                      <span className="num" style={{ width: 86, textAlign: 'right', fontSize: 12, fontWeight: 600, color: 'var(--accent-crimson)' }}>
                        {t.avgResidual.toFixed(2)}{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({t.sampleCount}谱)</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-emerald)', marginBottom: 8 }}>
                相对优势配置（顺手吃分）
              </div>
              {topTagStrengths.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>数据样本积累中</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {topTagStrengths.map((t) => (
                    <div key={t.tag} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 110,
                          fontSize: 12.5,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {t.tag}
                      </span>
                      <div style={{ flex: 1, height: 6, background: 'var(--bg-subtle)', borderRadius: 999, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(100, (Math.abs(t.avgResidual) / maxAbsResidual) * 100)}%`,
                            height: '100%',
                            background: 'var(--accent-emerald)',
                            opacity: t.sampleCount <= 3 ? 0.55 : 1,
                            borderRadius: 999,
                          }}
                        />
                      </div>
                      <span className="num" style={{ width: 86, textAlign: 'right', fontSize: 12, fontWeight: 600, color: 'var(--accent-emerald)' }}>
                        +{t.avgResidual.toFixed(2)}{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({t.sampleCount}谱)</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Constant Curve Scatter + Designer & Genre Affinity */}
      <div className="diag-grid-2">
        <section className="deck-panel">
          <div className="section-heading">
            <div>
              <h2>
                <Compass size={16} style={{ color: 'var(--chuni-gold)' }} />
                定数表现曲线 & B30 / N20 分布
              </h2>
              <p>金点 = B30 · 蓝点 = N20 · 绿线 = 各定数段均分（纵轴按评级区间展开）</p>
            </div>
          </div>

          <ConstantScatterSvg diagnosis={diagnosis} />

          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                  <th style={{ textAlign: 'left', padding: '6px' }}>定数段</th>
                  <th style={{ textAlign: 'right', padding: '6px' }}>已打</th>
                  <th style={{ textAlign: 'right', padding: '6px' }}>均分</th>
                  <th style={{ textAlign: 'right', padding: '6px' }}>SSS 率</th>
                  <th style={{ textAlign: 'right', padding: '6px' }}>进 B50</th>
                </tr>
              </thead>
              <tbody className="num">
                {diagnosis.constantBuckets.slice(-6).map((b) => (
                  <tr key={b.constantLabel} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '6px', fontWeight: 700 }}>{b.constantLabel}</td>
                    <td style={{ textAlign: 'right', padding: '6px', color: 'var(--text-secondary)' }}>{b.count}</td>
                    <td style={{ textAlign: 'right', padding: '6px', fontWeight: 600 }}>{b.avgScore.toLocaleString()}</td>
                    <td style={{ textAlign: 'right', padding: '6px', color: 'var(--chuni-gold)', fontWeight: 700 }}>
                      {(b.sssRate * 100).toFixed(0)}%
                    </td>
                    <td style={{ textAlign: 'right', padding: '6px', color: 'var(--accent-sky)', fontWeight: 700 }}>
                      {b.inBestsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="deck-panel">
          <div className="section-heading">
            <div>
              <h2>
                <Award size={16} style={{ color: 'var(--accent-emerald)' }} />
                本命谱师 / 天敌谱师 & 曲风倾向
              </h2>
              <p>统计同定数下最顺手与最容易翻车的谱师（≥ 3 谱入榜）及各曲风表现</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
            <div style={{ background: 'var(--bg-subtle)', borderRadius: 8, padding: 11 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-emerald)', marginBottom: 7 }}>
                本命顺手谱师
              </div>
              {diagnosis.topDesigners.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>样本不足 3 谱</div>
              ) : (
                diagnosis.topDesigners.slice(0, 4).map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 130 }}
                      title={`${d.name} · 代表：${d.bestTitle}`}
                    >
                      {d.name}
                    </span>
                    <span className="num" style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>
                      +{d.avgResidual.toFixed(2)} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({d.sampleCount})</span>
                    </span>
                  </div>
                ))
              )}
            </div>

            <div style={{ background: 'var(--bg-subtle)', borderRadius: 8, padding: 11 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-crimson)', marginBottom: 7 }}>
                易翻车天敌谱师
              </div>
              {diagnosis.weakDesigners.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>样本不足 3 谱</div>
              ) : (
                diagnosis.weakDesigners.slice(0, 4).map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 130 }} title={d.name}>
                      {d.name}
                    </span>
                    <span className="num" style={{ color: 'var(--accent-crimson)', fontWeight: 700 }}>
                      {d.avgResidual.toFixed(2)} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({d.sampleCount})</span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 7 }}>
              各曲风发挥偏向
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {diagnosis.genreAffinities.slice(0, 7).map((g) => (
                <div key={g.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span style={{ fontWeight: 500 }}>{g.name}</span>
                  <span className="num" style={{ fontWeight: 600, color: g.avgResidual >= 0 ? 'var(--accent-emerald)' : 'var(--accent-crimson)' }}>
                    {g.avgResidual >= 0 ? '+' : ''}
                    {g.avgResidual.toFixed(2)}{' '}
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                      · 均分 {g.avgScore.toLocaleString()} ({g.sampleCount}谱)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Row 3: Actionable Coaching Prescriptions */}
      <section className="deck-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Target size={16} style={{ color: 'var(--chuni-gold)' }} />
              针对性练习建议 & 阶梯练图曲单
            </h2>
            <p>基于你的结构短板与配置偏向自动生成的练图清单，点击曲目可立即查看分布与推演分数</p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {diagnosis.prescriptions.map((rx) => (
            <div key={rx.id} className={`rx-card ${rx.priority}`}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    className="chip"
                    style={{
                      background:
                        rx.priority === 'high'
                          ? 'var(--accent-crimson-bg)'
                          : rx.priority === 'medium'
                            ? 'var(--accent-sky-bg)'
                            : 'var(--accent-emerald-bg)',
                      color:
                        rx.priority === 'high'
                          ? 'var(--accent-crimson)'
                          : rx.priority === 'medium'
                            ? 'var(--accent-sky)'
                            : 'var(--accent-emerald)',
                      borderColor:
                        rx.priority === 'high'
                          ? 'var(--accent-crimson-border)'
                          : rx.priority === 'medium'
                            ? 'var(--accent-sky-border)'
                            : 'var(--accent-emerald-border)',
                    }}
                  >
                    {rx.category}
                  </span>
                  <strong style={{ fontSize: 14.5, color: 'var(--text-primary)' }}>{rx.title}</strong>
                </div>
                <span className="num" style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>
                  {rx.evidence}
                </span>
              </div>

              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {rx.summary}
              </p>

              {rx.practiceCharts.length > 0 && (
                <div className="practice-strip">
                  {rx.practiceCharts.map((pc) => (
                    <div
                      key={pc.chart.chartKey}
                      className="practice-mini-card"
                      onClick={() => onSelectChart(pc.chart.chartKey)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <DiffBadge code={pc.chart.difficultyCode} constant={pc.chart.constant} />
                        <span className="num" style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {pc.currentScore ? pc.currentScore.toLocaleString() : '未打'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12.5,
                          marginTop: 6,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          color: 'var(--text-primary)',
                        }}
                        title={pc.chart.title}
                      >
                        {pc.chart.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{pc.reason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
