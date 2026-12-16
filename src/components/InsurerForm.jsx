import React, { useState, useEffect, useRef } from 'react';
import {ArrowForward, CheckCircle, Close, LocalOffer} from '@mui/icons-material';
import EyeIcon from './ui/EyeIcon';
import BackButton from './ui/BackButton.jsx';
import ProceedButton from './ui/ProceedButton.jsx';
import {Dialog, DialogContent, DialogTitle, IconButton, Typography} from '@mui/material';
import api from '../services/api';
import { getSettlements } from '../services/settlements-api';
import { ID_NUMBER_TYPE_COMPANY } from '../utils/helpers';
import LoadingSpinner from './ui/LoadingSpinner.jsx';
import ErrorDisplay from './ui/ErrorDisplay.jsx';
import ErrorIcon from './ui/ErrorIcon.jsx';
import InfoModal from './ui/InfoModal.jsx';
import CalcStatisticsService from '../services/calc-statistics';
import { formatDescription } from '../utils/formatters';
import TariffPreview from "./ui/TariffPreview.jsx";

const AddressChoices = ({ name, title, choices, value, onChange, address, invalid }) => (
  <fieldset data-address-field={name} tabIndex={-1}
    aria-describedby={invalid && !value ? `${name}-error` : undefined}
    className="min-w-0 max-w-full scroll-mt-4 border-0 p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
    <legend className="mb-2 max-w-full p-0 text-sm font-semibold">
      {title} <span className="text-primary">*</span>
    </legend>
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:flex sm:flex-wrap">
      {choices.map(([choice, label]) => (
        <label key={choice} className="block min-w-0 cursor-pointer sm:flex-1">
          <input type="radio" name={name} value={choice} checked={value === choice}
            onChange={onChange} className="peer sr-only" aria-invalid={invalid} />
          <span className={`flex min-h-11 items-center gap-2 break-words rounded-lg border px-3 py-2 text-sm font-medium peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 ${invalid ? 'border-red-600' : 'border-gray-300'}`}>
            {value === choice && <CheckCircle aria-hidden="true" fontSize="inherit" className="shrink-0" />}
            <span className="min-w-0">{label}</span>
          </span>
        </label>
      ))}
    </div>
    {address && <p className="mt-2 break-words rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-800">{address}</p>}
    {invalid && !value && <p id={`${name}-error`} className="mt-2 text-sm font-medium text-red-800">Изберете адрес.</p>}
  </fieldset>
);

const normalizeAddress = address => address?.trim().toLocaleLowerCase('bg').replace(/\s+/g, ' ');

