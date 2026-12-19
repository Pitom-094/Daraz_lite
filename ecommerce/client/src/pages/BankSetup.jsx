import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

export default function BankSetup() {
  const { user, setUser } = useAuth();
  const [accountNo, setAccountNo] = useState(user?.bank_account || '');
  const [secret, setSecret] = useState('');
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
      });
      setUser(data.user);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not verify bank account'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="w-12 h-12 rounded-xl bg-daraz-light text-daraz flex items-center justify-center mb-4">
          <Landmark className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Link Your Bank Account</h1>
        <p className="text-sm text-slate-500 mt-1">
          First-time setup: enter your bank account number and secret PIN so Daraz Lite can
          process your purchases through the Bank API.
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
              placeholder="e.g. 3001"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bank Secret / PIN
            </label>
            <input
              type="password"
              required
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="e.g. 1111"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-daraz/40 focus:border-daraz"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 bg-daraz hover:bg-daraz-dark text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{busy ? 'Verifying with Bank...' : 'Verify & Save Bank Info'}</span>
          </button>
        </form>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-slate-700 mb-1">Seeded Bank Accounts (Demo):</div>
          <div><code>3001</code> / secret <code>1111</code> — Rahim Uddin (৳100,000)</div>
          <div><code>3002</code> / secret <code>2222</code> — Karim Hasan (৳50,000)</div>
          <div><code>3003</code> / secret <code>3333</code> — Fatima Akter (৳2,000, for low-balance test)</div>
        </div>
      </div>
    </div>
  );
}
