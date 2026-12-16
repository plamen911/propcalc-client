import React, {useEffect, useRef, useState} from 'react';
import {Typography} from "@mui/material";
import {CheckCircle} from '@mui/icons-material';
import BackButton from './ui/BackButton.jsx';
import ProceedButton from './ui/ProceedButton.jsx';
import LoadingSpinner from './ui/LoadingSpinner.jsx';
import ErrorDisplay from './ui/ErrorDisplay.jsx';
import EyeIcon from './ui/EyeIcon';
import InfoModal from './ui/InfoModal.jsx';
import ErrorIcon from './ui/ErrorIcon.jsx';
import api from '../services/api';
import CalcStatisticsService from '../services/calc-statistics';
import {formatCurrency, formatDescription} from '../utils/formatters.jsx';
import {
    getFloodClauseIds,
    getRealEstateFireClauseId,
    getSolarClauseId,
    isClauseWithCheckbox,
    isSolarByEstateTypeApplicable
} from "../utils/helpers.js";

const floodClauseIds = getFloodClauseIds();
const defaultClauseMaximums = {
    1: 2000000, 2: 100000, [getSolarClauseId()]: 15000, 4: 2000000, 5: 2000000,
    7: 20000, 8: 50000, 9: 15000, 10: 50000, 11: 15000, 12: 2000000, 13: 50000, 15: 500
};

// A flood insured sum must not exceed the real estate fire insured sum; the API rejects it too
const getClauseMaximum = (id, config, amounts) => {
    const maximum = config[id]?.max ?? defaultClauseMaximums[id] ?? 150;
    return floodClauseIds.includes(id) ? Math.min(maximum, Number(amounts[getRealEstateFireClauseId()]) || 0) : maximum;
};

const capFloodAmounts = (amounts, config) => {
    let updated = amounts;
    for (const id of floodClauseIds) {
        const maximum = getClauseMaximum(id, config, amounts);
        if (Number(amounts[id]) > maximum) {
            updated = {...updated, [id]: String(maximum)};
        }
    }
    return updated;
};

const defaultClauseSteps = {
    1: 10000, 2: 5000, [getSolarClauseId()]: 1000, 7: 1000, 8: 1000, 9: 1000,
    10: 1000, 11: 1000, 12: 10000, 13: 1000, 15: 50
};
const amountFormatter = new Intl.NumberFormat('bg-BG');

const dragThreshold = 10;

