import { useState } from 'react';
import { toast } from '../utils/toast';
import { getErrorMessage } from '../utils/helpers';

// Wraps an async action: tracks "submitting", shows errors and a success message.
export function useAction() {
  const [busy, setBusy] = useState(false);

  async function run(action, successMessage) {
    setBusy(true);
    try {
      const result = await action();
      if (successMessage) toast.success(successMessage);
      return { ok: true, result };
    } catch (error) {
      toast.error(getErrorMessage(error));
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}
