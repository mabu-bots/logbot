// ------------------------------------------------------------
// pm2 template: pm2 start deploy/ecosystem.config.cjs
// The bot reads .env itself via node's --env-file flag (node_args
// below); keep secrets only in .env (git-ignored), never in this file.
// ------------------------------------------------------------
const path = require("node:path");

module.exports = {
  apps: [
    {
      name: "logbot",
      script: "dist/src/index.js",
      cwd: path.join(__dirname, ".."),
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "200M",
      kill_timeout: 5000,
      node_args: "--env-file-if-exists=.env",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
