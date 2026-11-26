import { getSystemInfo } from "zmp-sdk";
import { AnimationRoutes, App, Route, SnackbarProvider, ZMPRouter } from "zmp-ui";
import { AppProps } from "zmp-ui/app";

import BottomNav from "@/components/bottom-nav";
import ErrorBoundary from "@/components/error-boundary";
import HomePage from "@/pages/home";
import CategoryPage from "@/pages/category";
import SearchPage from "@/pages/search";
import ProductPage from "@/pages/product";
import CartPage from "@/pages/cart";
import CheckoutPage from "@/pages/checkout";
import SuccessPage from "@/pages/success";
import OrdersPage from "@/pages/orders";
import ContactPage from "@/pages/contact";

const Layout = () => (
  <ErrorBoundary>
  <App theme={(getSystemInfo().zaloTheme as AppProps["theme"]) || "light"}>
    <SnackbarProvider>
      <ZMPRouter>
        <AnimationRoutes>
          <Route path="/" element={<HomePage />} />
          <Route path="/category" element={<CategoryPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/success" element={<SuccessPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </AnimationRoutes>
        <BottomNav />
      </ZMPRouter>
    </SnackbarProvider>
  </App>
  </ErrorBoundary>
);
export default Layout;
