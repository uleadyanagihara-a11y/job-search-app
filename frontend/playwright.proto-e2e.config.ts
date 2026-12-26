import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// M2.5b（画面の骨組みの見直し）の見本ごとに、既存の E2E（e2e/）をそのまま実行するための設定。試作用。
//   docker compose rm -sf laravel.e2e nginx-e2e   （招待の spec は seed し直した DB が要る）
//   docker compose run --rm -e PROTO_SKELETON=b frontend-e2e npx playwright test --config playwright.proto-e2e.config.ts
// 見本の案は localStorage（proto.skeleton）でアプリに渡す。切り替え用の操作盤は出さない。
const skeleton = process.env.PROTO_SKELETON ?? 'a';
const origin = new URL(process.env.E2E_BASE_URL ?? 'http://localhost').origin;

export default defineConfig({
    ...base,
    outputDir: `test-results/proto-e2e-${skeleton}`,
    reporter: [['list']],
    use: {
        ...base.use,
        storageState: {
            cookies: [],
            origins: [
                {
                    origin,
                    localStorage: [
                        { name: 'proto.skeleton', value: skeleton },
                        { name: 'proto.panel', value: 'off' },
                    ],
                },
            ],
        },
    },
});
