import {defineConfig} from "@playwright/test";
import "dotenv/config";
const testUrl=process.env.TEST_DATABASE_URL;
if(!testUrl||!new URL(testUrl).pathname.endsWith("_test"))throw new Error("TEST_DATABASE_URL doit désigner une base dédiée se terminant par _test.");
process.env.UPLOAD_DIR = "./test-results/uploads";
export default defineConfig({
  testDir:"./tests/e2e",fullyParallel:false,workers:1,timeout:180_000,expect:{timeout:30_000},
  globalSetup:"./tests/e2e/setup.ts",
  use:{baseURL:"http://localhost:3100",headless:true,trace:"retain-on-failure"},
  webServer:{command:"npx next start --port 3100",url:"http://localhost:3100/connexion",reuseExistingServer:false,timeout:120_000,stdout:"pipe",stderr:"pipe",env:{DATABASE_URL:testUrl,APP_URL:"http://localhost:3100",CRON_SECRET:"local-playwright-fixture"}},
  reporter:[["list"],["json",{outputFile:"test-results/playwright.json"}]]
});
