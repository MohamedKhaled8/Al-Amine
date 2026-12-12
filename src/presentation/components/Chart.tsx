import { useMemo, type CSSProperties } from 'react';
import { chartSvg } from './svg-charts';

export interface ChartSeries {
  readonly name?: string;
  readonly data: readonly number[];
  readonly color?: string;
}

export interface ChartSpec {
  readonly kind: 'bar' | 'hbar' | 'line' | 'pie' | 'donut';
  readonly series: readonly ChartSeries[];
  readonly labels?: readonly string[];
  readonly options?: {
    readonly title?: string;
    readonly stacked?: boolean;
    readonly yMax?: number;
  };
}

export interface ChartProps {
  readonly spec: ChartSpec;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const MAX_POINTS = 4000;

function specIssue(spec: ChartSpec | undefined): string | null {
  const series = Array.isArray(spec?.series) ? spec.series : [];
  let points = 0;
  let hasNegative = false;
  for (const s of series) {
    const data = Array.isArray(s?.data) ? s.data : [];
    points += data.length;
    for (const v of data) {
      if (Number(v) < 0) {
        hasNegative = true;
        break;
      }
    }
  }
  if (hasNegative) {
    return "This chart shows magnitudes and can't plot negative values.";
  }
  if (points > MAX_POINTS) {
    return `Too many points to chart clearly (${points} > ${MAX_POINTS}).`;
  }
  return null;
}

export default function Chart({ spec, className = '', style = {} }: ChartProps) {
  const issue = useMemo(() => specIssue(spec), [spec]);

  const svg = useMemo(() => {
    if (issue) return '';
    try {
      return chartSvg(spec ?? {}) as string;
    } catch {
      return '';
    }
  }, [spec, issue]);

  if (issue) {
    return (
      <div
        className={className}
        style={{
          width: '100%',
          padding: '12px',
          fontSize: '13px',
          color: '#6b7280',
          textAlign: 'center',
          ...style,
        }}
      >
        {issue}
      </div>
    );
  }

  if (!svg) return null;

  return (
    <div
      className={className}
      style={{ width: '100%', ...style }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
