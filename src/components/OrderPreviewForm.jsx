import React, { useState, useEffect, useRef } from 'react';
import { 
  Button, 
  Paper, 
  Typography, 
  Checkbox,
  FormControlLabel,
  Divider,
  Stack
} from '@mui/material';
import { styled } from '@mui/material/styles';
import BackButton from './ui/BackButton.jsx';
import ProceedButton from './ui/ProceedButton.jsx';
import CheckIcon from './ui/CheckIcon.jsx';
import EstateSubtypeLabel from './ui/EstateSubtypeLabel.jsx';
import BrokerMandatePreview from './ui/BrokerMandatePreview.jsx';
import CompletedBrokerMandate from './ui/CompletedBrokerMandate.jsx';
import api from '../services/api';
import { getEstateSubtypes } from '../services/estate-subtypes-api';
import { getSettlements } from '../services/settlements-api';
import { ID_NUMBER_TYPE_COMPANY } from '../utils/helpers';
import ErrorDisplay from './ui/ErrorDisplay.jsx';
import TariffPreview from "./ui/TariffPreview.jsx";
import CalcStatisticsService from "../services/calc-statistics.js";
import { our_broker_name, our_brand_logo, our_office_name, our_office_email, our_office_phone1, our_office_phone2 } from "../config/company.js";

// Styled Paper component for the preview section§
const PreviewPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(4),
  backgroundColor: 'rgba(255, 255, 255, 0.1)',
  borderRadius: theme.shape.borderRadius * 2,
  marginBottom: theme.spacing(4),
  border: '1px solid rgba(255, 255, 255, 0.2)'
}));

const documentRowClassName = 'flex items-center py-3 sm:py-2 text-primary hover:text-primary-dark transition-colors duration-150 text-sm sm:text-base break-words';

