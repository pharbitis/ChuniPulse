import { Activity, Award, Brain, Compass, Layers, Target } from 'lucide-react';
import type { BestsBreakdown, RadarDimension, SkillDiagnosis } from '@shared/types';

interface DiagnosisViewProps {
  diagnosis: SkillDiagnosis;
  bests: BestsBreakdown;
  onSelectChart: (chartKey: string) => void;
}

function SkillRadarSvg({ radar }: { radar: RadarDimension[] }) {
  const cx = 170;
  const cy = 152;
  const maxR = 104;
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

  const baselinePoints = radar
    .map((_, i) => {
      const p = pointAt(i, 50);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 340 304" style={{ width: '100%', maxWidth: 360, height: 'auto', display: 'block', margin: '0 auto' }}>
      <defs>
        <linearGradient id="radarFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00e5ff" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#ffcf25" stopOpacity="0.28" />
        </linearGradient>
      </defs>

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
            stroke={ring === 50 ? 'rgba(255, 207, 37, 0.35)' : 'rgba(148, 163, 184, 0.16)'}
            strokeDasharray={ring === 50 ? '4 4' : undefined}
            strokeWidth={ring === 50 ? 1.3 : 1}
          />
        );
      })}

      {radar.map((d, i) => {
        const outer = pointAt(i, 100);
        const labelP = pointAt(i, 121);
        return (
          <g key={d.id}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(148, 163, 184, 0.16)" strokeWidth={1} />
            <text
              x={labelP.x}
              y={labelP.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#e2e8f0"
              fontSize="11.5"
              fontWeight="700"
            >
              {d.shortLabel}
            </text>
            <text
              x={labelP.x}
              y={labelP.y + 14}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={d.score >= 56 ? '#2ee6a6' : d.score <= 44 ? '#ff6b85' : '#94a3b8'}
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {d.score}
            </text>
          </g>
        );
      })}

      {/* 50 Baseline */}
      <polygon points={baselinePoints} fill="none" stroke="rgba(255, 207, 37, 0.45)" strokeWidth={1} strokeDasharray="3 3" />

      {/* Player Polygon */}
      <polygon points={polyPoints} fill="url(#radarFill)" stroke="#00e5ff" strokeWidth={2.2} />

      {radar.map((d, i) => {
        const p = pointAt(i, d.score);
        return (
          <circle
            key={d.id}
            cx={p.x}
            cy={p.y}
            r={4.2}
            fill={d.score >= 56 ? '#2ee6a6' : d.score <= 44 ? '#ff3b5c' : '#ffcf25'}
            stroke="#070a12"
            strokeWidth={1.5}
          />
        );
      })}
    </svg>
  );
}

