export const isSolarByEstateTypeApplicable = estateTypeId => estateTypeId.toString() === '4';

export const getSolarClauseId = () => 3;

export const isClauseWithCheckbox = clauseId => [6, 14, 15, 16].includes(+clauseId);

// Пожар и щети - Недвижимо имущество
export const getRealEstateFireClauseId = () => 1;

// Наводнение: до 500 м (4) и над 500 м (5) от воден басейн — insured sum must not exceed clause 1
export const getFloodClauseIds = () => [4, 5];

// БУЛСТАТ in the API's id number types: the property owner is a company, not a person
export const ID_NUMBER_TYPE_COMPANY = '3';
