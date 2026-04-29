import { closeDatabase, initDatabase, resetSimulationDatabaseFile } from "../db/database.js";
import { resetSimulationState, setSetting } from "../db/repositories.js";

async function main() {
  try {
    await initDatabase();
    resetSimulationState();
    setSetting("emergencyStop", "false");
    setSetting("lastSimulationResetAt", new Date().toISOString());
    closeDatabase();
    console.log(JSON.stringify({ ok: true, reset: "simulation_state" }, null, 2));
  } catch (error) {
    console.warn(
      JSON.stringify(
        {
          ok: false,
          warning: "Simulation tables could not be reset cleanly. Backing up and recreating the local simulation DB.",
          error: error instanceof Error ? error.message : String(error)
        },
        null,
        2
      )
    );
    const result = await resetSimulationDatabaseFile();
    closeDatabase();
    console.log(JSON.stringify({ ...result, reset: "database_recreated" }, null, 2));
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
