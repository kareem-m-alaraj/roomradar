import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Modal from "./Modal";

type FormModalProps = {
  title: string;
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  children: ReactNode; // the form
};

// A Modal closes on any click next to it. That would throw away a half-filled form, so this one
// asks first, and it stays open while the form is being saved.
export default function FormModal({ title, isOpen, isSaving, onClose, children }: FormModalProps) {
  const hasEdits = useRef(false);

  useEffect(() => {
    hasEdits.current = false;
  }, [isOpen]);

  function handleClose() {
    if (isSaving) return;
    if (hasEdits.current && !confirm("Close without saving your changes?")) return;
    onClose();
  }

  return (
    <Modal title={title} isOpen={isOpen} onClose={handleClose}>
      {/* The change events of all fields bubble up to here */}
      <div
        onChange={() => {
          hasEdits.current = true;
        }}
      >
        {children}
      </div>
    </Modal>
  );
}
