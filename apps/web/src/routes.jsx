import RootLayout from "@/layouts/RootLayout";
import CatalogPage from "@/pages/CatalogPage";
import ContactPage from "@/pages/ContactPage";
import DaftarPage from "@/pages/DaftarPage";
import ErrorPage from "@/pages/ErrorPage";
import GuidePage from "@/pages/GuidePage";
import MasukPage from "@/pages/MasukPage";
import NotFoundPage from "@/pages/NotFoundPage";
import ProductPage from "@/pages/ProductPage";
import TrainingPage from "@/pages/TrainingPage";

export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: "panduan", element: <GuidePage /> },
      { path: "pelatihan", element: <TrainingPage /> },
      { path: "kontak", element: <ContactPage /> },
      { path: "daftar", element: <DaftarPage /> },
      { path: "masuk", element: <MasukPage /> },
      { path: "produk/:slug", element: <ProductPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
