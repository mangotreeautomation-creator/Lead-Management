import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  title,
  subtitle,
  action
}) => {
  return (
    <div
      className={`rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-theme-card transition-all duration-200 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between border-b border-[#f1f5f9] pb-3">
          <div>
            {title && (
              <h3 className="text-base font-extrabold text-[#0f172a]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs font-semibold text-[#475569]">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
