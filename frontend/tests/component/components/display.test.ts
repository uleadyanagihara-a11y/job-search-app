import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AlertMessage from '@/components/AlertMessage.vue';
import ContentCard from '@/components/ContentCard.vue';
import SectionHeading from '@/components/SectionHeading.vue';
import StatusMessage from '@/components/StatusMessage.vue';

describe('AlertMessage / StatusMessage', () => {
    it('失敗は role="alert"、結果や案内は role="status" で伝える', () => {
        const alert = mount(AlertMessage, { slots: { default: '保存できませんでした。' } });
        const status = mount(StatusMessage, { slots: { default: '送信しました。' } });
        const neutral = mount(StatusMessage, { props: { tone: 'neutral' }, slots: { default: 'ログインしてください。' } });

        expect(alert.attributes('role')).toBe('alert');
        expect(alert.text()).toBe('保存できませんでした。');
        expect(status.attributes('role')).toBe('status');
        expect(status.text()).toBe('送信しました。');
        expect(neutral.attributes('role')).toBe('status');
    });
});

describe('SectionHeading', () => {
    it('title を h2 にし、headingId を id に付ける。description は渡したときだけ出す', () => {
        const wrapper = mount(SectionHeading, {
            props: { title: 'パスワードの変更', description: '長いパスワードを設定してください。', headingId: 'password-title' },
        });

        expect(wrapper.get('h2').text()).toBe('パスワードの変更');
        expect(wrapper.get('h2').attributes('id')).toBe('password-title');
        expect(wrapper.get('p').text()).toBe('長いパスワードを設定してください。');

        expect(mount(SectionHeading, { props: { title: 'パスワードの変更' } }).find('p').exists()).toBe(false);
    });
});

describe('ContentCard', () => {
    it('title があれば見出しを section の名前にし、無ければ見出しも aria-labelledby も付けない', () => {
        const titled = mount(ContentCard, {
            props: { title: '応募に使うプロフィール', description: '企業の担当者が見ます。' },
            slots: { default: '<p>本文</p>' },
        });
        const heading = titled.get('h2');

        expect(heading.text()).toBe('応募に使うプロフィール');
        expect(heading.attributes('id')).toBeTruthy();
        expect(titled.get('section').attributes('aria-labelledby')).toBe(heading.attributes('id'));
        expect(titled.text()).toContain('企業の担当者が見ます。');
        expect(titled.text()).toContain('本文');

        const plain = mount(ContentCard, { slots: { default: '<p>本文</p>' } });

        expect(plain.find('h2').exists()).toBe(false);
        expect(plain.get('section').attributes('aria-labelledby')).toBeUndefined();
    });
});
