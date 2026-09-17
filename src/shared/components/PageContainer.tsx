import React from 'react';

export interface PageContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`mx-auto w-full max-w-7xl p-6 ${className}`}>
      {children}
    </div>
  );
};
