export default {
  use: {launchOptions:{executablePath:process.env.CHROMIUM_PATH}},
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    reuseExistingServer: true,
  },
};
