import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import Dropdown from '@/components/Dropdown.vue';
import DropdownLink from '@/components/DropdownLink.vue';
import NavLink from '@/components/NavLink.vue';
import ResponsiveNavLink from '@/components/ResponsiveNavLink.vue';
import TextLink from '@/components/TextLink.vue';
import { APP_NAME, APP_TAGLINE } from '@/constants/app';
import GuestLayout from '@/layouts/GuestLayout.vue';

let router: Router;

beforeEach(async () => {
    const Empty = { render: () => null };

    router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', name: 'home', component: Empty },
            { path: '/login', name: 'login', component: Empty, meta: { title: 'ログイン', access: 'guest' } },
            { path: '/dashboard', name: 'dashboard', component: Empty },
            { path: '/profile', name: 'profile', component: Empty },
        ],
    });
    await router.push('/');
});

describe('NavLink', () => {
    it('to を href にし、active なら aria-current を付ける', () => {
        const active = mount(NavLink, {
            props: { to: { name: 'dashboard' }, active: true },
            slots: { default: 'ダッシュボード' },
            global: { plugins: [router] },
        });
        const inactive = mount(NavLink, {
            props: { to: { name: 'profile' } },
            global: { plugins: [router] },
        });

        // active かどうかは aria-current で見る（見た目の class は検査しない）
        expect(active.get('a').attributes()).toMatchObject({ href: '/dashboard', 'aria-current': 'page' });
        expect(inactive.get('a').attributes('aria-current')).toBeUndefined();
    });

    it('click で router 遷移する', async () => {
        const wrapper = mount(NavLink, {
            props: { to: { name: 'profile' } },
            global: { plugins: [router] },
        });

        await wrapper.get('a').trigger('click');
        await flushPromises();

        expect(router.currentRoute.value.name).toBe('profile');
    });
});

describe.each([
    ['DropdownLink', DropdownLink],
    ['ResponsiveNavLink', ResponsiveNavLink],
    ['TextLink', TextLink],
])('%s', (_, component) => {
    it('to があれば link、無ければ type=button の button にする', async () => {
        const link = mount(component, { props: { to: { name: 'profile' } }, global: { plugins: [router] } });
        let clicked = 0;
        const button = mount(component, {
            attrs: { onClick: () => clicked++ },
            slots: { default: 'ログアウト' },
            global: { plugins: [router] },
        });

        expect(link.get('a').attributes('href')).toBe('/profile');
        expect(button.find('a').exists()).toBe(false);
        expect(button.get('button').attributes('type')).toBe('button');

        await button.get('button').trigger('click');

        expect(clicked).toBe(1);
    });
});

describe('Dropdown', () => {
    // trigger の button は、slot の open・contentId を aria-expanded・aria-controls に付ける（AuthenticatedLayout と同じ使い方）。
    function mountDropdown() {
        return mount(Dropdown, {
            slots: {
                trigger: `<template #trigger="{ open, contentId }">
                    <button type="button" :aria-expanded="open ? 'true' : 'false'" :aria-controls="contentId">Menu</button>
                </template>`,
                content: '<a href="/profile">Profile</a>',
            },
            attachTo: document.body,
        });
    }

    it('trigger の click で開閉する', async () => {
        const wrapper = mountDropdown();
        const content = wrapper.get('[data-dropdown-content]');

        expect(content.isVisible()).toBe(false);

        await wrapper.get('button').trigger('click');
        expect(content.isVisible()).toBe(true);

        await wrapper.get('button').trigger('click');
        expect(content.isVisible()).toBe(false);
    });

    it('Escape・overlay の click・項目の click で閉じる', async () => {
        const wrapper = mountDropdown();
        const content = wrapper.get('[data-dropdown-content]');

        await wrapper.get('button').trigger('click');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await wrapper.vm.$nextTick();
        expect(content.isVisible()).toBe(false);

        await wrapper.get('button').trigger('click');
        await wrapper.get('[data-dropdown-overlay]').trigger('click');
        expect(content.isVisible()).toBe(false);

        await wrapper.get('button').trigger('click');
        await content.get('a').trigger('click');
        expect(content.isVisible()).toBe(false);
    });

    it('trigger slot に開閉の状態と menu の id を渡す', async () => {
        const wrapper = mountDropdown();
        const button = wrapper.get('button');
        const contentId = wrapper.get('[data-dropdown-content]').attributes('id');

        expect(contentId).toBeTruthy();
        expect(button.attributes()).toMatchObject({ 'aria-expanded': 'false', 'aria-controls': contentId });

        await button.trigger('click');
        expect(button.attributes('aria-expanded')).toBe('true');

        await button.trigger('click');
        expect(button.attributes('aria-expanded')).toBe('false');
    });

    it('Escape で閉じたら、開いた button へ focus を戻す', async () => {
        const wrapper = mountDropdown();
        const item = wrapper.get<HTMLAnchorElement>('[data-dropdown-content] a');

        await wrapper.get('button').trigger('click');
        item.element.focus();
        expect(document.activeElement).toBe(item.element);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await wrapper.vm.$nextTick();

        expect(document.activeElement).toBe(wrapper.get('button').element);
    });

    it('閉じているときの Escape では focus を動かさない', () => {
        mountDropdown();
        const outside = document.createElement('input');
        document.body.append(outside);
        outside.focus();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(document.activeElement).toBe(outside);
        outside.remove();
    });
});

describe('GuestLayout', () => {
    it('文字ロゴを home へのリンクにし、ひとことの説明と slot を表示する', () => {
        const wrapper = mount(GuestLayout, {
            slots: { default: '<form>login form</form>' },
            global: { plugins: [router] },
        });
        const logo = wrapper.get('a');

        expect(logo.attributes('href')).toBe('/');
        expect(logo.text()).toBe(APP_NAME);
        expect(wrapper.text()).toContain(APP_TAGLINE);
        expect(wrapper.text()).toContain('login form');
    });

    it('route の meta.title を画面の見出し（h1）にする。title の無い route では見出しを出さない', async () => {
        await router.push('/login');

        expect(mount(GuestLayout, { global: { plugins: [router] } }).get('h1').text()).toBe('ログイン');

        await router.push('/');

        expect(mount(GuestLayout, { global: { plugins: [router] } }).find('h1').exists()).toBe(false);
    });

    it('footer slot は form の外に表示する', () => {
        const wrapper = mount(GuestLayout, {
            slots: { default: '<form>login form</form>', footer: '<a href="/register">アカウントを作成</a>' },
            global: { plugins: [router] },
        });

        expect(wrapper.get('a[href="/register"]').text()).toBe('アカウントを作成');
        expect(wrapper.get('form').element.contains(wrapper.get('a[href="/register"]').element)).toBe(false);
    });
});
