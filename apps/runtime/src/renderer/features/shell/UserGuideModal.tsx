import { useLanguages, useUiText } from '../../i18n/locale.js';
import { Modal, ModalAction } from '../../ui/Modal.js';

export function UserGuideModal({ onClose }: { onClose: () => void }): JSX.Element {
  const localizeUi = useUiText();
  const { interface: language } = useLanguages();
  const title = localizeUi('User guide');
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
        src={`${import.meta.env.BASE_URL}user-guide/control/index.html?lang=${language}`}
        title={title}
        aria-label={title}
        sandbox="allow-scripts allow-downloads"
        style={{ display: 'block', width: '100%', flex: 1, minHeight: 0, border: 0 }}
      />
    </Modal>
  );
}
