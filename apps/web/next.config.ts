import type { NextConfig } from "next";

const config: NextConfig = {
	// Saying which framework serves the app helps nobody but an attacker
	poweredByHeader: false,
};

export default config;
