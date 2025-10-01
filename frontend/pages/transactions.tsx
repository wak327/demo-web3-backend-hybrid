import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { apiClient } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface EtherscanTx {
  hash: string;
  value: string;
  from: string;
  to: string;
  timeStamp: string;
}

export default function TransactionsPage() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  const [walletAddress, setWalletAddress] = useState("");
  const [transactions, setTransactions] = useState<EtherscanTx[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  const fetchTransactions = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data } = await apiClient.get(`/transactions/${walletAddress}`);
      const parsed = Array.isArray(data.result) ? data.result : [];
      setTransactions(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-sky-300">Transactions</h1>
        <p className="text-sm text-slate-300">Results proxied from the Etherscan API.</p>
      </header>

      <form onSubmit={fetchTransactions} className="space-y-4 rounded-xl bg-slate-900/60 p-6 shadow">
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="wallet-address">
            Wallet Address
          </label>
          <input
            id="wallet-address"
            value={walletAddress}
            onChange={(event) => setWalletAddress(event.target.value)}
            placeholder="0x..."
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
            required
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-md bg-sky-500 py-2 font-semibold text-white hover:bg-sky-400 disabled:opacity-70"
          disabled={loading}
        >
          {loading ? "Loading..." : "Fetch Transactions"}
        </button>
      </form>

      <div className="space-y-4">
        {transactions.length === 0 && !loading ? (
          <p className="text-sm text-slate-400">No transactions loaded yet.</p>
        ) : (
          transactions.slice(0, 10).map((tx) => (
            <div key={tx.hash} className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-sky-200">Tx Hash: {tx.hash}</p>
              <p className="text-xs text-slate-400">From: {tx.from}</p>
              <p className="text-xs text-slate-400">To: {tx.to}</p>
              <p className="text-xs text-slate-400">Value (Wei): {tx.value}</p>
              <p className="text-xs text-slate-500">Timestamp: {new Date(Number(tx.timeStamp) * 1000).toLocaleString()}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
