module.exports = {
  apps: [
    {
      name: "polybot-api",
      cwd: "./backend",
      script: "dist/index.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
        MODE: "SIMULATION"
      }
    },
    {
      name: "polybot-dashboard",
      script: "npm",
      args: "run preview -w frontend -- --host 0.0.0.0 --port 4173",
      instances: 1,
      autorestart: true,
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
