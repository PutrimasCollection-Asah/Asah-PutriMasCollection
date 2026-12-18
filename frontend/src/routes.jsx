import RootLayout from "@/layouts/RootLayout";
import { CustomerGate } from "@/components/site/CustomerGate";
import AdminDashboardPage from "@/pages/admin/AdminDashboardPage";
import AdminProductFormPage from "@/pages/admin/AdminProductFormPage";
import AdminProductsPage from "@/pages/admin/AdminProductsPage";
import AboutPage from "@/pages/AboutPage";
import CartPage from "@/pages/CartPage";
import CatalogPage from "@/pages/CatalogPage";
import ContactPage from "@/pages/ContactPage";
import DaftarPage from "@/pages/DaftarPage";
import ErrorPage from "@/pages/ErrorPage";
import GuidePage from "@/pages/GuidePage";
import MasukPage from "@/pages/MasukPage";
import NotFoundPage from "@/pages/NotFoundPage";
import ProductPage from "@/pages/ProductPage";
import TrainingPage from "@/pages/TrainingPage";
import WishlistPage from "@/pages/WishlistPage";

export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: "panduan", element: <GuidePage /> },
      { path: "pelatihan", element: <TrainingPage /> },
      { path: "tentang", element: <AboutPage /> },
      {
        path: "favorit",
        element: (
          <CustomerGate>
            <WishlistPage />
          </CustomerGate>
        ),
      },
      {
        path: "keranjang",
        element: (
          <CustomerGate>
            <CartPage />
          </CustomerGate>
        ),
      },
      { path: "kontak", element: <ContactPage /> },
      { path: "daftar", element: <DaftarPage /> },
      { path: "masuk", element: <MasukPage /> },
      { path: "produk/:slug", element: <ProductPage /> },
      { path: "admin", element: <AdminProductsPage /> },
      { path: "admin/dasbor", element: <AdminDashboardPage /> },
      { path: "admin/produk/baru", element: <AdminProductFormPage /> },
      { path: "admin/produk/:id", element: <AdminProductFormPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
