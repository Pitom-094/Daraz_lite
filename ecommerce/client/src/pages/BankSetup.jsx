import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, CheckCircle2 } from 'lucide-react';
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
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="w-12 h-12 rounded-xl bg-daraz-light text-daraz flex items-center justify-center mb-4">
          <Landmark className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Set Up Your Bank Account</h1>
        <p className="text-sm text-slate-500 mt-1">
          Enter any bank account number and secret PIN. If it doesn&apos;t exist yet, TrustBank
          will create and link it instantly; if it already exists, your PIN will be verified.
        </p>

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bank Account Number
            </label>
            <input
              type="text"
              required
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="Choose any account number (e.g. 5001)"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Secret / PIN (min 4 characters)
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Enter your bank secret PIN"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Starting Balance (৳) <span className="text-xs text-slate-400">(used for new accounts)</span>
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 bg-daraz hover:bg-daraz-dark text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{busy ? 'Setting up with TrustBank...' : 'Save & Link Bank Account'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
