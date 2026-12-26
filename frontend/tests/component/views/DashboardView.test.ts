import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import type { User } from '@/types/api';
import DashboardView from '@/views/DashboardView.vue';

const seeker: User = { id: 1, name: 'Test', email: 'test@example.com', email_verified_at: '2026-10-01T00:00:00+09:00', role: 'seeker', company_id: null };
const company: User = { ...seeker, role: 'company', company_id: 1 };

async function mountAt(path: string, user: User = seeker) {
    const Empty = { render: () => null };
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/dashboard', name: 'dashboard', component: Empty },
            { path: '/profile', name: 'profile', component: Empty },
            { path: '/seeker-profile', name: 'seeker-profile', component: Empty },
            { path: '/login', name: 'login', component: Empty },
        ],
    });
    await router.push(path);
    useAuthStore().setUser(user);

    return mount(DashboardView, { global: { plugins: [router] } });
}

describe('DashboardView', () => {
    it('求職者には、見出しと求職者向けの案内（求職者プロフィールへの link）を表示する', async () => {
        const wrapper = await mountAt('/dashboard');
        const main = wrapper.get('main');

        expect(wrapper.get('header h1').text()).toBe('ホーム');
        expect(main.text()).toContain('Testさん、こんにちは。');
        expect(main.findAll('h2').map((h) => h.text())).toEqual(['プロフィールを整える', '求人を探す', '応募の状況を確かめる']);
        expect(main.get('a[href="/seeker-profile"]').text()).toBe('求職者プロフィールを編集');
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('企業担当者には、企業担当者向けの案内を表示し、求職者プロフィールへの link は出さない', async () => {
        const wrapper = await mountAt('/dashboard', company);
        const main = wrapper.get('main');

        expect(main.findAll('h2').map((h) => h.text())).toEqual(['求人を作成・公開する', '応募者を確認する', 'アカウントを確認する']);
        expect(main.get('a[href="/profile"]').text()).toBe('プロフィールを開く');
        expect(wrapper.find('a[href="/seeker-profile"]').exists()).toBe(false);
    });

    it('メール認証 callback からの ?verified=1 なら確認完了を表示する', async () => {
        const wrapper = await mountAt('/dashboard?verified=1');

        expect(wrapper.get('[role="status"]').text()).toBe('メールアドレスの確認が完了しました。');
    });
});
