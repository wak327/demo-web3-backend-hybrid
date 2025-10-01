import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { apiClient, goClient } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface EthBalance {
  address: string;
  balance_wei: string;
  balance_eth: string;
}

interface TokenBalance {
  address: string;
  token_address: string;
  balance_raw: string;
  balance: string;
  decimals: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [walletAddress, setWalletAddress] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [ethBalance, setEthBalance] = useState<EthBalance | null>(null);
  const [goEthBalance, setGoEthBalance] = useState<string>("");
  const [tokenBalance, setTokenBalance] = useState<TokenBalance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  const fetchBalances = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const [ethResponse, tokenResponse, goResponse] = await Promise.all([
        apiClient.get(`/wallet/${walletAddress}/balance`),
        apiClient.get(`/token/${walletAddress}/balance`, {
          params: tokenAddress ? { token_address: tokenAddress } : undefined
        }),
        goClient.get("/eth/balance", { params: { address: walletAddress } })
      ]);

      setEthBalance(ethResponse.data);
      setTokenBalance(tokenResponse.data);
      setGoEthBalance(String(goResponse.data.balanceWei ?? ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch balances");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-3xl font-bold text-sky-300">Dashboard</h1>
        <p className="text-sm text-slate-300">Fetch ETH and token balances from the hybrid backend and Go microservice.</p>
      </section>

      <form onSubmit={fetchBalances} className="grid gap-4 rounded-xl bg-slate-900/60 p-6 shadow">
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
        <div>
          <label className="mb-1 block text-sm text-slate-300" htmlFor="token-address">
            Token Contract (optional)
          </label>
          <input
            id="token-address"
            value={tokenAddress}
            onChange={(event) => setTokenAddress(event.target.value)}
            placeholder="Defaults to backend setting"
            className="w-full rounded-md border border-slate-700 bg-white/90 px-3 py-2"
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-md bg-sky-500 py-2 font-semibold text-white hover:bg-sky-400 disabled:opacity-70"
          disabled={loading}
        >
          {loading ? "Loading..." : "Fetch Balances"}
        </button>
      </form>

      <div className="grid gap-6 md:grid-cols-2">
        {ethBalance && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-2 text-xl font-semibold text-sky-200">FastAPI ETH Balance</h2>
            <p className="text-sm text-slate-300">Address: {ethBalance.address}</p>
            <p className="text-2xl font-bold text-white">{ethBalance.balance_eth} ETH</p>
            <p className="text-xs text-slate-400">Wei: {ethBalance.balance_wei}</p>
          </div>
        )}
        {tokenBalance && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-2 text-xl font-semibold text-sky-200">Token Balance</h2>
            <p className="text-sm text-slate-300">Token: {tokenBalance.token_address}</p>
            <p className="text-2xl font-bold text-white">{tokenBalance.balance} Tokens</p>
            <p className="text-xs text-slate-400">Raw: {tokenBalance.balance_raw}</p>
          </div>
        )}
        {goEthBalance && (
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-2 text-xl font-semibold text-emerald-200">Go Service ETH (Wei)</h2>
            <p className="text-xl font-bold text-white">{goEthBalance}</p>
          </div>
        )}
      </div>
    </div>
  );
}
