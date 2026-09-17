import { useEffect, useMemo, type CSSProperties, type FC } from 'react';

import { Modal, type ModalProps } from '@shared/ui';

export interface FullContentModalProps extends ModalProps {
  /** Target container element ID. Defaults to 'main-content-area' (set on MainLayout's <main>). */
  containerId?: string;
}

const MODAL_INLINE_STYLE: CSSProperties = {
  top: 0,
  margin: 0,
  maxWidth: '100%',
  height: '100%',
  paddingBottom: 0,
};

export const FullContentModal: FC<FullContentModalProps> = ({
  containerId = 'main-content-area',
  className,
  wrapClassName,
  style,
  children,
  getContainer,
  destroyOnHidden = true,
  closable = false,
  open,
  footer = null,
  ...props
}) => {
  useEffect(() => {
    if (!open) return;
    const container = document.getElementById(containerId);
    if (!container) return;
    const originalOverflow = container.style.overflow;
    const originalScrollTop = container.scrollTop;
    container.style.overflow = 'hidden';
    container.scrollTop = 0;
    return () => {
      container.style.overflow = originalOverflow;
      container.scrollTop = originalScrollTop;
    };
  }, [open, containerId]);

  const resolvedGetContainer = useMemo(
    () => getContainer ?? (() => document.getElementById(containerId) ?? document.body),
    [getContainer, containerId],
  );

  const combinedStyle = useMemo(() => ({ ...MODAL_INLINE_STYLE, ...style }), [style]);

  return (
    <Modal
      className={`custom-content-full-modal ${className ?? ''}`.trim()}
      wrapClassName={`custom-content-full-modal-wrap ${wrapClassName ?? ''}`.trim()}
      getContainer={resolvedGetContainer}
      style={combinedStyle}
      destroyOnHidden={destroyOnHidden}
      closable={closable}
      open={open}
      footer={footer}
      {...props}
      width="100%"
      closeIcon={closable ? props.closeIcon : null}
    >
      {children}
    </Modal>
  );
};
