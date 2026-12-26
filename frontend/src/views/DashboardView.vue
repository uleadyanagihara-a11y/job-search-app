<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import GuideCard from '@/components/GuideCard.vue';
import LeadText from '@/components/LeadText.vue';
import LinkButton from '@/components/LinkButton.vue';
import MutedText from '@/components/MutedText.vue';
import PageHeading from '@/components/PageHeading.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import AuthenticatedLayout from '@/layouts/AuthenticatedLayout.vue';
import { useAuthStore } from '@/stores/auth';
import type { Role } from '@/types/api';

const auth = useAuthStore();
const route = useRoute();

// メール認証 callback は成功すると `/dashboard?verified=1` へ送る（§5.4）。
const justVerified = computed(() => route.query.verified === '1');

// ログイン後の最初の画面。求職者は求人検索（M4）、企業担当者は求人管理（M3）に置き換えるまで、
// ロールごとの案内を出す（docs/domain-design.md 12 章「骨組みの見直し」）。
// action の無い項目は、まだ画面が無い（「準備中」と出す）。
interface Guide {
    title: string;
    description: string;
    action?: { label: string; to: RouteLocationRaw };
}

const GUIDES: Record<Role, { lead: string; items: readonly Guide[] }> = {
    seeker: {
        lead: '求人の検索と応募は準備中です。使えるようになるまでに、応募で使うプロフィールを整えておけます。',
        items: [
            {
                title: 'プロフィールを整える',
                description: '希望の勤務地・職種と自己 PR を登録しておくと、応募のときにそのまま使えます。',
                action: { label: '求職者プロフィールを編集', to: { name: 'seeker-profile' } },
            },
            { title: '求人を探す', description: '勤務地や職種から求人を探して、そのまま応募できます。' },
            { title: '応募の状況を確かめる', description: '応募した求人と、選考がどこまで進んだかを一覧で確かめられます。' },
        ],
    },
    company: {
        lead: '求人の作成と応募者の確認は準備中です。使えるようになるまで、しばらくお待ちください。',
        items: [
            { title: '求人を作成・公開する', description: '募集する職種・勤務地・仕事の内容を入力して、求人を公開できます。' },
            { title: '応募者を確認する', description: '求人ごとに応募者を確かめ、選考の状況を記録できます。' },
            {
                title: 'アカウントを確認する',
                description: '名前・メールアドレス・パスワードを変更できます。',
                action: { label: 'プロフィールを開く', to: { name: 'profile' } },
            },
        ],
    },
};

const guide = computed(() => (auth.user.value ? GUIDES[auth.user.value.role] : null));
</script>

<template>
    <AuthenticatedLayout>
        <template #header>
            <PageHeading>ホーム</PageHeading>
        </template>

        <StatusMessage
            v-if="justVerified"
            class="mb-6"
        >
            メールアドレスの確認が完了しました。
        </StatusMessage>

        <template v-if="guide && auth.user.value">
            <LeadText>{{ auth.user.value.name }}さん、こんにちは。</LeadText>

            <MutedText class="mt-1">
                {{ guide.lead }}
            </MutedText>

            <ul class="mt-6 grid gap-4 lg:grid-cols-3">
                <GuideCard
                    v-for="item in guide.items"
                    :key="item.title"
                    :title="item.title"
                    :description="item.description"
                >
                    <LinkButton
                        v-if="item.action"
                        :to="item.action.to"
                    >
                        {{ item.action.label }}
                    </LinkButton>
                    <StatusBadge v-else>
                        準備中
                    </StatusBadge>
                </GuideCard>
            </ul>
        </template>
    </AuthenticatedLayout>
</template>
