import type { Metadata } from 'next';
import { PasswordForm, ProfileForm } from '@/components/settings-forms';
import { PageHeader } from '@/components/ui';
import { requireUser } from '@/server/auth/current-user';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser();
  const zones = Intl.supportedValuesOf('timeZone');
  if (!zones.includes(user.timeZone)) zones.unshift(user.timeZone);
  return (
    <>
      <PageHeader title="Settings" subtitle={`Signed in as ${user.email}`} />
      <div className="grid max-w-3xl gap-4 md:grid-cols-2">
        <ProfileForm user={user} timeZones={zones} />
        <PasswordForm />
      </div>
    </>
  );
}
