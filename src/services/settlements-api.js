import api from './api';
import { normalizeSettlementQuery } from '../utils/settlement-search';

/**
 * Settlements by id, or by name / post code.
 *
 * The API names a settlement „гр. Плевен (Общ. Плевен, Обл. Плевен), 5800“. `name` is the
 * short form for display, `label` the full one, which tells apart places that share a name.
 */
export const getSettlements = async ({ id, query }, signal) => {
  const params = id ? { id } : { query: normalizeSettlementQuery(query) };
  if (!id && !params.query) return [];

  const { data } = await api.get('/api/v1/form-data/settlements', { params, signal });
  if (!Array.isArray(data)) return [];

  return data.map(({ id, name, post_code }) => ({
    id,
    name: name.split(' (')[0],
    post_code,
    label: name
  }));
};
