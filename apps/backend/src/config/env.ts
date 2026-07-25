import dotenv from "dotenv";
dotenv.config();
export const env = {
  PORT: process.env.PORT || 4000,
  JWT_SECRET: process.env.JWT_SECRET || "super_secret_enterprise_key",
  NODE_ENV: process.env.NODE_ENV || "development",
};
