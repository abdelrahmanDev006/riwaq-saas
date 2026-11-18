"use client";

import Button from "./ui/Button";
import Modal from "./ui/Modal";

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const iconClasses = {
  danger: "border-danger-200 bg-danger-50 text-danger-700 dark:border-danger-500/30 dark:bg-danger-500/10 dark:text-danger-300",
  warning: "border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300",
  primary: "border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-500/30 dark:bg-primary-500/10 dark:text-primary-300",
};

const confirmClasses = {
  danger: "bg-danger-600 hover:bg-danger-700",
  warning: "bg-warning-600 hover:bg-warning-700",
  primary: "bg-primary-600 hover:bg-primary-700",
};

function ConfirmationIcon({ variant }: { variant: NonNullable<ConfirmModalProps["variant"]> }) {
  if (variant === "danger") {
    return (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    );
  }

  if (variant === "warning") {
    return (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
    </svg>
  );
}

export function ConfirmModal({
  isOpen,
  title = "تأكيد الإجراء",
  message,
  confirmText = "تأكيد الإجراء",
  cancelText = "إلغاء",
  variant = "danger",
  loading = false,
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const handleClose = () => {
    if (!loading) onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      size="sm"
      className="dir-rtl"
      title={
        <span className="flex items-center gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${iconClasses[variant]}`}>
            <ConfirmationIcon variant={variant} />
          </span>
          <span>{title}</span>
        </span>
      }
      description={message}
      footer={
        <>
          <Button className="flex-1" type="button" variant="outline" onClick={handleClose} disabled={loading}>
            {cancelText}
          </Button>
          <Button
            className={`flex-1 ${confirmClasses[variant]}`}
            type="button"
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            isLoading={loading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      {null}
    </Modal>
  );
}
