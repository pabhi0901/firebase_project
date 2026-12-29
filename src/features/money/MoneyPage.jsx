import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Plus,
  Trash2,
  Download,
  Search,
  AlertTriangle,
  Wallet,
  PiggyBank,
  Repeat,
  Users,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '../../app/AppContext';
import { triggerDownload } from '../../lib/exportImport';

const CURRENCIES = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
};

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'bank', label: 'Bank' },
];

export function formatMoney(paise, currency = 'INR') {
  const sym = CURRENCIES[currency] || '₹';
  const val = (Number(paise) || 0) / 100;
  return `${sym}${val.toLocaleString(undefined, {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function MoneyPage() {
  const {
    todayKey,
    moneyConfig,
    moneyTxByMonth,
    loadMoneyMonth,
    updateMoneyConfig,
    upsertMoneyTx,
    removeMoneyTx,
  } = useApp();

  const [monthKey, setMonthKey] = useState(() => todayKey.slice(0, 7));
  const [tab, setTab] = useState('transactions'); // transactions | budgets | savings | charts

  // Quick Add Transaction
  const [txType, setTxType] = useState('expense');
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState('food');
  const [txDate, setTxDate] = useState(todayKey);
  const [txNote, setTxNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');

  // Filters
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterMethod, setFilterMethod] = useState('all');

  // Category / Budget / Bill / Savings / Debt forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('expense');
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDay, setBillDay] = useState('1');
  const [savTitle, setSavTitle] = useState('');
  const [savTarget, setSavTarget] = useState('');
  const [debtKind, setDebtKind] = useState('lent');
  const [debtPerson, setDebtPerson] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDue, setDebtDue] = useState(todayKey);

  useEffect(() => {
    loadMoneyMonth(monthKey);
  }, [monthKey, loadMoneyMonth]);

  const currency = moneyConfig.currency || 'INR';
  const sym = CURRENCIES[currency] || '₹';
  const categories = moneyConfig.categories || [];
  const monthTxs = moneyTxByMonth[monthKey] || [];

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCat = {};
    for (const tx of monthTxs) {
      if (tx.type === 'income') income += tx.amountPaise || 0;
      else {
        expense += tx.amountPaise || 0;
        byCat[tx.categoryId] = (byCat[tx.categoryId] || 0) + (tx.amountPaise || 0);
      }
    }
    return { income, expense, net: income - expense, byCat };
  }, [monthTxs]);

  const overallBudget = moneyConfig.overallBudgetPaise || 0;
  const overallPct = overallBudget > 0 ? Math.round((totals.expense / overallBudget) * 100) : 0;

  const filteredTxs = useMemo(() => {
    return monthTxs.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterMethod !== 'all' && tx.paymentMethod !== filterMethod) return false;
      if (search.trim()) {
        const catName = categories.find((c) => c.id === tx.categoryId)?.name || '';
        const hay = `${tx.note || ''} ${catName} ${tx.paymentMethod}`.toLowerCase();
        if (!hay.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [monthTxs, filterType, filterMethod, search, categories]);

  const handleAddTx = async (e) => {
    e.preventDefault();
    const num = Number(amountInput);
    if (!num || num <= 0) return;
    const amountPaise = Math.round(num * 100);
    await upsertMoneyTx({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      type: txType,
      amountPaise,
      categoryId,
      date: txDate,
      note: txNote.trim(),
      paymentMethod,
    });
    setAmountInput('');
    setTxNote('');
    setMonthKey(txDate.slice(0, 7));
  };

  const handleExportCSV = () => {
    const rows = [['Date', 'Type', 'Category', 'Amount', 'Currency', 'Method', 'Note']];
    for (const tx of filteredTxs) {
      const cat = categories.find((c) => c.id === tx.categoryId)?.name || tx.categoryId;
      rows.push([
        tx.date,
        tx.type,
        `"${cat.replace(/"/g, '""')}"`,
        ((tx.amountPaise || 0) / 100).toFixed(2),
        currency,
        tx.paymentMethod,
        `"${(tx.note || '').replace(/"/g, '""')}"`,
      ]);
    }
    triggerDownload(`bloom-money-${monthKey}.csv`, rows.map((r) => r.join(',')).join('\n'), 'text/csv');
    toast.success('Money CSV exported');
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const next = [
      ...categories,
      {
        id: `cat_${crypto.randomUUID().slice(0, 6)}`,
        name: newCatName.trim(),
        type: newCatType,
        color: '#ea7b58',
      },
    ];
    setNewCatName('');
    await updateMoneyConfig({ categories: next });
  };

  const handleAddBill = async (e) => {
    e.preventDefault();
    const paise = Math.round((Number(billAmount) || 0) * 100);
    if (!billTitle.trim() || paise <= 0) return;
    const next = [
      ...(moneyConfig.bills || []),
      {
        id: `bill_${crypto.randomUUID().slice(0, 6)}`,
        title: billTitle.trim(),
        amountPaise: paise,
        dayOfMonth: Math.min(28, Math.max(1, Number(billDay) || 1)),
        active: true,
      },
    ];
    setBillTitle('');
    setBillAmount('');
    await updateMoneyConfig({ bills: next });
    toast.success('Recurring bill saved');
  };

  const handleAddSavings = async (e) => {
    e.preventDefault();
    const targetPaise = Math.round((Number(savTarget) || 0) * 100);
    if (!savTitle.trim() || targetPaise <= 0) return;
    const next = [
      ...(moneyConfig.savingsGoals || []),
      {
        id: `sav_${crypto.randomUUID().slice(0, 6)}`,
        title: savTitle.trim(),
        currentPaise: 0,
        targetPaise,
      },
    ];
    setSavTitle('');
    setSavTarget('');
    await updateMoneyConfig({ savingsGoals: next });
  };

  const handleAddDebt = async (e) => {
    e.preventDefault();
    const amountPaise = Math.round((Number(debtAmount) || 0) * 100);
    if (!debtPerson.trim() || amountPaise <= 0) return;
    const next = [
      ...(moneyConfig.debts || []),
      {
        id: `debt_${crypto.randomUUID().slice(0, 6)}`,
        kind: debtKind,
        person: debtPerson.trim(),
        amountPaise,
        dueDate: debtDue,
        settled: false,
      },
    ];
    setDebtPerson('');
    setDebtAmount('');
    await updateMoneyConfig({ debts: next });
  };

  const categoryChartData = useMemo(() => {
    return categories
      .filter((c) => c.type === 'expense')
      .map((c) => ({
        name: c.name,
        spent: Math.round((totals.byCat[c.id] || 0) / 100),
      }))
      .filter((d) => d.spent > 0);
  }, [categories, totals.byCat]);

  const incomeVsExpenseData = useMemo(
    () => [
      { name: 'Income', amount: Math.round(totals.income / 100) },
      { name: 'Expense', amount: Math.round(totals.expense / 100) },
    ],
    [totals]
  );

  return (
    <div className="space-y-6">
      {/* Top Bar: Month, Currency, Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-[var(--bg-muted)]">
          {[
            { id: 'transactions', label: 'Transactions', Icon: Wallet },
            { id: 'budgets', label: 'Budgets & Bills', Icon: Repeat },
            { id: 'savings', label: 'Savings & Debts', Icon: PiggyBank },
            { id: 'charts', label: 'Charts', Icon: BarChart3 },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                tab === id ? 'bg-[var(--bg-surface)] shadow-xs' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => e.target.value && setMonthKey(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium"
          />
          <select
            value={currency}
            onChange={(e) => updateMoneyConfig({ currency: e.target.value })}
            aria-label="Currency"
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium"
          >
            {Object.entries(CURRENCIES).map(([code, symbol]) => (
              <option key={code} value={code}>
                {code} ({symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Income ({monthKey})</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {formatMoney(totals.income, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Expense ({monthKey})</p>
          <p className="text-xl font-bold text-[#ea7b58] mt-1 tabular-nums">
            {formatMoney(totals.expense, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs text-[var(--text-secondary)]">Net Balance</p>
          <p className="text-xl font-bold mt-1 tabular-nums">{formatMoney(totals.net, currency)}</p>
        </div>
      </div>

      {/* Overall Budget Warning Banner (80% / 100%) */}
      {overallBudget > 0 && overallPct >= 80 && (
        <div
          className={`rounded-2xl p-3.5 text-xs flex items-center gap-2.5 border ${
            overallPct >= 100
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {overallPct >= 100
              ? `Monthly budget exceeded (${overallPct}% used: ${formatMoney(totals.expense, currency)} / ${formatMoney(overallBudget, currency)}).`
              : `Approaching monthly budget (${overallPct}% used).`}
          </span>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="space-y-5">
          {/* Quick Add Expense / Income */}
          <form
            onSubmit={handleAddTx}
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--card-shadow)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Quick Add Transaction</h2>
              <div className="flex gap-1.5">
                {['expense', 'income'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTxType(t);
                      const first = categories.find((c) => c.type === t);
                      if (first) setCategoryId(first.id);
                    }}
                    className={`px-3 py-1 rounded-full text-xs capitalize font-medium ${
                      txType === t
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-sm">
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={`Amount (${sym})`}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                {categories
                  .filter((c) => c.type === txType)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.id} value={pm.id}>
                    {pm.label}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="text"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                placeholder="Note (optional)"
                className="col-span-2 sm:col-span-4 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </form>

          {/* Search, Filter & Export */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes or categories..."
                  className="pl-8 pr-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
                />
              </div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
              >
                <option value="all">All types</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
              </select>
              <select
                value={filterMethod}
                onChange={(e) => setFilterMethod(e.target.value)}
                className="px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs"
              >
                <option value="all">All methods</option>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.id} value={pm.id}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>

          {/* Transaction List */}
          {filteredTxs.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
              No transactions for {monthKey} yet. Add an expense or income above.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTxs.map((tx) => {
                const cat = categories.find((c) => c.id === tx.categoryId);
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {cat?.name || tx.categoryId}
                        {tx.note ? ` — ${tx.note}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {tx.date} • {tx.paymentMethod?.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amountPaise, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMoneyTx(tx)}
                        aria-label="Delete transaction"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'budgets' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Budgets & Categories */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Monthly Budgets</h2>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">
                Overall Monthly Budget ({sym})
              </label>
              <input
                type="number"
                value={overallBudget ? overallBudget / 100 : ''}
                onChange={(e) =>
                  updateMoneyConfig({
                    overallBudgetPaise: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)),
                  })
                }
                placeholder="e.g. 25000"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-sm"
              />
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">Category Budgets</p>
              {categories
                .filter((c) => c.type === 'expense')
                .map((cat) => {
                  const limit = moneyConfig.categoryBudgetsPaise?.[cat.id] || 0;
                  const spent = totals.byCat[cat.id] || 0;
                  const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                  return (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span>{cat.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[var(--text-secondary)] tabular-nums">
                            {formatMoney(spent, currency)} /
                          </span>
                          <input
                            type="number"
                            value={limit ? limit / 100 : ''}
                            onChange={(e) =>
                              updateMoneyConfig({
                                categoryBudgetsPaise: {
                                  ...(moneyConfig.categoryBudgetsPaise || {}),
                                  [cat.id]: Math.max(
                                    0,
                                    Math.round((Number(e.target.value) || 0) * 100)
                                  ),
                                },
                              })
                            }
                            placeholder="Limit"
                            className="w-20 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
                          />
                        </div>
                      </div>
                      {limit > 0 && (
                        <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-[#3f9468]'
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2 pt-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
              />
              <select
                value={newCatType}
                onChange={(e) => setNewCatType(e.target.value)}
                className="px-2 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] text-xs"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
              >
                Add
              </button>
            </form>
          </section>

          {/* Recurring Bills */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Recurring Bills & Subscriptions</h2>
            <form onSubmit={handleAddBill} className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="text"
                required
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Rent, Wi-Fi, Gym..."
                className="col-span-3 sm:col-span-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="number"
                required
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder={`Amount (${sym})`}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="number"
                min={1}
                max={28}
                value={billDay}
                onChange={(e) => setBillDay(e.target.value)}
                placeholder="Day (1-28)"
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <button
                type="submit"
                className="col-span-3 py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
              >
                + Add Recurring Bill
              </button>
            </form>

            <div className="space-y-2">
              {(moneyConfig.bills || []).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs"
                >
                  <div>
                    <p className="font-semibold">{b.title}</p>
                    <p className="text-[var(--text-secondary)]">
                      {formatMoney(b.amountPaise, currency)} • Every month on day {b.dayOfMonth}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateMoneyConfig({
                        bills: (moneyConfig.bills || []).filter((x) => x.id !== b.id),
                      })
                    }
                    className="p-1.5 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'savings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Savings Goals */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold">Savings Goals</h2>
            <form onSubmit={handleAddSavings} className="flex gap-2 text-xs">
              <input
                type="text"
                required
                value={savTitle}
                onChange={(e) => setSavTitle(e.target.value)}
                placeholder="Emergency fund, Laptop..."
                className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="number"
                required
                value={savTarget}
                onChange={(e) => setSavTarget(e.target.value)}
                placeholder={`Target (${sym})`}
                className="w-28 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold"
              >
                Add
              </button>
            </form>

            <div className="space-y-3">
              {(moneyConfig.savingsGoals || []).map((sg) => {
                const pct = Math.min(
                  100,
                  Math.round(((sg.currentPaise || 0) / (sg.targetPaise || 1)) * 100)
                );
                return (
                  <div
                    key={sg.id}
                    className="p-3.5 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{sg.title}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateMoneyConfig({
                              savingsGoals: (moneyConfig.savingsGoals || []).map((x) =>
                                x.id === sg.id
                                  ? { ...x, currentPaise: (x.currentPaise || 0) + 50000 }
                                  : x
                              ),
                            })
                          }
                          className="px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                        >
                          +{sym}500
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateMoneyConfig({
                              savingsGoals: (moneyConfig.savingsGoals || []).filter(
                                (x) => x.id !== sg.id
                              ),
                            })
                          }
                          className="text-rose-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3f9468]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[var(--text-secondary)] tabular-nums">
                      {formatMoney(sg.currentPaise, currency)} / {formatMoney(sg.targetPaise, currency)} ({pct}%)
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Lent & Borrowed Tracker */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent)]" />
              Lent & Borrowed
            </h2>
            <form onSubmit={handleAddDebt} className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={debtKind}
                onChange={(e) => setDebtKind(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <option value="lent">I Lent</option>
                <option value="borrowed">I Borrowed</option>
              </select>
              <input
                type="text"
                required
                value={debtPerson}
                onChange={(e) => setDebtPerson(e.target.value)}
                placeholder="Person name"
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="number"
                required
                value={debtAmount}
                onChange={(e) => setDebtAmount(e.target.value)}
                placeholder={`Amount (${sym})`}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <input
                type="date"
                value={debtDue}
                onChange={(e) => setDebtDue(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              />
              <button
                type="submit"
                className="col-span-2 py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
              >
                + Record
              </button>
            </form>

            <div className="space-y-2">
              {(moneyConfig.debts || []).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-base)]/60 border border-[var(--border-subtle)] text-xs"
                >
                  <div>
                    <p className={`font-semibold ${d.settled ? 'line-through text-[var(--text-secondary)]' : ''}`}>
                      {d.kind === 'lent' ? 'Lent to' : 'Borrowed from'} {d.person} —{' '}
                      {formatMoney(d.amountPaise, currency)}
                    </p>
                    <p className="text-[var(--text-secondary)]">Due: {d.dueDate}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateMoneyConfig({
                          debts: (moneyConfig.debts || []).map((x) =>
                            x.id === d.id ? { ...x, settled: !x.settled } : x
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 ${
                        d.settled
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : 'bg-[var(--bg-muted)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {d.settled ? 'Settled' : 'Settle'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateMoneyConfig({
                          debts: (moneyConfig.debts || []).filter((x) => x.id !== d.id),
                        })
                      }
                      className="p-1 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'charts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="text-sm font-semibold">Spending by Category ({monthKey})</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
                  <Tooltip />
                  <Bar dataKey="spent" fill="#ea7b58" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h3 className="text-sm font-semibold">Income vs Expense ({monthKey})</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={incomeVsExpenseData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--text-secondary)" />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#3f9468" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
