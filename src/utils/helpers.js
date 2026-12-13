export const isSolarByEstateTypeApplicable = estateTypeId => estateTypeId.toString() === '4';

export const getSolarClauseId = () => 3;

export const isClauseWithCheckbox = clauseId => [6, 14, 15, 16].includes(+clauseId);

// Пожар и щети - Недвижимо имущество
export const getRealEstateFireClauseId = () => 1;

// Наводнение: За обекти до 500 метра от воден басейн — insured sum must not exceed clause 1
export const getFloodClauseId = () => 4;
