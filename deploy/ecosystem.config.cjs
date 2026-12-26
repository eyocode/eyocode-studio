const path = require("node:path");
const home = require("node:os").homedir();
const origin = process.env.EYOCODE_ORIGIN;
if (
  !origin ||
  new URL(origin).origin !== origin ||
  !origin.startsWith("https://")
)
  throw Error(
    "Set EYOCODE_ORIGIN to your HTTPS origin without a trailing slash",
  );
module.exports = {
  apps: [
    {
      name: "eyocode",
      cwd: path.resolve(__dirname, "../apps/web"),
      script: path.resolve(__dirname, "../node_modules/next/dist/bin/next"),
      args: "start --hostname 127.0.0.1 --port 3100",
      instances: 1,
      exec_mode: "fork",
      restart_delay: 3000,
      env: {
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        EYOCODE_ORIGIN: origin,
        EYOCODE_DATA_DIR: path.join(home, "eyocode/shared/data"),
      },
    },
  ],
};
