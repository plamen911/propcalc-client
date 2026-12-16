import { useMemo } from 'react';
import BackButton from './ui/BackButton.jsx';
import ProceedButton from './ui/ProceedButton.jsx';
import TariffPreview from './ui/TariffPreview.jsx';
import { Typography } from '@mui/material';
import QuotePdfActions from './QuotePdfActions.jsx';

const TariffPreviewForm = ({
  nextStep,
  prevStep,
  selectedTariff,
  currencySymbol,
  promoCodeValid,
  promoDiscount,
  quoteProperty
}) => {
  const quote = useMemo(() => ({
    selectedTariff, currencySymbol, promoCodeValid, promoDiscount, property: quoteProperty
  }), [selectedTariff, currencySymbol, promoCodeValid, promoDiscount, quoteProperty]);

  const handleSubmit = event => {
    event.preventDefault();
    nextStep();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Typography variant="h5" gutterBottom color="white" sx={{ fontWeight: 'medium', mb: 3 }}>
        Преглед пакет
      </Typography>
      <TariffPreview
          selectedTariff={selectedTariff}
          currencySymbol={currencySymbol}
          promoCodeValid={promoCodeValid}
          promoDiscount={promoDiscount}
      />

      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <BackButton text="Към пакетите" onClick={prevStep} className="order-2 sm:order-1 py-4 sm:py-2.5 min-h-[56px] sm:min-h-0 text-base" />
        <ProceedButton
          type="submit"
          text="Към данните за полицата"
          className="order-1 sm:order-2 py-4 sm:py-2.5 min-h-[56px] sm:min-h-0 text-base"
        />
      </div>

      {selectedTariff && quoteProperty && <QuotePdfActions quote={quote} />}
    </form>
  );
};

export default TariffPreviewForm;
