import { useEffect, useRef } from 'react';
import { attachGuidePrint } from '../../../../../../docs/user-guide/print-host.js';
import { Modal, ModalButton } from './Modal.js';

export function UserGuideModal({
  tutorial = false,
  onClose,
}: {
  tutorial?: boolean;
  onClose: () => void;
}): JSX.Element {
  const guide = useRef<HTMLIFrameElement>(null);
  useEffect(() => (guide.current ? attachGuidePrint(guide.current) : undefined), []);
  return (
    <Modal
      title="User guide"
      fullScreen
      onClose={onClose}
      footer={<ModalButton onClick={onClose}>Close</ModalButton>}
    >
      <iframe
        ref={guide}
        src={`${import.meta.env.BASE_URL}user-guide/designer/index.html?lang=en${tutorial ? '#en-start' : ''}`}
        title="CG Designer user guide"
        aria-label="CG Designer user guide"
        sandbox="allow-scripts allow-downloads allow-modals"
        style={{ display: 'block', width: '100%', flex: 1, minHeight: 0, border: 0 }}
      />
    </Modal>
  );
}
