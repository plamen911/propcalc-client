export const quoteFragment = '#oferta=';
export const pdfFilename = 'oferta-bonus-dom.pdf';

const estateFields = ['settlement_id', 'estate_type_id', 'estate_subtype_id', 'distance_to_water_id', 'area_sq_meters'];

/** The body of POST /api/v1/tariff/pdf and /api/v1/tariff/pdf/email. */
export const quotePayload = ({ selectedTariff, currencySymbol, promoCodeValid, promoDiscount, property }) => ({
  selectedTariff,
  currencySymbol,
  promoCodeValid,
  promoDiscount,
  estateData: Object.fromEntries(estateFields.map(field => [field, Number(property.estateData[field])]))
});

export function encodeQuote({ selectedTariff, currencySymbol, promoCodeValid, promoDiscount, property }) {
  // A quote from step 3 contains pricing and property category only.
  const snapshot = {
    selectedTariff: {
      name: selectedTariff.name,
      pricingSource: selectedTariff.pricingSource,
      tax_percent: selectedTariff.tax_percent,
      discount_percent: selectedTariff.discount_percent,
      statistics: {
        total_premium: selectedTariff.statistics.total_premium,
        discounted_premium: selectedTariff.statistics.discounted_premium,
        tax_amount: selectedTariff.statistics.tax_amount,
        total_amount: selectedTariff.statistics.total_amount
      },
      tariff_preset_clauses: (selectedTariff.tariff_preset_clauses ?? [])
        .filter(clause => Number(clause.tariff_amount) > 0)
        .map(clause => ({ tariff_amount: clause.tariff_amount, insurance_clause: { name: clause.insurance_clause.name } }))
    },
    currencySymbol, promoCodeValid, promoDiscount,
    property: {
      settlement: property.settlement, description: property.description,
      area: property.area, waterDistance: property.waterDistance, estateData: property.estateData
    }
  };
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(snapshot))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const textWithin = (value, limit) => typeof value === 'string' && value.length > 0 && value.length <= limit;
const numeric = (value, max) => (typeof value === 'number' || textWithin(value, 30))
  && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= max;

export function decodeQuote(encoded) {
  if (!encoded || encoded.length > 12000) return null;
  try {
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0)));
    const quote = JSON.parse(decoded);
    const { selectedTariff: tariff, property } = quote;
    if (!textWithin(tariff?.name, 120) || !numeric(tariff?.statistics?.total_premium, 1000000000)
      || !numeric(tariff?.tax_percent ?? 0, 100) || !numeric(tariff?.discount_percent ?? 0, 100)
      || !numeric(quote.promoDiscount ?? 0, 100) || !textWithin(quote.currencySymbol, 8)
      || !Array.isArray(tariff.tariff_preset_clauses) || tariff.tariff_preset_clauses.length > 60
      || !tariff.tariff_preset_clauses.every(clause => numeric(clause?.tariff_amount, 1000000000)
        && textWithin(clause?.insurance_clause?.name, 260))
      || !textWithin(property?.settlement, 260) || !textWithin(property?.description, 260)
      || !numeric(property?.area, 10000000) || !textWithin(property?.waterDistance, 260)
      || !estateFields.every(field => Number(property?.estateData?.[field]) > 0)) return null;
    return quote;
  } catch {
    return null;
  }
}

/** A link that opens the quote in the calculator shown at `page`, whichever folder that is. */
export const quoteUrl = (encoded, page) => new URL('./' + quoteFragment + encoded, page).href;

/** The quote in a shared „#oferta=“ link: null without one, { quote: null } for a broken one. */
export function readQuotePage() {
  if (!window.location.hash.startsWith(quoteFragment)) return null;
  return { quote: decodeQuote(window.location.hash.slice(quoteFragment.length)) };
}
