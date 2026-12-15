"use client";

import { useState, useTransition } from "react";
import { createCategory, deleteCategory } from "@/app/(admin)/admin/actions";
import { Plus, Trash2 } from "lucide-react";

type CategoryItem = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
};

export function CategoryManager({ categories }: { categories: CategoryItem[] }) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    startTransition(async () => {
      const res = await createCategory(name);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error ?? "Gagal menambah kategori." });
        return;
      }
      setName("");
      setMessage({ type: "success", text: "Kategori berhasil ditambahkan." });
    });
  }

  function handleDelete(id: string, categoryName: string) {
    if (!confirm(`Hapus kategori "${categoryName}"?`)) return;
    setMessage(null);

    startTransition(async () => {
      const res = await deleteCategory(id);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error ?? "Gagal menghapus kategori." });
        return;
      }
      setMessage({ type: "success", text: `Kategori "${categoryName}" dihapus.` });
    });
  }

  return (
    <div className="space-y-6">
      {/* Form Tambah Kategori */}
      <form
        onSubmit={handleAdd}
        className="flex flex-col gap-3 rounded-md border bg-white p-4 sm:flex-row sm:items-end"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="flex-1">
          <label
            htmlFor="category-name"
            className="font-mono mb-1.5 block text-[10.5px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--gray)" }}
          >
            Nama Kategori Baru
          </label>
          <input
            id="category-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Jaket & Outerwear"
            required
            className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-[var(--ink)]"
            style={{ borderColor: "var(--line)" }}
          />
        </div>

        <button
          type="submit"
          disabled={isPending || !name.trim()}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
          style={{ background: "var(--ink)", color: "var(--paper)" }}
        >
          <Plus className="h-4 w-4" />
          {isPending ? "Menyimpan..." : "Tambah Kategori"}
        </button>
      </form>

      {message && (
        <div
          className="rounded-md border px-4 py-2.5 text-xs font-medium"
          style={
            message.type === "error"
              ? { background: "#ffebee", borderColor: "var(--stamp-red)", color: "var(--stamp-red)" }
              : { background: "#e8f5e9", borderColor: "#2e7d32", color: "#1b5e20" }
          }
        >
          {message.text}
        </div>
      )}

      {/* Daftar Kategori */}
      <div
        className="overflow-x-auto rounded-md border bg-white"
        style={{ borderColor: "var(--line)" }}
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr
              className="font-mono border-b text-[10.5px] uppercase tracking-wider"
              style={{ borderColor: "var(--line)", color: "var(--gray)" }}
            >
              <th className="px-4 py-3">Nama Kategori</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3 text-center">Jumlah Produk</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: "var(--line)" }}>
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-black/[0.02]">
                <td className="px-4 py-3 font-medium">{cat.name}</td>
                <td className="font-mono px-4 py-3 text-xs" style={{ color: "var(--gray)" }}>
                  {cat.slug}
                </td>
                <td className="font-mono px-4 py-3 text-center text-xs">
                  {cat.productCount}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={isPending || cat.productCount > 0}
                    onClick={() => handleDelete(cat.id, cat.name)}
                    title={
                      cat.productCount > 0
                        ? "Tidak bisa dihapus karena masih memiliki produk"
                        : "Hapus kategori"
                    }
                    className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ borderColor: "var(--stamp-red)", color: "var(--stamp-red)" }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}