import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ModalProps {
  title: string;
  closeModal: () => void;
  children: ReactNode;
}

const Modal = ({ title, closeModal, children }: ModalProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const close = (e: any) => {
    // Corrigir o any
    e.preventDefault();
    closeModal();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close(e);
      }}
    >
      <div className="dialog-inner">
        <div className="flex justify-between items-center mb-5 gap-3">
          <h2 id={id}>{title}</h2>
          <button className="icon" aria-label="Fechar" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

export default Modal;
