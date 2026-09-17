import React from 'react';
import { Modal as AntdModal, type ModalProps } from 'antd';

export type { ModalProps };

type CompoundedModal = React.FC<ModalProps> & {
  info: typeof AntdModal.info;
  success: typeof AntdModal.success;
  error: typeof AntdModal.error;
  warning: typeof AntdModal.warning;
  confirm: typeof AntdModal.confirm;
  destroyAll: typeof AntdModal.destroyAll;
};

export const Modal: CompoundedModal = Object.assign(
  (props: ModalProps) => <AntdModal {...props} />,
  AntdModal,
);