const OrderPreviewForm = ({ prevStep, selectedTariff, insurerData, checkedItems, formData, currencySymbol, resetForm, promoCodeValid, promoDiscount, promoCodeId, policyData, setPolicyData, isSubmitting, setIsSubmitting }) => {
  const [termsAccepted, setTermsAccepted] = useState(false);
  // The contract PDF is issued with this declaration already ticked, so it is required here
  const [brokerInfoAcknowledged, setBrokerInfoAcknowledged] = useState(false);
  const [error, setError] = useState(null);
  const isSubmitted = Boolean(policyData);
  const confirmationHeading = useRef(null);
  const [personRoleOptions, setPersonRoleOptions] = useState([]);
  const [idNumberTypeOptions, setIdNumberTypeOptions] = useState([]);
  const [settlementData, setSettlementData] = useState(null);
  const [propertyChecklistItems, setPropertyChecklistItems] = useState([]);
  const [estateTypes, setEstateTypes] = useState([]);
  const [estateSubtypes, setEstateSubtypes] = useState([]);
  const [distanceToWater, setDistanceToWater] = useState([]);
  const [estateSettlementData, setEstateSettlementData] = useState(null);
  const [propertyOwnerSettlementData, setPropertyOwnerSettlementData] = useState(null);
  const [nationalityOptions, setNationalityOptions] = useState([]);
  const [documentLinks, setDocumentLinks] = useState([]);
  const isCompanyOwner = insurerData?.property_owner_id_number_type_id === ID_NUMBER_TYPE_COMPANY;

  useEffect(() => {
    if (!isSubmitted) return;
    confirmationHeading.current?.focus({ preventScroll: true });
    confirmationHeading.current?.scrollIntoView({ block: 'center' });
  }, [isSubmitted]);

  // Helper function to get the person role text based on the ID
  const getPersonRoleText = () => {
    if (!insurerData || !insurerData.person_role_id || personRoleOptions.length === 0) {
      return "Име:"; // Default fallback
    }

    // Convert both IDs to strings before comparing to avoid type mismatch
    const selectedRole = personRoleOptions.find(role => String(role.id) === String(insurerData.person_role_id));
    return selectedRole ? `${selectedRole.name}:` : "Име:";
  };

  // Helper function to get the ID number type text based on the ID
  const getIdNumberTypeText = () => {
    if (!insurerData || !insurerData.id_number_type_id || idNumberTypeOptions.length === 0) {
      return "ЕГН/ЛНЧ/Паспорт №:"; // Default fallback
    }

    // Convert both IDs to strings before comparing to avoid type mismatch
    const selectedType = idNumberTypeOptions.find(type => String(type.id) === String(insurerData.id_number_type_id));
    return selectedType ? `${selectedType.name}:` : "ЕГН/ЛНЧ/Паспорт №:";
  };

  // Helper function to get the property owner ID number type text based on the ID
  const getPropertyOwnerIdNumberTypeText = () => {
    if (isCompanyOwner) return "ЕИК / БУЛСТАТ:";
    if (!insurerData || !insurerData.property_owner_id_number_type_id || idNumberTypeOptions.length === 0) {
      return "ЕГН/ЛНЧ/Паспорт №:"; // Default fallback
    }

    // Convert both IDs to strings before comparing to avoid type mismatch
    const selectedType = idNumberTypeOptions.find(type => String(type.id) === String(insurerData.property_owner_id_number_type_id));
    return selectedType ? `${selectedType.name}:` : "ЕГН/ЛНЧ/Паспорт №:";
  };

  // Helper function to get the settlement text
  const getSettlementText = () => {
    if (!settlementData) {
      return "Адрес:"; // Default fallback
    }

    return "Адрес:";
  };

  // Helper function to get the estate type name based on the ID
  const getEstateTypeName = () => {
    if (!formData || !formData.estate_type_id || estateTypes.length === 0) {
      return "Не е посочено"; // Default fallback
    }

    const selectedType = estateTypes.find(type => String(type.id) === String(formData.estate_type_id));
    return selectedType ? selectedType.name : "Не е посочено";
  };

  const selectedSubtype = estateSubtypes.find(subtype => String(subtype.id) === String(formData?.estate_subtype_id));

  // Helper function to get the distance to water name based on the ID
  const getDistanceToWaterName = () => {
    if (!formData || !formData.distance_to_water_id || distanceToWater.length === 0) {
      return "Не е посочено"; // Default fallback
    }

    const selectedDistance = distanceToWater.find(distance => String(distance.id) === String(formData.distance_to_water_id));
    return selectedDistance ? selectedDistance.name : "Не е посочено";
  };

  // Fetch person role options, ID number type options, settlement data, and property checklist items when the component mounts
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        // Use the data from the global variable set by MultiStepForm
        if (window.initialFormData) {
          setPersonRoleOptions(window.initialFormData.person_role_options || []);
          setIdNumberTypeOptions(window.initialFormData.id_number_type_options || []);
          setPropertyChecklistItems(window.initialFormData.property_checklist_items || []);
          setEstateTypes(window.initialFormData.estate_types || []);
          setDistanceToWater(window.initialFormData.water_distances || []);
          setDocumentLinks(window.initialFormData.document_links || []);
        } else {
          // If initialFormData is not available, show error
          console.error('Initial form data not available');
          setError('Неуспешно зареждане на данните. Моля, обновете страницата.');
          setPersonRoleOptions([]);
          setIdNumberTypeOptions([]);
          setPropertyChecklistItems([]);
          setEstateTypes([]);
          setDistanceToWater([]);
          setDocumentLinks([]);
        }

        // Fetch settlement data if insurer_settlement_id is available
        if (insurerData && insurerData.insurer_settlement_id) {
          const [settlementData = null] = await getSettlements({ id: insurerData.insurer_settlement_id });
          setSettlementData(settlementData);
        }

        // Fetch property owner settlement data if property_owner_settlement_id is available
        if (insurerData && insurerData.property_owner_settlement_id) {
          const [propertyOwnerSettlementData = null] = await getSettlements({ id: insurerData.property_owner_settlement_id });
          setPropertyOwnerSettlementData(propertyOwnerSettlementData);
        }

        // Fetch estate settlement data if settlement_id is available
        if (formData && formData.settlement_id) {
          const [estateSettlementData = null] = await getSettlements({ id: formData.settlement_id });
          setEstateSettlementData(estateSettlementData);
        }

        // Fetch estate subtypes if estate_type_id is available
        if (formData && formData.estate_type_id) {
          setEstateSubtypes(await getEstateSubtypes(formData.estate_type_id));
        }

        // Fetch nationality options
        const nationalityResponse = await api.get('/api/v1/form-data/nationalities');
        const nationalityData = Array.isArray(nationalityResponse.data) ? nationalityResponse.data : [];
        setNationalityOptions(nationalityData);
      } catch (err) {
        console.error('Error fetching options:', err);
        setPersonRoleOptions([]);
        setIdNumberTypeOptions([]);
        setPropertyChecklistItems([]);
        setSettlementData(null);
        setEstateTypes([]);
        setEstateSubtypes([]);
        setDistanceToWater([]);
        setEstateSettlementData(null);
        setPropertyOwnerSettlementData(null);
        setNationalityOptions([]);
      }
    };

    fetchOptions();
  }, [insurerData, formData]);

  const handleTermsChange = (event) => {
    setTermsAccepted(event.target.checked);
    if (event.target.checked && error) {
      setError(null);
    }
  };

  const handleBrokerInfoChange = (event) => {
    setBrokerInfoAcknowledged(event.target.checked);
    if (event.target.checked && error) {
      setError(null);
    }
  };

  const validateForm = () => {
    if (!termsAccepted || !brokerInfoAcknowledged) {
      setError(!termsAccepted && !brokerInfoAcknowledged
        ? 'Поставете двете отметки.'
        : !termsAccepted
          ? 'Поставете отметката за обработване на личните данни.'
          : 'Поставете отметката за информацията по чл. 325 КЗ.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isSubmitted) return;
    setError(null); // Clear any previous errors

    if (validateForm()) {
      setIsSubmitting(true);
      try {
        // Prepare the data to be sent to the API
        const policyData = {
          // Estate data
          settlement_id: formData.settlement_id,
          estate_type_id: formData.estate_type_id,
          estate_subtype_id: formData.estate_subtype_id,
          distance_to_water_id: formData.distance_to_water_id,
          area_sq_meters: formData.area_sq_meters,
          property_address: insurerData.property_address,
          property_additional_info: insurerData.property_additional_info,

          // Insurer data
          person_role_id: insurerData.person_role_id,
          id_number_type_id: insurerData.id_number_type_id,
          insurer_nationality_id: insurerData.insurer_nationality_id,
          insurer_settlement_id: insurerData.insurer_settlement_id,
          full_name: insurerData.full_name,
          id_number: insurerData.id_number,
          birth_date: insurerData.birth_date,
          gender: insurerData.gender,
          permanent_address: insurerData.permanent_address,
          phone: insurerData.phone,
          email: insurerData.email,

          // Property owner data
          property_owner_name: insurerData.property_owner_name,
          property_owner_id_number: insurerData.property_owner_id_number,
          property_owner_id_number_type_id: insurerData.property_owner_id_number_type_id,
          property_owner_birth_date: insurerData.property_owner_birth_date,
          property_owner_nationality_id: insurerData.property_owner_nationality_id,
          property_owner_gender: insurerData.property_owner_gender,
          property_owner_settlement_id: insurerData.property_owner_settlement_id,
          property_owner_permanent_address: insurerData.property_owner_permanent_address,

          // Property checklist items
          property_checklist_items: checkedItems,
          personal_data_consent: termsAccepted,
          broker_mandate_confirmed: true,
          broker_info_acknowledged: brokerInfoAcknowledged
        };

        if (selectedTariff) {
          const stats = CalcStatisticsService.forTariff(selectedTariff, promoCodeValid ? promoDiscount : 0);
          policyData.tariff_preset_id = selectedTariff.id;
          policyData.subtotal = stats.insurancePremiumAmount;
          policyData.discount = selectedTariff.discount_percent || 0;
          policyData.subtotal_tax = stats.taxAmount;
          policyData.total = stats.totalAmount;

          // A custom package ("Пакет по избор") has no preset id: send the insured sums the
          // customer chose, keyed by insurance clause id, or the order lists no coverages.
          if (!selectedTariff.id) {
            const tariffAmounts = {};
            (selectedTariff.tariff_preset_clauses || []).forEach(({ insurance_clause, tariff_amount }) => {
              if (insurance_clause && tariff_amount !== '' && tariff_amount != null) {
                tariffAmounts[insurance_clause.id] = tariff_amount;
              }
            });
            policyData.tariff_amounts = tariffAmounts;
          }

          // Add promotional code data if a valid promo code is applied
          if (promoCodeValid && promoDiscount && promoCodeId) {
            policyData.promotional_code_id = promoCodeId;
            policyData.promotional_code_discount = promoDiscount;
          }
        } else {
          // Set default financial values for custom offers
          policyData.subtotal = 0;
          policyData.discount = 0;
          policyData.subtotal_tax = 0;
          policyData.total = 0;
        }

        const { status, data } = await api.post('/api/v1/insurance-policies', policyData);
        // The order is saved once it has a number. A missing contract PDF is not a failed
        // order: showing an error here would make the customer submit it a second time.
        if (status !== 201 || !data?.code) {
          throw new Error('The server did not return a confirmed order.');
        }
        setPolicyData(data);
      } catch (err) {
        const errors = err.response?.data?.errors;
        setError(Array.isArray(errors) && errors.length
          ? errors.join(', ')
          : 'Възникна грешка при изпращането на заявката. Моля, опитайте отново.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {isSubmitted && policyData && (
        <section aria-labelledby="order-confirmation-title"
          className="mx-auto max-w-xl rounded-2xl bg-white px-4 py-6 text-center text-gray-900 shadow-sm sm:px-8 sm:py-8">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckIcon aria-hidden="true" className="h-5 w-5" />
          </div>
          <h3 id="order-confirmation-title" ref={confirmationHeading} tabIndex={-1}
            className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Заявката е приета
          </h3>
          <p className="mt-2 text-sm text-gray-700">
            Номер на заявката <strong className="ml-1 inline-block break-all text-base text-primary">{policyData.code}</strong>
          </p>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-gray-700 sm:text-base">
            Благодарим ви за доверието. Ще се свържем с вас по телефон или имейл, за да уточним плащането и получаването на полицата.
          </p>

          {policyData.mandate_pdf ? (
            <CompletedBrokerMandate pdf={policyData.mandate_pdf} />
          ) : (
            <p className="mt-4 text-sm text-gray-700">Договорът за възлагане е в имейла с потвърждението на заявката.</p>
          )}

          <div className="mt-5 border-t border-gray-200 pt-5">
            <img className="mx-auto h-auto w-36 sm:w-44" src={our_brand_logo} alt={our_broker_name} />
            <p className="mt-2 text-sm text-gray-700">Част от {our_office_name}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm font-medium text-primary">
              <a href={`mailto:${our_office_email}`} className="break-all underline underline-offset-2">{our_office_email}</a>
              {[our_office_phone1, our_office_phone2].map(phone => (
                <a key={phone} href={`tel:${phone.replace(/\s/g, '')}`} className="whitespace-nowrap underline underline-offset-2">{phone}</a>
              ))}
            </div>
          </div>

          <button type="button" onClick={resetForm}
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-8 py-2.5 text-base font-semibold text-white hover:bg-primary-dark focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:w-auto">
            Готово
          </button>
        </section>
      )}

      {!isSubmitted && (
          <Typography variant="h5" gutterBottom color="white" sx={{ fontWeight: 'medium', mb: 3 }}>
            Преглед на поръчката
          </Typography>
      )}

      {!isSubmitted && (
        <>
          <TariffPreview
              selectedTariff={selectedTariff}
              currencySymbol={currencySymbol}
              promoCodeValid={promoCodeValid}
              promoDiscount={promoDiscount}
          />

          {formData && (
            <div className="mb-5 sm:mb-4">
              <div className="bg-white p-4 sm:p-4 rounded-xl mb-4 sm:mb-4 border border-gray-200 shadow-sm">
                <h3 className="text-lg sm:text-lg font-medium text-gray-800 mb-3 sm:mb-3">
                  Данни за имота
                </h3>
                <div className="p-4 sm:p-3 bg-gray-50 rounded-lg mb-4 border border-gray-200">
                  <div className="space-y-3 sm:space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                      <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Населено място:</div>
                      <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{estateSettlementData ? estateSettlementData.name : 'Не е посочено'}</div>
                    </div>
                    {/* Property Address */}
                    {insurerData && insurerData.property_address && (
                      <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                        <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Точен адрес на имота:</div>
                        <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{insurerData.property_address}</div>
                      </div>
                    )}
                    {insurerData.property_additional_info && (
                      <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                        <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Допълнителни пояснения:</div>
                        <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{insurerData.property_additional_info}</div>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                      <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Тип имот:</div>
                      <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{getEstateTypeName()}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                      <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Вид имот:</div>
                      <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">
                        <EstateSubtypeLabel subtype={selectedSubtype} />
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                      <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Отстояние от воден басейн:</div>
                      <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{getDistanceToWaterName()}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-3 sm:py-2">
                      <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:w-1/3">Площ на имота:</div>
                      <div className="text-gray-800 text-base sm:text-base font-semibold sm:w-2/3">{formData.area_sq_meters ? `${formData.area_sq_meters} кв. м` : 'Не е посочено'}</div>
                    </div>
                  </div>
                </div>

                {propertyChecklistItems.length > 0 && checkedItems && Object.keys(checkedItems).length > 0 && (
                  <div className="p-4 sm:p-3 bg-gray-50 rounded-lg mt-4 sm:mt-4 border border-gray-200">
                    {/* Property checklist rows - mobile optimized */}
                    <div className="space-y-3 sm:space-y-2">
                      {propertyChecklistItems.map(item => (
                        <div key={item.id} className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-gray-200 py-3 sm:py-2">
                          <div className="text-gray-800 text-base sm:text-base pr-2 font-medium mb-1 sm:mb-0 sm:flex-1">{item.name}</div>
                          <div className="text-primary text-base sm:text-base text-left sm:text-right font-semibold">
                            {checkedItems[item.id] === true ? 'Да' : checkedItems[item.id] === false ? 'Не' : 'Не е посочено'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {insurerData && insurerData.property_owner_name && (
            <div className="mb-4">
              <div className="bg-white p-3 sm:p-4 rounded-xl mb-3 sm:mb-4 border border-gray-200 shadow-sm">
                <h3 className="text-base sm:text-lg font-medium text-gray-800 mb-2 sm:mb-3">
                  {isCompanyOwner ? 'Фирма собственик' : 'Собственик'}
                </h3>
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="space-y-2 sm:space-y-3">
                    {/* Property Owner Name */}
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{isCompanyOwner ? 'Наименование:' : 'Име:'}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.property_owner_name}</div>
                    </div>
                    {/* Property Owner ID Number */}
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{getPropertyOwnerIdNumberTypeText()}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.property_owner_id_number}</div>
                    </div>
                    {/* Additional fields for ЛНЧ */}
                    {insurerData.property_owner_id_number_type_id === '2' && (
                      <>
                        {/* Birth Date */}
                        {insurerData.property_owner_birth_date && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Дата на раждане:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {new Date(insurerData.property_owner_birth_date).toLocaleDateString('bg-BG')}
                            </div>
                          </div>
                        )}
                        {/* Nationality */}
                        {insurerData.property_owner_nationality_id && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Националност:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {nationalityOptions.find(n => String(n.id) === String(insurerData.property_owner_nationality_id))?.name || 'Не е посочено'}
                            </div>
                          </div>
                        )}
                        {/* Gender */}
                        {insurerData.property_owner_gender && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Пол:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {insurerData.property_owner_gender === 'male' ? 'Мъж' : 'Жена'}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    {!isCompanyOwner && <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Населено място:</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{propertyOwnerSettlementData ? propertyOwnerSettlementData.name : 'Не е посочено'}</div>
                    </div>}
                    {/* Property Owner Address */}
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{isCompanyOwner ? 'Адрес на управление:' : 'Постоянен адрес:'}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.property_owner_permanent_address || 'Не е посочено'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {insurerData && (
            <div className="mb-4">
              <div className="bg-white p-3 sm:p-4 rounded-xl mb-3 sm:mb-4 border border-gray-200 shadow-sm">
                <h3 className="text-base sm:text-lg font-medium text-gray-800 mb-2 sm:mb-3">
                  {isCompanyOwner ? 'Представляващ' : 'Застраховащ'}
                </h3>
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="space-y-2 sm:space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{isCompanyOwner ? 'Име:' : getPersonRoleText()}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.full_name}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{getIdNumberTypeText()}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.id_number}</div>
                    </div>
                    {/* Show additional fields for ЛНЧ (id = 2) or Паспорт № (id = 3) */}
                    {(insurerData.id_number_type_id === '2' || insurerData.id_number_type_id === '3') && (
                      <>
                        {/* Birth Date */}
                        {insurerData.birth_date && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Дата на раждане:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {new Date(insurerData.birth_date).toLocaleDateString('bg-BG')}
                            </div>
                          </div>
                        )}
                        {/* Nationality */}
                        {insurerData.insurer_nationality_id && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Националност:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {nationalityOptions.find(n => String(n.id) === String(insurerData.insurer_nationality_id))?.name || 'Не е посочено'}
                            </div>
                          </div>
                        )}
                        {/* Gender */}
                        {insurerData.gender && (
                          <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                            <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Пол:</div>
                            <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">
                              {insurerData.gender === 'male' ? 'Мъж' : 'Жена'}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Населено място:</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{settlementData ? settlementData.name : ''}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">{getSettlementText()}</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3 break-words">{insurerData.permanent_address}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Телефон:</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3">{insurerData.phone}</div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center border-b border-gray-200 py-2">
                      <div className="text-gray-800 text-sm sm:text-base pr-2 font-medium mb-0.5 sm:mb-0 sm:w-1/3">Имейл:</div>
                      <div className="text-gray-800 text-sm sm:text-base font-semibold sm:w-2/3 break-words">{insurerData.email}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Document links section - always visible before the agree section */}
          <div className="mb-4">
            <div className="p-3 sm:p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="space-y-2">
                {documentLinks.map((doc) => (
                  <a
                    key={doc.uri}
                    href={doc.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={documentRowClassName}
                  >
                    <CheckIcon className="text-primary mr-3 flex-shrink-0 h-6 w-6 sm:h-5 sm:w-5" />
                    <span className="underline">{doc.title}</span>
                  </a>
                ))}
                <BrokerMandatePreview title="Електронен договор за възлагане" insurerData={insurerData} rowClassName={documentRowClassName} />
              </div>
            </div>
          </div>

          <div className="flex items-start mb-5 sm:mb-4 px-1 sm:px-0">
            <input
              type="checkbox"
              id="terms-checkbox"
              checked={termsAccepted}
              onChange={handleTermsChange}
              className="mt-0.5 sm:mt-1 mr-3 sm:mr-3 h-6 w-6 sm:h-4 sm:w-4 text-primary border-white/50 rounded focus:ring-primary"
            />
            <label htmlFor="terms-checkbox" className="text-white text-sm sm:text-base leading-tight -mt-1 sm:mt-0">
              Съгласявам се {our_office_name} да обработва личните ми данни за застрахователно обслужване.
            </label>
          </div>

          <div className="flex items-start mb-5 sm:mb-4 px-1 sm:px-0">
            <input
              type="checkbox"
              id="broker-info-checkbox"
              checked={brokerInfoAcknowledged}
              onChange={handleBrokerInfoChange}
              className="mt-0.5 sm:mt-1 mr-3 sm:mr-3 h-6 w-6 sm:h-4 sm:w-4 text-primary border-white/50 rounded focus:ring-primary"
            />
            <label htmlFor="broker-info-checkbox" className="text-white text-sm sm:text-base leading-tight -mt-1 sm:mt-0">
              Декларирам, че съм запознат/а с предоставената информация по чл. 325 КЗ (в документите по-горе).
            </label>
          </div>

          {error && (
            <div className="mb-5 sm:mb-4 px-1 sm:px-0">
              <ErrorDisplay error={error} />
            </div>
          )}

          <p className="mt-3 text-sm leading-snug text-white">
            Със заявката потвърждавате договора за възлагане.
          </p>

          <div className="flex flex-col sm:flex-row justify-between gap-5 sm:gap-3 mt-6 sm:mt-6">
            <BackButton 
              onClick={prevStep} 
              className="order-2 sm:order-1 py-4 sm:py-3 min-h-[60px] sm:min-h-[48px] text-base" 
            />
            <ProceedButton
              type="submit"
              disabled={isSubmitting || isSubmitted}
              text={isSubmitting ? 'Изпращаме заявката…' : 'Изпрати заявка за полица'}
              className="order-1 sm:order-2 py-4 sm:py-3 min-h-[60px] sm:min-h-[48px] text-base"
            />
          </div>
        </>
      )}
    </form>
  );
};

export default OrderPreviewForm;
