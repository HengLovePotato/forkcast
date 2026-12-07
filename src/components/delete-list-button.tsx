'use client';

import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { ConfirmButton } from './confirm-button';

export function DeleteListButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Delete list"
      question="Delete this list?"
      onConfirm={async () => {
        await api(`/shopping-lists/${id}`, { method: 'DELETE' });
        router.push('/lists');
        router.refresh();
      }}
    />
  );
}
