// A throwaway MongoDB for local development, no Atlas account needed.
// Data lives in memory and is gone when this process stops.
import { MongoMemoryServer } from "mongodb-memory-server";

const port = Number(process.env.DEV_DB_PORT ?? 27027);
const server = await MongoMemoryServer.create({ instance: { port, dbName: "jobvector" } });
console.log(`In-memory MongoDB running. Put this in server/.env:\nMONGO_URI=${server.getUri("jobvector")}`);

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
