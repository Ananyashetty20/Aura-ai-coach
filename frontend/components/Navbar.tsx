"use client";

import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/chat", label: "Chat" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/profile", label: "Profile" },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <nav className="navbar">
      <button className="logo" onClick={() => router.push("/")}>
        AURA AI
      </button>

      <div className="nav-links">
        {LINKS.map((link) => (
          <a
            key={link.href}
            className={pathname === link.href ? "nav-link-active" : undefined}
            onClick={() => router.push(link.href)}
          >
            {link.label}
          </a>
        ))}
      </div>

      <div className="nav-actions">
        <button className="nav-btn" onClick={() => router.push("/chat")}>
          Launch App
        </button>
      </div>
    </nav>
  );
}
