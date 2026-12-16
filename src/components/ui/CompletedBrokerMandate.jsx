import { useEffect, useState } from 'react';

export default function CompletedBrokerMandate({ pdf }) {
  const [pdfUrl, setPdfUrl] = useState('');

  useEffect(() => {
    const bytes = Uint8Array.from(atob(pdf), character => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pdf]);

  return pdfUrl ? (
    <a className="mt-4 inline-flex min-h-11 items-center rounded-full border border-primary px-5 font-semibold text-primary"
       href={pdfUrl} download="elektronen-dogovor-za-vazlagane.pdf">
      Изтегли попълнения договор (PDF)
    </a>
  ) : (
    <p className="mt-4 text-sm text-gray-700" role="status">Подготвяме попълнения договор…</p>
  );
}