function ConstantScatterSvg({ diagnosis }: { diagnosis: SkillDiagnosis }) {
  const pts = diagnosis.scatterPoints;
  if (pts.length === 0) {
    return <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>暂无足够成绩绘制定数分布图</div>;
  }

  const W = 520;
  const H = 250;
  const padL = 52;
  const padR = 16;
  const padT = 16;
  const padB = 34;

  const minC = Math.max(10, Math.floor(Math.min(...pts.map((p) => p.constant)) * 2) / 2);
  const maxC = Math.min(15.6, Math.ceil(Math.max(...pts.map((p) => p.constant)) * 2) / 2);
  const cSpan = Math.max(1, maxC - minC);
  const minS = 950000;
  const maxS = 1010000;

  const xOf = (c: number) => padL + ((c - minC) / cSpan) * (W - padL - padR);
  const yOf = (s: number) => padT + ((maxS - Math.max(minS, Math.min(maxS, s))) / (maxS - minS)) * (H - padT - padB);

  const rankLines = [
    { label: 'SSS+', score: 1009000, col: '#fde047' },
    { label: 'SSS', score: 1007500, col: '#ffcf25' },
    { label: 'SS+', score: 1005000, col: '#00e5ff' },
    { label: 'SS', score: 1000000, col: '#a855f7' },
    { label: 'S', score: 975000, col: '#64748b' },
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
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={rl.col} strokeOpacity={0.28} strokeDasharray="4 4" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill={rl.col} fontFamily="JetBrains Mono, monospace">
              {rl.label}
            </text>
          </g>
        );
      })}

      {/* X axis ticks */}
      {Array.from({ length: Math.floor(cSpan / 0.5) + 1 }, (_, i) => minC + i * 0.5).map((val) => (
        <text
          key={val}
          x={xOf(val)}
          y={H - 12}
          textAnchor="middle"
          fontSize="10"
          fill="#94a3b8"
          fontFamily="JetBrains Mono, monospace"
        >
          {val.toFixed(1)}
        </text>
      ))}

      {/* Scatter dots */}
      {pts.map((p) => (
        <circle
          key={p.chartKey}
          cx={xOf(p.constant)}
          cy={yOf(p.score)}
          r={p.pool === 'other' ? 2.4 : 3.6}
          fill={p.pool === 'b30' ? '#ffcf25' : p.pool === 'n20' ? '#00e5ff' : '#64748b'}
          fillOpacity={p.pool === 'other' ? 0.45 : 0.9}
        >
          <title>{`${p.title} (${p.constant.toFixed(1)}): ${p.score.toLocaleString()}`}</title>
        </circle>
      ))}

      {/* Bucket Avg Trend */}
      {avgCurve && (
        <polyline fill="none" stroke="#2ee6a6" strokeWidth={2} points={avgCurve} strokeLinejoin="round" />
      )}
    </svg>
  );
}

