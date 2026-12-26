import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import { APP_NAME } from '@/constants/app';
import AuthenticatedLayout from '@/layouts/AuthenticatedLayout.vue';
import { useAuthStore } from '@/stores/auth';
import type { User } from '@/types/api';

vi.mock('@/api/auth', () => ({ logout: vi.fn() }));

const user: User = { id: 1, name: 'Test User', email: 'test@example.com', email_verified_at: '2026-10-01T00:00:00+09:00', role: 'seeker', company_id: null };

let router: Router;

beforeEach(async () => {
    const Empty = { render: () => null };

    router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/login', name: 'login', component: Empty },
            { path: '/dashboard', name: 'dashboard', component: Empty },
            { path: '/profile', name: 'profile', component: Empty },
            { path: '/seeker-profile', name: 'seeker-profile', component: Empty },
        ],
    });
    await router.push('/dashboard');

    useAuthStore().setUser(user);
});

function mountLayout() {
    return mount(AuthenticatedLayout, {
        slots: { header: '<h1>Heading</h1>', default: '<p>Content</p>' },
        global: { plugins: [router] },
        attachTo: document.body,
    });
}

function logoutButtons(wrapper: ReturnType<typeof mountLayout>) {
    return wrapper.findAll('button').filter((button) => button.text() === 'ログアウト');
}

describe('AuthenticatedLayout', () => {
    it('header と content の slot、store の user の name/email を表示する', () => {
        const wrapper = mountLayout();

        expect(wrapper.get('header h1').text()).toBe('Heading');
        expect(wrapper.get('main').text()).toBe('Content');
        expect(wrapper.get('[data-user-menu]').text()).toBe('Test User');
        expect(wrapper.get('#responsive-navigation').text()).toContain('test@example.com');
    });

    it('header slot が無ければ header を描画しない', () => {
        const wrapper = mount(AuthenticatedLayout, { global: { plugins: [router] } });

        expect(wrapper.find('header').exists()).toBe(false);
    });

    it('現在の route のホームの link に aria-current を付け、プロフィールへの link を持つ', () => {
        const wrapper = mountLayout();
        const dashboardLinks = wrapper.findAll('a').filter((a) => a.text() === 'ホーム');
        const profileLinks = wrapper.findAll('a').filter((a) => a.text() === 'プロフィール');

        expect(dashboardLinks).toHaveLength(2);
        expect(dashboardLinks.every((a) => a.attributes('aria-current') === 'page')).toBe(true);
        expect(profileLinks.map((a) => a.attributes('href'))).toEqual(['/profile', '/profile']);
    });

    it.each(['/dashboard', '/profile'])('%s で desktop と responsive menu に同じ link が同じ順・active 状態で並ぶ', async (path) => {
        await router.push(path);
        const wrapper = mountLayout();
        // 文字ロゴ（最初の画面への link）は navigation の項目ではないので除く。
        const anchors = wrapper.findAll('a').filter((a) => a.text() !== APP_NAME);
        const describeLinks = (links: typeof anchors) =>
            links.map((a) => ({ text: a.text(), href: a.attributes('href'), current: a.attributes('aria-current') }));

        const responsive = anchors.filter((a) => a.element.closest('#responsive-navigation') !== null);
        const desktop = anchors.filter((a) => a.element.closest('#responsive-navigation') === null);

        expect(desktop.length).toBeGreaterThan(0);
        expect(describeLinks(responsive)).toEqual(describeLinks(desktop));
    });

    it('hamburger で responsive menu を開閉し、画面遷移で閉じる', async () => {
        const wrapper = mountLayout();
        const toggle = wrapper.get('button[aria-controls="responsive-navigation"]');

        expect(toggle.attributes('aria-expanded')).toBe('false');
        expect(wrapper.get('#responsive-navigation').isVisible()).toBe(false);

        await toggle.trigger('click');

        expect(toggle.attributes('aria-expanded')).toBe('true');
        expect(wrapper.get('#responsive-navigation').isVisible()).toBe(true);

        await router.push('/profile');
        await flushPromises();

        expect(toggle.attributes('aria-expanded')).toBe('false');
        expect(wrapper.get('#responsive-navigation').isVisible()).toBe(false);
    });

    it('user 名の button が dropdown の開閉を aria-expanded で示し、aria-controls で menu を指す', async () => {
        const wrapper = mountLayout();
        const button = wrapper.get('[data-user-menu]');
        const menu = wrapper.get('[data-dropdown-content]');

        expect(button.attributes()).toMatchObject({ 'aria-expanded': 'false', 'aria-controls': menu.attributes('id') });
        expect(menu.isVisible()).toBe(false);

        await button.trigger('click');

        expect(button.attributes('aria-expanded')).toBe('true');
        expect(menu.isVisible()).toBe(true);
    });

    it.each([0, 1])('ログアウト（%i 番目: dropdown / responsive）で logout API を呼び、store を破棄して login へ移動する', async (index) => {
        vi.mocked(authApi.logout).mockResolvedValue();
        const wrapper = mountLayout();

        await logoutButtons(wrapper)[index]!.trigger('click');
        await flushPromises();

        expect(authApi.logout).toHaveBeenCalledTimes(1);
        expect(useAuthStore().user.value).toBeNull();
        expect(router.currentRoute.value.fullPath).toBe('/login');
    });

    it('logout 中はログアウトを無効にし、二重に送らない', async () => {
        vi.mocked(authApi.logout).mockReturnValue(new Promise(() => {}));
        const wrapper = mountLayout();

        await logoutButtons(wrapper)[0]!.trigger('click');
        await logoutButtons(wrapper)[1]!.trigger('click');

        expect(authApi.logout).toHaveBeenCalledTimes(1);
        expect(logoutButtons(wrapper).every((button) => button.attributes('disabled') !== undefined)).toBe(true);
    });

    it('logout に失敗したら alert を出し、ログイン状態と画面を保つ', async () => {
        vi.mocked(authApi.logout).mockRejectedValue(new ApiError(0, 'network_error', 'サーバーに接続できませんでした。'));
        const wrapper = mountLayout();

        await logoutButtons(wrapper)[0]!.trigger('click');
        await flushPromises();

        expect(wrapper.get('[role="alert"]').text()).toContain('ログアウトできませんでした');
        expect(useAuthStore().user.value).toEqual(user);
        expect(router.currentRoute.value.name).toBe('dashboard');
        expect(logoutButtons(wrapper)[0]!.attributes('disabled')).toBeUndefined();
    });

    it('求職者プロフィールの link は求職者にだけ desktop と responsive menu の両方に出す', () => {
        const seekerLinks = mountLayout()
            .findAll('a')
            .filter((a) => a.text() === '求職者プロフィール');

        expect(seekerLinks.map((a) => a.attributes('href'))).toEqual(['/seeker-profile', '/seeker-profile']);

        useAuthStore().setUser({ ...user, role: 'company', company_id: 1 });

        expect(
            mountLayout()
                .findAll('a')
                .filter((a) => a.text() === '求職者プロフィール'),
        ).toHaveLength(0);
    });
});
