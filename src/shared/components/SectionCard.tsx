import React from 'react';
import { Card, type CardProps } from '@shared/ui';

export interface SectionCardProps extends CardProps {
  children: React.ReactNode;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <Card className={`mb-4 ${className}`} {...props}>
      {children}
    </Card>
  );
};
