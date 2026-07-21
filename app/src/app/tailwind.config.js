/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./src/**/*.{js,ts,jsx,tsx,mdx}", // 👈 Escanea TODO lo que esté dentro de src/
        "./app/**/*.{js,ts,jsx,tsx,mdx}", // Por si tienes páginas fuera de src/
        "./components/**/*.{js,ts,jsx,tsx,mdx}"
    ],
    theme: {
        extend: {
            colors: {
                background: "#020617",
                primary: "#10b981",
            },
        },
    },
    plugins: [],
}