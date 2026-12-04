import "dotenv/config";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is missing from the environment variables.");
}

if (!process.env.BETTER_AUTH_SECRET) {
  throw new Error(
    "BETTER_AUTH_SECRET is missing from the environment variables.",
  );
}

const isProduction = process.env.NODE_ENV === "production";

const mongoClient = new MongoClient(uri);

await mongoClient.connect();

console.log("BetterAuth MongoDB connection successful!");

const db = mongoClient.db("assignment8");

const trustedOrigins = isProduction
  ? [process.env.CLIENT_URL].filter(Boolean)
  : [process.env.CLIENT_URL, "http://localhost:3000"].filter(Boolean);

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client: mongoClient,
  }),

  baseURL: process.env.BETTER_AUTH_URL,

  secret: process.env.BETTER_AUTH_SECRET,

  trustedOrigins,

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    requireEmailVerification: false,
  },

  user: {
    additionalFields: {
      photoURL: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },

  advanced: {
    useSecureCookies: isProduction,

    defaultCookieAttributes: {
      sameSite: isProduction ? "none" : "lax",
      secure: isProduction,
      httpOnly: true,
      path: "/",
    },
  },
});
