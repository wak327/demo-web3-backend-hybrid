import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { apiClient } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface TransferResult {
  txHash: string;
  status: string;
}

export default function TransferPage() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  const [fromAddress, setFromAddress] = useState("");
  const [toAddress, setToAddress] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [amount, setAmount] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TransferResult | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  const submitTransfer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const payload = {
        from_address: fromAddress,
        to_address: toAddress,
        amount,
        token_address: tokenAddress || undefined
      };
      const response = await apiClient.post("/token/transfer", payload);
      setResult({ txHash: response.data.txHash, status: response.data.status });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit transfer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-sky-300">Token Transfer</h1>
        <p className="text-sm text-slate-300">Submit an ERC-20 transfer using the backend signer.</p>
      </header>
      <form onSubmit={submitTransfer} className="space-y-4 rounded-xl bg-slate-900/60 p-6 shadow">
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="from-address">
            From Address
          </label>
          <input
            id="from-address"
            value={fromAddress}
            onChange={(event) => setFromAddress(event.target.value)}
            placeholder="0x..."
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="to-address">
            To Address
          </label>
          <input
            id="to-address"
            value={toAddress}
            onChange={(event) => setToAddress(event.target.value)}
            placeholder="0x..."
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="amount">
            Amount
          </label>
          <input
            id="amount"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="token-address">
            Token Contract (optional)
          </label>
          <input
            id="token-address"
            value={tokenAddress}
            onChange={(event) => setTokenAddress(event.target.value)}
            placeholder="Defaults to backend configuration"
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-md bg-sky-500 py-2 font-semibold text-white hover:bg-sky-400 disabled:opacity-70"
          disabled={submitting}
        >
          {submitting ? "Submitting..." : "Send Token"}
        </button>
      </form>

      {result && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-emerald-200">
          <p className="font-semibold">Transfer submitted successfully!</p>
          <p className="text-sm">Tx Hash: {result.txHash}</p>
          <p className="text-sm">Status: {result.status}</p>
        </div>
      )}
    </div>
  );
}
