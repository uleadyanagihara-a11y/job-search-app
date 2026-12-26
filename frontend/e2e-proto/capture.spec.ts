import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { openAs } from '../e2e/helpers';

// M2.5b（画面の骨組みの見直し）の見本を撮る。比べる画面は docs/domain-design.md 12 章「骨組みの見直し」:
// login、ログイン後の最初の画面（求職者・企業担当者）、profile。desktop と mobile（project で分ける）。
//
// 環境変数:
//   SHOT_LABEL      画像を出す directory 名（before / a / b など）。
//   PROTO_SKELETON  見本の案（a / b / c）。指定すると localStorage 経由でアプリに渡す。現状（before）では指定しない。
//   PROTO_NAV       future にすると、これから足す項目も navigation に並べる（項目が増えたときの確認用）。
//   PROTO_PANEL     on にすると、見本の切り替え用の操作盤も写す（既定は写さない）。
//   BEFORE_DIST     現状（main）を build した dist の path。指定すると、画面（SPA）だけをその dist から出す
//                   （API は今の Laravel のまま）。試作中の作業ツリーを戻さずに「今の画面」を撮るために使う。
//   PROTO_SEEKER_NAME  求職者の表示名（既定は「求職 太郎」）。長い名前で navigation が崩れないかを確かめるときに使う。
const label = process.env.SHOT_LABEL ?? 'before';
const skeleton = process.env.PROTO_SKELETON;
const nav = process.env.PROTO_NAV;
const panel = process.env.PROTO_PANEL === 'on';
const beforeDist = process.env.BEFORE_DIST;
const seekerName = process.env.PROTO_SEEKER_NAME ?? '求職 太郎';
const dir = `proto-shots/${label}`;

// E2eSeeder の user 名（「E2E 求職者」等）は資料では読みにくいため、表示だけ開発用 seeder の名前に置き換える。
// API の response を書き換えるだけで、DB は変えない。
const DISPLAY: Record<string, string> = {
    'E2E 求職者': seekerName,
    'e2e-seeker@example.com': 'seeker@example.com',
    'E2E 担当者': '採用 花子',
    'e2e-company@example.com': 'company@example.com',
    'E2E 株式会社': 'サンプル株式会社',
};

function replaceDisplay(value: unknown): unknown {
    if (typeof value === 'string') {
        return DISPLAY[value] ?? value;
    }

    if (Array.isArray(value)) {
        return value.map(replaceDisplay);
    }

    if (value !== null && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceDisplay(item)]));
    }

    return value;
}

test.beforeEach(async ({ page }) => {
    mkdirSync(dir, { recursive: true });

    await page.addInitScript(
        ({ skeleton, nav, panel }) => {
            if (skeleton) {
                window.localStorage.setItem('proto.skeleton', skeleton);
            }

            if (nav) {
                window.localStorage.setItem('proto.nav', nav);
            }

            // 見本の切り替え用の操作盤は、指定したときだけ画像に写す。
            window.localStorage.setItem('proto.panel', panel ? 'on' : 'off');
        },
        { skeleton, nav, panel },
    );

    if (beforeDist) {
        // Laravel が持つ path（API・CSRF Cookie・メール確認の callback・healthcheck）以外は、build 済みの dist から返す。
        // dist に無い path は SPA の画面なので index.html を返す。
        await page.route(
            (url) => !/^\/(api|sanctum|auth|up)(\/|$)/.test(url.pathname),
            async (route) => {
                const file = join(beforeDist, new URL(route.request().url()).pathname);
                const isFile = existsSync(file) && statSync(file).isFile();

                await route.fulfill({ path: isFile ? file : join(beforeDist, 'index.html') });
            },
        );
    }

    await page.route(/\/api\/(user|profile|seeker-profile)$/, async (route) => {
        if (route.request().method() !== 'GET') {
            await route.fallback();

            return;
        }

        const response = await route.fetch();

        if (!(response.headers()['content-type'] ?? '').includes('json')) {
            await route.fulfill({ response });

            return;
        }

        await route.fulfill({ response, json: replaceDisplay(await response.json()) });
    });
});

