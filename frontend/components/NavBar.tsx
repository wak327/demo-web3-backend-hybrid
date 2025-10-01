import Link from "next/link";
import { useRouter } from "next/router";
import { useAuth } from "../context/AuthContext";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transfer", label: "Transfer" },
  { href: "/transactions", label: "Transactions" }
];

export function NavBar() {
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) {
    return null;
  }

  return (
    <nav className="flex items-center justify-between bg-slate-900 px-6 py-4 shadow">
      <div className="text-lg font-semibold text-sky-300">Web3 Hybrid</div>
      <div className="flex gap-4">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`transition-colors ${router.pathname === link.href ? "text-sky-300" : "text-slate-200"}`}
          >
            {link.label}
          </Link>
        ))}
      </div>
      <button
        onClick={() => {
          logout();
          router.push("/login");
        }}
        className="rounded bg-red-500 px-3 py-1 text-sm font-semibold text-white hover:bg-red-400"
      >
        Logout
      </button>
    </nav>
  );
}
