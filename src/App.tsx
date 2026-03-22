import React, { useState, useEffect, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { format, parseISO } from 'date-fns';
import { 
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, LineChart, Line
} from 'recharts';
import { 
  Wallet, TrendingUp, TrendingDown, Landmark, Settings, Plus, Trash2, DollarSign, Activity
} from 'lucide-react';
import { Transaction, AppSettings, Currency, CATEGORIES } from './types';
import { cn, formatCurrency } from './utils';

const STORAGE_KEY = 'apextrack_data';
const SETTINGS_KEY = 'apextrack_settings';
const EXCHANGE_API_URL = 'https://open.er-api.com/v6/latest/USD';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ baseCurrency: 'USD', taxRate: 5 });
  const [rates, setRates] = useState<Record<string, number>>({});
  const [isLoadingRates, setIsLoadingRates] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Form State
  const [type, setType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [category, setCategory] = useState(CATEGORIES.income[0]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Load Data
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    const savedSettings = localStorage.getItem(SETTINGS_KEY);
    if (savedData) setTransactions(JSON.parse(savedData));
    if (savedSettings) setSettings(JSON.parse(savedSettings));

    fetchExchangeRates();
  }, []);

  // Save Data
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const fetchExchangeRates = async () => {
    try {
      setIsLoadingRates(true);
      const res = await fetch(EXCHANGE_API_URL);
      const data = await res.json();
      setRates(data.rates);
    } catch (error) {
      console.error('Failed to fetch rates:', error);
    } finally {
      setIsLoadingRates(false);
    }
  };

  const convertCurrency = (amount: number, from: string, to: string) => {
    if (from === to) return amount;
    if (!rates[from] || !rates[to]) return amount; // Fallback if rates not loaded
    const amountInUSD = amount / rates[from];
    return amountInUSD * rates[to];
  };

  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount))) return;

    const newTx: Transaction = {
      id: uuidv4(),
      date,
      type,
      amount: Number(amount),
      currency,
      category,
      description
    };

    setTransactions(prev => [newTx, ...prev].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    setAmount('');
    setDescription('');
  };

  const handleDelete = (id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  // Calculations
  const stats = useMemo(() => {
    let grossIncome = 0;
    let totalExpenses = 0;

    transactions.forEach(tx => {
      const convertedAmount = convertCurrency(tx.amount, tx.currency, settings.baseCurrency);
      if (tx.type === 'income') {
        grossIncome += convertedAmount;
      } else {
        totalExpenses += convertedAmount;
      }
    });

    const taxAmount = grossIncome * (settings.taxRate / 100);
    const netIncome = grossIncome - taxAmount - totalExpenses;

    return { grossIncome, totalExpenses, taxAmount, netIncome };
  }, [transactions, settings, rates]);

  // Chart Data
  const expensesByCategory = useMemo(() => {
    const data: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(tx => {
      const converted = convertCurrency(tx.amount, tx.currency, settings.baseCurrency);
      data[tx.category] = (data[tx.category] || 0) + converted;
    });
    return Object.entries(data).map(([name, value]) => ({ name, value }));
  }, [transactions, settings, rates]);

  const incomeByCategory = useMemo(() => {
    const data: Record<string, number> = {};
    transactions.filter(t => t.type === 'income').forEach(tx => {
      const converted = convertCurrency(tx.amount, tx.currency, settings.baseCurrency);
      data[tx.category] = (data[tx.category] || 0) + converted;
    });
    return Object.entries(data).map(([name, value]) => ({ name, value }));
  }, [transactions, settings, rates]);

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-slate-900 font-sans selection:bg-blue-200">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg text-white">
              <Activity size={20} />
            </div>
            <h1 className="text-xl font-bold tracking-tight">ApexTrack</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-slate-500 hidden sm:block">
              {isLoadingRates ? 'Updating rates...' : 'Exchange rates are up to date'}
            </div>
            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
            >
              <Settings size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-white">
            <div className="flex items-center gap-3 text-slate-500 mb-2">
              <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg"><TrendingUp size={18} /></div>
              <h3 className="font-medium text-sm uppercase tracking-wider">Income</h3>
            </div>
            <p className="text-2xl font-semibold">{formatCurrency(stats.grossIncome, settings.baseCurrency)}</p>
          </Card>
          
          <Card className="bg-white">
            <div className="flex items-center gap-3 text-slate-500 mb-2">
              <div className="p-2 bg-amber-100 text-amber-600 rounded-lg"><Landmark size={18} /></div>
              <h3 className="font-medium text-sm uppercase tracking-wider">Taxes ({settings.taxRate}%)</h3>
            </div>
            <p className="text-2xl font-semibold">{formatCurrency(stats.taxAmount, settings.baseCurrency)}</p>
          </Card>

          <Card className="bg-white">
            <div className="flex items-center gap-3 text-slate-500 mb-2">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-lg"><TrendingDown size={18} /></div>
              <h3 className="font-medium text-sm uppercase tracking-wider">Expenses</h3>
            </div>
            <p className="text-2xl font-semibold">{formatCurrency(stats.totalExpenses, settings.baseCurrency)}</p>
          </Card>

          <Card className="bg-slate-900 text-white shadow-lg">
            <div className="flex items-center gap-3 text-slate-300 mb-2">
              <div className="p-2 bg-white/10 text-white rounded-lg"><Wallet size={18} /></div>
              <h3 className="font-medium text-sm uppercase tracking-wider">Net Income</h3>
            </div>
            <p className="text-3xl font-light tracking-tight">{formatCurrency(stats.netIncome, settings.baseCurrency)}</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Form & List */}
          <div className="lg:col-span-1 space-y-8">
            <Card className="bg-white">
              <h2 className="text-lg font-semibold mb-4">New Transaction</h2>
              <form onSubmit={handleAddTransaction} className="space-y-4">
                <div className="flex bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => { setType('income'); setCategory(CATEGORIES.income[0]); }}
                    className={cn("flex-1 py-1.5 text-sm font-medium rounded-md transition-colors", type === 'income' ? "bg-white shadow-sm text-emerald-600" : "text-slate-500 hover:text-slate-700")}
                  >
                    Income
                  </button>
                  <button
                    type="button"
                    onClick={() => { setType('expense'); setCategory(CATEGORIES.expense[0]); }}
                    className={cn("flex-1 py-1.5 text-sm font-medium rounded-md transition-colors", type === 'expense' ? "bg-white shadow-sm text-rose-600" : "text-slate-500 hover:text-slate-700")}
                  >
                    Expense
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-500 mb-1">Amount</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <DollarSign size={14} className="text-slate-400" />
                      </div>
                      <input 
                        type="number" 
                        step="0.01"
                        required
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        className="block w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm outline-none transition-all"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Currency</label>
                    <select 
                      value={currency}
                      onChange={e => setCurrency(e.target.value as Currency)}
                      className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm outline-none bg-white"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="UAH">UAH</option>
                      <option value="GBP">GBP</option>
                      <option value="PLN">PLN</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
                  <select 
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm outline-none bg-white"
                  >
                    {CATEGORIES[type].map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                  <input 
                    type="date" 
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Description (optional)</label>
                  <input 
                    type="text" 
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm outline-none"
                    placeholder="Transaction details..."
                  />
                </div>

                <button 
                  type="submit"
                  className="w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                >
                  <Plus size={16} /> Add
                </button>
              </form>
            </Card>
          </div>

          {/* Right Column: Charts & History */}
          <div className="lg:col-span-2 space-y-8">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="bg-white h-[300px] flex flex-col">
                <h3 className="text-sm font-medium text-slate-500 mb-4">Income Structure</h3>
                <div className="flex-1 min-h-0">
                  {incomeByCategory.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={incomeByCategory}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {incomeByCategory.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip 
                          formatter={(value: number) => formatCurrency(value, settings.baseCurrency)}
                          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-slate-400">No data available</div>
                  )}
                </div>
              </Card>

              <Card className="bg-white h-[300px] flex flex-col">
                <h3 className="text-sm font-medium text-slate-500 mb-4">Expense Structure</h3>
                <div className="flex-1 min-h-0">
                  {expensesByCategory.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expensesByCategory}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {expensesByCategory.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip 
                          formatter={(value: number) => formatCurrency(value, settings.baseCurrency)}
                          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-slate-400">No data available</div>
                  )}
                </div>
              </Card>
            </div>

            <Card className="bg-white">
              <h3 className="text-lg font-semibold mb-4">Transaction History</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead>
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Category</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">In base ({settings.baseCurrency})</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                          No transactions yet. Add your first transaction!
                        </td>
                      </tr>
                    ) : (
                      transactions.map((tx) => {
                        const converted = convertCurrency(tx.amount, tx.currency, settings.baseCurrency);
                        const isIncome = tx.type === 'income';
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600">
                              {format(parseISO(tx.date), 'dd MMM yyyy')}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="text-sm font-medium text-slate-900">{tx.category}</div>
                              {tx.description && <div className="text-xs text-slate-500">{tx.description}</div>}
                            </td>
                            <td className={cn("px-4 py-3 whitespace-nowrap text-sm text-right font-medium", isIncome ? "text-emerald-600" : "text-rose-600")}>
                              {isIncome ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-slate-500">
                              {formatCurrency(converted, settings.baseCurrency)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                              <button 
                                onClick={() => handleDelete(tx.id)}
                                className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

          </div>
        </div>
      </main>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-6">Settings</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Base Currency</label>
                <p className="text-xs text-slate-500 mb-2">All reports and taxes will be converted to this currency.</p>
                <select 
                  value={settings.baseCurrency}
                  onChange={e => setSettings(s => ({ ...s, baseCurrency: e.target.value as Currency }))}
                  className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="USD">USD - US</option>
                  <option value="UAH">UAH - Ukrainian</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British</option>
                  <option value="PLN">PLN - Polish</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tax Rate (%)</label>
                <p className="text-xs text-slate-500 mb-2">For example, 5% for standard self-employment tax.</p>
                <input 
                  type="number" 
                  step="0.1"
                  value={settings.taxRate}
                  onChange={e => setSettings(s => ({ ...s, taxRate: Number(e.target.value) }))}
                  className="block w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <button 
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
              >
                Save and close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode, className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-slate-200/60 p-6 shadow-sm", className)}>
      {children}
    </div>
  );
}
