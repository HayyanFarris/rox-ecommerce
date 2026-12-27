// components/layout/Navbar.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCartStore } from "@/store/cart.store";
import { logoutToHome } from "@/lib/auth-client";
import {
  ShoppingBag,
  Heart,
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Home,
  UserRound,
  Search,
  MessageCircle,
  Package,
  Store,
  ShieldCheck,
  Tags,
} from "lucide-react";

export function Navbar() {
  const { data: session, status } = useSession();
  const isUnauthenticated = status === "unauthenticated";
  const pathname = usePathname();
  const router = useRouter();
  const showNavbarSearch = pathname !== "/products";
  const totalItems = useCartStore((state) => state.totalItems);
  const fetchCart = useCartStore((state) => state.fetchCart);

  const [profileOpen, setProfileOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [unread, setUnread] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session?.user) fetchCart();
  }, [session?.user, fetchCart]);

  // Jumlah notifikasi belum dibaca; dimuat ulang tiap pindah halaman supaya
  // badge langsung hilang setelah user membuka halaman notifikasi.
  useEffect(() => {
    if (!session?.user) return;
    async function loadUnread() {
      const res = await fetch("/api/notifications");
      if (res.ok) setUnread((await res.json()).unread);
    }
    loadUnread();
  }, [session?.user, pathname]);

  useEffect(() => {
    if (!session?.user) return;
    async function loadChatUnread() {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) setChatUnread((await res.json()).unread);
    }
    loadChatUnread();
  }, [session?.user, pathname]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const query = navSearch.trim();
    router.push(query ? `/products?search=${encodeURIComponent(query)}` : "/products");
  }

  const userInitials = (session?.user?.name || session?.user?.email || "U")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const navLinks = [
    { href: "/", label: "Beranda", desktopOnly: true, active: pathname === "/" },
    { href: "/products", label: "Katalog", desktopOnly: false, active: pathname.startsWith("/products") },
    { href: "/promo", label: "Promo", desktopOnly: false, active: pathname.startsWith("/promo") },
  ];

  const bottomNavItems = [
    { href: "/", label: "Beranda", icon: Home, requiresAuth: false },
    { href: "/wishlist", label: "Wishlist", icon: Heart, requiresAuth: true },
    { href: "/notifications", label: "Notifikasi", icon: Bell, badge: unread, requiresAuth: true },
    { href: "/profile", label: "Profil", icon: UserRound, requiresAuth: true },
  ];

  return (
    <>
      <header
        className="sticky top-0 z-40"
        style={{
          background: "color-mix(in srgb, var(--paper) 94%, transparent)",
          borderBottom: "1px solid var(--line)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3 sm:gap-4 sm:px-6 lg:gap-6 lg:px-8">
          <div className="hidden items-center gap-6 sm:flex lg:gap-8">
            <Link href="/" className="wordmark shrink-0">
              <span className="mark" aria-hidden="true">R</span>
              <span>
                R.O.X.
                <small className="hidden lg:block">MANIFEST FASHION</small>
              </span>
            </Link>

            <div className="hidden items-center gap-5 md:flex">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative py-1 text-[13px] font-medium transition-opacity hover:opacity-75 ${
                    link.desktopOnly ? "hidden lg:inline-flex" : "inline-flex"
                  }`}
                  style={{ color: link.active ? "var(--ink)" : "var(--gray)" }}
                >
                  {link.label}
                  {link.active && (
                    <span
                      className="absolute inset-x-0 -bottom-0.5 h-[2px]"
                      style={{ background: "var(--stamp-red)" }}
                    />
                  )}
                </Link>
              ))}
              {session?.user?.role === "SELLER" && (
                <Link
                  href="/dashboard"
                  prefetch={false}
                  className="relative hidden py-1 text-[13px] font-medium transition-opacity hover:opacity-75 lg:inline-flex"
                  style={{
                    color: pathname.startsWith("/dashboard") ? "var(--ink)" : "var(--gray)",
                  }}
                >
                  Toko Saya
                  {pathname.startsWith("/dashboard") && (
                    <span
                      className="absolute inset-x-0 -bottom-0.5 h-[2px]"
                      style={{ background: "var(--stamp-red)" }}
                    />
                  )}
                </Link>
              )}
              {session?.user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  prefetch={false}
                  className="relative hidden py-1 text-[13px] font-medium transition-opacity hover:opacity-75 lg:inline-flex"
                  style={{
                    color: pathname.startsWith("/admin") ? "var(--ink)" : "var(--gray)",
                  }}
                >
                  Admin Panel
                  {pathname.startsWith("/admin") && (
                    <span
                      className="absolute inset-x-0 -bottom-0.5 h-[2px]"
                      style={{ background: "var(--stamp-red)" }}
                    />
                  )}
                </Link>
              )}
            </div>
          </div>

          <nav className="flex min-w-0 flex-1 items-center justify-end gap-2 md:gap-3 lg:gap-4">
            {showNavbarSearch && (
              <>
                <Link
                  href="/products"
                  className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border px-3 text-[13px] md:hidden"
                  style={{ borderColor: "var(--line)", color: "var(--gray)", background: "#fff" }}
                  aria-label="Cari produk"
                >
                  <Search className="h-5 w-5 shrink-0" />
                  <span className="truncate">Cari produk fashion...</span>
                </Link>

                <form
                  onSubmit={handleSearchSubmit}
                  className="hidden h-9 min-w-0 max-w-xs flex-1 items-center gap-2 rounded-full border px-3.5 transition-colors focus-within:border-[var(--ink)] md:flex lg:max-w-sm"
                  style={{ borderColor: "var(--line)", background: "#fff" }}
                >
                  <Search className="h-4 w-4 shrink-0" style={{ color: "var(--gray)" }} />
                  <input
                    type="search"
                    value={navSearch}
                    onChange={(e) => setNavSearch(e.target.value)}
                    placeholder="Cari produk, kategori, atau toko..."
                    aria-label="Cari produk, kategori, atau toko"
                    className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--gray)]"
                    style={{ color: "var(--ink)" }}
                  />
                  {navSearch.trim() && (
                    <button
                      type="submit"
                      className="font-mono rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                      style={{ background: "var(--ink)", color: "var(--paper)" }}
                    >
                      Cari
                    </button>
                  )}
                </form>
              </>
            )}

            {session?.user ? (
              <>
                <Link
                  href="/wishlist"
                  prefetch={false}
                  className="icon-btn hidden md:flex"
                  aria-label="Wishlist"
                  title="Wishlist"
                >
                  <Heart
                    className="h-4.5 w-4.5"
                    strokeWidth={pathname.startsWith("/wishlist") ? 2.3 : 1.8}
                  />
                </Link>

                <Link
                  href="/chat"
                  prefetch={false}
                  className="icon-btn"
                  aria-label="Pesan"
                  title="Pesan"
                >
                  <MessageCircle
                    className="h-5 w-5 md:h-4.5 md:w-4.5"
                    strokeWidth={pathname.startsWith("/chat") ? 2.3 : 1.8}
                  />
                  {chatUnread > 0 && <span className="badge-dot">{chatUnread > 9 ? "9+" : chatUnread}</span>}
                </Link>

                <Link
                  href="/notifications"
                  prefetch={false}
                  className="icon-btn hidden md:flex"
                  aria-label="Notifikasi"
                  title="Notifikasi"
                >
                  <Bell
                    className="h-4.5 w-4.5"
                    strokeWidth={pathname.startsWith("/notifications") ? 2.3 : 1.8}
                  />
                  {unread > 0 && <span className="badge-dot">{unread > 9 ? "9+" : unread}</span>}
                </Link>

                <Link
                  href="/cart"
                  prefetch={false}
                  className="icon-btn"
                  aria-label="Keranjang"
                  title="Keranjang"
                >
                  <ShoppingBag
                    className="h-5 w-5 md:h-4.5 md:w-4.5"
                    strokeWidth={pathname.startsWith("/cart") ? 2.3 : 1.8}
                  />
                  {totalItems > 0 && <span className="badge-dot">{totalItems}</span>}
                </Link>

                <div className="relative hidden md:block" ref={dropdownRef}>
                  <button
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    className="flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[12px] font-medium transition-colors hover:border-[var(--line-strong)]"
                    style={{ borderColor: "var(--line)", background: "#fff" }}
                  >
                    <span
                      className="font-mono flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{ background: "var(--ink)", color: "var(--paper)" }}
                    >
                      {userInitials}
                    </span>
                    <span className="max-w-24 truncate lg:max-w-32">{session.user.name}</span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform ${profileOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-11 w-56 py-1.5"
                      style={{
                        background: "var(--paper)",
                        border: "1px solid var(--line)",
                        borderRadius: "4px",
                        boxShadow: "var(--shadow-lg)",
                        animation: "menuIn 0.16s var(--ease-out)",
                      }}
                    >
                      <div className="border-b px-4 py-2.5" style={{ borderColor: "var(--line)" }}>
                        <p className="truncate text-[13px] font-semibold">{session.user.name}</p>
                        <p
                          className="font-mono mt-0.5 text-[10px] uppercase tracking-wider"
                          style={{ color: "var(--stamp-blue)" }}
                        >
                          {session.user.role === "ADMIN"
                            ? "Administrator"
                            : session.user.role === "SELLER"
                              ? "Pembeli · Penjual"
                              : "Akun Pembeli"}
                        </p>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/profile"
                          prefetch={false}
                          className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                          onClick={() => setProfileOpen(false)}
                        >
                          <UserRound className="h-3.5 w-3.5" style={{ color: "var(--gray)" }} />
                          Profil Saya
                        </Link>
                        <Link
                          href="/orders"
                          prefetch={false}
                          className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                          onClick={() => setProfileOpen(false)}
                        >
                          <Package className="h-3.5 w-3.5" style={{ color: "var(--gray)" }} />
                          Pesanan Saya
                        </Link>
                        <Link
                          href="/wishlist"
                          prefetch={false}
                          className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                          onClick={() => setProfileOpen(false)}
                        >
                          <Heart className="h-3.5 w-3.5" style={{ color: "var(--gray)" }} />
                          Wishlist
                        </Link>
                        <Link
                          href="/chat"
                          prefetch={false}
                          className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                          onClick={() => setProfileOpen(false)}
                        >
                          <MessageCircle className="h-3.5 w-3.5" style={{ color: "var(--gray)" }} />
                          Pesan
                        </Link>
                      </div>

                      {session.user.role === "SELLER" && (
                        <>
                          <hr className="divider-dash" style={{ margin: "4px 0" }} />
                          <div className="py-1">
                            <p
                              className="font-mono px-4 py-1 text-[9px] uppercase tracking-widest"
                              style={{ color: "var(--gray)" }}
                            >
                              Workspace Toko
                            </p>
                            <Link
                              href="/dashboard"
                              prefetch={false}
                              className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                              onClick={() => setProfileOpen(false)}
                            >
                              <LayoutDashboard className="h-3.5 w-3.5" style={{ color: "var(--stamp-blue)" }} />
                              Dashboard Toko
                            </Link>
                            <Link
                              href="/dashboard/profile"
                              prefetch={false}
                              className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                              onClick={() => setProfileOpen(false)}
                            >
                              <Store className="h-3.5 w-3.5" style={{ color: "var(--stamp-blue)" }} />
                              Profil Toko
                            </Link>
                          </div>
                        </>
                      )}

                      {session.user.role === "ADMIN" && (
                        <>
                          <hr className="divider-dash" style={{ margin: "4px 0" }} />
                          <div className="py-1">
                            <p
                              className="font-mono px-4 py-1 text-[9px] uppercase tracking-widest"
                              style={{ color: "var(--gray)" }}
                            >
                              Workspace Admin
                            </p>
                            <Link
                              href="/admin"
                              prefetch={false}
                              className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                              onClick={() => setProfileOpen(false)}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--stamp-red)" }} />
                              Dashboard Admin
                            </Link>
                            <Link
                              href="/admin/sellers"
                              prefetch={false}
                              className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                              onClick={() => setProfileOpen(false)}
                            >
                              <Store className="h-3.5 w-3.5" style={{ color: "var(--stamp-blue)" }} />
                              Persetujuan Seller
                            </Link>
                            <Link
                              href="/admin/categories"
                              prefetch={false}
                              className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-black/5"
                              onClick={() => setProfileOpen(false)}
                            >
                              <Tags className="h-3.5 w-3.5" style={{ color: "var(--stamp-blue)" }} />
                              Kelola Kategori
                            </Link>
                          </div>
                        </>
                      )}

                      <hr className="divider-dash" style={{ margin: "4px 0" }} />
                      <button
                        onClick={logoutToHome}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] hover:bg-black/5"
                        style={{ color: "var(--stamp-red)" }}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Keluar
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  href={isUnauthenticated ? "/login?callbackUrl=%2Fcart" : "/cart"}
                  prefetch={false}
                  className="icon-btn"
                  aria-label="Keranjang"
                  title="Keranjang"
                >
                  <ShoppingBag className="h-5 w-5 md:h-4.5 md:w-4.5" strokeWidth={1.8} />
                  {totalItems > 0 && <span className="badge-dot">{totalItems}</span>}
                </Link>
                <Link
                  href="/login"
                  className="hidden px-2 py-1 text-[13px] font-medium transition-opacity hover:opacity-75 sm:inline"
                >
                  Masuk
                </Link>
                <Link href="/register" className="tag hidden sm:inline-flex">
                  Daftar
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 grid h-17 grid-cols-4 border-t px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
        style={{ background: "rgba(253,252,250,.97)", borderColor: "var(--line)", backdropFilter: "blur(16px)" }}
        aria-label="Navigasi utama"
      >
        {bottomNavItems.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          const targetHref =
            item.requiresAuth && isUnauthenticated
              ? `/login?callbackUrl=${encodeURIComponent(item.href)}`
              : item.href;

          return (
            <Link
              key={item.href}
              href={targetHref}
              prefetch={item.requiresAuth ? false : undefined}
              className="relative flex flex-col items-center justify-center gap-1 text-[9.5px]"
              style={{ color: active ? "var(--ink)" : "var(--gray)" }}
            >
              {active && <span className="absolute top-0 h-0.5 w-7 rounded-full" style={{ background: "var(--stamp-red)" }} />}
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.7} />
                {"badge" in item && item.badge != null && item.badge > 0 && (
                  <span className="badge-dot -right-3 -top-1.75">{item.badge > 9 ? "9+" : item.badge}</span>
                )}
              </span>
              <span className={active ? "font-semibold" : ""}>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}