import { expect, test } from '@playwright/test';
import { E2E_USERS, openAs } from '../e2e/helpers';
import config from '../playwright.proto-e2e.config';

// 既存の E2E を見本ごとに実行する設定（playwright.proto-e2e.config.ts）が、指定した案の骨組みを本当に出しているかを確かめる。
// 既存の E2E は骨組みに依らない書き方（role・label）なので、通っただけでは別の案で動いていても気づけない。
//   docker compose run --rm -e PROTO_SKELETON=b frontend-e2e npx playwright test --config playwright.proto.config.ts --project desktop skeleton
const skeleton = process.env.PROTO_SKELETON ?? 'a';

test.use({ storageState: config.use?.storageState });

for (const user of ['seeker', 'company'] as const) {
    test(`${skeleton}: ${user} の骨組み`, async ({ page }) => {
        await openAs(page, user, '/dashboard');

        expect(await page.evaluate(() => window.localStorage.getItem('proto.skeleton'))).toBe(skeleton);
        await expect(page.getByLabel('見本の切り替え')).toHaveCount(0);

        // user 名の button は、上部ヘッダー型なら画面の上端、サイドバー型なら左下にある。
        const box = await page.getByRole('button', { name: E2E_USERS[user].name }).boundingBox();
        const sidebar = skeleton === 'b' || (skeleton === 'c' && user === 'company');

        expect(box).not.toBeNull();

        if (sidebar) {
            expect(box!.y).toBeGreaterThan(600);
            expect(box!.x).toBeLessThan(240);
        } else {
            expect(box!.y).toBeLessThan(64);
            expect(box!.x).toBeGreaterThan(640);
        }
    });
}
