import guideUrl from './user-guide.html?url';
import { Modal, ModalButton } from './Modal.js';

export function UserGuideModal({
  tutorial = false,
  onClose,
}: {
  tutorial?: boolean;
  onClose: () => void;
}): JSX.Element {
  return (
    <Modal
      title="User guide"
      fullScreen
      onClose={onClose}
      footer={<ModalButton onClick={onClose}>Close</ModalButton>}
    >
      <iframe
        src={`${guideUrl}?lang=en${tutorial ? '#en-start' : ''}`}
        title="CG Designer user guide"
        aria-label="CG Designer user guide"
        sandbox="allow-scripts"
        style={{ display: 'block', width: '100%', flex: 1, minHeight: 0, border: 0 }}
      />
    </Modal>
  );
}
