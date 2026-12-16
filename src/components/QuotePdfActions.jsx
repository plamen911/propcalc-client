import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ShareIcon from '@mui/icons-material/Share';
import SendIcon from '@mui/icons-material/Send';
import api from '../services/api';
import { decodeQuote, encodeQuote, pdfFilename, quoteFragment, quotePayload } from '../utils/quote-transfer.js';

const actionStyle = {
  color: 'inherit',
  borderColor: 'currentColor',
  minHeight: 48,
  '&:hover': { borderColor: 'currentColor', backgroundColor: 'rgba(125, 125, 125, 0.1)' }
};

export default function QuotePdfActions({ quote, standalone = false }) {
  const [pdf, setPdf] = useState(null);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [sharing, setSharing] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [browserHelpOpen, setBrowserHelpOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const browserLinkField = useRef(null);
  const encoded = encodeQuote(quote);
  const browserUrl = new URL('/' + quoteFragment + encoded, window.location.origin).href;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let objectUrl;
    setError(false);
    setPdf(null);
    setDownloadUrl('');

    const loadPdf = async () => {
      try {
        const { data: blob } = await api.post('/api/v1/tariff/pdf', quotePayload(decodeQuote(encoded)), {
          responseType: 'blob', signal
        });
        if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Invalid PDF');
        if (signal.aborted) return;
        const file = new File([blob], pdfFilename, { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(file);
        setPdf(file);
        setDownloadUrl(objectUrl);
      } catch {
        if (!signal.aborted) setError(true);
      }
    };
    void loadPdf();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [encoded, attempt]);

  const download = downloadUrl
    ? { component: 'a', href: downloadUrl, download: pdfFilename }
    : { type: 'button', disabled: true };
  const fallbackMessage = standalone
    ? 'Директното споделяне тук е недостъпно. Изтегли PDF-а и го прикачи в чата.'
    : 'Директното споделяне тук е недостъпно. Отвори същата оферта в Chrome.';

  const handleShareUnavailable = () => {
    setShareMessage(fallbackMessage);
    if (!standalone) setBrowserHelpOpen(true);
  };

  const copyBrowserUrl = async () => {
    try {
      await navigator.clipboard.writeText(browserUrl);
      setCopyStatus('Линкът е копиран. Постави го в адресната лента на Chrome.');
    } catch {
      const field = browserLinkField.current;
      field.focus();
      field.select();
      // Some embedded browsers disable the Clipboard API but allow copying
      // the selected text from a user click.
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        // Leave the text selected for the phone's own Copy menu.
      }
      setCopyStatus(copied
        ? 'Линкът е копиран. Постави го в адресната лента на Chrome.'
        : 'Задръж върху маркирания линк, избери „Копирай“ и го постави в Chrome.');
    }
  };

  const handleShare = async () => {
    const data = { files: [pdf] };
    setShareMessage('');
    setSharing(true);
    try {
      if (navigator.share && navigator.canShare?.(data)) {
        await navigator.share(data);
      } else {
        handleShareUnavailable();
      }
    } catch (err) {
      if (err.name !== 'AbortError') handleShareUnavailable();
    } finally {
      setSharing(false);
    }
  };

  const handleEmailOpen = () => {
    setEmailError('');
    setEmailSent(false);
    setEmailOpen(true);
  };

  const sendEmail = async event => {
    event.stopPropagation();
    event.preventDefault();
    if (sendingEmail) return;
    const email = new FormData(event.currentTarget).get('recipient').trim();
    setSendingEmail(true);
    setEmailError('');
    try {
      await api.post('/api/v1/tariff/pdf/email', { ...quotePayload(quote), recipientEmail: email });
      setEmailOpen(false);
      setEmailSent(true);
    } catch {
      setEmailError('Изпращането не беше потвърдено. Провери имейл адреса и опитай отново.');
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col items-stretch sm:flex-row sm:flex-wrap gap-2">
        <Button {...download} variant="outlined" startIcon={<PictureAsPdfIcon />} sx={actionStyle}>
          Изтегли PDF
        </Button>
        <Button type="button" disabled={!pdf || sharing} onClick={handleShare} variant="outlined" startIcon={<ShareIcon />} sx={actionStyle}>
          Сподели PDF
        </Button>
        <Button type="button" onClick={handleEmailOpen} variant="outlined" startIcon={<SendIcon />} sx={actionStyle}>
          Изпрати по имейл
        </Button>
      </div>
      {!standalone && (
        <div className="space-y-2">
          <button type="button" className="min-h-[44px] text-sm underline"
            aria-expanded={browserHelpOpen} aria-controls="browser-quote-link"
            onClick={() => setBrowserHelpOpen(open => !open)}>
            Не се сваля? Отвори същата оферта в Chrome
          </button>
          <div id="browser-quote-link" hidden={!browserHelpOpen} className="rounded border border-white/30 p-3 space-y-3">
            <label htmlFor="browser-quote-url" className="block text-sm">Копирай линка и го постави в Chrome.</label>
            <input id="browser-quote-url" className="block w-full min-h-[44px] rounded bg-white px-2 text-base text-gray-900"
              readOnly ref={browserLinkField} value={browserUrl} onFocus={event => event.currentTarget.select()} />
            <Button type="button" variant="outlined" sx={actionStyle} onClick={copyBrowserUrl}>Копирай линка</Button>
            {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
          </div>
        </div>
      )}
      {standalone && downloadUrl && (
        <a href={downloadUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm underline">
          Преглед на PDF в браузъра
        </a>
      )}
      {!pdf && !error && <p role="status" className="text-sm">Подготвяме PDF офертата…</p>}
      {error && (
        <Alert severity="error" action={<Button onClick={() => setAttempt(value => value + 1)}>Опитай пак</Button>}>
          PDF офертата не се зареди.
        </Alert>
      )}
      {shareMessage && <Alert severity="info" onClose={() => setShareMessage('')}>{shareMessage}</Alert>}

      {emailSent && <Alert severity="success" onClose={() => setEmailSent(false)}>Офертата е изпратена по имейл.</Alert>}

      <Dialog open={emailOpen} onClose={() => !sendingEmail && setEmailOpen(false)} aria-labelledby="email-quote-title">
        <DialogTitle id="email-quote-title">Изпрати офертата по имейл</DialogTitle>
        <form onSubmit={sendEmail}>
          <DialogContent>
            <DialogContentText>Получателят ще получи офертата като прикачен PDF.</DialogContentText>
            <TextField name="recipient" label="Имейл на получателя" type="email" autoComplete="email"
              autoFocus required fullWidth margin="normal" disabled={sendingEmail} />
            {emailError && <Alert severity="error">{emailError}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button type="button" onClick={() => setEmailOpen(false)} disabled={sendingEmail}>Отказ</Button>
            <Button type="submit" variant="contained" disabled={sendingEmail}>
              {sendingEmail ? 'Изпращане…' : 'Изпрати'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
