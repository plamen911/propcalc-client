import React, { useState, useEffect, useRef } from 'react';
import { getEstateSubtypes } from '../services/estate-subtypes-api';
import { getSettlements } from '../services/settlements-api';
import { estateAreaNotes } from '../config/estate-labels';
import { normalizeSettlementQuery } from '../utils/settlement-search';
import LoadingSpinner from './ui/LoadingSpinner.jsx';
import ErrorDisplay from './ui/ErrorDisplay.jsx';
import EstateSubtypeLabel from './ui/EstateSubtypeLabel.jsx';
import { ArrowForward } from '@mui/icons-material';
import { MenuItem, Select } from '@mui/material';

const waterDistanceLabels = { 1: 'До 500 м', 2: 'Над 500 м' };
const apartmentRoomsNote = 'Включва прилежащите мазе и таван в същата сграда като недвижимо имущество.';

const invalidInputStyle = 'border-red-600 ring-2 ring-red-300 focus:ring-red-300 focus:border-red-600';

const getAreaHint = ({ validity, min, max }) => {
  if (validity.rangeUnderflow || validity.rangeOverflow) return `Въведете площ от ${min} до ${max} кв. м.`;
  if (validity.stepMismatch) return 'Въведете площта в цели кв. м.';
  return 'Въведете площта в кв. м.';
};

const QuoteHint = ({ name, children }) => (
  <p id={`${name}-error`} role="status" className="mt-1.5 text-sm font-medium text-red-100">
    {children}
  </p>
);

const QuoteChoices = ({label, name, options, value, onChange, hint, equalColumns = false}) => (
  <fieldset>
    <legend className="mb-2 text-sm sm:text-base font-medium">{label} <span className="text-red-300">*</span></legend>
    <div className={`gap-2 ${equalColumns ? 'grid grid-cols-2' : 'flex flex-wrap'}`}>
      {options.map(option => (
        <label key={option.id} className={`cursor-pointer ${equalColumns ? 'min-w-0' : 'flex-1 min-w-[8rem]'}`}>
          <input type="radio" name={name} value={option.id} checked={String(value) === String(option.id)}
            onChange={onChange} required className="sr-only peer"
            aria-invalid={Boolean(hint)} aria-describedby={hint ? `${name}-error` : undefined} />
          <span className={`flex h-full min-h-[44px] items-center justify-center rounded-md border px-3 py-2 text-center peer-checked:bg-white peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-white ${hint ? 'border-red-300' : 'border-white/50'}`}>
            {option.name}
          </span>
        </label>
      ))}
    </div>
    {hint && <QuoteHint name={name}>{hint}</QuoteHint>}
  </fieldset>
);