async function settle(page: Page): Promise<void> {
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('読み込み中…')).toHaveCount(0);
    await page.evaluate(async () => {
        await document.fonts.ready;
    });
}

async function shot(page: Page, name: string, fullPage = true): Promise<void> {
    await settle(page);

    const viewport = page.viewportSize();

    // ページ全体を撮るときは、表示領域をページの高さまで広げてから撮る。
    // 表示領域の高さに合わせて張り付く要素（案 B の横の navigation）が、長いページの途中で切れて写らないようにする。
    if (fullPage && viewport) {
        for (let attempt = 0; attempt < 3; attempt++) {
            const height = await page.evaluate(() => document.documentElement.scrollHeight);

            if (height <= (page.viewportSize()?.height ?? 0)) {
                break;
            }

            await page.setViewportSize({ width: viewport.width, height });
        }
    }

    await page.screenshot({
        path: `${dir}/${name}-${test.info().project.name}.png`,
        fullPage,
        animations: 'disabled',
    });

    if (viewport) {
        await page.setViewportSize(viewport);
    }
}

// 開いた menu を撮る。mobile は「メニュー」の button、desktop は user 名の button で開く。
// 案によっては開く menu が無い（side の navigation に並んでいる）ため、無ければ撮らない。
async function shotOpenMenu(page: Page, name: string, userName: string): Promise<void> {
    const hamburger = page.getByRole('button', { name: 'メニュー' });
    const userMenu = page.getByRole('button', { name: userName });
    const trigger = (await hamburger.isVisible()) ? hamburger : userMenu;

    if (!(await trigger.isVisible())) {
        return;
    }

    await trigger.click();
    // 開く動き（Vue の Transition）が始まる前に撮ると透明のまま写るため、終わるまで待つ。
    // screenshot の animations: 'disabled' が早送りするのは、始まっている動きだけ。
    await page.waitForTimeout(400);
    await shot(page, name, false);
    await page.keyboard.press('Escape');
}

test('login・register', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'ログイン' })).toBeVisible();
    await shot(page, 'login');

    await page.goto('/register');
    await expect(page.getByRole('button', { name: '登録' })).toBeVisible();
    await shot(page, 'register');
});

test('求職者: 最初の画面・menu・profile・求職者プロフィール', async ({ page }) => {
    await openAs(page, 'seeker', '/dashboard');
    await shot(page, 'home-seeker');
    await shotOpenMenu(page, 'menu-seeker', seekerName);

    await page.goto('/profile');
    await shot(page, 'profile');

    await page.goto('/seeker-profile');
    await shot(page, 'seeker-profile');
});

test('企業担当者: 最初の画面・menu', async ({ page }) => {
    await openAs(page, 'company', '/dashboard');
    await shot(page, 'home-company');
    await shotOpenMenu(page, 'menu-company', '採用 花子');
});

// navigation を横に並べる最小の幅（lg = 1024px）でも、項目が増えたときに収まるかを確かめる。
test('求職者: 最初の画面（幅 1024px）', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'desktop の幅だけで撮る');

    await page.setViewportSize({ width: 1024, height: 768 });
    await openAs(page, 'seeker', '/dashboard');
    await shot(page, 'home-seeker-1024', false);
});

// 広い画面（1920px）で、余白がどこに出るかを確かめる。
for (const role of ['seeker', 'company'] as const) {
    test(`${role}: 最初の画面（幅 1920px）`, async ({ page }) => {
        test.skip(test.info().project.name !== 'desktop', 'desktop の幅だけで撮る');

        await page.setViewportSize({ width: 1920, height: 1080 });
        await openAs(page, role, '/dashboard');
        await shot(page, `home-${role}-1920`, false);
    });
}
