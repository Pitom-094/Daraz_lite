import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, CheckCircle2, Lock, CreditCard } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

export default function BankSetup() {
  const { user, setUser } = useAuth();
  const [accountNo, setAccountNo] = useState(user?.bank_account || '');
  const [secret, setSecret] = useState('');
  const [initialBalance, setInitialBalance] = useState('50000');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/bank-setup', {
        account_no: accountNo.trim(),
        secret,
        initial_balance: initialBalance,
      });
      setUser(data.user);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not set up bank account'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 sm:p-8 animate-fade-in-up">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-200/80 overflow-hidden">
        {/* Live Credit Card Preview */}
        <div className="p-6 bg-slate-50 border-b border-slate-200/70">
          <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white p-6 shadow-xl relative overflow-hidden">
            <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-daraz/25 blur-2xl" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-slate-300">
                <Landmark className="w-4 h-4 text-amber-400" />
                TrustBank Instant Card
              </div>
              <CreditCard className="w-6 h-6 text-white/60" />
            </div>
            <div className="mt-6 font-mono text-xl sm:text-2xl tracking-[0.2em] font-bold">
              {accountNo.trim() ? `ACC  ${accountNo.trim()}` : 'ACC  •••• ••••'}
            </div>
            <div className="mt-5 flex items-end justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Account Holder</div>
                <div className="font-semibold text-sm">{user?.name || 'Valued Member'}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Opening Balance</div>
                <div className="font-extrabold text-base text-amber-300">
                  ৳{Number(initialBalance || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="p-8">
          <h1 className="text-xl font-extrabold text-slate-900">Set Up Your Bank Account</h1>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Enter any account number &amp; PIN. New numbers are created instantly in TrustBank;
            existing numbers are verified with your PIN.
          </p>

          {error && (
            <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Account Number
              </label>
              <input
                type="text"
                required
                value={accountNo}
                onChange={(e) => setAccountNo(e.target.value)}
                placeholder="Choose any number (e.g. 5001)"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Secret PIN (min 4)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder="••••"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Starting Balance (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-daraz/10 focus:border-daraz transition text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-daraz text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-60 cursor-pointer mt-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{busy ? 'Setting up with TrustBank...' : 'Save & Link Bank Account'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
