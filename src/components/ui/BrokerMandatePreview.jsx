import { useId, useState } from 'react';
import { Dialog, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';
import api from '../../services/api';
import CheckIcon from './CheckIcon.jsx';

const documentDirectory = '/documents';

export default function BrokerMandatePreview({ title, insurerData, rowClassName }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const titleId = useId();

  // Opens the contract filled with the insurer details entered so far. The tab is opened
  // synchronously so popup blockers allow it, then pointed at the PDF once the API renders it.
  const openFilledContract = async () => {
    const contractWindow = window.open('', '_blank');
    setError(false);

    try {
      const { data } = await api.post('/api/v1/service-contracts/preview', {
        full_name: insurerData.full_name,
        id_number: insurerData.id_number,
        insurer_settlement_id: insurerData.insurer_settlement_id,
        permanent_address: insurerData.permanent_address,
        phone: insurerData.phone,
        email: insurerData.email
      }, { responseType: 'blob' });

      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      if (contractWindow) contractWindow.location.href = url;
      else window.location.assign(url);
    } catch (err) {
      console.error('Error generating the service contract:', err);
      contractWindow?.close();
      setError(true);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`${rowClassName} w-full text-left`}
        onClick={() => setOpen(true)}
      >
        <CheckIcon className="text-primary mr-3 flex-shrink-0 h-6 w-6 sm:h-5 sm:w-5" />
        <span className="underline">{title}</span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="md"
        aria-labelledby={titleId}
        PaperProps={{ sx: { borderRadius: 3, m: { xs: 1.5, sm: 3 }, maxHeight: 'calc(100dvh - 24px)' } }}
      >
        <DialogTitle
          id={titleId}
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: { xs: 2, sm: 3 }, py: 1.5, fontSize: { xs: '1.1rem', sm: '1.3rem' }, fontWeight: 700 }}
        >
          {title}
          <IconButton
            autoFocus
            aria-label="Затвори договора"
            onClick={() => setOpen(false)}
            sx={{ flexShrink: 0 }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
          <button
            type="button"
            onClick={openFilledContract}
            className="mb-3 inline-block rounded font-medium text-primary underline focus-visible:outline focus-visible:outline-primary"
          >
            Отвори договора с вашите данни като PDF
          </button>
          {error && <p role="alert" className="mb-3 text-sm text-red-700">Договорът не се отвори. Моля, опитайте отново.</p>}
          <div className="space-y-3">
            {[1, 2].map(page => (
              <img
                key={page}
                src={`${documentDirectory}/gbc-dogovor-${page}.webp`}
                alt={`Електронен договор за възлагане, страница ${page} от 2`}
                className="block h-auto w-full rounded border border-gray-200"
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