export function DiagnosisView({ diagnosis, bests, onSelectChart }: DiagnosisViewProps) {
  const topTagStrengths = diagnosis.tagPerformance.filter((t) => t.avgResidual > 0.03).slice(-6).reverse();
  const topTagWeaknesses = diagnosis.tagPerformance.filter((t) => t.avgResidual < -0.03).slice(0, 6);
  const maxAbsResidual = Math.max(
    0.25,
    ...diagnosis.tagPerformance.map((t) => Math.abs(t.avgResidual))
  );

  return (
    <div>
      {/* Playstyle Hero Banner */}
      <section className="deck-panel" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ flex: '1 1 420px' }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'var(--chuni-gold-dim)',
                  border: '1px solid rgba(255, 207, 37, 0.4)',
                  color: 'var(--chuni-gold)',
                  fontWeight: 700,
                  fontSize: 12.5,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <Brain size={14} />
                打法画像：{diagnosis.playstyle.label}
              </span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已分析 {diagnosis.analyzedScoreCount} 张有效谱面（控制定数去混淆残差模型）
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-primary)', lineHeight: 1.65 }}>
              {diagnosis.playstyle.summary}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <div className="kpi-card" style={{ minWidth: 130, padding: '10px 14px' }}>
              <div className="kpi-label">Bests SSS 率</div>
              <div className="kpi-val" style={{ fontSize: 20, color: 'var(--chuni-gold)' }}>
                {(diagnosis.playstyle.avgSssRatioInBests * 100).toFixed(0)}%
              </div>
            </div>
            <div className="kpi-card" style={{ minWidth: 130, padding: '10px 14px' }}>
              <div className="kpi-label">Bests 平均定数</div>
              <div className="kpi-val" style={{ fontSize: 20, color: 'var(--chuni-cyan)' }}>
                {diagnosis.playstyle.avgConstantInBests.toFixed(2)}
              </div>
            </div>
            <div className="kpi-card" style={{ minWidth: 140, padding: '10px 14px' }}>
              <div className="kpi-label">B30 − N20 差值</div>
              <div
                className="kpi-val"
                style={{
                  fontSize: 20,
                  color: diagnosis.b30VsN20Gap >= 0.25 ? 'var(--chuni-crimson)' : 'var(--chuni-emerald)',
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
                <Activity size={16} style={{ color: 'var(--chuni-cyan)' }} />
                六维谱面能力雷达（控制定数残差）
              </h2>
              <p>虚线环 50 分为你自己的同定数均值基线，高于 50 为相对强项、低于 50 为相对短板</p>
            </div>
          </div>

          <SkillRadarSvg radar={diagnosis.radar} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 10 }}>
            {diagnosis.radar.map((d) => (
              <div
                key={d.id}
                style={{
                  background: 'var(--bg-void)',
                  borderRadius: 8,
                  padding: '8px 10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
                title={d.description}
              >
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{d.label}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>样本 {d.sampleCount} 谱</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div
                    className="mono"
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      color: d.score >= 56 ? 'var(--chuni-emerald)' : d.score <= 44 ? 'var(--chuni-crimson)' : 'var(--chuni-gold)',
                    }}
                  >
                    {d.score}
                  </div>
                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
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
                <Layers size={16} style={{ color: 'var(--chuni-violet)' }} />
                谱面倾向 & WIKIWIKI 标签强弱榜
              </h2>
              <p>基于你已游玩谱面的同定数残差，量化你在具体技巧与配置上的真实偏科方向</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--chuni-crimson)', marginBottom: 6 }}>
                相对薄弱标签（易失分配置）
              </div>
              {topTagWeaknesses.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>暂未发现明显短板标签</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {topTagWeaknesses.map((t) => (
                    <div key={t.tag} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 125, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.source === 'wiki' ? '★ ' : ''}
                        {t.tag}
                      </span>
                      <div style={{ flex: 1, height: 7, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(100, (Math.abs(t.avgResidual) / maxAbsResidual) * 100)}%`,
                            height: '100%',
                            background: 'var(--chuni-crimson)',
                          }}
                        />
                      </div>
                      <span className="mono" style={{ width: 92, textAlign: 'right', fontSize: 11.5, color: '#fda4af' }}>
                        {t.avgResidual.toFixed(2)} ({t.sampleCount}谱)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px dashed var(--border-subtle)', paddingTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--chuni-emerald)', marginBottom: 6 }}>
                相对优势标签（吃分利器）
              </div>
              {topTagStrengths.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>数据样本积累中</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {topTagStrengths.map((t) => (
                    <div key={t.tag} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 125, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.source === 'wiki' ? '★ ' : ''}
                        {t.tag}
                      </span>
                      <div style={{ flex: 1, height: 7, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(100, (Math.abs(t.avgResidual) / maxAbsResidual) * 100)}%`,
                            height: '100%',
                            background: 'var(--chuni-emerald)',
                          }}
                        />
                      </div>
                      <span className="mono" style={{ width: 92, textAlign: 'right', fontSize: 11.5, color: 'var(--chuni-emerald)' }}>
                        +{t.avgResidual.toFixed(2)} ({t.sampleCount}谱)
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
                定数表现曲线 & B30 / N20 散点分布
              </h2>
              <p>金点 = B30 · 青点 = N20 · 绿线 = 各定数段平均分走势</p>
            </div>
          </div>

          <ConstantScatterSvg diagnosis={diagnosis} />

          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
              <thead>
                <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                  <th style={{ textAlign: 'left', padding: '5px 6px' }}>定数段</th>
                  <th style={{ textAlign: 'right', padding: '5px 6px' }}>已打</th>
                  <th style={{ textAlign: 'right', padding: '5px 6px' }}>均分</th>
                  <th style={{ textAlign: 'right', padding: '5px 6px' }}>SSS 率</th>
                  <th style={{ textAlign: 'right', padding: '5px 6px' }}>进 B50</th>
                </tr>
              </thead>
              <tbody className="mono">
                {diagnosis.constantBuckets.slice(-6).map((b) => (
                  <tr key={b.constantLabel} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                    <td style={{ padding: '5px 6px', fontWeight: 700 }}>{b.constantLabel}</td>
                    <td style={{ textAlign: 'right', padding: '5px 6px', color: 'var(--text-secondary)' }}>{b.count}</td>
                    <td style={{ textAlign: 'right', padding: '5px 6px' }}>{b.avgScore.toLocaleString()}</td>
                    <td style={{ textAlign: 'right', padding: '5px 6px', color: 'var(--chuni-gold)' }}>
                      {(b.sssRate * 100).toFixed(0)}%
                    </td>
                    <td style={{ textAlign: 'right', padding: '5px 6px', color: 'var(--chuni-cyan)' }}>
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
                <Award size={16} style={{ color: 'var(--chuni-emerald)' }} />
                本命谱师 / 天敌谱师 & 曲风亲和度
              </h2>
              <p>统计同定数下最顺手与最容易翻车的谱师（≥ 3 谱入榜）及各曲风表现</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
            <div style={{ background: 'var(--bg-void)', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--chuni-emerald)', marginBottom: 6 }}>
                本命顺手谱师
              </div>
              {diagnosis.topDesigners.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>样本不足 3 谱</div>
              ) : (
                diagnosis.topDesigners.slice(0, 4).map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 135 }} title={`${d.name} · 代表：${d.bestTitle}`}>
                      {d.name}
                    </span>
                    <span className="mono" style={{ color: 'var(--chuni-emerald)' }}>
                      +{d.avgResidual.toFixed(2)} ({d.sampleCount})
                    </span>
                  </div>
                ))
              )}
            </div>

            <div style={{ background: 'var(--bg-void)', borderRadius: 8, padding: 10 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--chuni-crimson)', marginBottom: 6 }}>
                易翻车天敌谱师
              </div>
              {diagnosis.weakDesigners.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>样本不足 3 谱</div>
              ) : (
                diagnosis.weakDesigners.slice(0, 4).map((d) => (
                  <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 135 }} title={d.name}>
                      {d.name}
                    </span>
                    <span className="mono" style={{ color: '#fda4af' }}>
                      {d.avgResidual.toFixed(2)} ({d.sampleCount})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
              曲风表现残差
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {diagnosis.genreAffinities.slice(0, 7).map((g) => (
                <div key={g.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>{g.name}</span>
                  <span className="mono" style={{ color: g.avgResidual >= 0 ? 'var(--chuni-emerald)' : '#fda4af' }}>
                    {g.avgResidual >= 0 ? '+' : ''}
                    {g.avgResidual.toFixed(2)} · 均分 {g.avgScore.toLocaleString()} ({g.sampleCount}谱)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Row 3: Actionable Coaching Prescriptions & Practice Playlists */}
      <section className="deck-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Target size={16} style={{ color: 'var(--chuni-gold)' }} />
              教练诊断处方 & 阶梯专项练图曲单
            </h2>
            <p>基于你的结构短板与偏科数据自动生成的行动清单，点击曲目可立即查看分布与推演分数</p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {diagnosis.prescriptions.map((rx) => (
            <div key={rx.id} className={`rx-card ${rx.priority}`}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className="chip"
                    style={{
                      background:
                        rx.priority === 'high'
                          ? 'var(--chuni-crimson-dim)'
                          : rx.priority === 'medium'
                            ? 'var(--chuni-cyan-dim)'
                            : 'var(--chuni-emerald-dim)',
                      color:
                        rx.priority === 'high'
                          ? '#fda4af'
                          : rx.priority === 'medium'
                            ? 'var(--chuni-cyan)'
                            : 'var(--chuni-emerald)',
                      borderColor: 'transparent',
                    }}
                  >
                    {rx.category}
                  </span>
                  <strong style={{ fontSize: 14.5 }}>{rx.title}</strong>
                </div>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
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
                        <span className={`diff-badge ${pc.chart.difficultyCode}`}>
                          {pc.chart.difficultyCode} {pc.chart.constant.toFixed(1)}
                        </span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {pc.currentScore ? pc.currentScore.toLocaleString() : '未打'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12.5,
                          marginTop: 5,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={pc.chart.title}
                      >
                        {pc.chart.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{pc.reason}</div>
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
