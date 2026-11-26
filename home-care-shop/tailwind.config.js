module.exports = {
  darkMode: ["selector", '[zaui-theme="dark"]'],
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#0E7A8C", soft: "#E3F5F7", light: "#E3F5F7", dark: "#0B5F6D" },
        coral: "#FF6B4A",
        sale: "#C42A3F",
        ink: "#17252F",
        muted: "#56616B",
        cream: "#F7F4EF",
      },
      fontFamily: { sans: ["Be Vietnam Pro", "Roboto", "sans-serif"] },
    },
  },
};
