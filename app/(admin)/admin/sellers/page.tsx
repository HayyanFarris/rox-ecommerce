import { prisma } from "@/lib/prisma";
import { SellerApprovalButton } from "@/components/admin/SellerApprovalButton";

export default async function AdminSellersPage() {
  const sellers = await prisma.seller.findMany({
    orderBy: [{ isApproved: "asc" }, { createdAt: "desc" }],
    include: {
      user: { select: { name: true, email: true } },
      _count: { select: { products: true, orders: true } },
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold">Daftar Toko & Persetujuan Seller</h1>
        <p className="text-xs" style={{ color: "var(--gray)" }}>
          Toko yang belum disetujui ditampilkan paling atas.
        </p>
      </div>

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
              <th className="px-4 py-3">Nama Toko</th>
              <th className="px-4 py-3">Pemilik</th>
              <th className="px-4 py-3">Lokasi Gudang</th>
              <th className="px-4 py-3 text-center">Produk / Order</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: "var(--line)" }}>
            {sellers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: "var(--gray)" }}>
                  Belum ada akun seller terdaftar.
                </td>
              </tr>
            ) : (
              sellers.map((seller) => (
                <tr key={seller.id} className="hover:bg-black/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-semibold">{seller.storeName}</p>
                    <p className="text-xs" style={{ color: "var(--gray)" }}>
                      Daftar{" "}
                      {new Date(seller.createdAt).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{seller.user.name}</p>
                    <p className="text-xs" style={{ color: "var(--gray)" }}>
                      {seller.user.email}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {seller.storeCity || seller.storePostalCode ? (
                      <span>
                        {seller.storeCity ?? "-"} ({seller.storePostalCode ?? "-"})
                      </span>
                    ) : (
                      <span style={{ color: "var(--gray)" }}>Belum diatur</span>
                    )}
                  </td>
                  <td className="font-mono px-4 py-3 text-center text-xs">
                    {seller._count.products} produk · {seller._count.orders} order
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="font-mono inline-block rounded px-2 py-0.5 text-[10.5px] font-semibold uppercase"
                      style={
                        seller.isApproved
                          ? { background: "#e8f5e9", color: "#1b5e20" }
                          : { background: "#ffebee", color: "var(--stamp-red)" }
                      }
                    >
                      {seller.isApproved ? "Disetujui" : "Menunggu"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <SellerApprovalButton
                      sellerId={seller.id}
                      isApproved={seller.isApproved}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}