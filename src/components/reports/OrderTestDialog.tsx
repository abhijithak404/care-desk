'use client';

import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { FieldError, FieldLabel, cx } from '@/components/ui/primitives';
import { PatientPicker } from '@/components/messages/PatientPicker';
import { useSessionKey } from '@/components/messages/useSessionKey';
import { useClinic } from '@/context/ClinicContext';
import { COMMON_LAB_TESTS } from '@/lib/formulary';

export function OrderTestDialog({
  open,
  onClose,
  initialPatientId,
}: {
  open: boolean;
  onClose: () => void;
  initialPatientId?: string;
}) {
  const session = useSessionKey(open);
  return <OrderInner key={session} open={open} onClose={onClose} initialPatientId={initialPatientId} />;
}

function OrderInner({ open, onClose, initialPatientId }: { open: boolean; onClose: () => void; initialPatientId?: string }) {
  const { user, allDoctors, testOrders, createTestOrder, pushToast } = useClinic();
  const [patientId, setPatientId] = useState(initialPatientId ?? '');
  const [testName, setTestName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const doctor = allDoctors.find((d) => d.id === user?.doctorId);

  const duplicate = testOrders.find(
    (o) => o.patientId === patientId && o.status === 'ordered' && o.testName.toLowerCase() === testName.trim().toLowerCase()
  );
  const errors = {
    patient: !patientId ? 'Choose a patient.' : undefined,
    test: !testName.trim() ? 'Enter or pick a test.' : duplicate ? 'This test is already ordered and awaiting results.' : undefined,
    doctor: !doctor ? 'Only doctors with a clinic profile can order tests.' : undefined,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors || !doctor) return;
    const order = createTestOrder({ patientId, testName: testName.trim(), doctorId: doctor.id });
    if (order) {
      pushToast({
        title: 'Test ordered',
        description: `${order.testName} · ${order.patientName}. It’ll show under Awaiting results.`,
        variant: 'success',
      });
      onClose();
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      variant="drawer"
      titleId="order-test-title"
      title="Order a test"
      subtitle={doctor ? `Ordered by ${doctor.name}` : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="order-test-form" className="btn-primary h-10 gap-1.5 px-4 text-sm">
            <FlaskConical className="h-4 w-4" aria-hidden="true" /> Place order
          </button>
        </div>
      }
    >
      <form id="order-test-form" className="space-y-4" onSubmit={submit} noValidate>
        <FieldError>{submitted && errors.doctor}</FieldError>
        <div>
          <FieldLabel htmlFor="ot-patient" required>
            Patient
          </FieldLabel>
          <PatientPicker
            id="ot-patient"
            value={patientId}
            onChange={setPatientId}
            invalid={submitted && Boolean(errors.patient)}
            describedBy="ot-patient-error"
          />
          <FieldError id="ot-patient-error">{submitted && errors.patient}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="ot-test" required>
            Test
          </FieldLabel>
          <input
            id="ot-test"
            className="field"
            list="ot-test-options"
            value={testName}
            maxLength={100}
            onChange={(e) => setTestName(e.target.value)}
            placeholder="e.g. HbA1c"
            aria-invalid={(submitted && Boolean(errors.test)) || undefined}
            aria-describedby="ot-test-error"
            autoComplete="off"
          />
          <datalist id="ot-test-options">
            {COMMON_LAB_TESTS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <FieldError id="ot-test-error">{submitted && errors.test}</FieldError>
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Common tests">
            {COMMON_LAB_TESTS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={testName === t}
                onClick={() => setTestName(t)}
                className={cx('chip', testName === t && 'chip-on')}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </form>
    </NativeDialog>
  );
}
