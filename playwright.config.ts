import {defineConfig,devices} from '@playwright/test';
const path=process.env.FORGE_TEST_BASE||'/';
const origin=process.env.FORGE_TEST_ORIGIN||'http://localhost:4173';
const url=origin+path;
export default defineConfig({
 testDir:'./tests/browser',
 workers:2,
 use:{...devices['iPhone 13 mini'],browserName:'chromium',baseURL:url,channel:process.env.FORGE_BROWSER||'msedge'},
 webServer:process.env.FORGE_TEST_ORIGIN?undefined:{command:'npm run preview -- --strictPort',url,reuseExistingServer:false,env:{FORGE_BASE:path}}
});