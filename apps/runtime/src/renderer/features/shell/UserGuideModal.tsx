import { useEffect, useRef } from 'react';
import { attachGuidePrint } from '../../../../../../docs/user-guide/print-host.js';
import { useLanguages, useUiText } from '../../i18n/locale.js';
import { Modal, ModalAction } from '../../ui/Modal.js';

export function UserGuideModal({ onClose }: { onClose: () => void }): JSX.Element {
  const localizeUi = useUiText();
  const { interface: language } = useLanguages();
  const title = localizeUi('User guide');
  const guide = useRef<HTMLIFrameElement>(null);
  useEffect(() => (guide.current ? attachGuidePrint(guide.current) : undefined), []);
  return (
    <Modal
      title={title}
      size="history"
      onClose={onClose}
      footer={
        <ModalAction actionRole="cancel" onClick={onClose}>
          {localizeUi('Close')}
        </ModalAction>
      }
    >
      <iframe
        ref={guide}
        src={`${import.meta.env.BASE_URL}user-guide/control/index.html?lang=${language}`}
        title={title}
        aria-label={title}
        sandbox="allow-scripts allow-downloads allow-modals"
        style={{ display: 'block', width: '100%', flex: 1, minHeight: 0, border: 0 }}
      />
    </Modal>
  );
}
