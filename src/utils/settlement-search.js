export const normalizeSettlementQuery = value => String(value ?? '')
  .trim()
  .toLocaleLowerCase('bg')
  .replace(/^(?:гр|с)\.\s*/u, '')
  .replace(/\s+/gu, ' ');
