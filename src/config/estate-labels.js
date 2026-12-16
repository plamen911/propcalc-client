/**
 * Customer-facing names for the estate subtypes, keyed by their id in the API
 * (GET /api/v1/form-data/estate-subtypes/{typeId}). The API names are the insurer's
 * catalogue wording; a subtype without an entry here keeps its API name.
 */
export const estateSubtypeLabels = {
  // Апартамент
  2: { name: 'Само апартаментът' },
  3: { name: 'Апартамент и гараж' },
  // Къща
  5: { name: 'Само къщата' },
  6: { name: 'Къща и гараж' },
  7: { name: 'Къща с ограда и порта' },
  8: { name: 'Къща с гараж, ограда и порта' },
  9: { name: 'Къща с постройки\nбез гараж' },
  10: { name: 'Къща с гараж и\nдопълнителни постройки' },
  11: { name: 'Къща с гараж, ограда, порта\nи допълнителни постройки' },
  12: {
    name: 'Къща с гараж, ограда, порта,\nдопълнителни постройки и басейн',
    note: 'Без инсталации и оборудване'
  },
  // Етаж от къща
  15: { name: 'Само етажът от къщата' },
  16: { name: 'Етаж от къща и гараж' }
};

/** What to enter as the area, keyed by estate type id. */
export const estateAreaNotes = {
  1: 'Въведете застроената площ на апартамента.',
  4: 'Въведете общата застроена площ на етажите (РЗП).',
  13: 'Въведете площта на етажа, който застраховате.'
};
