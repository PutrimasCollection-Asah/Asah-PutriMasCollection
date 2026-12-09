import { defineAuthSuite } from "../../../test/support/auth_suite.ts";
import { createMemoryRepo } from "../../../test/support/memory_repo.ts";

const repo = createMemoryRepo();

defineAuthSuite("repo di memori", {
    repo,
    reset: async () => repo.clear(),
});
