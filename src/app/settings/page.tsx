import { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { SettingsWorkspace } from '@/components/settings/SettingsWorkspace';

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsWorkspace />
    </Suspense>
  );
}
