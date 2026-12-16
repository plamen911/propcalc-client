import api from './api';
import { estateSubtypeLabels } from '../config/estate-labels';

/** The subtypes of an estate type, under their customer-facing names. */
export const getEstateSubtypes = async (estateTypeId, signal) => {
  const { data } = await api.get(`/api/v1/form-data/estate-subtypes/${estateTypeId}`, { signal });
  if (!Array.isArray(data)) return [];

  return data.map(subtype => ({ ...subtype, ...estateSubtypeLabels[subtype.id] }));
};
