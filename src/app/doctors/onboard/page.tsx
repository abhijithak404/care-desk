import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { OnboardingWizard } from '@/components/doctors/OnboardingWizard';

export default function OnboardDoctorPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OnboardingWizard />
    </Suspense>
  );
}
