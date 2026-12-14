import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import * as authApi from '@/api/auth';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import LoginView from '@/views/auth/LoginView.vue';
import { mountAt, user, validationError } from './helpers';

vi.mock('@/api/auth', () => ({ login: vi.fn() }));

describe('LoginView', () => {
    it('入力した email/password/remember で login API を呼び、user を store に入れて redirect_to へ移動する', async () => {
        vi.mocked(authApi.login).mockResolvedValue({ data: user, meta: { redirect_to: '/dashboard' } });
        const { router, wrapper } = await mountAt(LoginView, '/login');

        await wrapper.get('#email').setValue('test@example.com');
        await wrapper.get('#password').setValue('password');
        await wrapper.get('input[type="checkbox"]').setValue(true);
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(authApi.login).toHaveBeenCalledWith({ email: 'test@example.com', password: 'password', remember: true });
        expect(useAuthStore().user.value).toEqual(user);
        expect(router.currentRoute.value.fullPath).toBe('/dashboard');
    });

    it('?redirect= があれば SPA の intended path へ移動する', async () => {
        vi.mocked(authApi.login).mockResolvedValue({ data: user, meta: { redirect_to: '/dashboard' } });
        const { router, wrapper } = await mountAt(LoginView, '/login?redirect=/profile');

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(router.currentRoute.value.fullPath).toBe('/profile');
    });

    it('422 は field ごとに表示し、password を空に戻す', async () => {
        vi.mocked(authApi.login).mockRejectedValue(validationError({ email: ['認証に失敗しました。'] }));
        const { router, wrapper } = await mountAt(LoginView, '/login');

        await wrapper.get('#email').setValue('test@example.com');
        await wrapper.get('#password').setValue('wrong');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(wrapper.get('#email-error').text()).toBe('認証に失敗しました。');
        expect(wrapper.get('#email').attributes('aria-describedby')).toBe('email-error');
        expect(wrapper.get<HTMLInputElement>('#email').element.value).toBe('test@example.com');
        expect(wrapper.get<HTMLInputElement>('#password').element.value).toBe('');
        expect(router.currentRoute.value.name).toBe('login');
    });

    it('422 以外の失敗は field error と分けて alert で表示する', async () => {
        vi.mocked(authApi.login).mockRejectedValue(new ApiError(0, 'network_error', 'サーバーに接続できませんでした。'));
        const { wrapper } = await mountAt(LoginView, '/login');

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(wrapper.get('[role="alert"]').text()).toBe('サーバーに接続できませんでした。');
        expect(wrapper.get('#email-error').isVisible()).toBe(false);
    });

    it('403 company_suspended は API の message ではなく code で判定し、固定文言の alert を 1 つだけ出す', async () => {
        vi.mocked(authApi.login).mockRejectedValue(new ApiError(403, 'company_suspended', 'サーバーの文言'));
        // auth store は module の状態のため、前の test の login で入った user を消しておく。
        useAuthStore().clear();
        const { router, wrapper } = await mountAt(LoginView, '/login');

        await wrapper.get('#email').setValue('company@example.com');
        await wrapper.get('#password').setValue('password');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        const alerts = wrapper.findAll('[role="alert"]');
        expect(alerts).toHaveLength(1);
        expect(alerts[0]?.text()).toContain('この企業アカウントは現在利用できません');
        expect(wrapper.text()).not.toContain('サーバーの文言');
        expect(wrapper.get<HTMLInputElement>('#password').element.value).toBe('');
        expect(useAuthStore().user.value).toBeNull();
        expect(router.currentRoute.value.name).toBe('login');
    });

    it('?company_suspended=1 で開いた後に別の error が出たら、その alert だけにする', async () => {
        vi.mocked(authApi.login).mockRejectedValue(new ApiError(0, 'network_error', 'サーバーに接続できませんでした。'));
        const { wrapper } = await mountAt(LoginView, '/login?company_suspended=1');

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        const alerts = wrapper.findAll('[role="alert"]');
        expect(alerts).toHaveLength(1);
        expect(alerts[0]?.text()).toBe('サーバーに接続できませんでした。');
    });

    it('送信中は button を無効にする', async () => {
        vi.mocked(authApi.login).mockReturnValue(new Promise(() => {}));
        const { wrapper } = await mountAt(LoginView, '/login');

        await wrapper.get('form').trigger('submit');

        expect(wrapper.get('button[type="submit"]').element).toHaveProperty('disabled', true);
    });

    it('reset-password から history state で渡された message を表示する', async () => {
        const previousState: unknown = window.history.state;
        window.history.replaceState({ status: 'パスワードをリセットしました。' }, '');
        try {
            const { wrapper } = await mountAt(LoginView, '/login');

            expect(wrapper.get('[role="status"]').text()).toBe('パスワードをリセットしました。');
        } finally {
            window.history.replaceState(previousState, '');
        }
    });

    it('?verification_required=1 ならメール確認のためのログインを促す', async () => {
        const { wrapper } = await mountAt(LoginView, '/login?verification_required=1');

        expect(wrapper.get('[role="status"]').text()).toContain('ログインしてください');
    });

    it('?company_suspended=1 なら企業アカウントが停止されたことを伝える', async () => {
        const { wrapper } = await mountAt(LoginView, '/login?company_suspended=1');

        expect(wrapper.get('[role="alert"]').text()).toContain('この企業アカウントは現在利用できません');
    });

    it('password 再設定と register への link を持つ', async () => {
        const { wrapper } = await mountAt(LoginView, '/login?redirect=/profile');
        const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'));

        expect(hrefs).toContain('/forgot-password');
        expect(hrefs).toContain('/register?redirect=/profile');
    });
});
