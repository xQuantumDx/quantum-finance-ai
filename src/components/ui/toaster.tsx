'use client';

import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast';

export function Toaster() {
  return (
    <ToastProvider>
      <ToastViewport>
        <Toast>
          <ToastTitle>Toast Title</ToastTitle>
          <ToastDescription>Toast description</ToastDescription>
          <ToastClose />
        </Toast>
      </ToastViewport>
    </ToastProvider>
  );
}