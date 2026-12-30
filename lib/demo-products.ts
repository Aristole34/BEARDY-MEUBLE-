export type DemoProduct = { id: string; slug: string; name: string; category: string; price: number; image: string; featured: boolean; demo: true; };
export const demoCategories = [
  { id: "demo-salons", name: "Salons", slug: "salons", image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=85" },
  { id: "demo-chambres", name: "Chambres", slug: "chambres", image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=85" },
  { id: "demo-bureaux", name: "Bureaux", slug: "bureaux", image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85" },
  { id: "demo-rangements", name: "Rangements", slug: "rangements", image: "https://images.unsplash.com/photo-1598300056393-4aac492f4344?auto=format&fit=crop&w=1200&q=85" },
  { id: "demo-tables", name: "Tables", slug: "tables", image: "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=1200&q=85" },
];
export const demoProducts: DemoProduct[] = demoCategories.map((category, index) => ({
  id: category.id, slug: "demo-" + category.slug, name: "Démo · " + category.name, category: category.name,
  price: 45000 + index * 7500, image: category.image, featured: index === 0, demo: true,
}));
export function getDemoProduct(slug: string): DemoProduct | undefined { return demoProducts.find((product) => product.slug === slug); }
