import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, RefreshCw, User } from 'lucide-react';
import api, { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Account() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadBalance() {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/balance');
      setBalance(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not fetch balance'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBalance();
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Account &amp; Bank Balance</h1>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-daraz-light text-daraz flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900">{user?.name}</div>
            <div className="text-sm text-slate-500">{user?.email}</div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500">Linked Bank Account</div>
              <div className="font-semibold text-slate-900">
                {user?.bank_account ? `#${user.bank_account}` : 'Not linked'}
              </div>
            </div>
          </div>

          <Link to="/bank-setup" className="text-sm font-semibold text-daraz hover:underline">
            Change bank account
          </Link>
        </div>
      </div>

      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">Live Bank Balance</span>
          <button
            onClick={loadBalance}
            className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error ? (
          <div className="mt-4 text-sm text-red-300">{error}</div>
        ) : balance ? (
          <>
            <div className="text-4xl font-bold mt-3">
              ৳{Number(balance.balance).toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Holder: {balance.holder_name} · Account #{balance.account_no}
            </div>
          </>
        ) : (
          <div className="mt-4 text-sm text-slate-300">Checking bank...</div>
        )}
      </div>
    </div>
  );
}