const EstateDataForm = ({ formData, handleChange, nextStep, setCustomClauseAmounts }) => {
  const isApartment = Number(formData.estate_type_id) === 1;
  const [showSettlementOptions, setShowSettlementOptions] = useState(false);
  const [filteredSettlements, setFilteredSettlements] = useState([]);
  const [settlementLookup, setSettlementLookup] = useState('idle');
  const [settlementInput, setSettlementInput] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [areaHint, setAreaHint] = useState('');
  const settlementInputRef = useRef(null);
  const settlementPulse = useRef(null);
  const [estateTypes, setEstateTypes] = useState([]);
  const [estateSubtypes, setEstateSubtypes] = useState([]);
  const [distanceToWater, setDistanceToWater] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const settlementRef = useRef(null);
  const settlementRequest = useRef(null);

  useEffect(() => () => settlementRequest.current?.abort(), []);

  useEffect(() => {
    // Use the data from the global variable set by MultiStepForm
    if (window.initialFormData) {
      setEstateTypes(window.initialFormData.estate_types || []);
      setDistanceToWater(window.initialFormData.water_distances || []);
      setLoading(false);
    } else {
      // If initialFormData is not available, keep loading state true
      // This will show the loading indicator until the data is available
      setLoading(true);
      // Check again after a short delay
      const checkInterval = setInterval(() => {
        if (window.initialFormData) {
          setEstateTypes(window.initialFormData.estate_types || []);
          setDistanceToWater(window.initialFormData.water_distances || []);
          setLoading(false);
          clearInterval(checkInterval);
        }
      }, 100); // Check every 100ms

      // Clean up interval on component unmount
      return () => clearInterval(checkInterval);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setEstateSubtypes([]);
    if (formData.estate_type_id) {
      const fetchEstateSubtypes = async () => {
        try {
          setEstateSubtypes(await getEstateSubtypes(formData.estate_type_id, controller.signal));
        } catch (err) {
          if (controller.signal.aborted) return;
          console.error('Error fetching estate subtypes:', err);
          setError('Failed to load estate subtypes');
          setEstateSubtypes([]); // Ensure estateSubtypes is an array even on error
        }
      };

      fetchEstateSubtypes();
    }
    return () => controller.abort();
  }, [formData.estate_type_id]);

  const handleQuoteChange = (event) => {
    const { name, validity, value } = event.target;
    if (invalidField === name) {
      if (validity?.valid ?? Boolean(value)) setInvalidField('');
      else if (name === 'area_sq_meters') setAreaHint(getAreaHint(event.target));
    }
    handleChange(event);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const area = form.elements.namedItem('area_sq_meters');
    const invalid = [
      ['settlement_id', !formData.settlement_id],
      ['estate_type_id', !estateTypes.some(type => String(type.id) === String(formData.estate_type_id))],
      ['estate_subtype_id', !estateSubtypes.some(subtype => String(subtype.id) === String(formData.estate_subtype_id))],
      ['distance_to_water_id', !distanceToWater.some(distance => String(distance.id) === String(formData.distance_to_water_id))],
      ['area_sq_meters', !area.validity.valid]
    ].find(([, invalid]) => invalid);

    if (invalid) {
      const [name] = invalid;
      setInvalidField(name);
      if (name === 'settlement_id') {
        setShowSettlementOptions(true);
        const input = settlementInputRef.current;
        input?.focus();
        if (input?.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          settlementPulse.current?.cancel();
          settlementPulse.current = input.animate([
            { boxShadow: '0 0 0 2px #fca5a5' },
            { boxShadow: '0 0 0 7px #fecaca' },
            { boxShadow: '0 0 0 2px #fca5a5' }
          ], { duration: 450, easing: 'ease-out' });
        }
      } else {
        const field = name === 'estate_subtype_id'
          ? form.querySelector('#estate_subtype_id')
          : form.querySelector(`[name="${name}"]`);
        field?.focus({ preventScroll: true });
        (field?.closest('fieldset') ?? field)?.scrollIntoView({ block: 'center' });
      }

      if (name === 'area_sq_meters') setAreaHint(getAreaHint(area));
      return;
    }

    setCustomClauseAmounts(prevState => {
      if (prevState[1]) return prevState;
      let defaultValue = +formData.area_sq_meters * 1000;
      if (defaultValue < 100000) {
        defaultValue = 100000;
      }

      return {
        ...prevState,
        1: defaultValue
      }
    })
    const subtype = estateSubtypes.find(option => String(option.id) === String(formData.estate_subtype_id));
    const distance = distanceToWater.find(option => String(option.id) === String(formData.distance_to_water_id));
    nextStep({
      settlement: settlementInput,
      description: subtype.name.replace(/\s+/g, ' '),
      area: formData.area_sq_meters,
      waterDistance: distance.name,
      estateData: {
        settlement_id: formData.settlement_id,
        estate_type_id: formData.estate_type_id,
        estate_subtype_id: formData.estate_subtype_id,
        distance_to_water_id: formData.distance_to_water_id,
        area_sq_meters: formData.area_sq_meters
      }
    });
  };

  const handleSettlementInputChange = (e) => {
    const value = e.target.value;
    const query = normalizeSettlementQuery(value);
    setSettlementInput(value);
    settlementRequest.current?.abort();
    setFilteredSettlements([]);
    setShowSettlementOptions(false);
    if (formData.settlement_id) handleChange({ target: { name: 'settlement_id', value: '' } });

    if (!query) {
      setSettlementLookup('idle');
      return;
    }

    setSettlementLookup('loading');

    const controller = new AbortController();
    settlementRequest.current = controller;
    const fetchSettlements = async () => {
      try {
        const data = await getSettlements({ query }, controller.signal);
        setSettlementLookup(data.length ? 'found' : 'empty');
        setFilteredSettlements(data);
        setShowSettlementOptions(data.length > 0);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching settlements:', err);
        setSettlementLookup('failed');
        setFilteredSettlements([]);
        setShowSettlementOptions(false);
      }
    };

    fetchSettlements();
  };

  const handleSettlementSelect = (settlement) => {
    settlementRequest.current?.abort();
    handleChange({ target: { name: 'settlement_id', value: settlement.id } });
    setInvalidField(field => field === 'settlement_id' ? '' : field);
    setSettlementInput(`${settlement.name}, ${settlement.post_code}`);
    setShowSettlementOptions(false);
  };

  // Fetch selected settlement when settlement_id changes
  useEffect(() => {
    if (formData.settlement_id) {
      const controller = new AbortController();
      settlementRequest.current = controller;
      const fetchSelectedSettlement = async () => {
        try {
          const [data = null] = await getSettlements({ id: formData.settlement_id }, controller.signal);
          if (data) {
            setSettlementInput(`${data.name}, ${data.post_code}`);
          }
        } catch (err) {
          if (controller.signal.aborted) return;
          console.error('Error fetching selected settlement:', err);
        }
      };

      fetchSelectedSettlement();
      return () => controller.abort();
    }
  }, [formData.settlement_id]);

  // Handle click outside to dismiss settlement options
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settlementRef.current && !settlementRef.current.contains(event.target)) {
        setShowSettlementOptions(false);
      }
    };

    if (showSettlementOptions) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettlementOptions]);

  const settlementMessages = {
    idle: 'Въведете име или пощенски код.',
    loading: 'Търсим населено място…',
    found: 'Изберете населено място от списъка.',
    empty: 'Няма съвпадение. Проверете името или пощенския код.',
    failed: 'Търсенето не е достъпно в момента. Опитайте отново.'
  };
  const showSettlementError = invalidField === 'settlement_id';
  const showSettlementMessage = showSettlementError || (!invalidField && ['empty', 'failed'].includes(settlementLookup));
  const subtypeInvalid = invalidField === 'estate_subtype_id';
  const selectedSubtype = estateSubtypes.find(subtype => String(subtype.id) === String(formData.estate_subtype_id));
  const subtypeDescription = subtypeInvalid ? 'estate_subtype_id-error' : undefined;

  if (loading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <ErrorDisplay 
        error={error} 
        centered={true} 
        className="p-4 sm:p-6 min-h-[10rem] sm:h-64" 
      />
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
      <div className="space-y-4 sm:space-y-6">
        {/* Settlement autocomplete */}
        <div className="relative" ref={settlementRef}>
          <label htmlFor="settlement_input" className="block text-sm sm:text-base font-medium text-white mb-1 sm:mb-2">
            Населено място на имота <span className="text-red-300">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center pointer-events-none">
              <svg className="h-4 w-4 sm:h-5 sm:w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
              </svg>
            </div>
            <input
              type="text"
              id="settlement_input"
              ref={settlementInputRef}
              aria-describedby={showSettlementMessage ? 'settlement_id-error' : undefined}
              aria-invalid={showSettlementError}
              value={settlementInput}
              onChange={handleSettlementInputChange}
              onFocus={() => setShowSettlementOptions(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setShowSettlementOptions(false);
                }
              }}
              placeholder="Име или пощенски код"
              className={`pl-8 sm:pl-10 py-3.5 sm:py-2.5 block w-full rounded-md shadow-sm text-base text-black touch-manipulation ${
                showSettlementError ? invalidInputStyle : 'border-gray-300 focus:ring-primary focus:border-primary'
              }`}
              autoComplete="off"
              autoFocus={true}
              required
            />
            <input type="hidden" name="settlement_id" value={formData.settlement_id || ''} />
          </div>
          {showSettlementMessage && (
            <QuoteHint name="settlement_id">{settlementMessages[settlementLookup]}</QuoteHint>
          )}
          {showSettlementOptions && filteredSettlements.length > 0 && (
            <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-48 sm:max-h-60 rounded-md py-1 text-sm sm:text-base overflow-auto focus:outline-none text-black">
              {filteredSettlements.map(settlement => (
                <button
                  type="button"
                  key={settlement.id}
                  onClick={() => handleSettlementSelect(settlement)}
                  className="block w-full text-left cursor-pointer select-none relative py-4 sm:py-3 px-4 sm:pl-10 sm:pr-4 hover:bg-gray-100 active:bg-gray-200 touch-manipulation border-b border-gray-100 last:border-b-0 text-base"
                >
                  {settlement.label ?? settlement.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {estateTypes.length > 0 && (
          <QuoteChoices label="Тип имот" name="estate_type_id" options={estateTypes}
            value={formData.estate_type_id} onChange={handleQuoteChange}
            hint={invalidField === 'estate_type_id' ? 'Изберете апартамент, къща или етаж от къща.' : undefined} />
        )}

        {/* Estate subtype dropdown */}
        {+formData.estate_type_id > 0 && estateTypes.length > 0 && (
          <div>
            <label id="estate_subtype_label" htmlFor="estate_subtype_id" className="block text-sm sm:text-base font-medium text-white mb-1 sm:mb-2">
              Обект и допълнения <span className="text-red-300">*</span>
            </label>
            <div className="relative">
              <Select
                id="estate_subtype_id"
                labelId="estate_subtype_label"
                name="estate_subtype_id"
                value={selectedSubtype ? String(selectedSubtype.id) : ''}
                onChange={handleQuoteChange}
                displayEmpty
                fullWidth
                required
                error={subtypeInvalid}
                SelectDisplayProps={{ 'aria-describedby': subtypeDescription }}
                renderValue={() => (
                  <span className={`block whitespace-pre-line leading-snug ${selectedSubtype ? 'font-bold text-primary' : ''}`}>
                    <EstateSubtypeLabel subtype={selectedSubtype} placeholder="Изберете вариант" />
                  </span>
                )}
                MenuProps={{ slotProps: { paper: { sx: {
                  maxWidth: 'calc(100vw - 32px)',
                  maxHeight: 'min(440px, calc(100dvh - 64px))'
                } } } }}
                sx={{
                  backgroundColor: 'white',
                  borderRadius: '6px',
                  '& .MuiSelect-select': { padding: '12px 40px 12px 12px' }
                }}
              >
                {estateSubtypes.map(subtype => (
                  <MenuItem
                    key={subtype.id}
                    value={String(subtype.id)}
                    sx={{
                      whiteSpace: 'pre-line',
                      fontFamily: 'inherit',
                      fontWeight: 600,
                      lineHeight: 1.4,
                      py: 1.5,
                      '&.Mui-selected, &.Mui-selected:hover': {
                        color: '#8B2131',
                        backgroundColor: '#f8edf0',
                        fontWeight: 700
                      }
                    }}
                  >
                    <EstateSubtypeLabel subtype={subtype} note={isApartment ? apartmentRoomsNote : undefined} />
                  </MenuItem>
                ))}
              </Select>
            </div>
            {subtypeInvalid && <QuoteHint name="estate_subtype_id">Изберете какво да застраховаме.</QuoteHint>}
          </div>
        )}

        <QuoteChoices label="Отстояние от воден басейн" name="distance_to_water_id" equalColumns
          options={distanceToWater.map(option => ({ ...option, name: waterDistanceLabels[option.id] ?? option.name }))}
          value={formData.distance_to_water_id} onChange={handleQuoteChange}
          hint={invalidField === 'distance_to_water_id' ? 'Посочете отстоянието.' : undefined} />

        {/* Area with suffix */}
        <div>
          <label htmlFor="area_sq_meters" className="block text-sm sm:text-base font-medium text-white mb-1 sm:mb-2">
            Площ на имота <span className="sr-only">в квадратни метри</span> <span className="text-red-300">*</span>
          </label>
          <div className="mt-1 relative rounded-md shadow-sm">
            <input
              type="number"
              id="area_sq_meters"
              name="area_sq_meters"
              value={formData.area_sq_meters}
              onChange={handleQuoteChange}
              aria-invalid={invalidField === 'area_sq_meters'}
              aria-describedby={invalidField === 'area_sq_meters' ? 'estate-area-note area_sq_meters-error' : 'estate-area-note'}
              placeholder="Въведете площ"
              min="1"
              max="600"
              className={`block w-full pr-16 py-3.5 sm:py-2.5 text-base rounded-md text-black touch-manipulation ${invalidField === 'area_sq_meters' ? invalidInputStyle : 'border-gray-300 focus:ring-primary focus:border-primary'}`}
              required
            />
            <div aria-hidden="true" className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-gray-700 text-sm sm:text-base font-medium">кв. м</span>
            </div>
          </div>
          <p id="estate-area-note" className="mt-1.5 text-sm leading-snug text-white/90">
            {estateAreaNotes[formData.estate_type_id] ?? 'Въведете разгънатата застроена площ (РЗП).'}
          </p>
          {invalidField === 'area_sq_meters' && <QuoteHint name="area_sq_meters">{areaHint}</QuoteHint>}
        </div>
      </div>

      <div className="flex justify-end pt-3 sm:pt-4">
        <button
          type="submit"
          className="inline-flex items-center justify-center py-4 sm:py-3 px-6 sm:px-6 border border-transparent shadow-md text-base sm:text-base font-medium rounded-full text-primary bg-white enabled:hover:bg-white/90 enabled:active:bg-white/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-white transition-all duration-200 hover:scale-105 touch-manipulation disabled:opacity-50 w-full sm:w-auto min-h-[56px] sm:min-h-0"
        >
          ВИЖТЕ ПАКЕТИТЕ <ArrowForward className="ml-1.5 h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      </div>
    </form>
  );
};

export default EstateDataForm;
