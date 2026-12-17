import { useState, useEffect, useRef } from 'react';
import EstateDataForm from './EstateDataForm';
import CoveredRisksForm from './CoveredRisksForm';
import InsurerForm from './InsurerForm';
import OrderPreviewForm from './OrderPreviewForm';
import api from '../services/api';
import AuthService from '../services/auth';
import LoadingSpinner from './ui/LoadingSpinner.jsx';
import ErrorDisplay from './ui/ErrorDisplay.jsx';
import TariffPreviewForm from "./TariffPreviewForm.jsx";

const MultiStepForm = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const displayedStep = submittedOrder ? 4 : currentStep;
  const activeStep = useRef(0);
  const navigationPending = useRef(false);
  const navigationId = useRef(null);
  const formHeading = useRef(null);
  const focusedStep = useRef(displayedStep);

  useEffect(() => {
    const id = Math.random().toString(36).slice(2);
    navigationId.current = id;
    window.history.replaceState({ ...window.history.state, propcalc: { id, step: 0 } }, '');

    const handleHistoryChange = ({ state }) => {
      const entry = state?.propcalc;
      if (entry?.id !== id) return;

      navigationPending.current = false;
      // Advancing must go through the active step's validation.
      if (entry.step > activeStep.current) {
        window.history.go(activeStep.current - entry.step);
        return;
      }

      activeStep.current = entry.step;
      setCurrentStep(entry.step);
    };

    window.addEventListener('popstate', handleHistoryChange);
    return () => window.removeEventListener('popstate', handleHistoryChange);
  }, []);

  useEffect(() => {
    // Only a step change moves focus to the heading, not the initial page load.
    if (focusedStep.current === displayedStep) return;
    focusedStep.current = displayedStep;
    formHeading.current?.focus({ preventScroll: true });
    formHeading.current?.scrollIntoView({ block: 'start' });
  }, [displayedStep]);

  const [formData, setFormData] = useState({
    settlement_id: '',
    estate_type_id: '',
    estate_subtype_id: '',
    distance_to_water_id: '',
    area_sq_meters: '',
  });
  const [lastOpenedAccordion, setLastOpenedAccordion] = useState(null);
  const [customClauseAmounts, setCustomClauseAmounts] = useState({});
  const [selectedRisks, setSelectedRisks] = useState({});
  const [isCustomPackageSelected, setIsCustomPackageSelected] = useState(false);
  const [selectedTariff, setSelectedTariff] = useState(null);
  const [quoteProperty, setQuoteProperty] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('');

  // State for InsurerForm
  const [insurerData, setInsurerData] = useState({
    full_name: '',
    id_number: '',
    id_number_type_id: '1',
    insurer_settlement_id: '',
    permanent_address: '',
    phone: '',
    email: '',
    person_role_id: '',
    birth_date: '',
    insurer_nationality_id: '',
    gender: '',
    property_owner_id_number_type_id: '1',
    property_owner_name: '',
    property_owner_id_number: '',
    property_owner_birth_date: '',
    property_owner_nationality_id: '',
    property_owner_gender: '',
    property_address: ''
  });
  const [policyParties, setPolicyParties] = useState(null);
  const [checkedItems, setCheckedItems] = useState({});

  // State for clause checkboxes (for clauses 14 and 16)
  const [clauseCheckboxes, setClauseCheckboxes] = useState({
    14: false,
    15: false,
    16: false
  });

  // State for promotional code
  const [promoCode, setPromoCode] = useState('');
  const [promoCodeValid, setPromoCodeValid] = useState(false);
  const [promoCodeError, setPromoCodeError] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [promoCodeId, setPromoCodeId] = useState(null);

  // State for tracking loading and error states
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Fetch all initial data and perform silent authentication when the component mounts
  useEffect(() => {
    const initializeForm = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        // First, perform silent authentication
        await AuthService.loginAnonymous();

        // Then fetch all initial data in a single API call
        const response = await api.get('/api/v1/form-data/initial-data');

        // Set the currency symbol
        setCurrencySymbol(response.data.currency_symbol);

        // Store the initial data in a global variable to be used by child components
        window.initialFormData = response.data;

        setIsLoading(false);
      } catch (error) {
        console.error('Error initializing form:', error);

        // Handle authentication errors specifically
        if (error.isAuthError) {
          setLoadError(error.authErrorMessage || 'Authentication error. Please refresh the page.');
        } else if (error.response && error.response.status === 401) {
          setLoadError('Your session has expired. Please refresh the page to continue.');
        } else {
          setLoadError('Failed to load form data. Please try again later.');
        }

        setIsLoading(false);
      }
    };

    initializeForm();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const prevValue = formData[name];
    
    setFormData(prevState => ({
      ...prevState,
      [name]: value,
      ...(name === 'estate_type_id' && value !== prevValue ? { estate_subtype_id: '' } : {})
    }));
    
    // Reset custom package data when estate_type_id changes
    if (name === 'estate_type_id' && value !== prevValue) {
      // Reset all custom package related state
      setCustomClauseAmounts({});
      setSelectedRisks({});
      setIsCustomPackageSelected(false);
      setSelectedTariff(null);
      setLastOpenedAccordion(null);
      setClauseCheckboxes({
        14: false,
        15: false,
        16: false
      });
      // Do not reset promotional code state - preserve applied promo codes
    }
    if (name === 'area_sq_meters' && value !== prevValue) {
      setCustomClauseAmounts({});
      setSelectedRisks({});
      setLastOpenedAccordion(null);
      setIsCustomPackageSelected(false);
      setSelectedTariff(null);
      setClauseCheckboxes({14: false, 15: false, 16: false});
    }
  };

  const nextStep = () => {
    if (navigationPending.current || activeStep.current !== currentStep || currentStep >= 4) return;

    const step = currentStep + 1;
    window.history.pushState({ ...window.history.state, propcalc: { id: navigationId.current, step } }, '');
    activeStep.current = step;
    setCurrentStep(step);
  };

  const prevStep = () => {
    if (navigationPending.current || activeStep.current === 0) return;
    navigationPending.current = true;
    window.history.back();
  };

  const resetForm = () => {
    setSubmittedOrder(null);
    setPolicyParties(null);
    if (activeStep.current > 0) {
      navigationPending.current = true;
      window.history.go(-activeStep.current);
    }
    setFormData({
      settlement_id: '',
      estate_type_id: '',
      estate_subtype_id: '',
      distance_to_water_id: '',
      area_sq_meters: '',
    });
    setLastOpenedAccordion(null);
    setCustomClauseAmounts({});
    setSelectedRisks({});
    setIsCustomPackageSelected(false);
    setSelectedTariff(null);
    setInsurerData({
      full_name: '',
      id_number: '',
      id_number_type_id: '1',
      insurer_settlement_id: '',
      permanent_address: '',
      phone: '',
      email: '',
      person_role_id: '',
      birth_date: '',
      insurer_nationality_id: '',
      gender: '',
      property_owner_id_number_type_id: '1',
      property_owner_name: '',
      property_owner_id_number: '',
      property_owner_birth_date: '',
      property_owner_nationality_id: '',
      property_owner_gender: '',
      property_address: ''
    });
    setCheckedItems({});
    setClauseCheckboxes({
      14: false,
      16: false
    });

    // Reset promotional code state
    setPromoCode('');
    setPromoCodeValid(false);
    setPromoCodeError('');
    setPromoDiscount(null);
    setValidatingPromo(false);
    setPromoCodeId(null);
  };

  const renderStep = () => {
    // Show loading indicator while data is being fetched
    if (isLoading) {
      return <LoadingSpinner />;
    }

    // Show an error message if there was an error loading data
    if (loadError) {
      return (
        <ErrorDisplay 
          error={loadError} 
          centered={true} 
          className="h-64" 
          showRefreshButton={true}
          iconSize="large"
        />
      );
    }

    // Render the appropriate step if data is loaded successfully
    switch (displayedStep) {
      case 0:
        return (
          <EstateDataForm 
            formData={formData} 
            handleChange={handleChange} 
            nextStep={property => {
              setQuoteProperty(property);
              nextStep();
            }}
            setCustomClauseAmounts={setCustomClauseAmounts}
          />
        );
      case 1:
        return (
            <CoveredRisksForm
                formData={formData}
                nextStep={nextStep}
                prevStep={prevStep}
                lastOpenedAccordion={lastOpenedAccordion}
                setLastOpenedAccordion={setLastOpenedAccordion}
                customClauseAmounts={customClauseAmounts}
                setCustomClauseAmounts={setCustomClauseAmounts}
                selectedRisks={selectedRisks}
                setSelectedRisks={setSelectedRisks}
                isCustomPackageSelected={isCustomPackageSelected}
                setIsCustomPackageSelected={setIsCustomPackageSelected}
                setSelectedTariff={setSelectedTariff}
                currencySymbol={currencySymbol}
                clauseCheckboxes={clauseCheckboxes}
                setClauseCheckboxes={setClauseCheckboxes}
                promoCode={promoCode}
                setPromoCode={setPromoCode}
                promoCodeValid={promoCodeValid}
                setPromoCodeValid={setPromoCodeValid}
                promoCodeError={promoCodeError}
                setPromoCodeError={setPromoCodeError}
                promoDiscount={promoDiscount}
                setPromoDiscount={setPromoDiscount}
                validatingPromo={validatingPromo}
                setValidatingPromo={setValidatingPromo}
                setPromoCodeId={setPromoCodeId}
            />
        );
      case 2:
        return (
            <TariffPreviewForm
                nextStep={nextStep}
                prevStep={prevStep}
                selectedTariff={selectedTariff}
                currencySymbol={currencySymbol}
                promoCodeValid={promoCodeValid}
                promoDiscount={promoDiscount}
                quoteProperty={quoteProperty}
            />
        );
      case 3:
        return (
          <InsurerForm 
            nextStep={data => {
              setPolicyParties(data);
              nextStep();
            }}
            prevStep={prevStep}
            selectedTariff={selectedTariff}
            insurerData={insurerData}
            setInsurerData={setInsurerData}
            checkedItems={checkedItems}
            setCheckedItems={setCheckedItems}
            currencySymbol={currencySymbol}
            formData={formData}
            promoCodeValid={promoCodeValid}
            promoDiscount={promoDiscount}
          />
        );
      case 4:
        return (
          <OrderPreviewForm 
            prevStep={prevStep}
            selectedTariff={selectedTariff}
            insurerData={policyParties ?? insurerData}
            checkedItems={checkedItems}
            formData={formData}
            currencySymbol={currencySymbol}
            resetForm={resetForm}
            policyData={submittedOrder}
            setPolicyData={setSubmittedOrder}
            isSubmitting={submittingOrder}
            setIsSubmitting={setSubmittingOrder}
            promoCodeValid={promoCodeValid}
            promoDiscount={promoDiscount}
            promoCodeId={promoCodeId}
          />
        );
      default:
        return null;
    }
  };

  const steps = [
    'Данни за имота',
    'Покрити рискове',
    'Преглед пакет',
    'Допълнит. данни',
    'Преглед поръчка'
  ];

  return (
    <div className="bg-primary text-white rounded-lg shadow-lg overflow-clip transition-all duration-300 hover:shadow-xl">
      {/* Header with title and step indicator - improved for mobile */}
      <div className="p-4 sm:p-6 md:p-8 border-b border-primary/30 flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-0">
        <div>
          <h2 ref={formHeading} tabIndex={-1} className="focus:outline-none text-xl sm:text-2xl font-medium text-center sm:text-left">
            ЗАСТРАХОВКА ИМУЩЕСТВО
          </h2>
          <div className="text-sm text-white/70">
            Изчислява по тарифа Бонус дом+ на Булстрад
          </div>
        </div>
        <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-white text-primary rounded-full border-2 border-white text-sm sm:text-base font-medium whitespace-nowrap">
          Стъпка {displayedStep + 1} от {steps.length}
        </span>
      </div>

      {/* Stepper - improved for mobile */}
      <div className="p-4 sm:p-6 md:p-8 bg-primary/90 border-b border-primary/30">
        <div className="flex items-center">
          {steps.map((label, index) => (
            <div key={label} className="flex flex-col items-center w-1/5">
              <div className="relative flex items-center">
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center ${
                  displayedStep > index
                    ? 'bg-white text-primary' 
                    : displayedStep === index
                      ? 'bg-white text-primary' 
                      : 'bg-white/30 text-white'
                }`}>
                  {displayedStep > index ? (
                    <svg className="w-4 h-4 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  ) : (
                    <span className="text-sm sm:text-base font-medium">{index + 1}</span>
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div className={`absolute top-4 sm:top-5 h-0.5 left-8 right-0 sm:left-10 sm:right-0 ${
                    displayedStep > index ? 'bg-primary' : 'bg-white/30'
                  }`} style={{ width: 'calc(100% - 8px)' }}></div>
                )}
              </div>
              <span className="mt-2 sm:mt-3 text-xs sm:text-sm font-medium text-white text-center max-w-[60px] sm:max-w-none truncate">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-6 md:p-8 bg-primary">
        {renderStep()}
      </div>
    </div>
  );
};

export default MultiStepForm;