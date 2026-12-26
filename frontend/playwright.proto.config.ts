import { defineConfig, devices } from '@playwright/test';

// M2.5b（画面の骨組みの見直し）の見本を撮るための設定。試作用で、通常の E2E（playwright.config.ts）とは分けている。
//   docker compose run --rm -e SHOT_LABEL=before frontend-e2e npx playwright test --config playwright.proto.config.ts
// 画像は proto-shots/<SHOT_LABEL>/ に出る（git の管理外）。
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost';

export default defineConfig({
    testDir: 'e2e-proto',
    testMatch: '**/*.spec.ts',
    outputDir: 'test-results/proto',
    fullyParallel: false,
    workers: 1,
    reporter: [['list']],
    use: {
        baseURL,
        locale: 'ja-JP',
        timezoneId: 'Asia/Tokyo',
        trace: 'off',
        screenshot: 'off',
    },
    // 画像は 2 倍の解像度で撮る（拡大して見比べても文字が潰れないように）。
    projects: [
        {
            name: 'desktop',
            use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 },
        },
        {
            name: 'mobile',
            use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
        },
    ],
});
