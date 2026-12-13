import { ArrowRight, Flame, Sparkles, TrendingUp } from 'lucide-react';
import type { RecommendationItem } from '@shared/types';
import { JacketThumb } from './JacketThumb';

interface ChartCardProps {
  item: RecommendationItem;
  index: number;
  onSelect: (chartKey: string) => void;
}

const VERDICT_LABEL: Record<string, string> = {
  farm: '吃分水曲',
  friendly: '偏水好推',
  standard: '定数适中',
  hard: '同级偏难',
  trap: '诈称预警',
};

const VERDICT_COLOR: Record<string, string> = {
  farm: 'var(--chuni-emerald)',
  friendly: 'var(--chuni-cyan)',
  standard: '#94a3b8',
  hard: 'var(--chuni-orange)',
  trap: 'var(--chuni-crimson)',
};

export function ChartCard({ item, index, onSelect }: ChartCardProps) {
  const { chart } = item;
  const ease = chart.ease;
  const targetRate = ease ? ease.smoothedRates[item.targetRank] : null;
  const pct = item.easePercentile;
  const verdict = ease?.easeVerdict ?? 'standard';
  const nr = chart.noteRatios;

  return (
    <article
      className="chart-card"
      style={{ animationDelay: `${Math.min(index, 14) * 24}ms` }}
      onClick={() => onSelect(chart.chartKey)}
    >
      <div className="card-head">
        <JacketThumb src={chart.jacketUrl} title={chart.title} size={64} />

        <div className="card-meta">
          <div className="card-title-row">
            <div className="card-title" title={chart.title}>
              {chart.title}
            </div>
            <span className={`pool-badge ${item.pool}`}>{item.pool.toUpperCase()}</span>
          </div>

          <div className="card-sub">
            {chart.artist} · 谱师 {chart.noteDesigner} · BPM {chart.bpm}
          </div>

          <div className="card-badges">
            <span className={`diff-badge ${chart.difficultyCode}`}>
              {chart.difficultyCode} {chart.constant.toFixed(1)}
            </span>
            {item.inHighSlopeZone && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: 'rgba(0, 229, 255, 0.16)',
                  color: 'var(--chuni-cyan)',
                  border: '1px solid rgba(0, 229, 255, 0.4)',
                }}
              >
                <Flame size={11} />
                2×高斜率区
              </span>
            )}
            {item.affinityScore >= 0.25 && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: 'rgba(46, 230, 166, 0.14)',
                  color: 'var(--chuni-emerald)',
                }}
              >
                <Sparkles size={11} />
                契合强项
              </span>
            )}
            {!chart.isReleasedCN && (
              <span style={{ fontSize: 10.5, color: 'var(--chuni-orange)', fontWeight: 600 }}>
                日服未配信国服
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Score & Expected Rating Gain Strip */}
      <div className="gain-strip">
        <div className="score-flow">
          {item.currentScore !== null ? (
            <>
              <span className="score-cur">{item.currentScore.toLocaleString()}</span>
              <span className={`rank-pill ${item.currentRank === 'SSS+' || item.currentRank === 'SSS' || item.currentRank === 'SS+' || item.currentRank === 'SS' ? item.currentRank : 'other'}`}>
                {item.currentRank}
              </span>
            </>
          ) : (
            <span className="score-cur" style={{ color: 'var(--text-muted)' }}>
              未游玩
            </span>
          )}
          <ArrowRight size={13} className="score-arrow" />
          <span className="score-target">
            {item.targetRank} ({item.targetSingleRating.toFixed(2)})
          </span>
        </div>

        <div className="gain-callout">
          {item.netSingleGain > 0 ? (
            <>
              <span className="gain-single">+{item.netSingleGain.toFixed(2)}</span>
              {item.estimatedTotalStepGain >= 0.01 && (
                <span className="gain-total-pill" title="达成该目标后总 Rating 立即上涨幅度">
                  <TrendingUp size={10} style={{ verticalAlign: -1, marginRight: 2 }} />
                  总+{item.estimatedTotalStepGain.toFixed(2)}
                </span>
              )}
            </>
          ) : (
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              已达标
            </span>
          )}
        </div>
      </div>

      {/* JP chunirec Ease + 6D Note Composition */}
      <div className="metrics-split">
        <div className="ease-box">
          <div className="ease-header">
            <span className={`ease-verdict ${verdict}`}>
              {ease ? VERDICT_LABEL[verdict] : '暂无日服样本'}
            </span>
            {pct !== null && targetRate !== null && (
              <span className="mono" style={{ color: 'var(--text-primary)' }}>
                P{pct} · {(targetRate * 100).toFixed(1)}%
              </span>
            )}
          </div>
          <div className="ease-bar-track">
            <div
              className="ease-bar-fill"
              style={{
                width: `${pct ?? 0}%`,
                background: VERDICT_COLOR[verdict],
              }}
            />
          </div>
        </div>

        <div
          className="note-bar-wrap"
          title={
            chart.notes
              ? `总物量 ${chart.notes.total} | TAP ${chart.notes.tap} / HOLD ${chart.notes.hold} / SLIDE ${chart.notes.slide} / AIR ${chart.notes.air} / FLICK ${chart.notes.flick}`
              : '暂无物量详情'
          }
        >
          <div className="note-bar-caption">
            <span>物量构成</span>
            <span className="mono" style={{ color: 'var(--text-secondary)' }}>
              {chart.notes ? `${chart.notes.total} notes` : '—'}
            </span>
          </div>
          <div className="note-stacked-bar">
            {nr ? (
              <>
                <div style={{ width: `${nr.tapRatio * 100}%`, background: 'var(--note-tap)' }} />
                <div style={{ width: `${nr.holdRatio * 100}%`, background: 'var(--note-hold)' }} />
                <div style={{ width: `${nr.slideRatio * 100}%`, background: 'var(--note-slide)' }} />
                <div style={{ width: `${nr.airRatio * 100}%`, background: 'var(--note-air)' }} />
                <div style={{ width: `${nr.flickRatio * 100}%`, background: 'var(--note-flick)' }} />
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Tags */}
      {chart.allTags.length > 0 && (
        <div className="tag-row">
          {chart.allTags.slice(0, 5).map((tag) => (
            <span key={tag.id} className={`chip ${tag.source}`} title={tag.detail}>
              {tag.source === 'wiki' ? '★ ' : ''}
              {tag.label}
            </span>
          ))}
        </div>
      )}

      {/* Reasoning Callouts */}
      {item.reasons.length > 0 && (
        <div className="reason-list">
          {item.reasons.slice(0, 2).map((r, i) => (
            <div key={i} className="reason-item">
              <span className="reason-bullet" />
              <span>{r}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
