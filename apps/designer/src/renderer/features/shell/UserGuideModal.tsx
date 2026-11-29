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
        src={`${import.meta.env.BASE_URL}user-guide/designer/index.html?lang=en${tutorial ? '#en-start' : ''}`}
        title="CG Designer user guide"
        aria-label="CG Designer user guide"
        sandbox="allow-scripts allow-downloads"
        style={{ display: 'block', width: '100%', flex: 1, minHeight: 0, border: 0 }}
      />
    </Modal>
  );
}
