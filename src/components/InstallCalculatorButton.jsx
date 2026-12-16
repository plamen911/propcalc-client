import { useEffect, useState } from 'react';

export default function InstallCalculatorButton() {
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const offerInstall = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installed = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', offerInstall);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', offerInstall);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  if (!installPrompt) return null;

  const install = async () => {
    setInstallPrompt(null);
    await installPrompt.prompt();
  };

  return (
    <button type="button" className="mb-3 min-h-[44px] rounded-md border border-primary px-4 text-sm text-primary" onClick={install}>
      Добави на телефона
    </button>
  );
}
