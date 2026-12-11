const VALID_TYPES = new Set(['income', 'expense']);

const roundMoney = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

const getAmount = (transaction) => {
    const amount = transaction && transaction.amount;

    return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
        ? amount
        : null;
};

const getType = (transaction) => {
    const type = transaction && transaction.type;

    return typeof type === 'string' && VALID_TYPES.has(type.trim().toLowerCase())
        ? type.trim().toLowerCase()
        : null;
};

const getMonth = (transaction) => {
    const date = transaction && transaction.date;

    if (!(date instanceof Date) && (typeof date !== 'string' || date.trim() === '')) {
        return null;
    }

    const parsedDate = date instanceof Date ? date : new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return null;
    }

    return `${parsedDate.getUTCFullYear()}-${String(parsedDate.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getCategory = (transaction) => {
    const category = transaction && transaction.category;

    return typeof category === 'string' && category.trim()
        ? category.trim()
        : 'Uncategorized';
};

const normalizeTransactions = (transactions) => {
    if (!Array.isArray(transactions)) {
        throw new TypeError('transactions must be an array');
    }

    return transactions;
};

const normalizeId = (id) => {
    if (id === null || id === undefined) {
        return null;
    }

    const normalized = String(id).trim();
    return normalized || null;
};

const filterTransactionsByUser = (transactions, userId) => {
    const normalizedUserId = normalizeId(userId);

    if (!normalizedUserId) {
        throw new TypeError('userId is required');
    }

    return normalizeTransactions(transactions).filter((transaction) => (
        normalizeId(
            transaction && (
                transaction.userId
                || (transaction.user && (transaction.user._id !== undefined ? transaction.user._id : transaction.user.id))
                || (transaction.user !== undefined ? transaction.user : null)
            )
        ) === normalizedUserId
    ));
};

const calculateTotal = (transactions, type) => {
    const total = normalizeTransactions(transactions).reduce((sum, transaction) => {
        if (getType(transaction) !== type) {
            return sum;
        }

        const amount = getAmount(transaction);
        return amount === null ? sum : sum + amount;
    }, 0);

    return roundMoney(total);
};

const calculateTotalIncome = (transactions) => calculateTotal(transactions, 'income');

const calculateTotalExpenses = (transactions) => calculateTotal(transactions, 'expense');

const calculateFinancialTotals = (transactions) => {
    const income = calculateTotalIncome(transactions);
    const expenses = calculateTotalExpenses(transactions);
    const balance = roundMoney(income - expenses);

    return {
        income,
        expenses,
        balance,
        savingsPercentage: income === 0 ? 0 : roundMoney((balance / income) * 100)
    };
};

const calculateAvailableBalance = (transactions) => roundMoney(
    calculateTotalIncome(transactions) - calculateTotalExpenses(transactions)
);

const calculateSavingsPercentage = (transactions) => {
    const income = calculateTotalIncome(transactions);

    if (income === 0) {
        return 0;
    }

    return roundMoney((calculateAvailableBalance(transactions) / income) * 100);
};

const calculateExpenseBreakdown = (transactions) => {
    const totals = new Map();

    normalizeTransactions(transactions).forEach((transaction) => {
        if (getType(transaction) !== 'expense') {
            return;
        }

        const amount = getAmount(transaction);

        if (amount === null) {
            return;
        }

        const category = getCategory(transaction);
        totals.set(category, (totals.get(category) || 0) + amount);
    });

    const categories = Object.fromEntries(
        Array.from(totals.entries())
            .sort(([categoryA], [categoryB]) => categoryA.localeCompare(categoryB))
            .map(([category, amount]) => [category, roundMoney(amount)])
    );

    let highest = null;
    Object.entries(categories).forEach(([category, amount]) => {
        if (!highest || amount > highest.amount) {
            highest = { category, amount };
        }
    });

    return { categories, highest };
};

const calculateCategoryWiseExpenses = (transactions) => calculateExpenseBreakdown(transactions).categories;

const calculateMonthlyIncomeAndExpenses = (transactions) => {
    const totals = new Map();

    normalizeTransactions(transactions).forEach((transaction) => {
        const type = getType(transaction);
        const amount = getAmount(transaction);
        const month = getMonth(transaction);

        if (!type || amount === null || !month) {
            return;
        }

        if (!totals.has(month)) {
            totals.set(month, { income: 0, expenses: 0 });
        }

        const monthlyTotal = totals.get(month);
        monthlyTotal[type === 'income' ? 'income' : 'expenses'] += amount;
    });

    return Array.from(totals.entries())
        .sort(([monthA], [monthB]) => monthA.localeCompare(monthB))
        .map(([month, total]) => ({
            month,
            income: roundMoney(total.income),
            expenses: roundMoney(total.expenses),
            balance: roundMoney(total.income - total.expenses)
        }));
};

const identifyHighestExpenseCategory = (transactions) => {
    return calculateExpenseBreakdown(transactions).highest;
};

module.exports = {
    calculateTotalIncome,
    calculateTotalExpenses,
    calculateFinancialTotals,
    calculateAvailableBalance,
    calculateSavingsPercentage,
    calculateCategoryWiseExpenses,
    calculateExpenseBreakdown,
    calculateMonthlyIncomeAndExpenses,
    identifyHighestExpenseCategory,
    filterTransactionsByUser
};
