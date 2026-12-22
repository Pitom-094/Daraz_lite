import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, RefreshCw, User, CreditCard, ArrowRight } from 'lucide-react';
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
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          My Wallet &amp; Account
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Live balance fetched directly from the TrustBank API.
        </p>
      </div>

      {/* Executive Card Visual */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 text-white p-8 shadow-xl shadow-slate-900/20 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-daraz/25 blur-3xl" />
        <div className="absolute left-8 -bottom-16 w-48 h-48 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <CreditCard className="w-4 h-4 text-amber-400" />
            TrustBank Live Balance
          </div>
          <button
            onClick={loadBalance}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="relative z-10 mt-6">
          {error ? (
            <div className="text-sm text-red-300">{error}</div>
          ) : balance ? (
            <>
              <div className="text-4xl sm:text-5xl font-extrabold tracking-tight">
                ৳{Number(balance.balance).toLocaleString()}
              </div>
              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <div>
                  <span className="text-slate-400">Account Holder:</span>{' '}
                  <strong className="text-white">{balance.holder_name}</strong>
                </div>
                <div className="font-mono bg-white/10 px-3 py-1 rounded-full">
                  ACC #{balance.account_no}
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-300">Contacting TrustBank...</div>
          )}
        </div>
      </div>

      {/* Profile & Linked Bank Details */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 card-elevated space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-daraz-light text-daraz flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="font-bold text-slate-900">{user?.name}</div>
            <div className="text-sm text-slate-500">{user?.email}</div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Linked Bank Account</div>
              <div className="font-bold text-slate-900 font-mono">
                {user?.bank_account ? `#${user.bank_account}` : 'Not linked'}
              </div>
            </div>
          </div>

          <Link
            to="/bank-setup"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-daraz bg-daraz-light hover:bg-orange-100 px-4 py-2 rounded-full transition"
          >
            Change Bank Account <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
