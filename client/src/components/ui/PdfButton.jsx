import { useState } from 'react';
import { Download } from 'lucide-react';
import Button from './Button';
import { downloadPdf } from '../../services/operations.service';
import { toast } from '../../utils/toast';
import { getErrorMessage } from '../../utils/helpers';

// Button that downloads one of the backend PDF documents
export default function PdfButton({ path, params, filename, label = 'PDF', size = 'sm' }) {
  const [busy, setBusy] = useState(false);

  async function handleClick(event) {
    event.stopPropagation();
    setBusy(true);
    try {
      await downloadPdf(path, params, filename);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" size={size} onClick={handleClick} disabled={busy}>
      <Download size={14} />
      {busy ? '…' : label}
    </Button>
  );
}
