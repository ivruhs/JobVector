// Loaded with --import before any test file, so config validation passes.
process.env.NODE_ENV = "test";
process.env.MONGO_URI ??= "mongodb://127.0.0.1:1/unused";
process.env.JWT_SECRET ??= "test-secret-test-secret-test-secret-0123456789";
process.env.GEMINI_API_KEY ??= "test-key";
