const CalcStatisticsService = {
    forTariff(tariff, promoDiscount = 0) {
        const { statistics, tax_percent: tax, discount_percent: discount } = tariff;
        const calculated = this.calculate(statistics.total_premium, tax, discount, promoDiscount);
        if (tariff.pricingSource !== 'original-custom') return calculated;

        const regularDiscountAmount = Number(statistics.discounted_premium);
        if (!(Number(promoDiscount) > 0)) {
            return {
                ...calculated,
                regularDiscountAmount,
                taxAmount: Number(statistics.tax_amount),
                totalAmount: Number(statistics.total_amount)
            };
        }

        // The original PDF rounds the promo discount before subtracting it.
        const premiumCents = Math.round(Number(statistics.total_premium) * 100);
        const afterDiscountCents = Math.round(regularDiscountAmount * 100);
        const promoPremiumCents = afterDiscountCents - Math.round(premiumCents * Number(promoDiscount) / 100);
        const taxCents = Math.round(promoPremiumCents * Number(tax) / 100);
        return {
            ...calculated,
            regularDiscountAmount,
            promoDiscountAmount: promoPremiumCents / 100,
            taxAmount: taxCents / 100,
            totalAmount: (promoPremiumCents + taxCents) / 100
        };
    },
    calculate: (insurancePremiumAmount, taxPercent, regularDiscountPercent, promoDiscountPercent = 0) => {
        insurancePremiumAmount = +insurancePremiumAmount;
        promoDiscountPercent = +promoDiscountPercent;

        const regularDiscountAmount = +((insurancePremiumAmount - (insurancePremiumAmount * (regularDiscountPercent / 100))).toFixed(2));
        let taxAmount = +((regularDiscountAmount * taxPercent / 100).toFixed(2));
        let totalAmount = +((regularDiscountAmount + taxAmount).toFixed(2));
        let promoDiscountAmount = 0.0;
        if (promoDiscountPercent > 0) {
            promoDiscountAmount = +((regularDiscountAmount - (insurancePremiumAmount * (promoDiscountPercent / 100))).toFixed(2));
            taxAmount = +(promoDiscountAmount * taxPercent / 100).toFixed(2);
            totalAmount = +(promoDiscountAmount + taxAmount).toFixed(2);
        }

        const totalAmountWithoutDiscount = +((insurancePremiumAmount + (insurancePremiumAmount * taxPercent / 100)).toFixed(2));

        return {
            insurancePremiumAmount,
            regularDiscountAmount,
            promoDiscountAmount,
            taxAmount,
            totalAmount,
            totalAmountWithoutDiscount
        }
    }
}

export default CalcStatisticsService;
