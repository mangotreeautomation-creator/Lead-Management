import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  subtitle?: string;
  trend?: {
    value: string | number;
    isPositive: boolean;
  };
  icon?: any;
  iconColor?: string;
  description?: string;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subValue,
  subtitle,
  trend,
  icon,
  iconColor = 'indigo',
  description,
  onClick
}) => {
  const iconThemes: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    indigo: 'bg-purple-50 text-[#7c3aed] border-purple-200',
    amber: 'bg-amber-50 text-amber-600 border-amber-200',
    rose: 'bg-rose-50 text-rose-600 border-rose-200',
    purple: 'bg-purple-50 text-[#7c3aed] border-purple-200'
  };

  const themeClass = iconThemes[iconColor] || iconThemes.indigo;

  // Render icon properly whether passed as React element or component function
  const renderIcon = () => {
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComponent = icon as any;
    return <IconComponent className="h-5 w-5" />;
  };

  const formattedTrendValue = trend
    ? typeof trend.value === 'number'
      ? `${trend.value > 0 ? '+' : ''}${trend.value}%`
      : trend.value
    : null;

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-theme-card transition-all duration-200 hover:border-purple-300 hover:shadow-md ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#334155] truncate max-w-[130px]">
            {title}
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#0f172a]">
              {value}
            </span>
            {subValue && (
              <span className="text-[10px] font-bold text-[#475569]">
                {subValue}
              </span>
            )}
          </div>
        </div>

        {icon && (
          <div className={`rounded-xl border p-2 transition-transform duration-200 group-hover:scale-105 shrink-0 ${themeClass}`}>
            {renderIcon()}
          </div>
        )}
      </div>

      {(trend || subtitle || description) && (
        <div className="mt-2.5 flex items-center justify-between border-t border-[#f1f5f9] pt-2 text-[11px]">
          {trend && (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                trend.isPositive
                  ? 'text-emerald-700'
                  : 'text-rose-700'
              }`}
            >
              {trend.isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {formattedTrendValue}
            </span>
          )}

          {(subtitle || description) && (
            <span className="text-[#475569] font-medium truncate ml-auto">
              {subtitle || description}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
