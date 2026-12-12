const getMonthlyExpenseComparisons = (monthlyTotals) => {
    if (!Array.isArray(monthlyTotals)) {
        throw new TypeError('monthlyTotals must be an array');
    }

    const byMonth = new Map(monthlyTotals.map((month) => [month.month, month]));
    const comparisons = [];

    monthlyTotals.forEach((current) => {
        if (typeof current.month !== 'string' || !/^\d{4}-\d{2}$/.test(current.month)) {
            return;
        }

        const [year, month] = current.month.split('-').map(Number);
        const previousDate = new Date(Date.UTC(year, month - 2, 1));
        const previousMonth = `${previousDate.getUTCFullYear()}-${String(previousDate.getUTCMonth() + 1).padStart(2, '0')}`;
        const previous = byMonth.get(previousMonth);

        if (!previous || !Number.isFinite(previous.expenses) || !Number.isFinite(current.expenses)) {
            return;
        }

        const change = Math.round((current.expenses - previous.expenses + Number.EPSILON) * 100) / 100;

        comparisons.push({
            month: current.month,
            previousMonth,
            previousExpenses: previous.expenses,
            expenses: current.expenses,
            change,
            changePercentage: previous.expenses === 0
                ? null
                : Math.round((change / previous.expenses) * 10000) / 100
        });
    });

    return comparisons;
};

const generateInsights = ({ totals, highestExpenseCategory, monthlyTotals }) => {
    if (!totals || typeof totals !== 'object' || !Array.isArray(monthlyTotals)) {
        throw new TypeError('totals and monthlyTotals are required');
    }

    const spendingObservations = [];
    if (totals.expenses === 0) {
        spendingObservations.push('No valid expenses were found in the selected transactions.');
    } else if (totals.expenses > totals.income) {
        spendingObservations.push('Expenses exceed income for the selected transactions.');
    } else {
        spendingObservations.push('Expenses are within recorded income for the selected transactions.');
    }

    if (highestExpenseCategory) {
        spendingObservations.push(
            `${highestExpenseCategory.category} is the highest expense category at ${highestExpenseCategory.amount}.`
        );
    }

    const savingsObservations = totals.income === 0
        ? ['Savings percentage is unavailable because no valid income was recorded.']
        : totals.balance < 0
            ? [`Spending exceeds income by ${Math.abs(totals.balance)}.`]
            : [`Available balance is ${totals.balance} (${totals.savingsPercentage}% of income).`];

    const monthlyExpenseComparisons = getMonthlyExpenseComparisons(monthlyTotals);
    const latestComparison = monthlyExpenseComparisons[monthlyExpenseComparisons.length - 1];

    if (latestComparison) {
        const direction = latestComparison.change > 0
            ? 'increased'
            : latestComparison.change < 0
                ? 'decreased'
                : 'did not change';
        const amount = Math.abs(latestComparison.change);
        const percent = latestComparison.changePercentage === null
            ? ''
            : ` (${Math.abs(latestComparison.changePercentage)}%)`;

        spendingObservations.push(
            `Monthly expenses ${direction} by ${amount}${percent} from ${latestComparison.previousMonth} to ${latestComparison.month}.`
        );
    }

    return {
        highestExpenseCategory,
        spendingObservations,
        savingsObservations,
        monthlyExpenseComparisons
    };
};

module.exports = {
    generateInsights,
    getMonthlyExpenseComparisons
};
