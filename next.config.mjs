const requiredEnvKeys = ["DATABASE_URL", "STRIPE_SECRET_KEY"];

for (const key of requiredEnvKeys) {
  if (!process.env[key]) {
    throw new Error(`Missing or invalid environment variables: ${key}`);
  }
}

const nextConfig = {
  reactStrictMode: true,
  outputFileTracing: false,
};

export default nextConfig;
