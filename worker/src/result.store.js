import { MongoClient } from "mongodb";

let client;
let collection;

export const connectResults = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing");
  }

  client = new MongoClient(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });

  await client.connect();

  const database = client.db("taskforge_results");

  await database.command({ ping: 1 });

  collection = database.collection("job_results");

  console.log("Worker MongoDB connected");
};

export const findResult = async (key) => {
  return collection.findOne({ _id: key });
};

export const saveResult = async (key, result) => {
  try {
    await collection.insertOne({
      _id: key,
      result,
      createdAt: new Date(),
    });

    return {
      result,
      reusedResult: false,
    };
  } catch (error) {
    if (error.code === 11000) {
      const existing = await findResult(key);

      if (!existing) {
        throw error;
      }

      return {
        result: existing.result,
        reusedResult: true,
      };
    }

    throw error;
  }
};

export const closeResults = async () => {
  if (client) {
    await client.close();
  }
};