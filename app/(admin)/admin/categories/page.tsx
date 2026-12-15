import { prisma } from "@/lib/prisma";
import { CategoryManager } from "@/components/admin/CategoryManager";

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { products: true } },
    },
  });

  const formatted = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    productCount: cat._count.products,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-extrabold">Kelola Kategori</h1>
        <p className="text-xs" style={{ color: "var(--gray)" }}>
          Kategori yang ditambahkan langsung tersedia pada form produk seller dan filter katalog.
        </p>
      </div>

      <CategoryManager categories={formatted} />
    </div>
  );
}