import React, { useEffect, useRef, useState } from 'react';
import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { Button, Tooltip, message } from '@shared/ui';

export interface SupplierCopyButtonProps {
  value: string;
  label: string;
}

/**
 * Compact clipboard copy trigger with accessible label and transient check feedback.
 */
export const SupplierCopyButton: React.FC<SupplierCopyButtonProps> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      message.success(`Đã sao chép ${label}`);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      message.error(`Không thể sao chép ${label}`);
    }
  };

  return (
    <Tooltip title={copied ? 'Đã sao chép' : `Sao chép ${label}`}>
      <Button
        type="text"
        size="sm"
        aria-label={`Sao chép ${label}`}
        onClick={handleCopy}
        className="shrink-0 text-text-secondary hover:text-brand"
        icon={
          copied ? (
            <CheckOutlined aria-hidden="true" className="text-status-success" />
          ) : (
            <CopyOutlined aria-hidden="true" />
          )
        }
      />
    </Tooltip>
  );
};