const ClauseAmountControl = ({name, value, minimum, maximum, step, currencySymbol, onChange}) => {
    const [dragAmount, setDragAmount] = useState(null);
    const gesture = useRef(null);
    const rail = useRef(null);
    const shownAmount = dragAmount ?? value;
    const clamp = amount => Math.max(minimum, Math.min(maximum, amount));
    const progress = maximum > minimum
        ? 100 * (clamp(shownAmount) - minimum) / (maximum - minimum)
        : 0;

    const startDrag = event => {
        if (event.button !== 0 || !event.isPrimary || maximum <= minimum) return;
        const width = rail.current.getBoundingClientRect().width;
        if (!width) return;

        gesture.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            width,
            offset: null,
            amount: value
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const moveDrag = event => {
        const drag = gesture.current;
        if (drag?.pointerId !== event.pointerId) return;

        const dx = event.clientX - drag.startX;
        if (drag.offset === null) {
            const dy = Math.abs(event.clientY - drag.startY);
            if (dy >= dragThreshold && dy >= Math.abs(dx)) {
                gesture.current = null;
                return;
            }
            if (Math.abs(dx) < dragThreshold || Math.abs(dx) <= dy) return;
            drag.offset = Math.sign(dx) * dragThreshold;
        }

        const change = (dx - drag.offset) * (maximum - minimum) / drag.width;
        drag.amount = clamp(value + Math.round(change / step) * step);
        setDragAmount(drag.amount);
    };

    const finishDrag = (event, commit) => {
        const drag = gesture.current;
        if (drag?.pointerId !== event.pointerId) return;
        gesture.current = null;
        setDragAmount(null);
        if (commit && drag.amount !== value) onChange(clamp(drag.amount));
    };

    const changeWithKeyboard = event => {
        const amounts = {
            ArrowLeft: value - step,
            ArrowDown: value - step,
            ArrowRight: value + step,
            ArrowUp: value + step,
            Home: minimum,
            End: maximum
        };
        if (!Object.hasOwn(amounts, event.key)) return;
        event.preventDefault();
        const amount = clamp(amounts[event.key]);
        if (amount !== value) onChange(amount);
    };

    const adjustmentClass = 'grid place-items-center shrink-0 w-10 h-10 sm:w-7 sm:h-7 rounded-full bg-gray-200 text-gray-700 font-bold text-lg hover:bg-gray-300 focus-visible:outline focus-visible:outline-primary touch-manipulation';

    return (
        <div>
            <div className="flex justify-between text-[0.7rem] text-gray-600">
                <span>{amountFormatter.format(minimum)}</span>
                <span>{amountFormatter.format(maximum)}</span>
            </div>
            <div className="flex items-center gap-3">
                <button type="button" className={adjustmentClass}
                        aria-label={`Намали сумата за „${name}“`}
                        aria-disabled={value <= minimum}
                        onClick={() => value > minimum && onChange(clamp(value - step))}>−</button>
                <div ref={rail} className="relative mx-1 flex-1 rounded-full bg-blue-200 h-[3px]">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-blue-600" style={{width: `${progress}%`}} />
                    <div role="slider" tabIndex={maximum > minimum ? 0 : -1}
                         aria-label={`Застрахователна сума за „${name}“`}
                         aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={clamp(shownAmount)}
                         aria-valuetext={`${amountFormatter.format(shownAmount)} ${currencySymbol}`}
                         aria-disabled={maximum <= minimum}
                         className="absolute top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 select-none place-items-center rounded-full cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-primary [touch-action:pan-y_pinch-zoom] sm:h-7 sm:w-7"
                         style={{left: `${progress}%`}}
                         onPointerDown={startDrag} onPointerMove={moveDrag}
                         onPointerUp={event => finishDrag(event, true)}
                         onPointerCancel={event => finishDrag(event, false)}
                         onLostPointerCapture={event => finishDrag(event, false)}
                         onKeyDown={changeWithKeyboard}>
                        <span className="pointer-events-none h-3.5 w-3.5 rounded-full bg-blue-600" />
                    </div>
                </div>
                <button type="button" className={adjustmentClass}
                        aria-label={`Увеличи сумата за „${name}“`}
                        aria-disabled={value >= maximum}
                        onClick={() => value < maximum && onChange(clamp(value + step))}>+</button>
            </div>
            <p className="text-center text-base font-semibold leading-tight text-primary">
                {amountFormatter.format(shownAmount)} {currencySymbol}
            </p>
        </div>
    );
};

const CoveredRisksForm = ({
                              formData,
                              nextStep,
                              prevStep,
                              lastOpenedAccordion,
                              setLastOpenedAccordion,
                              customClauseAmounts,
                              setCustomClauseAmounts,
                              selectedRisks,
                              setSelectedRisks,
                              isCustomPackageSelected,
                              setIsCustomPackageSelected,
                              setSelectedTariff,
                              currencySymbol,
                              clauseCheckboxes,
                              setClauseCheckboxes,
                              promoCode,
                              setPromoCode,
                              promoCodeValid,
                              setPromoCodeValid,
                              promoCodeError,
                              setPromoCodeError,
                              promoDiscount,
                              setPromoDiscount,
                              validatingPromo,
                              setValidatingPromo,
                              setPromoCodeId
                          }) => {
    // State for API data
    const [tariffPresets, setTariffPresets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [isCustomPackageExpanded, setIsCustomPackageExpanded] = useState(lastOpenedAccordion === 'custom');
    const [validationError, setValidationError] = useState('');

    // State for all unique clauses
    const [allClauses, setAllClauses] = useState([]);


    // State for clause configuration values (min, max, step)
    const [clauseConfig, setClauseConfig] = useState({});

    // State for custom package statistics
    const [customPackageStatistics, setCustomPackageStatistics] = useState({
        discount_percent: 0,
        tax_percent: 0,
        statistics: {
            total_premium: '0.00',
            discounted_premium: '0.00',
            tax_amount: '0.00',
            total_amount: '0.00'
        }
    });

    const [quotedAmounts, setQuotedAmounts] = useState(null);
    const [quoteError, setQuoteError] = useState('');
    const [quoteRetry, setQuoteRetry] = useState(0);
    const {settlement_id, distance_to_water_id, area_sq_meters} = formData;
    const quoteReady = quotedAmounts === customClauseAmounts && !quoteError;
    const customPrice = quoteReady
        ? CalcStatisticsService.forTariff(customPackageStatistics, promoCodeValid ? promoDiscount : 0)
        : null;

    useEffect(() => {
        if (!settlement_id || !distance_to_water_id) {
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        const {signal} = controller;
        setLoading(true);
        setError(null);

        Promise.all([
            api.get('/api/v1/insurance-policies/admin/tariff-presets', {
                params: {settlement_id, distance_to_water_id, area_sq_meters}, signal
            }),
            api.get('/api/v1/form-data/clause-config', {signal})
        ]).then(([tariffs, configuration]) => {
            if (signal.aborted) return;
            const presets = Array.isArray(tariffs.data) ? tariffs.data : [];
            const activePresets = presets.filter(preset => preset.active);
            const clauses = new Map();
            activePresets.forEach(preset => preset.tariff_preset_clauses.forEach(({insurance_clause}) => {
                if (!clauses.has(insurance_clause.id)) clauses.set(insurance_clause.id, insurance_clause);
            }));
            const sortedClauses = [...clauses.values()].sort((a, b) =>
                a.position !== undefined && b.position !== undefined ? a.position - b.position : a.id - b.id
            );

            setTariffPresets(presets);
            setClauseConfig(configuration.data);
            setAllClauses(sortedClauses);
            setSelectedRisks(previous => Object.keys(previous).length ? previous :
                Object.fromEntries(activePresets.map(({id}) => [id, false])));
            setCustomClauseAmounts(previous => {
                if (Object.keys(previous).length) {
                    const amounts = {...previous};
                    for (const id of floodClauseIds) {
                        if (!clauses.has(id)) delete amounts[id];
                    }
                    return capFloodAmounts(amounts, configuration.data);
                }
                return Object.fromEntries(sortedClauses.map(({id}) => {
                    const config = configuration.data[id];
                    if (id === 1) return [id, String(area_sq_meters * 1000 || config?.min || 100000)];
                    if (isClauseWithCheckbox(id)) return [id, config?.tariff_amount || 0];
                    return [id, String(config?.min || 0)];
                }));
            });
        }).catch(() => {
            if (!signal.aborted) setError('Не успяхме да заредим пакетите.');
        }).finally(() => {
            if (!signal.aborted) setLoading(false);
        });

        return () => controller.abort();
    }, [settlement_id, distance_to_water_id, area_sq_meters, setSelectedRisks, setCustomClauseAmounts]);

    const toggleCustomPackage = () => {
        const expanded = !isCustomPackageExpanded;
        setIsCustomPackageExpanded(expanded);
        setLastOpenedAccordion(expanded ? 'custom' : null);
        window.requestAnimationFrame(() => {
            const heading = document.getElementById('package-choice-heading');
            heading?.focus({preventScroll: true});
            heading?.scrollIntoView({block: 'start'});
        });
    };

    const handleRiskChange = (presetId) => {
        // Deselect a custom package when selecting a preset
        setIsCustomPackageSelected(false);

        // Update selectedRisks to mark the selected preset
        setSelectedRisks(prev => {
            const updatedRisks = {};
            // Set all presets to false
            Object.keys(prev).forEach(key => {
                updatedRisks[key] = false;
            });
            // Set the selected preset to true
            updatedRisks[presetId] = true;
            return updatedRisks;
        });

        // Find the selected tariff preset
        const selectedPreset = tariffPresets.find(preset => preset.id === presetId);
        if (selectedPreset) {
            setSelectedTariff(selectedPreset);
        }

        // Go directly to the next step without changing the button state
        nextStep();
    };


    useEffect(() => {
        if (loading || !isCustomPackageExpanded || !customClauseAmounts[1]) return;
        const controller = new AbortController();
        setQuoteError('');
        const timer = window.setTimeout(async () => {
            try {
                const response = await api.post('/api/v1/form-data/custom-package-statistics', {
                    custom_clause_amounts: customClauseAmounts, settlement_id, distance_to_water_id
                }, {signal: controller.signal});
                if (controller.signal.aborted) return;
                const { statistics, discount_percent, tax_percent } = response.data;
                const amounts = [statistics?.total_premium, statistics?.discounted_premium,
                    statistics?.tax_amount, statistics?.total_amount, discount_percent, tax_percent];
                if (amounts.some(value => value == null || value === '' || !Number.isFinite(Number(value)))) {
                    throw new Error('Invalid original premium');
                }
                setCustomPackageStatistics({ ...response.data, pricingSource: 'original-custom' });
                setQuotedAmounts(customClauseAmounts);
            } catch {
                if (!controller.signal.aborted) setQuoteError('Не успяхме да изчислим цената.');
            }
        }, 500);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [loading, isCustomPackageExpanded, customClauseAmounts, settlement_id, distance_to_water_id, quoteRetry]);

    // Handle promotional code input change
    const handlePromoCodeChange = (e) => {
        setPromoCode(e.target.value);
        // Reset validation state when the code changes
        setPromoCodeValid(false);
        setPromoDiscount(null);
        setPromoCodeId(null);
        if (promoCodeError) {
            setPromoCodeError('');
        }
    };

    // Validate promotional code
    const validatePromoCode = async () => {
        if (!promoCode.trim()) {
            setPromoCodeError('Моля, въведете промоционален код');
            return;
        }

        setValidatingPromo(true);
        setPromoCodeError('');

        try {
            const response = await api.post('/api/v1/promotional-codes/validate', {code: promoCode.trim()});

            if (response.data.valid) {
                setPromoCodeValid(true);
                setPromoDiscount(response.data.discountPercentage);
                setPromoCodeId(response.data.id);

            } else {
                setPromoCodeValid(false);
                setPromoCodeError(response.data.message || 'Невалиден промоционален код');
            }
        } catch (error) {
            console.error('Error validating promotional code:', error);
            setPromoCodeError(error.response?.data?.message || 'Грешка при валидиране на кода. Моля, опитайте отново.');
            setPromoCodeValid(false);
        } finally {
            setValidatingPromo(false);
        }
    };

    const calcEarthquakeAmount = (clause1Value, clause2Value, clause3Value) => {
        if (typeof clause1Value === 'undefined' || isNaN(clause1Value)) {
            clause1Value = 0.0;
        }
        if (typeof clause2Value === 'undefined' || isNaN(clause2Value)) {
            clause2Value = 0.0;
        }
        if (typeof clause3Value === 'undefined' || isNaN(clause3Value)) {
            clause3Value = 0.0;
        }

        return parseFloat(clause1Value) + parseFloat(clause2Value) + parseFloat(clause3Value);
    }

    const handleClauseAmountChange = (clauseId, value) => {
        // For input fields, we need to validate the value
        // 6 - Земетресение
        // 14 - Разходи за отключване на брава
        // 15 - Гражданска отговорност за вреди, причинени от домашни любимци и злополука на домашен любимец
        // 16 - Разходи за издаване на документи
        if (isClauseWithCheckbox(clauseId)) {
            // Only allow numeric values (digits and decimal point)
            if (value === '' || /^\d*\.?\d*$/.test(value)) {
                // Update the value for the current clause
                setCustomClauseAmounts(prev => {
                    return {
                        ...prev,
                        [clauseId]: value
                    };
                });

            }
            return;
        }

        const stringValue = value.toString();

        // Update the value for the current clause
        setCustomClauseAmounts(prev => {
            const updatedAmounts = {
                ...prev,
                [clauseId]: stringValue
            };

            // If-clause 1, 2 or 3 was changed and the clause 6 checkbox is checked, update clause 6 value
            if ((clauseId === 1 || clauseId === 2 || clauseId === getSolarClauseId()) && clauseCheckboxes[6]) {
                const clause1Value = clauseId === 1 ? stringValue : prev[1];
                const clause2Value = clauseId === 2 ? stringValue : prev[2];
                const clause3Value = clauseId === getSolarClauseId() ? stringValue : prev[3];
                updatedAmounts[6] = calcEarthquakeAmount(clause1Value, clause2Value, clause3Value).toString();
            }

            return capFloodAmounts(updatedAmounts, clauseConfig);
        });

    };

    const handleClauseCheckboxChange = (clauseId) => {
        // Get the current state of the clicked checkbox
        const newCheckedState = !clauseCheckboxes[clauseId];

        if (clauseId === 6) {
            // Only update checkbox 6
            setClauseCheckboxes(prev => ({
                ...prev,
                [clauseId]: newCheckedState
            }));

            // If checking checkbox 6, calculate the sum of clause 1, 2 and 3
            if (newCheckedState) {
                let clause6Value = '';
                let clause1Value = customClauseAmounts[1];
                let clause2Value = customClauseAmounts[2];
                let clause3Value = customClauseAmounts[3];
                clause6Value = calcEarthquakeAmount(clause1Value, clause2Value, clause3Value).toString();

                setCustomClauseAmounts(prev => ({
                    ...prev,
                    [clauseId]: clause6Value
                }));
            } else {
                // If unchecking, clear the value of clause 6
                setCustomClauseAmounts(prev => ({
                    ...prev,
                    6: ''
                }));
            }
        } else if (clauseId === 15) {
            setClauseCheckboxes(prev => ({
                ...prev,
                [clauseId]: newCheckedState
            }));

            setCustomClauseAmounts(prev => ({
                ...prev,
                [clauseId]: newCheckedState ? window.initialFormData.tariff_amount_coverages[clauseId]?.tariff_amount_coverage ?? '' : '',
            }));
        } else {
            // For checkboxes 14 and 16, update both to the same state
            setClauseCheckboxes(prev => ({
                ...prev,
                14: newCheckedState,
                16: newCheckedState
            }));

            // If checking, set the input values for clauses 14 and 16
            if (newCheckedState) {
                setCustomClauseAmounts(prev => ({
                    ...prev,
                    14: window.initialFormData.tariff_amount_coverages[14].tariff_amount_coverage,
                    16: window.initialFormData.tariff_amount_coverages[16].tariff_amount_coverage,
                }));
            } else {
                // If unchecking, clear the values for clauses 14 and 16
                setCustomClauseAmounts(prev => ({
                    ...prev,
                    14: '',
                    16: ''
                }));
            }
        }
    };

    const handleCustomPackageSelect = () => {
        if (!quoteReady || validatingPromo) return;
        // Validate the required clause and that at least one field is filled in
        // Check if-clause id = 1 has a valid value between min and max
        const clause1Value = customClauseAmounts[1];
        const clause1ValueNum = parseFloat(clause1Value);
        const clause1Min = clauseConfig[1]?.min || 100000;
        const clause1Max = clauseConfig[1]?.max || 2000000;

        if (!clause1Value || clause1Value === '' || clause1Value === '0' || isNaN(clause1ValueNum) || clause1ValueNum < clause1Min || clause1ValueNum > clause1Max) {
            setValidationError(`Клауза "Пожар и щети - Недвижимо имущество" е задължителна и стойността трябва да бъде между ${clause1Min.toLocaleString()} и ${clause1Max.toLocaleString()} ${currencySymbol}`);
            return; // Don't proceed if validation fails
        }

        // Наводнение (до/над 500 м) <= Пожар и щети - Недвижимо имущество
        const floodClauseOverCap = floodClauseIds.find(id => parseFloat(customClauseAmounts[id]) > clause1ValueNum);
        if (floodClauseOverCap !== undefined) {
            const floodClauseName = allClauses.find(clause => clause.id === floodClauseOverCap)?.name || 'Наводнение';
            setValidationError(`Застрахователната сума по клауза "${floodClauseName}" не може да надвишава тази по клауза "Пожар и щети - Недвижимо имущество" (${clause1ValueNum.toLocaleString()} ${currencySymbol})`);
            return;
        }

        // Пожари и щети на имущество - Соларни инсталации
        if (formData.estate_type_id === '4' && customClauseAmounts[3]) {
            const clause3Value = customClauseAmounts[3];
            const clause3ValueNum = parseFloat(clause3Value);
            const clause3Max = clauseConfig[3]?.max || 15000;

            if (!isNaN(clause1ValueNum) && clause3ValueNum > clause3Max) {
                setValidationError(`Клауза "Пожари и щети на имущество - Соларни инсталации" е задължителна и стойността трябва да бъде до ${clause3Max.toLocaleString()} ${currencySymbol}`);
                return; // Don't proceed if validation fails
            }
        }

        // Check if-clause id = 7 has a valid value between min and max
        const clause7Value = customClauseAmounts[7];
        const clause7ValueNum = parseFloat(clause7Value);
        const clause7Min = clauseConfig[7]?.min || 0;
        const clause7Max = clauseConfig[7]?.max || 20000;

        if (clause7Value && +clause7Value > 0 && (clause7ValueNum < clause7Min || clause7ValueNum > clause7Max)) {
            setValidationError(`Стойността на клауза "Кражба чрез взлом, кражба с техническо средство и грабеж" трябва да бъде между ${clause7Min.toLocaleString()} и ${clause7Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 8 has a valid value between min and max
        const clause8Value = customClauseAmounts[8];
        const clause8ValueNum = parseFloat(clause8Value);
        const clause8Min = clauseConfig[8]?.min || 0;
        const clause8Max = clauseConfig[8]?.max || 50000;

        if (clause8Value && +clause8Value > 0 && (clause8ValueNum < clause8Min || clause8ValueNum > clause8Max)) {
            setValidationError(`Стойността на клауза "Гражданска отговорност към трети лица" трябва да бъде между ${clause8Min.toLocaleString()} и ${clause8Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 9 has a valid value between min and max
        const clause9Value = customClauseAmounts[9];
        const clause9ValueNum = parseFloat(clause9Value);
        const clause9Min = clauseConfig[9]?.min || 0;
        const clause9Max = clauseConfig[9]?.max || 15000;

        if (clause9Value && +clause9Value > 0 && (clause9ValueNum < clause9Min || clause9ValueNum > clause9Max)) {
            setValidationError(`Стойността на клауза "Наем за алтернативно настаняване" трябва да бъде между ${clause9Min.toLocaleString()} и ${clause9Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 10 has a valid value between min and max
        const clause10Value = customClauseAmounts[10];
        const clause10ValueNum = parseFloat(clause10Value);
        const clause10Min = clauseConfig[10]?.min || 0;
        const clause10Max = clauseConfig[10]?.max || 50000;

        if (clause10Value && +clause10Value > 0 && (clause10ValueNum < clause10Min || clause10ValueNum > clause10Max)) {
            setValidationError(`Стойността на клауза "Злополука на член от семейството/домакинството" трябва да бъде между ${clause10Min.toLocaleString()} и ${clause10Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 11 has a valid value between min and max
        const clause11Value = customClauseAmounts[11];
        const clause11ValueNum = parseFloat(clause11Value);
        const clause11Min = clauseConfig[11]?.min || 0;
        const clause11Max = clauseConfig[11]?.max || 15000;

        if (clause11Value && +clause11Value > 0 && (clause11ValueNum < clause11Min || clause11ValueNum > clause11Max)) {
            setValidationError(`Стойността на клауза "Загуба на доход от наем" трябва да бъде между ${clause11Min.toLocaleString()} и ${clause11Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 12 has a valid value between min and max
        const clause12Value = customClauseAmounts[12];
        const clause12ValueNum = parseFloat(clause12Value);
        const clause12Min = clauseConfig[12]?.min || 0;
        const clause12Max = clauseConfig[12]?.max || 2000000;

        if (clause12Value && +clause12Value > 0 && (clause12ValueNum < clause12Min || clause12ValueNum > clause12Max)) {
            setValidationError(`Стойността на клауза "Късо съединение и токов удар на ел. инсталации и/или уреди" трябва да бъде между ${clause12Min.toLocaleString()} и ${clause12Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 13 has a valid value between min and max
        const clause13Value = customClauseAmounts[13];
        const clause13ValueNum = parseFloat(clause13Value);
        const clause13Min = clauseConfig[13]?.min || 0;
        const clause13Max = clauseConfig[13]?.max || 50000;

        if (clause13Value && +clause13Value > 0 && (clause13ValueNum < clause13Min || clause13ValueNum > clause13Max)) {
            setValidationError(`Стойността на клауза "Щети вследствие на опит за кражба чрез взлом или грабеж" трябва да бъде между ${clause13Min.toLocaleString()} и ${clause13Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if-clause id = 15 has a valid value between min and max
        const clause15Value = customClauseAmounts[15];
        const clause15ValueNum = parseFloat(clause15Value);
        const clause15Min = clauseConfig[15]?.min || 0;
        const clause15Max = clauseConfig[15]?.max || 500;

        if (clause15Value && +clause15Value > 0 && (clause15ValueNum < clause15Min || clause15ValueNum > clause15Max)) {
            setValidationError(`Стойността на клауза "Гражданска отговорност за вреди, причинени от домашни любимци и злополука на домашен любимец" трябва да бъде между ${clause15Min.toLocaleString()} и ${clause15Max.toLocaleString()} ${currencySymbol}`);
            return;
        }

        // Check if clause 6 is filled when its checkbox is checked
        if (clauseCheckboxes[6]) {
            const clause6Value = customClauseAmounts[6];

            if (!clause6Value || clause6Value === '' || clause6Value === '0') {
                setValidationError('Моля, попълнете стойност за клауза Земетресение.');
                return; // Don't proceed if validation fails
            }
        }

        // Check if clauses 14 and 16 are filled when both checkboxes are checked
        if (clauseCheckboxes[14] && clauseCheckboxes[16]) {
            const clause14Value = customClauseAmounts[14];
            const clause16Value = customClauseAmounts[16];

            if (!clause14Value || clause14Value === '' || clause14Value === '0' ||
                !clause16Value || clause16Value === '' || clause16Value === '0') {
                setValidationError('Моля, попълнете стойности за клаузи "Разходи за отключване на брава" и "Разходи за издаване на документи".');
                return; // Don't proceed if validation fails
            }
        }

        // Check if at least one input field has a valid value
        const hasValidInput = Object.values(customClauseAmounts).some(
            value => value !== '' && value !== '0' && parseFloat(value) > 0
        );

        if (!hasValidInput) {
            setValidationError('Моля, въведете поне една стойност преди да продължите.');
            return; // Don't proceed if validation fails
        } else {
            setValidationError(''); // Clear any previous error
        }

        // Mark custom package as selected
        setIsCustomPackageSelected(true);

        // Deselect all presets
        const resetSelectedRisks = {};
        Object.keys(selectedRisks).forEach(key => {
            resetSelectedRisks[key] = false;
        });
        setSelectedRisks(resetSelectedRisks);

        // Create a custom clauses array for the selected tariff
        const customClauses = [];
        Object.entries(customClauseAmounts).forEach(([clauseId, amount]) => {
            const clauseIdInt = parseInt(clauseId);

            // Special handling for clauses 6, 14 and 16
            if (clauseIdInt === 6 || clauseIdInt === 14 || clauseIdInt === 16) {
                // Find the clause in allClauses
                const clause = allClauses.find(c => c.id === clauseIdInt);
                if (clause) {
                    // If the checkbox is checked, include with value (which should be 150)
                    // If the checkbox is unchecked, include with empty value
                    customClauses.push({
                        id: `custom-${clauseId}`,
                        insurance_clause: clause,
                        tariff_amount: clauseCheckboxes[clauseIdInt] ? amount : ''
                    });
                }
            }
            // For all other clauses, only include those with non-zero amounts
            else if (amount && parseFloat(amount) > 0) {
                // Find the clause in allClauses
                const clause = allClauses.find(c => c.id === clauseIdInt);
                if (clause) {
                    customClauses.push({
                        id: `custom-${clauseId}`,
                        insurance_clause: clause,
                        tariff_amount: amount
                    });
                }
            }
        });

        // Set the selected tariff for the custom package
        setSelectedTariff({
            name: 'Пакет по избор',
            pricingSource: customPackageStatistics.pricingSource,
            statistics: customPackageStatistics.statistics,
            discount_percent: customPackageStatistics.discount_percent,
            tax_percent: customPackageStatistics.tax_percent,
            tariff_preset_clauses: customClauses
        });

        // Go directly to the next step without changing the button state
        nextStep();
    };

    if (loading) {
        return <LoadingSpinner/>;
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

    if (!formData.settlement_id || !formData.distance_to_water_id) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="text-white">Please complete the previous step to view available tariff presets.</div>
            </div>
        );
    }

    return (
        <form onSubmit={event => event.preventDefault()} className="space-y-6">
            <Typography variant="h5" gutterBottom color="white" sx={{fontWeight: 'medium', mb: 3}}>
                Покрити рискове
            </Typography>
            {promoCodeValid && <p role="status">Приложен код {promoCode} · допълнителна отстъпка {promoDiscount}%</p>}
            <div className="bg-white p-3 sm:p-4 rounded-xl mb-3 sm:mb-4 border border-gray-200 shadow-sm">
                <h3 id="package-choice-heading" tabIndex={-1} className="text-base sm:text-lg font-medium text-gray-800 mb-2 sm:mb-3">
                    {isCustomPackageExpanded ? 'Настройте свой пакет' : 'Изберете пакет'}
                </h3>

                <div className="space-y-2 sm:space-y-3">
                    {!isCustomPackageExpanded && (
                        <p className="text-sm text-gray-600">Изберете пакет, за да видите покритията и лимитите.</p>
                    )}
                    {!isCustomPackageExpanded && tariffPresets.filter(preset => preset.active).map(preset => {
                        const insuredSum = preset.tariff_preset_clauses.find(clause => clause.insurance_clause.id === 1)?.tariff_amount || 0;
                        const price = CalcStatisticsService.calculate(
                            preset.statistics.total_premium, preset.tax_percent, preset.discount_percent, promoDiscount
                        );

                        return (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleRiskChange(preset.id)}
                                className="flex w-full items-center justify-between gap-2 rounded-lg border border-gray-300 bg-gray-100 p-3 text-left hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:p-4"
                            >
                                <span>
                                    <span className="block text-xs text-gray-600">{preset.name}</span>
                                    <span className="font-semibold text-gray-800">{formatCurrency(insuredSum, 0)} {currencySymbol}</span>
                                    {!isCustomPackageSelected && selectedRisks[preset.id] && (
                                        <CheckCircle className="ml-1 text-primary" fontSize="small" />
                                    )}
                                </span>
                                <span className="shrink-0 text-right">
                                    {price.totalAmountWithoutDiscount > price.totalAmount && (
                                        <del className="block whitespace-nowrap text-xs text-gray-600">
                                            {formatCurrency(price.totalAmountWithoutDiscount)} {currencySymbol}
                                        </del>
                                    )}
                                    <span className="block whitespace-nowrap font-semibold text-primary">
                                        {formatCurrency(price.totalAmount)} {currencySymbol}
                                    </span>
                                    <span className="block text-xs text-gray-600">за година</span>
                                </span>
                            </button>
                        );
                    })}

                    {/* Custom package */}
                    <div className="border border-gray-300 rounded-lg overflow-clip shadow-sm mt-4">
                        <button
                            type="button"
                            className="w-full text-left px-4 py-3 bg-gray-100 text-primary font-semibold hover:bg-gray-200"
                            aria-expanded={isCustomPackageExpanded}
                            onClick={toggleCustomPackage}
                        >
                            {isCustomPackageExpanded ? 'Към готовите пакети' : 'Създайте свой пакет'}
                        </button>

                        {/* Custom Package Accordion Content */}
                        {isCustomPackageExpanded && (
                            <div className="p-3 bg-gray-50">
                                <p className="mb-3 text-sm text-gray-700">
                                    Добавете нужните покрития. Сума 0 означава, че покритието не е избрано.
                                </p>
                                <div className="sticky top-[max(0.5rem,env(safe-area-inset-top))] z-20 mb-3 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-gray-800 shadow-sm">
                                    <div className="flex items-center justify-between gap-2" role="status">
                                        {quoteReady ? (
                                            <>
                                                <span className="text-sm font-medium">Годишна премия</span>
                                                <strong className="shrink-0 whitespace-nowrap text-primary">
                                                    {formatCurrency(customPrice.totalAmount)} {currencySymbol}
                                                </strong>
                                            </>
                                        ) : <span className="text-sm text-primary">{quoteError || 'Изчисляваме цената…'}</span>}
                                    </div>
                                    {quoteError && <button type="button" className="mt-1 text-sm underline" onClick={() => setQuoteRetry(value => value + 1)}>Опитайте отново</button>}
                                </div>

                                {/* Header - hidden on mobile */}
                                <div className="hidden sm:flex justify-between border-b border-gray-300 py-1 mb-1">
                                    <div className="font-medium text-gray-800 text-sm sm:text-base">Клаузи</div>
                                    <div className="font-medium text-gray-800 text-sm sm:text-base">Застрахователна
                                        сума
                                    </div>
                                </div>

                                {/* Clause rows with input fields - mobile optimized */}
                                <div className="space-y-1">
                                    {allClauses.map((clause) => {
                                        if (clause.id === getSolarClauseId() && !isSolarByEstateTypeApplicable(formData.estate_type_id)) return null;

                                        const maximum = getClauseMaximum(clause.id, clauseConfig, customClauseAmounts);
                                        const minimum = clauseConfig[clause.id]?.min ?? (clause.id === 1 ? 100000 : 0);
                                        const amount = Number(customClauseAmounts[clause.id] ?? minimum);

                                        return (
                                            <div key={clause.id}
                                                 className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-gray-200 py-2.5 sm:py-2">
                                                <div
                                                    className="flex items-start sm:items-center text-gray-800 text-sm sm:text-base pr-2 flex-1 mb-1.5 sm:mb-0">
                        <span
                            className={`leading-tight ${clause.id === getSolarClauseId() ? 'blink-text text-primary-darker' : ''}`}>
                          {clause.name}
                        </span>
                                                    {clause.description && (
                                                        <InfoModal
                                                            title={clause.name}
                                                            content={formatDescription(clause.description)}
                                                            icon={<EyeIcon
                                                                className="ml-1 text-primary flex-shrink-0 h-5 w-5"/>}
                                                        />
                                                    )}
                                                </div>
                                                <div className="w-full sm:w-40">
                                                    {clause.allow_custom_amount && (
                                                        <div className="relative rounded-md">
                                                            {(clause.id === 6 || clause.id === 14 || clause.id === 15 || clause.id === 16) && (
                                                                <div
                                                                    className="absolute left-0 top-0 bottom-0 flex items-center pl-3 sm:pl-2 z-10">
                                                                    <div className="p-1.5 sm:p-0.5 -m-1.5 sm:-m-0.5">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={Boolean(clauseCheckboxes[clause.id])}
                                                                            onChange={() => handleClauseCheckboxChange(clause.id)}
                                                                            className="h-5 w-5 sm:h-4 sm:w-4 text-primary focus:ring-primary border-gray-300 rounded touch-manipulation"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            )}
                                                            {isClauseWithCheckbox(clause.id) ? (
                                                                // Original input field implementation for clauses 6, 14, 15, 16
                                                                <>
                                                                    <input
                                                                        type="text"
                                                                        inputMode="numeric"
                                                                        value={customClauseAmounts[clause.id] ?? ''}
                                                                        onChange={(e) => handleClauseAmountChange(clause.id, e.target.value)}
                                                                        placeholder={(window.initialFormData.tariff_amount_coverages[clause.id] && window.initialFormData.tariff_amount_coverages[clause.id].tariff_amount_coverage) || "Сума"}
                                                                        className={`w-full pr-12 pl-11 sm:pl-8 py-4 sm:py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary text-black text-base touch-manipulation bg-gray-100`}
                                                                        readOnly={true}
                                                                        {...((clause.id === 6 && clauseCheckboxes[6]) || (clause.id === 15 && clauseCheckboxes[15]) ? {
                                                                            required: true
                                                                        } : (clause.id === 14 || clause.id === 16) && clauseCheckboxes[14] && clauseCheckboxes[16] ? {
                                                                            required: true
                                                                        } : {})}
                                                                    />
                                                                    <div
                                                                        className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                                        <span
                                                                            className="text-gray-700 text-sm sm:text-base font-medium">{currencySymbol}</span>
                                                                    </div>
                                                                </>
                                                            ) : (
                                                                <ClauseAmountControl
                                                                    name={clause.name}
                                                                    value={amount}
                                                                    minimum={minimum}
                                                                    maximum={maximum}
                                                                    step={clauseConfig[clause.id]?.step ?? defaultClauseSteps[clause.id] ?? 10}
                                                                    currencySymbol={currencySymbol}
                                                                    onChange={value => handleClauseAmountChange(clause.id, value)}
                                                                />
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Statistics section - same design as tariff presets */}
                                {quoteReady && <details className="mt-4 sm:mt-6 rounded-lg overflow-hidden border border-gray-300 shadow-md">
                                    <summary className="cursor-pointer bg-white p-3 text-gray-800">Разбивка на цената</summary>
                                    <div className="border-b border-gray-200 bg-gray-100 p-2.5 sm:p-3">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                                            <div className="flex items-start sm:items-center mb-1 sm:mb-0">
                                                <span
                                                    className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-2 mt-1 sm:mt-0 flex-shrink-0"></span>
                                                <span
                                                    className="uppercase text-gray-800 text-xs sm:text-sm font-medium leading-tight">
                          Застрахователна премия
                        </span>
                                            </div>
                                            <div
                                                className="text-primary font-semibold text-sm sm:text-base sm:ml-2 self-end sm:self-auto">
                                                {formatCurrency(
                                                    customPrice.insurancePremiumAmount
                                                )} {currencySymbol}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="border-b border-gray-200 bg-gray-100 p-2.5 sm:p-3">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                                            <div className="flex items-start sm:items-center mb-1 sm:mb-0">
                                                <span
                                                    className="inline-block w-2 h-2 bg-green-500 rounded-full mr-2 mt-1 sm:mt-0 flex-shrink-0"></span>
                                                <span
                                                    className="uppercase text-gray-800 text-xs sm:text-sm font-medium leading-tight">
                          Застрахователна премия след отстъпка {customPackageStatistics.discount_percent}%
                        </span>
                                            </div>
                                            <div
                                                className="text-primary font-semibold text-sm sm:text-base sm:ml-2 self-end sm:self-auto">
                                                {formatCurrency(
                                                    customPrice.regularDiscountAmount
                                                )} {currencySymbol}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Show premium after promo code if a valid promo code is applied */}
                                    {promoCodeValid && promoDiscount && customPackageStatistics.statistics.discounted_premium && (
                                        <div className="border-b border-gray-200 bg-gray-100 p-3">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center">
                                                    <span
                                                        className="inline-block w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                                                    <span
                                                        className="uppercase text-gray-800 text-xs sm:text-sm font-medium">
                              Застрахователна премия след приложен промо код {promoDiscount}%
                            </span>
                                                </div>
                                                <div
                                                    className="font-semibold text-base sm:text-lg ml-2 whitespace-nowrap">
                            <span className="text-primary">
                              {formatCurrency(
                                  customPrice.promoDiscountAmount
                              )} {currencySymbol}
                            </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="border-b border-gray-200 bg-gray-100 p-2.5 sm:p-3">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                                            <div className="flex items-start sm:items-center mb-1 sm:mb-0">
                                                <span
                                                    className="inline-block w-2 h-2 bg-yellow-500 rounded-full mr-2 mt-1 sm:mt-0 flex-shrink-0"></span>
                                                <span
                                                    className="uppercase text-gray-800 text-xs sm:text-sm font-medium leading-tight">
                          Данък върху застрахователната премия {customPackageStatistics.tax_percent}%
                        </span>
                                            </div>
                                            <div
                                                className="text-primary font-semibold text-sm sm:text-base sm:ml-2 self-end sm:self-auto">
                                                {formatCurrency(
                                                    customPrice.taxAmount
                                                )} {currencySymbol}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="border-b border-gray-200 bg-gray-100 p-2.5 sm:p-3">
                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                                            <div className="flex items-start sm:items-center mb-1.5 sm:mb-0">
                                                <span
                                                    className="inline-block w-3 h-3 bg-red-500 rounded-full mr-2 mt-0.5 sm:mt-0 flex-shrink-0"></span>
                                                <span
                                                    className="uppercase text-gray-800 text-xs sm:text-sm font-medium leading-tight">
                          Общо дължима сума за една година
                        </span>
                                            </div>
                                            <div
                                                className="text-primary font-semibold text-sm sm:text-base sm:ml-2 self-end sm:self-auto pulse">
                                                {formatCurrency(
                                                    customPrice.totalAmount
                                                )} {currencySymbol}
                                            </div>
                                        </div>
                                    </div>
                                </details>}

                                {/* Choose button for custom package */}
                                <div className="flex flex-col w-full sm:items-center mt-5">
                                    {validationError && (
                                        <div
                                            className="mb-3 text-red-600 text-sm text-center w-full bg-red-100 p-2 rounded-md border border-red-300">
                                            {validationError}
                                        </div>
                                    )}
                                    <ProceedButton
                                        onClick={handleCustomPackageSelect}
                                        disabled={!quoteReady || validatingPromo}
                                        text={isCustomPackageSelected ? 'ИЗБРАНО ✓' : 'ИЗБЕРИ'}
                                        showIcon={!isCustomPackageSelected}
                                        className={`w-full sm:w-auto px-6 sm:px-8 shadow-md min-h-[56px] sm:min-h-0`}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Promotional Code Section */}
            <details className="rounded-lg border border-white/30 p-3">
                <summary className="cursor-pointer">Имате промокод?</summary>
                <label htmlFor="promotional_code"
                       className="block text-sm sm:text-base font-medium text-white mb-1 sm:mb-2">
                    Имате промоционален код?
                </label>
                <div className="mt-1 relative rounded-md shadow-sm">
                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex-grow relative">
                            <div className="relative w-full">
                                <input
                                    type="text"
                                    id="promotional_code"
                                    value={promoCode}
                                    onChange={handlePromoCodeChange}
                                    placeholder="Въведете промоционален код"
                                    className={`w-full p-2 rounded-md border ${promoCodeError ? 'border-red-500' : 'border-gray-300'} focus:outline-none focus:ring-primary focus:border-primary text-black`}
                                    disabled={promoCodeValid || validatingPromo}
                                />
                                {promoCodeError && (
                                    <ErrorIcon/>
                                )}
                            </div>
                            {promoCodeError &&
                                <div className="text-sm sm:text-base text-red-300 mt-1">{promoCodeError}</div>}
                        </div>
                        <div>
                            <button
                                type="button"
                                onClick={validatePromoCode}
                                disabled={promoCodeValid || validatingPromo || !promoCode.trim()}
                                className={`inline-flex items-center justify-center py-4 sm:py-2.5 px-6 sm:px-5 border border-transparent shadow-sm text-base sm:text-base font-medium rounded-full text-white ${promoCodeValid ? 'bg-green-600' : 'bg-[#6b1021] hover:bg-[#5a0d1c] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#6b1021] transition-all duration-200 hover:scale-105'} disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto touch-manipulation min-h-[56px] sm:min-h-0`}
                            >
                                {validatingPromo ? 'Проверка...' : promoCodeValid ? 'Приложен' : 'Приложи'}
                            </button>
                        </div>
                    </div>
                </div>
            </details>

            <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-0 mt-4 sm:mt-6">
                <BackButton onClick={prevStep} className="shadow-md"/>
            </div>
        </form>
    );
};

export default CoveredRisksForm;