const InsurerForm = ({
  nextStep,
  prevStep,
  insurerData,
  setInsurerData,
  checkedItems,
  setCheckedItems,
  formData
}) => {
  const [propertyChecklistItems, setPropertyChecklistItems] = useState([]);
  const [idNumberTypeOptions, setIdNumberTypeOptions] = useState([]);
  const [nationalityOptions, setNationalityOptions] = useState([]);
  const [showSettlementOptions, setShowSettlementOptions] = useState(false);
  const [filteredSettlements, setFilteredSettlements] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [selectedSettlement, setSelectedSettlement] = useState(null);
  const [propertySettlement, setPropertySettlement] = useState(null);
  const [settlementInput, setSettlementInput] = useState('');
  const [, setPropertyOwnerSettlement] = useState(null);
  const [propertyOwnerSettlementInput, setPropertyOwnerSettlementInput] = useState('');
  const [showPropertyOwnerSettlementOptions, setShowPropertyOwnerSettlementOptions] = useState(false);
  const [filteredPropertyOwnerSettlements, setFilteredPropertyOwnerSettlements] = useState([]);
  const [errors, setErrors] = useState([]);
  const [invalidFields, setInvalidFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [tempDate, setTempDate] = useState({ year: new Date().getFullYear(), month: new Date().getMonth(), day: new Date().getDate() });
  const settlementRef = useRef(null);
  const propertyOwnerSettlementRef = useRef(null);
  const insurerSettlementSearch = useRef(null);
  const ownerSettlementSearch = useRef(null);

  useEffect(() => () => {
    insurerSettlementSearch.current?.abort();
    ownerSettlementSearch.current?.abort();
  }, []);
  const isOwner = insurerData.person_role_id === '1';
  const isOtherOwner = insurerData.person_role_id === '3';
  const isCompany = insurerData.person_role_id === 'company';
  const canFillRequest = isOwner || isOtherOwner || isCompany;
  const ownerAddressChoice = insurerData.ownerAddressSource || '';
  const isOwnerAddressSame = ownerAddressChoice === 'property';
  const canReuseOwnerAddress = isOtherOwner && ownerAddressChoice === 'other'
    && Boolean(insurerData.property_owner_settlement_id && insurerData.property_owner_permanent_address?.trim());
  const ownerAddressIsDuplicate = isOtherOwner && (isOwnerAddressSame || (
    canReuseOwnerAddress && String(insurerData.property_owner_settlement_id) === String(formData.settlement_id)
    && normalizeAddress(insurerData.property_owner_permanent_address) === normalizeAddress(insurerData.property_address)
  ));
  const insurerAddressChoice = insurerData.insurerAddressSource === 'owner' && ownerAddressIsDuplicate
    ? 'property' : insurerData.insurerAddressSource || '';
  const isInsurerAddressSameAsProperty = insurerAddressChoice === 'property';
  const isInsurerAddressSameAsOwner = insurerAddressChoice === 'owner' && canReuseOwnerAddress;
  const propertyAddressLabel = [propertySettlement?.name, insurerData.property_address?.trim()].filter(Boolean).join(', ');
  const ownerAddressLabel = [propertyOwnerSettlementInput, insurerData.property_owner_permanent_address?.trim()].filter(Boolean).join(', ');
  const insurerAddressChoices = [['property', 'Адресът на имота']];
  if (!ownerAddressIsDuplicate && (canReuseOwnerAddress || insurerAddressChoice === 'owner')) {
    insurerAddressChoices.push(['owner', 'Адресът на собственика']);
  }
  insurerAddressChoices.push(['other', 'Друг адрес']);

  // Initialize tempDate when birth_date changes
  useEffect(() => {
    if (insurerData.birth_date) {
      const date = new Date(insurerData.birth_date);
      setTempDate({
        year: date.getFullYear(),
        month: date.getMonth(),
        day: date.getDate()
      });
    }
  }, [insurerData.birth_date]);


  // Fetch form data when the component mounts
  useEffect(() => {
    const fetchFormData = async () => {
      try {
        // Fetch id number type options
        const idNumberTypeResponse = await api.get('/api/v1/form-data/id-number-type');
        const idNumberTypeData = Array.isArray(idNumberTypeResponse.data) ? idNumberTypeResponse.data : [];
        setIdNumberTypeOptions(idNumberTypeData.filter(option => String(option.id) !== ID_NUMBER_TYPE_COMPANY));

        // Fetch property checklist items
        const propertyChecklistResponse = await api.get('/api/v1/form-data/property-checklist');
        const propertyChecklistData = Array.isArray(propertyChecklistResponse.data) ? propertyChecklistResponse.data : [];
        setPropertyChecklistItems(propertyChecklistData);

        // Fetch nationality options
        try {
          const nationalityResponse = await api.get('/api/v1/form-data/nationalities');
          const nationalityData = Array.isArray(nationalityResponse.data) ? nationalityResponse.data : [];
          setNationalityOptions(nationalityData);
        } catch (nationalityErr) {
          console.error('Error fetching nationality data:', nationalityErr);
          setNationalityOptions([]);
        }

        // Initialize checkedItems with undefined values (no selection) only if they are empty
        if (Object.keys(checkedItems).length === 0) {
          const initialCheckedItems = {};
          propertyChecklistData.forEach(item => {
            initialCheckedItems[item.id] = undefined;
          });
          setCheckedItems(initialCheckedItems);
        }
      } catch (err) {
        console.error('Error fetching form data:', err);
        setErrors(['Failed to load form data']);
        setIdNumberTypeOptions([]);
        setPropertyChecklistItems([]);
        setNationalityOptions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFormData();
    // Mount-only: fetches form data once and seeds checkedItems if the parent
    // hasn't populated it. checkedItems/setCheckedItems are intentionally omitted
    // so toggling a checkbox doesn't re-trigger the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle settlement input change
  const handleSettlementInputChange = (e) => {
    const value = e.target.value;
    setSettlementInput(value);

    insurerSettlementSearch.current?.abort();
    if (insurerData.insurer_settlement_id) {
      setInsurerData(previous => ({ ...previous, insurer_settlement_id: '' }));
    }

    if (value.trim() === '') {
      setFilteredSettlements([]);
      setShowSettlementOptions(false);
      return;
    }

    // Clear the field from invalidFields when the user changes its value
    if (invalidFields.includes('insurer_settlement_id')) {
      setInvalidFields(prev => prev.filter(field => field !== 'insurer_settlement_id'));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }

    const controller = new AbortController();
    insurerSettlementSearch.current = controller;
    const fetchSettlements = async () => {
      try {
        const data = await getSettlements({ query: value }, controller.signal);
        setFilteredSettlements(data);
        setShowSettlementOptions(data.length > 0);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching settlements:', err);
        setFilteredSettlements([]);
        setShowSettlementOptions(false);
      }
    };

    fetchSettlements();
  };

  // Handle property owner settlement input change
  const handlePropertyOwnerSettlementInputChange = (e) => {
    const value = e.target.value;
    setPropertyOwnerSettlementInput(value);

    ownerSettlementSearch.current?.abort();
    if (insurerData.property_owner_settlement_id) {
      setInsurerData(previous => ({ ...previous, property_owner_settlement_id: '' }));
    }

    if (value.trim() === '') {
      setFilteredPropertyOwnerSettlements([]);
      setShowPropertyOwnerSettlementOptions(false);
      return;
    }

    // Clear the field from invalidFields when the user changes its value
    if (invalidFields.includes('property_owner_settlement_id')) {
      setInvalidFields(prev => prev.filter(field => field !== 'property_owner_settlement_id'));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }

    const controller = new AbortController();
    ownerSettlementSearch.current = controller;
    const fetchSettlements = async () => {
      try {
        const data = await getSettlements({ query: value }, controller.signal);
        setFilteredPropertyOwnerSettlements(data);
        setShowPropertyOwnerSettlementOptions(data.length > 0);
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching settlements:', err);
        setFilteredPropertyOwnerSettlements([]);
        setShowPropertyOwnerSettlementOptions(false);
      }
    };

    fetchSettlements();
  };

  // Handle settlement selection
  const handleSettlementSelect = (settlement) => {
    insurerSettlementSearch.current?.abort();
    setInsurerData(prev => ({
      ...prev,
      insurer_settlement_id: settlement.id
    }));
    setSelectedSettlement(settlement);
    setSettlementInput(`${settlement.name}`);
    setShowSettlementOptions(false);

    // Clear the field from invalidFields when the user selects a settlement
    if (invalidFields.includes('insurer_settlement_id')) {
      setInvalidFields(prev => prev.filter(field => field !== 'insurer_settlement_id'));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }
  };

  // Handle property owner settlement selection
  const handlePropertyOwnerSettlementSelect = (settlement) => {
    ownerSettlementSearch.current?.abort();
    setInsurerData(prev => ({
      ...prev,
      property_owner_settlement_id: settlement.id
    }));
    setPropertyOwnerSettlement(settlement);
    setPropertyOwnerSettlementInput(`${settlement.name}`);
    setShowPropertyOwnerSettlementOptions(false);

    // Clear the field from invalidFields when the user selects a settlement
    if (invalidFields.includes('property_owner_settlement_id')) {
      setInvalidFields(prev => prev.filter(field => field !== 'property_owner_settlement_id'));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }
  };

  // Fetch selected settlement when insurer_settlement_id changes
  useEffect(() => {
    if (!insurerData.insurer_settlement_id) return;
    const controller = new AbortController();
    const fetchSelectedSettlement = async (settlementId) => {
      try {
        const [data = null] = await getSettlements({ id: settlementId }, controller.signal);
        setSelectedSettlement(data);
        if (data) {
          setSettlementInput(`${data.name}, ${data.post_code}`);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching selected settlement:', err);
        setSelectedSettlement(null);
      }
    };

    fetchSelectedSettlement(insurerData.insurer_settlement_id);
    return () => controller.abort();
  }, [insurerData.insurer_settlement_id]);

  // Fetch selected property owner settlement when property_owner_settlement_id changes
  useEffect(() => {
    if (!insurerData.property_owner_settlement_id) return;
    const controller = new AbortController();
    const fetchSelectedPropertyOwnerSettlement = async (settlementId) => {
      try {
        const [data = null] = await getSettlements({ id: settlementId }, controller.signal);
        setPropertyOwnerSettlement(data);
        if (data) {
          setPropertyOwnerSettlementInput(`${data.name}, ${data.post_code}`);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Error fetching selected property owner settlement:', err);
        setPropertyOwnerSettlement(null);
      }
    };

    fetchSelectedPropertyOwnerSettlement(insurerData.property_owner_settlement_id);
    return () => controller.abort();
  }, [insurerData.property_owner_settlement_id]);

  // Fetch property settlement when formData.settlement_id changes
  useEffect(() => {
    const fetchPropertySettlement = async (settlementId) => {
      try {
        const [data = null] = await getSettlements({ id: settlementId });
        setPropertySettlement(data);
      } catch (err) {
        console.error('Error fetching property settlement:', err);
        setPropertySettlement(null);
      }
    };

    if (formData && formData.settlement_id) {
      fetchPropertySettlement(formData.settlement_id);
    } else {
      setPropertySettlement(null);
    }
  }, [formData]);

  // Handle click outside to dismiss settlement options
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settlementRef.current && !settlementRef.current.contains(event.target)) {
        setShowSettlementOptions(false);
      }
      if (propertyOwnerSettlementRef.current && !propertyOwnerSettlementRef.current.contains(event.target)) {
        setShowPropertyOwnerSettlementOptions(false);
      }
    };

    if (showSettlementOptions || showPropertyOwnerSettlementOptions) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettlementOptions, showPropertyOwnerSettlementOptions]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setInsurerData(previous => ({ ...previous, [name]: value }));

    // Clear the field from invalidFields when the user changes its value
    if (invalidFields.includes(name)) {
      setInvalidFields(prev => prev.filter(field => field !== name));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }

    // Also clear property owner settlement field if it's being changed
    if (name === 'property_owner_settlement_id' && invalidFields.includes('property_owner_settlement_id')) {
      setInvalidFields(prev => prev.filter(field => field !== 'property_owner_settlement_id'));
      if (invalidFields.length === 1) {
        setErrors([]); // Clear error messages if this was the last invalid field
      }
    }
  };

  // Handle opening the date picker dialog
  const handleOpenDatePicker = (fieldName = 'birth_date') => {
    // Initialize tempDate with current date value or today's date minus 18 years
    if (insurerData[fieldName]) {
      const date = new Date(insurerData[fieldName]);
      setTempDate({
        year: date.getFullYear(),
        month: date.getMonth(),
        day: date.getDate(),
        fieldName: fieldName // Store which field is being edited
      });
    } else {
      const today = new Date();
      setTempDate({
        year: today.getFullYear() - 18,
        month: today.getMonth(),
        day: today.getDate(),
        fieldName: fieldName // Store which field is being edited
      });
    }
    setDatePickerOpen(true);
  };

  // Handle closing the date picker dialog
  const handleCloseDatePicker = () => {
    setDatePickerOpen(false);
  };

  // Handle selecting a date in the date picker
  const handleDateSelect = () => {
    const { year, month, day, fieldName = 'birth_date' } = tempDate;
    const newDate = new Date(year, month, day);
    const formattedDate = newDate.toISOString().split('T')[0]; // Format as YYYY-MM-DD

    // Update insurerData with the new date for the correct field
    handleChange({ target: { name: fieldName, value: formattedDate } });

    // Close the dialog
    setDatePickerOpen(false);
  };

  // Handle changing the year, month, or day in the date picker
  const handleDateChange = (type, value) => {
    setTempDate(prev => ({
      ...prev,
      [type]: value
    }));
  };

  const handleChecklistChange = (id, value) => {
    setCheckedItems(prev => ({
      ...prev,
      [id]: value
    }));
  };


  const areAllItemsChecked = () => {
    return propertyChecklistItems.length > 0 && 
      propertyChecklistItems.every(item => checkedItems[item.id] === true || checkedItems[item.id] === false);
  };

  // Validate that full_name contains at least two Cyrillic names
  const validateFullName = (name) => {
    // Check if the name contains at least two words with Cyrillic characters
    const cyrillicRegex = /^[\u0400-\u04FF\s]+$/; // Cyrillic characters and spaces
    if (!cyrillicRegex.test(name)) {
      return false;
    }

    // Check if there are at least two words (names)
    const names = name.trim().split(/\s+/);
    return names.length >= 2;
  };

  // Validate Bulgarian Personal Identification Number (ЕГН)
  const validateEGN = (egn) => {
    if (!/^\d{10}$/.test(egn)) {
      return false;
    }

    // Extract date components
    const year = parseInt(egn.substring(0, 2));
    let month = parseInt(egn.substring(2, 4));
    const day = parseInt(egn.substring(4, 6));

    // Adjust month and determine century
    let fullYear;
    if (month > 40) {
      fullYear = 2000 + year;
      month -= 40;
    } else if (month > 20) {
      fullYear = 1800 + year;
      month -= 20;
    } else {
      fullYear = 1900 + year;
    }

    // Check if date is valid
    try {
      const date = new Date(fullYear, month - 1, day);
      if (date.getFullYear() !== fullYear || date.getMonth() !== month - 1 || date.getDate() !== day) {
        return false;
      }
    } catch (e) {
      return false;
    }

    // Check checksum
    const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6];
    let sum = 0;

    for (let i = 0; i < 9; i++) {
      sum += parseInt(egn[i]) * weights[i];
    }

    const checksum = sum % 11 % 10;
    return checksum === parseInt(egn[9]);
  };

  // Validate Foreigner's Personal Identification Number (ЛНЧ)
  const validateLNCh = (lnch) => {
    return /^\d{10}$/.test(lnch);
  };

  // Address validation is currently disabled (always passes). It previously
  // restricted input to Cyrillic/Latin I,V,X letters, digits, common
  // punctuation, and the symbols № ( ) /. Re-add a regex test here to enforce.
  const validatePermanentAddress = () => {
    return true;
  };

  // Validate if user is at least 18 years old
  const validateAge = (birthDate) => {
    if (!birthDate) return false;

    const today = new Date();
    const birth = new Date(birthDate);

    // Calculate age
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    // Adjust age if birthday hasn't occurred yet this year
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }

    return age >= 18;
  };

  const validateForm = (insurerData, form) => {
    const newInvalidFields = [];
    const errorMessages = [];

    // Field labels mapping
    const fieldLabels = {
      'person_role_id': 'Чий е имотът',
      'full_name': 'Имена по документи за самоличност',
      'id_number_type_id': 'Тип на документ за самоличност',
      'id_number': 'Номер на документ за самоличност',
      'birth_date': 'Дата на раждане',
      'insurer_nationality_id': 'Националност',
      'gender': 'Пол',
      'insurer_settlement_id': 'Населено място',
      'permanent_address': 'Постоянен адрес',
      'phone': 'Телефон',
      'email': 'Имейл',
      'property_owner_name': 'Имена на собственика по документи за самоличност',
      'property_owner_id_number_type_id': 'Тип на документ за самоличност на собственика',
      'property_owner_id_number': 'ЕГН/ЛНЧ/БУЛСТАТ',
      'property_owner_birth_date': 'Дата на раждане на собственика',
      'property_owner_nationality_id': 'Националност на собственика',
      'property_owner_gender': 'Пол на собственика',
      'property_owner_settlement_id': 'Населено място на собственика',
      'property_owner_permanent_address': 'Постоянен адрес на собственика',
      'property_address': 'Точен адрес на имота',
      'property_additional_info': 'Допълнителни пояснения'
    };

    // Validate person_role_id
    if (!insurerData.person_role_id) {
      newInvalidFields.push('person_role_id');
      errorMessages.push(`Моля, изберете ${fieldLabels['person_role_id'].toLowerCase()}`);
    }

    // Validate full_name
    if (!insurerData.full_name.trim()) {
      newInvalidFields.push('full_name');
      errorMessages.push(`Моля, въведете ${fieldLabels['full_name'].toLowerCase()}`);
    } else if (!validateFullName(insurerData.full_name)) {
      newInvalidFields.push('full_name');
      errorMessages.push(`Полето "${fieldLabels['full_name']}" трябва да съдържа две или повече имена на кирилица.`);
    }

    // Validate id_number_type_id
    if (!insurerData.id_number_type_id) {
      newInvalidFields.push('id_number_type_id');
      errorMessages.push(`Моля, изберете ${fieldLabels['id_number_type_id'].toLowerCase()}`);
    }

    // Validate id_number based on type
    if (!insurerData.id_number.trim()) {
      newInvalidFields.push('id_number');
      errorMessages.push(`Моля, въведете ${fieldLabels['id_number'].toLowerCase()}`);
    } else if (insurerData.id_number_type_id === '1' && !validateEGN(insurerData.id_number)) {
      // Check if id_number_type_id is ЕГН (assuming id 1 is for ЕГН)
      newInvalidFields.push('id_number');
      errorMessages.push(`Невалиден номер на ЕГН в полето "${fieldLabels['id_number']}".`);
    } else if (insurerData.id_number_type_id === '2' && !validateLNCh(insurerData.id_number)) {
      // For ЛНЧ, validate that it contains 10 digits
      newInvalidFields.push('id_number');
      errorMessages.push(`Полето "ЛНЧ" трябва да съдържа 10 цифри.`);
    }

    // Check if id_number_type_id is ЛНЧ (id 2) or Паспорт № (id 3)
    if (insurerData.id_number_type_id === '2' || insurerData.id_number_type_id === '3') {
      // Validate birth date
      if (!insurerData.birth_date) {
        newInvalidFields.push('birth_date');
        errorMessages.push(`Моля, въведете ${fieldLabels['birth_date'].toLowerCase()}`);
      } else if (!validateAge(insurerData.birth_date)) {
        // Validate age (must be at least 18 years old)
        newInvalidFields.push('birth_date');
        errorMessages.push(`Застраховащият трябва да е на възраст над 18 години в полето "${fieldLabels['birth_date']}".`);
      }

      // Validate nationality
      if (!insurerData.insurer_nationality_id) {
        newInvalidFields.push('insurer_nationality_id');
        errorMessages.push(`Моля, изберете ${fieldLabels['insurer_nationality_id'].toLowerCase()}`);
      }

      // Validate gender
      if (!insurerData.gender) {
        newInvalidFields.push('gender');
        errorMessages.push(`Моля, изберете ${fieldLabels['gender'].toLowerCase()}`);
      }
    }

    // Validate other fields
    if (!insurerAddressChoice || (insurerAddressChoice === 'owner' && !isInsurerAddressSameAsOwner)) {
      newInvalidFields.push('insurerAddressSource');
      errorMessages.push(insurerAddressChoice ? 'Попълнете адреса на собственика, за да го използвате и за вас.' : 'Изберете кой е вашият постоянен адрес.');
    } else if (!insurerData.insurer_settlement_id) {
      newInvalidFields.push('insurer_settlement_id');
      errorMessages.push(`Моля, изберете ${fieldLabels['insurer_settlement_id'].toLowerCase()}`);
    }

    if (insurerAddressChoice && !insurerData.permanent_address.trim()) {
      newInvalidFields.push('permanent_address');
      errorMessages.push(`Моля, въведете ${fieldLabels['permanent_address'].toLowerCase()}`);
    } else if (insurerAddressChoice && !validatePermanentAddress(insurerData.permanent_address)) {
      newInvalidFields.push('permanent_address');
      errorMessages.push(`Позволени символи за полето "${fieldLabels['permanent_address']}" - букви на кирилица, букви I, V, X на латиница, цифри от 0 до 9, препинателни знаци – точка, двуеточие, точка и запетая, кавички и символи - № ( ) /.`);
    }

    if (!insurerData.phone.trim()) {
      newInvalidFields.push('phone');
      errorMessages.push(`Моля, въведете ${fieldLabels['phone'].toLowerCase()}`);
    }

    if (!insurerData.email.trim() || !insurerData.email.includes('@')) {
      newInvalidFields.push('email');
      errorMessages.push(`Моля, въведете валиден ${fieldLabels['email'].toLowerCase()} адрес`);
    }

    if (!isCompany) {
      // Validate property owner name
      if (!insurerData.property_owner_name?.trim()) {
        newInvalidFields.push('property_owner_name');
        errorMessages.push(`Моля, въведете ${fieldLabels['property_owner_name'].toLowerCase()}`);
      } else if (!validateFullName(insurerData.property_owner_name)) {
        newInvalidFields.push('property_owner_name');
        errorMessages.push(`Полето "${fieldLabels['property_owner_name']}" трябва да съдържа две или повече имена на кирилица.`);
      }

      // Validate property owner ID number type
      if (!insurerData.property_owner_id_number_type_id) {
        newInvalidFields.push('property_owner_id_number_type_id');
        errorMessages.push(`Моля, изберете ${fieldLabels['property_owner_id_number_type_id'].toLowerCase()}`);
      }

      // Validate property owner ID number based on type
      if (!insurerData.property_owner_id_number?.trim()) {
        newInvalidFields.push('property_owner_id_number');
        errorMessages.push(`Моля, въведете ${fieldLabels['property_owner_id_number'].toLowerCase()}`);
      } else if (insurerData.property_owner_id_number_type_id === '1' && !validateEGN(insurerData.property_owner_id_number)) {
        // Check if property_owner_id_number_type_id is ЕГН (assuming id 1 is for ЕГН)
        newInvalidFields.push('property_owner_id_number');
        errorMessages.push(`Невалиден номер на ЕГН в полето "${fieldLabels['property_owner_id_number']}".`);
      } else if (insurerData.property_owner_id_number_type_id === '2' && !validateLNCh(insurerData.property_owner_id_number)) {
        // For ЛНЧ, validate that it contains 10 digits
        newInvalidFields.push('property_owner_id_number');
        errorMessages.push(`Полето "ЛНЧ" трябва да съдържа 10 цифри.`);
      }

      // Check if property_owner_id_number_type_id is ЛНЧ (id 2) or Паспорт № (id 3)
      if (insurerData.property_owner_id_number_type_id === '2' || insurerData.property_owner_id_number_type_id === '3') {
        // Validate property owner birth date
        if (!insurerData.property_owner_birth_date) {
          newInvalidFields.push('property_owner_birth_date');
          errorMessages.push(`Моля, въведете ${fieldLabels['property_owner_birth_date'].toLowerCase()}`);
        } else if (!validateAge(insurerData.property_owner_birth_date)) {
          // Validate age (must be at least 18 years old)
          newInvalidFields.push('property_owner_birth_date');
          errorMessages.push(`Собственикът трябва да е на възраст над 18 години в полето "${fieldLabels['property_owner_birth_date']}".`);
        }

        // Validate property owner nationality
        if (!insurerData.property_owner_nationality_id) {
          newInvalidFields.push('property_owner_nationality_id');
          errorMessages.push(`Моля, изберете ${fieldLabels['property_owner_nationality_id'].toLowerCase()}`);
        }

        // Validate property owner gender
        if (!insurerData.property_owner_gender) {
          newInvalidFields.push('property_owner_gender');
          errorMessages.push(`Моля, изберете ${fieldLabels['property_owner_gender'].toLowerCase()}`);
        }
      }
    }

    // Validate property address
    if (!insurerData.property_address?.trim()) {
      newInvalidFields.push('property_address');
      errorMessages.push(`Моля, въведете ${fieldLabels['property_address'].toLowerCase()}`);
    } else if (!validatePermanentAddress(insurerData.property_address)) {
      newInvalidFields.push('property_address');
      errorMessages.push(`Позволени символи за полето "${fieldLabels['property_address']}" - букви на кирилица, букви I, V, X на латиница, цифри от 0 до 9, препинателни знаци – точка, двуеточие, точка и запетая, кавички и символи - № ( ) /.`);
    }

    if (isCompany) {
      if (!insurerData.company_name?.trim()) {
        newInvalidFields.push('company_name');
        errorMessages.push('Въведете наименование на фирмата.');
      }
      if (!/^\d{9}(?:\d{4})?$/.test(insurerData.company_identifier?.trim() || '')) {
        newInvalidFields.push('company_identifier');
        errorMessages.push('Въведете ЕИК / БУЛСТАТ от 9 или 13 цифри.');
      }
      if (!insurerData.company_address?.trim()) {
        newInvalidFields.push('company_address');
        errorMessages.push('Въведете адреса на управление.');
      }
    } else {
      if (isOtherOwner && !ownerAddressChoice) {
        newInvalidFields.push('ownerAddressSource');
        errorMessages.push('Изберете кой е постоянният адрес на собственика.');
      } else if (!insurerData.property_owner_settlement_id) {
        newInvalidFields.push('property_owner_settlement_id');
        errorMessages.push(`Моля, изберете ${fieldLabels['property_owner_settlement_id'].toLowerCase()}`);
      }

      // Validate property owner permanent address
      if ((!isOtherOwner || ownerAddressChoice) && !insurerData.property_owner_permanent_address?.trim()) {
        newInvalidFields.push('property_owner_permanent_address');
        errorMessages.push(`Моля, въведете ${fieldLabels['property_owner_permanent_address'].toLowerCase()}`);
      } else if ((!isOtherOwner || ownerAddressChoice) && !validatePermanentAddress(insurerData.property_owner_permanent_address)) {
        newInvalidFields.push('property_owner_permanent_address');
        errorMessages.push(`Позволени символи за полето "${fieldLabels['property_owner_permanent_address']}" - букви на кирилица, букви I, V, X на латиница, цифри от 0 до 9, препинателни знаци – точка, двуеточие, точка и запетая, кавички и символи - № ( ) /.`);
      }
    }

    // Update state with invalid fields and error messages
    setInvalidFields(newInvalidFields);
    setErrors(errorMessages);

    const firstInvalidAddress = Array.from(form.querySelectorAll('[data-address-field]'))
      .find(field => newInvalidFields.includes(field.dataset.addressField));
    if (firstInvalidAddress) {
      firstInvalidAddress.focus({ preventScroll: true });
      firstInvalidAddress.scrollIntoView({ block: 'center' });
    }

    return newInvalidFields.length === 0;
  };

  // Helper function to check if a field is invalid
  const isFieldInvalid = (fieldName) => {
    return invalidFields.includes(fieldName);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canFillRequest || !areAllItemsChecked()) return;

    const data = { ...insurerData };
    if (isOtherOwner && isOwnerAddressSame) {
      data.property_owner_settlement_id = formData.settlement_id;
      data.property_owner_permanent_address = data.property_address;
    }
    if (isInsurerAddressSameAsProperty) {
      data.insurer_settlement_id = formData.settlement_id;
      data.permanent_address = data.property_address;
    } else if (isInsurerAddressSameAsOwner) {
      data.insurer_settlement_id = data.property_owner_settlement_id;
      data.permanent_address = data.property_owner_permanent_address || '';
    }

    if (isOwner) {
      Object.assign(data, {
        property_owner_name: data.full_name,
        property_owner_id_number: data.id_number,
        property_owner_id_number_type_id: data.id_number_type_id,
        property_owner_birth_date: data.birth_date,
        property_owner_nationality_id: data.insurer_nationality_id,
        property_owner_gender: data.gender,
        property_owner_settlement_id: data.insurer_settlement_id,
        property_owner_permanent_address: data.permanent_address
      });
    }

    if (!validateForm(data, e.currentTarget)) return;
    if (isCompany) {
      // The API takes a company owner in the owner fields, marked by its identifier type.
      Object.assign(data, {
        person_role_id: '3',
        property_owner_name: data.company_name.trim(),
        property_owner_id_number: data.company_identifier.trim(),
        property_owner_id_number_type_id: ID_NUMBER_TYPE_COMPANY,
        property_owner_birth_date: null,
        property_owner_nationality_id: null,
        property_owner_gender: null,
        property_owner_settlement_id: null,
        property_owner_permanent_address: data.company_address.trim()
      });
    }
    nextStep(data);
  };

  // Display loading indicator
  if (loading) {
    return <LoadingSpinner />;
  }

  // Generate arrays for years, months, and days
  const generateYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    // Always limit years to current year - 18 to ensure users are at least 18 years old
    const endYear = currentYear - 18;
    for (let i = currentYear - 100; i <= endYear; i++) {
      years.push(i);
    }
    return years;
  };

  const generateMonths = () => {
    return [
      { value: 0, label: 'Януари' },
      { value: 1, label: 'Февруари' },
      { value: 2, label: 'Март' },
      { value: 3, label: 'Април' },
      { value: 4, label: 'Май' },
      { value: 5, label: 'Юни' },
      { value: 6, label: 'Юли' },
      { value: 7, label: 'Август' },
      { value: 8, label: 'Септември' },
      { value: 9, label: 'Октомври' },
      { value: 10, label: 'Ноември' },
      { value: 11, label: 'Декември' }
    ];
  };

  const generateDays = () => {
    const { year, month } = tempDate;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const years = generateYears();
  const months = generateMonths();
  const days = generateDays();

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Typography variant="h5" gutterBottom color="white" sx={{ fontWeight: 'medium', mb: 3 }}>
        Данни за полицата
      </Typography>
      {/* Date Picker Dialog */}
      <Dialog
        open={datePickerOpen}
        onClose={handleCloseDatePicker}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          style: {
            backgroundColor: '#1a1a1a',
            color: 'white',
            borderRadius: '0.75rem',
            padding: '0',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)'
          }
        }}
      >
        <DialogTitle 
          style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            padding: '1rem 1.5rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
          }}
        >
          <span className="text-lg font-medium">Изберете дата на раждане</span>
          <IconButton 
            onClick={handleCloseDatePicker} 
            style={{ 
              color: 'white',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              padding: '0.5rem',
              marginRight: '-0.5rem'
            }}
            size="small"
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent style={{ padding: '1.5rem' }}>
          <div className="space-y-6">
            {/* Year Selector */}
            <div>
              <label htmlFor="year-select" className="block text-sm font-medium text-white mb-1">
                Година <span className="text-red-300">*</span>
              </label>
              <div className="relative">
                <select
                  id="year-select"
                  value={tempDate.year}
                  onChange={(e) => handleDateChange('year', parseInt(e.target.value))}
                  className="appearance-none block w-full pl-3 pr-10 py-3.5 sm:py-2 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-md text-black touch-manipulation"
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Month Selector */}
            <div>
              <label htmlFor="month-select" className="block text-sm font-medium text-white mb-1">
                Месец <span className="text-red-300">*</span>
              </label>
              <div className="relative">
                <select
                  id="month-select"
                  value={tempDate.month}
                  onChange={(e) => handleDateChange('month', parseInt(e.target.value))}
                  className="appearance-none block w-full pl-3 pr-10 py-3.5 sm:py-2 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-md text-black touch-manipulation"
                >
                  {months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Day Selector */}
            <div>
              <label htmlFor="day-select" className="block text-sm font-medium text-white mb-1">
                Ден <span className="text-red-300">*</span>
              </label>
              <div className="relative">
                <select
                  id="day-select"
                  value={tempDate.day}
                  onChange={(e) => handleDateChange('day', parseInt(e.target.value))}
                  className="appearance-none block w-full pl-3 pr-10 py-3.5 sm:py-2 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-md text-black touch-manipulation"
                >
                  {days.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Confirm Button */}
            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={handleDateSelect}
                className="inline-flex items-center justify-center py-3.5 sm:py-2.5 px-6 sm:px-5 border border-transparent shadow-sm text-base sm:text-sm font-medium rounded-full text-white bg-[#6b1021] hover:bg-[#5a0d1c] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#6b1021] transition-all duration-200 hover:scale-105 touch-manipulation min-h-[52px] sm:min-h-0"
              >
                Потвърди <ArrowForward className="ml-1.5" fontSize="small" />
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <fieldset className="rounded-xl border border-white/30 p-4 sm:p-5">
        <legend className="px-2 text-lg font-semibold">Чий е имотът?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ['1', 'Мой имот'],
            ['3', 'Имот на друг човек'],
            ['company', 'Имот на фирма']
          ].map(([value, label]) => (
            <label key={value} className="cursor-pointer">
              <input type="radio" name="person_role_id" value={value}
                checked={insurerData.person_role_id === value}
                onChange={() => {
                  setErrors([]);
                  setInvalidFields([]);
                  setInsurerData(previous => ({
                    ...previous,
                    person_role_id: value,
                    ...(value !== '3' && previous.insurerAddressSource === 'owner' ? { insurerAddressSource: '' } : {})
                  }));
                }}
                className="peer sr-only" />
              <span className="flex min-h-[44px] items-center justify-center rounded-lg border border-white/50 px-3 py-2 text-center font-medium peer-checked:bg-white peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-white">
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {!insurerData.person_role_id && <p className="text-sm">Изберете вариант, за да видите кои данни са нужни.</p>}
      {canFillRequest && <>
      <section className="rounded-xl bg-white p-4 text-gray-900 sm:p-5">
        <h3 className="text-lg font-semibold">Данни за имота</h3>
        <p className="mt-1 text-sm text-gray-700">
          {propertySettlement && `${propertySettlement.name}, ${propertySettlement.post_code}`}
        </p>

        <div className="relative mt-3">
          <label htmlFor="property_address" className="mb-1 block text-sm font-medium">
            Точен адрес на имота <span className="text-primary">*</span>
          </label>
          <input
            type="text"
            id="property_address" data-address-field="property_address"
            name="property_address"
            value={insurerData.property_address || ''}
            onChange={handleChange}
            placeholder="Улица, номер, вход, етаж, апартамент"
            required
            className={`block min-h-11 w-full rounded-md text-base focus:border-primary focus:ring-primary ${isFieldInvalid('property_address') ? 'border-error' : 'border-gray-300'}`}
          />
        </div>

        <details className="mt-2 text-sm" open={insurerData.property_additional_info ? true : undefined}>
          <summary className="min-h-11 cursor-pointer py-3 font-medium text-primary">Допълнителни пояснения</summary>
          <input
            type="text"
            aria-label="Допълнителни пояснения"
            name="property_additional_info"
            value={insurerData.property_additional_info || ''}
            onChange={handleChange}
            className="block min-h-11 w-full rounded-md border-gray-300 text-base focus:border-primary focus:ring-primary"
          />
        </details>
      </section>

      {propertyChecklistItems.length > 0 && (
        <section className="rounded-xl bg-white p-4 text-gray-900 sm:p-5">
          <h3 className="text-lg font-semibold">За сградата</h3>
          <div className="mt-1 divide-y divide-gray-200">
            {propertyChecklistItems.map(item => (
              <div key={item.id} role="group" aria-labelledby={`building-question-${item.id}`}
                className="grid gap-2 py-3 last:pb-0 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4">
                <div className="flex items-center text-sm font-medium sm:text-base">
                  <span id={`building-question-${item.id}`}>{item.name}</span>
                  {item.description && (
                    <InfoModal title={item.name} content={formatDescription(item.description)}
                      icon={<EyeIcon className="h-4 w-4 text-primary"/>} />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:w-40">
                  {[[true, 'Да'], [false, 'Не']].map(([value, label]) => {
                    const chosen = checkedItems[item.id] === value;
                    return (
                      <label key={label} className="cursor-pointer">
                        <input type="radio" name={`building-${item.id}`} value={label}
                          checked={chosen} onChange={() => handleChecklistChange(item.id, value)}
                          className="peer sr-only" />
                        <span className="relative flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2">
                          {chosen && <CheckCircle aria-hidden="true" fontSize="inherit" className="absolute left-2" />}
                          {label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {isCompany && (
        <section className="rounded-xl bg-white p-4 text-gray-900 sm:p-5">
          <h3 className="text-lg font-semibold">Данни за фирмата собственик</h3>
          <div className="mt-3 space-y-3">
            {[
              ['company_name', 'Наименование на фирмата', ''],
              ['company_identifier', 'ЕИК / БУЛСТАТ', ''],
              ['company_address', 'Адрес на управление', 'Населено място, улица и номер']
            ].map(([name, label, placeholder]) => (
              <div key={name}>
                <label htmlFor={name} className="mb-1 block text-sm font-medium">
                  {label} <span className="text-primary">*</span>
                </label>
                <input type="text" id={name} name={name} value={insurerData[name] || ''} onChange={handleChange}
                  placeholder={placeholder} required aria-invalid={isFieldInvalid(name)}
                  inputMode={name === 'company_identifier' ? 'numeric' : undefined}
                  className={`block min-h-11 w-full rounded-md text-base focus:border-primary focus:ring-primary ${isFieldInvalid(name) ? 'border-error' : 'border-gray-300'}`} />
              </div>
            ))}
          </div>
        </section>
      )}

      {isOtherOwner && (
      <div className="rounded-xl bg-white p-4 text-gray-900 sm:p-5">
        <h3 className="text-lg font-semibold mb-3">
          Данни за собственика
        </h3>

        <div className="space-y-4">
          {/* Property Owner Name */}
          <div>
            <label htmlFor="property_owner_name" className="block text-sm font-medium mb-1">
              Имена <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                id="property_owner_name"
                name="property_owner_name"
                value={insurerData.property_owner_name || ''}
                onChange={handleChange}
                placeholder="Имена по лична карта"
                required
                className={`block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('property_owner_name') ? 'border-error' : 'border-gray-300'}`}
              />
              {isFieldInvalid('property_owner_name') && <ErrorIcon />}
            </div>
          </div>

           {/* Property Owner ID Number */}
           <div>
            <label htmlFor="property_owner_id_number_type_id" className="block text-sm font-medium mb-1">
              ЕГН / ЛНЧ <span className="text-primary">*</span>
            </label>
            <div className="flex items-center mt-1">
              <div className="relative w-1/3">
                <select
                  id="property_owner_id_number_type_id"
                  name="property_owner_id_number_type_id"
                  value={insurerData.property_owner_id_number_type_id || ''}
                  onChange={handleChange}
                  className={`appearance-none block w-full pl-3 pr-10 min-h-11 py-2.5 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-l-md rounded-r-none text-black touch-manipulation`}
                  required
                >
                  {idNumberTypeOptions.map(option => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                {isFieldInvalid('property_owner_id_number_type_id') && <ErrorIcon paddingRight="pr-10" />}
              </div>
              <div className="relative w-2/3">
                <input
                  type="text"
                  id="property_owner_id_number"
                  aria-label="Номер на собственика"
                  inputMode="numeric"
                  name="property_owner_id_number"
                  value={insurerData.property_owner_id_number || ''}
                  onChange={handleChange}
                  required
                  className={`pl-3 block w-full rounded-r-md border-l-0 shadow-sm focus:ring-primary focus:border-primary focus:z-10 min-h-11 py-2.5 text-base text-black ${isFieldInvalid('property_owner_id_number') ? 'border-error' : 'border-gray-300'}`}
                />
                {isFieldInvalid('property_owner_id_number') && <ErrorIcon />}
              </div>
            </div>
          </div>

          {/* Additional fields for property owner when ЛНЧ (id = 2) or Паспорт № (id = 3) */}
          {(insurerData.property_owner_id_number_type_id === '2' || insurerData.property_owner_id_number_type_id === '3') && (
            <>
              {/* Property Owner Birth Date */}
              <div>
                <label htmlFor="property_owner_birth_date" className="block text-sm font-medium mb-1">
                  Дата на раждане <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    id="property_owner_birth_date"
                    name="property_owner_birth_date"
                    value={insurerData.property_owner_birth_date ? new Date(insurerData.property_owner_birth_date).toLocaleDateString('bg-BG') : ''}
                    onClick={() => handleOpenDatePicker('property_owner_birth_date')}
                    readOnly
                    placeholder="Изберете дата"
                    required
                    className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black cursor-pointer ${isFieldInvalid('property_owner_birth_date') ? 'border-red-500' : 'border-gray-300'}`}
                  />
                  {isFieldInvalid('property_owner_birth_date') && (
                    <ErrorIcon />
                  )}
                </div>
              </div>

              {/* Property Owner Nationality */}
              <div>
                <label htmlFor="property_owner_nationality_id" className="block text-sm font-medium mb-1">
                  Националност <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <select
                    id="property_owner_nationality_id"
                    name="property_owner_nationality_id"
                    value={insurerData.property_owner_nationality_id || ''}
                    onChange={handleChange}
                    className={`appearance-none mt-1 block w-full pl-3 pr-10 min-h-11 py-2.5 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-md text-black touch-manipulation`}
                    required
                  >
                    <option value="">Изберете националност</option>
                    {nationalityOptions.map(option => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                  {isFieldInvalid('property_owner_nationality_id') && <ErrorIcon paddingRight="pr-10" />}
                </div>
              </div>

              {/* Property Owner Gender */}
              <div>
                <div className={`flex items-center space-x-4 ${isFieldInvalid('property_owner_gender') ? 'p-2 border border-red-500 rounded-md' : ''}`}>
                  <label className="text-sm font-medium">
                    Пол <span className="text-primary">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleChange({ target: { name: 'property_owner_gender', value: 'male' } })}
                    className={`px-5 py-3 sm:px-4 sm:py-2 rounded-md border ${
                      insurerData.property_owner_gender === 'male'
                        ? 'bg-primary text-white border-primary' 
                        : 'border-gray-300 text-gray-800 hover:bg-gray-50'
                    } transition-colors duration-200`}
                  >
                    Мъж
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChange({ target: { name: 'property_owner_gender', value: 'female' } })}
                    className={`px-5 py-3 sm:px-4 sm:py-2 rounded-md border ${
                      insurerData.property_owner_gender === 'female'
                        ? 'bg-primary text-white border-primary' 
                        : 'border-gray-300 text-gray-800 hover:bg-gray-50'
                    } transition-colors duration-200`}
                  >
                    Жена
                  </button>
                  {isFieldInvalid('property_owner_gender') && <ErrorIcon className="flex items-center" />}
                </div>
              </div>
            </>
          )}

          <AddressChoices name="ownerAddressSource" title="Кой е постоянният адрес на собственика?"
            choices={[[ 'property', 'Адресът на имота' ], [ 'other', 'Друг адрес' ]]}
            value={ownerAddressChoice} onChange={handleChange} invalid={isFieldInvalid('ownerAddressSource')}
            address={isOwnerAddressSame ? propertyAddressLabel : ''} />
          {ownerAddressChoice === 'other' && <>
          {/* Property Owner Settlement */}
          <div className="relative" ref={propertyOwnerSettlementRef}>
            <label htmlFor="property_owner_settlement_input" className="block text-sm font-medium mb-1">
              Населено място <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                id="property_owner_settlement_input" data-address-field="property_owner_settlement_id"
                value={propertyOwnerSettlementInput}
                onChange={handlePropertyOwnerSettlementInputChange}
                onFocus={() => setShowPropertyOwnerSettlementOptions(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowPropertyOwnerSettlementOptions(false);
                  }
                }}
                placeholder="Въведете населено място"
                className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('property_owner_settlement_id') ? 'border-red-500' : 'border-gray-300'}`}
                autoComplete="off"
                required
              />
              {isFieldInvalid('property_owner_settlement_id') && <ErrorIcon />}
              <input type="hidden" name="property_owner_settlement_id" value={insurerData.property_owner_settlement_id || ''} />
            </div>
            {showPropertyOwnerSettlementOptions && filteredPropertyOwnerSettlements.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-48 sm:max-h-60 rounded-md py-1 text-sm sm:text-base overflow-auto focus:outline-none text-black">
                {filteredPropertyOwnerSettlements.map(settlement => (
                  <button
                    type="button"
                    key={settlement.id}
                    onClick={() => handlePropertyOwnerSettlementSelect(settlement)}
                    className="block w-full text-left cursor-pointer select-none relative py-4 sm:py-3 px-4 sm:pl-10 sm:pr-4 hover:bg-gray-100 active:bg-gray-200 touch-manipulation border-b border-gray-100 last:border-b-0"
                  >
                    {settlement.label ?? settlement.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Property Owner Permanent Address */}
          <div>
            <label htmlFor="property_owner_permanent_address" className="block text-sm font-medium mb-1">
              Постоянен адрес <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                id="property_owner_permanent_address" data-address-field="property_owner_permanent_address"
                name="property_owner_permanent_address"
                value={insurerData.property_owner_permanent_address || ''}
                onChange={handleChange}
                placeholder="Въведете постоянен адрес"
                required
                className={`block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('property_owner_permanent_address') ? 'border-error' : 'border-gray-300'}`}
              />
              {isFieldInvalid('property_owner_permanent_address') && <ErrorIcon />}
            </div>
          </div>
          </>}
        </div>
      </div>

      )}

      <div className="rounded-xl bg-white p-4 text-gray-900 sm:p-5">
        <h3 className="text-lg font-semibold mb-3">
          {isOwner ? 'Вашите данни' : isCompany ? 'Данни за представляващия' : 'Вашите данни'}
        </h3>

        {isOtherOwner && <p className="-mt-2 mb-3 text-sm text-gray-700">Вие сключвате застраховката.</p>}
        <div className="space-y-4">
          <div>
            <label htmlFor="full_name" className="block text-sm font-medium mb-1">
              Имена <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                id="full_name"
                name="full_name"
                value={insurerData.full_name}
                onChange={handleChange}
                placeholder="Имена по лична карта"
                required
                className={`block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('full_name') ? 'border-error' : 'border-gray-300'}`}
              />
              {isFieldInvalid('full_name') && <ErrorIcon />}
            </div>
          </div>

          <div>
            <label htmlFor="id_number_type_id" className="block text-sm font-medium mb-1">
              ЕГН / ЛНЧ <span className="text-primary">*</span>
            </label>
            <div className="flex items-center mt-1">
              <div className="relative w-1/3">
                <select
                  id="id_number_type_id"
                  name="id_number_type_id"
                  value={insurerData.id_number_type_id}
                  onChange={handleChange}
                  className={`appearance-none block w-full pl-3 pr-10 min-h-11 py-2.5 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-l-md rounded-r-none text-black touch-manipulation`}
                  required
                >
                  {idNumberTypeOptions.map(option => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                {isFieldInvalid('id_number_type_id') && <ErrorIcon paddingRight="pr-10" />}
              </div>
              <div className="relative w-2/3">
                <input
                  type="text"
                  id="id_number"
                  aria-label="Номер на застраховащия"
                  inputMode="numeric"
                  name="id_number"
                  value={insurerData.id_number}
                  onChange={handleChange}
                  required
                  className={`pl-3 block w-full rounded-r-md border-l-0 shadow-sm focus:ring-primary focus:border-primary focus:z-10 min-h-11 py-2.5 text-base text-black ${isFieldInvalid('id_number') ? 'border-error' : 'border-gray-300'}`}
                />
                {isFieldInvalid('id_number') && <ErrorIcon />}
              </div>
            </div>
          </div>

          {/* Additional fields for ЛНЧ (id = 2) and Паспорт № (id = 3) */}
          {(insurerData.id_number_type_id === '2' || insurerData.id_number_type_id === '3') && (
            <>
              {/* Birth Date */}
              <div>
                <label htmlFor="birth_date" className="block text-sm font-medium mb-1">
                  Дата на раждане <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    id="birth_date"
                    name="birth_date"
                    value={insurerData.birth_date ? new Date(insurerData.birth_date).toLocaleDateString('bg-BG') : ''}
                    onClick={() => handleOpenDatePicker('birth_date')}
                    readOnly
                    placeholder="Изберете дата"
                    required
                    className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black cursor-pointer ${isFieldInvalid('birth_date') ? 'border-red-500' : 'border-gray-300'}`}
                  />
                  {isFieldInvalid('birth_date') && <ErrorIcon />}
                </div>
              </div>

              {/* Nationality */}
              <div>
                <label htmlFor="insurer_nationality_id" className="block text-sm font-medium mb-1">
                  Националност <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <select
                    id="insurer_nationality_id"
                    name="insurer_nationality_id"
                    value={insurerData.insurer_nationality_id}
                    onChange={handleChange}
                    className={`appearance-none mt-1 block w-full pl-3 pr-10 min-h-11 py-2.5 text-base sm:text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary rounded-md text-black touch-manipulation`}
                    required
                  >
                    <option value="">Изберете националност</option>
                    {nationalityOptions.map(option => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                  {isFieldInvalid('insurer_nationality_id') && <ErrorIcon paddingRight="pr-10" />}
                </div>
              </div>

              {/* Gender */}
              <div>
                <div className={`flex items-center space-x-4 ${isFieldInvalid('gender') ? 'p-2 border border-red-500 rounded-md' : ''}`}>
                  <label className="text-sm font-medium">
                    Пол <span className="text-primary">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleChange({ target: { name: 'gender', value: 'male' } })}
                    className={`px-5 py-3 sm:px-4 sm:py-2 rounded-md border ${
                      insurerData.gender === 'male'
                        ? 'bg-primary text-white border-primary' 
                        : 'border-gray-300 text-gray-800 hover:bg-gray-50'
                    } transition-colors duration-200`}
                  >
                    Мъж
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChange({ target: { name: 'gender', value: 'female' } })}
                    className={`px-5 py-3 sm:px-4 sm:py-2 rounded-md border ${
                      insurerData.gender === 'female'
                        ? 'bg-primary text-white border-primary' 
                        : 'border-gray-300 text-gray-800 hover:bg-gray-50'
                    } transition-colors duration-200`}
                  >
                    Жена
                  </button>
                  {isFieldInvalid('gender') && <ErrorIcon className="flex items-center" />}
                </div>
              </div>
            </>
          )}

          <AddressChoices name="insurerAddressSource" title="Кой е вашият постоянен адрес?"
            choices={insurerAddressChoices} value={insurerAddressChoice} onChange={handleChange}
            invalid={isFieldInvalid('insurerAddressSource')}
            address={isInsurerAddressSameAsProperty ? propertyAddressLabel :
              isInsurerAddressSameAsOwner ? ownerAddressLabel : insurerAddressChoice === 'owner' ? 'Довършете адреса на собственика по-горе.' : ''} />
          {insurerAddressChoice === 'other' && <>
          <div className="relative" ref={settlementRef}>
            <label htmlFor="settlement_input" className="block text-sm font-medium mb-1">
              Населено място <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                id="settlement_input" data-address-field="insurer_settlement_id"
                value={settlementInput}
                onChange={handleSettlementInputChange}
                onFocus={() => setShowSettlementOptions(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowSettlementOptions(false);
                  }
                }}
                placeholder="Въведете населено място"
                className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('insurer_settlement_id') ? 'border-red-500' : 'border-gray-300'}`}
                autoComplete="off"
                required
              />
              {isFieldInvalid('insurer_settlement_id') && <ErrorIcon />}
              <input type="hidden" name="insurer_settlement_id" value={insurerData.insurer_settlement_id || ''} />
            </div>
            {showSettlementOptions && filteredSettlements.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-48 sm:max-h-60 rounded-md py-1 text-sm sm:text-base overflow-auto focus:outline-none text-black">
                {filteredSettlements.map(settlement => (
                  <button
                    type="button"
                    key={settlement.id}
                    onClick={() => handleSettlementSelect(settlement)}
                    className="block w-full text-left cursor-pointer select-none relative py-4 sm:py-3 px-4 sm:pl-10 sm:pr-4 hover:bg-gray-100 active:bg-gray-200 touch-manipulation border-b border-gray-100 last:border-b-0"
                  >
                    {settlement.label ?? settlement.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="permanent_address" className="block text-sm font-medium mb-1">
              Постоянен адрес <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                id="permanent_address" data-address-field="permanent_address"
                name="permanent_address"
                value={insurerData.permanent_address}
                onChange={handleChange}
                placeholder="Въведете постоянен адрес"
                required
                className={`block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('permanent_address') ? 'border-error' : 'border-gray-300'}`}
              />
              {isFieldInvalid('permanent_address') && <ErrorIcon />}
            </div>
          </div>

          </>}

          <div>
            <label htmlFor="phone" className="block text-sm font-medium mb-1">
              Телефон <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                </svg>
              </div>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={insurerData.phone}
                onChange={handleChange}
                placeholder="Въведете телефон"
                required
                className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('phone') ? 'border-red-500' : 'border-gray-300'}`}
              />
              {isFieldInvalid('phone') && <ErrorIcon />}
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">
              Имейл <span className="text-primary">*</span>
            </label>
            <div className="relative">
              <div className="absolute top-1/2 transform -translate-y-1/2 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </div>
              <input
                type="email"
                id="email"
                name="email"
                value={insurerData.email}
                onChange={handleChange}
                placeholder="Въведете имейл"
                required
                className={`pl-10 block w-full rounded-md shadow-sm focus:ring-primary focus:border-primary min-h-11 py-2.5 text-base text-black ${isFieldInvalid('email') ? 'border-red-500' : 'border-gray-300'}`}
              />
              {isFieldInvalid('email') && <ErrorIcon />}
            </div>
          </div>
        </div>


      </div>
      </>}

      {errors.length > 0 && (
        <div className="mb-4">
          <ErrorDisplay 
            error={errors} 
            title="Моля, коригирайте следните грешки:" 
          />
        </div>
      )}

      {canFillRequest && !areAllItemsChecked() && <p className="text-sm text-white">Отговорете на въпросите в „За сградата“, за да продължите.</p>}
      <div className="flex flex-col sm:flex-row justify-between gap-4 sm:gap-0 mt-6 sm:mt-6">
        <BackButton onClick={prevStep} className="order-2 sm:order-1 py-4 sm:py-3 min-h-[60px] sm:min-h-[48px] text-base" />
        {canFillRequest && <ProceedButton
          type="submit"
          disabled={!areAllItemsChecked()}
          text="Към преглед на заявката"
          className="order-1 sm:order-2 py-4 sm:py-3 min-h-[60px] sm:min-h-[48px] text-base"
        />}
      </div>
    </form>
  );
};

export default InsurerForm;
