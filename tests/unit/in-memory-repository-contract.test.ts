import { InMemoryRepository } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { repositoryContract } from "../contract/repository-contract.ts";

repositoryContract("InMemoryRepository", { create: async () => new InMemoryRepository() });
