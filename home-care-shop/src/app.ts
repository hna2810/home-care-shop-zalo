import "zmp-ui/zaui.css";
import "@/css/fonts.scss";
import "@/css/tailwind.scss";
import "@/css/app.scss";
import "@/css/pay.scss";
import "@/css/contact.scss";

import React from "react";
import { createRoot } from "react-dom/client";
import Layout from "@/components/layout";
import appConfig from "../app-config.json";

if (!(window as any).APP_CONFIG) {
  (window as any).APP_CONFIG = appConfig as any;
}

createRoot(document.getElementById("app")!).render(React.createElement(Layout));
