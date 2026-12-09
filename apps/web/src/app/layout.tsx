import type { ReactNode } from "react";
import "./globals.css";

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="es">
			<body className="bg-primary text-primary antialiased">{children}</body>
		</html>
	);
}
