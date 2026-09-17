import React from 'react';

export interface SectionCardProps {
  title?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  extra,
  children,
  className = '',
}) => {
  return (
    <div
      className={`rounded-lg border border-gray-200 bg-white p-5 shadow-sm ${className}`}
    >
      {(title || extra) && (
        <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
          {title && <div className="text-base font-semibold text-gray-800">{title}</div>}
          {extra && <div>{extra}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
